import type {
  BugPilotClient,
  CoderExecutor,
  CoderSelection,
  AssignedBug,
  TaskWorkspace,
  WorkerLogger,
  WorkspaceFactory,
} from './contracts.js';
import type { WorkerConfig } from './config.js';
import { CODER_UNAVAILABLE_COMMENT } from './config.js';
import { buildPrompt } from './prompt.js';
import { makeAgentCommitMessage } from './git-workspace.js';

const FIRST_TAKE_COMMENT = '🤖 Agente IA: tomé el bug, analizando...';
const MAX_COMMENT_LENGTH = 1_950;

function safeComment(text: string): string {
  if (text.length <= MAX_COMMENT_LENGTH) return text;
  return `${text.slice(0, MAX_COMMENT_LENGTH - 1)}…`;
}

function summarizeOutput(output: string): string {
  const trimmed = output.trim();
  if (!trimmed) return 'Diagnóstico y revisión de seguridad incluidos en la salida del ejecutor.';
  return trimmed.length <= 500 ? trimmed : `${trimmed.slice(0, 497)}…`;
}

function toolLabel(selection: CoderSelection): string {
  if (selection.kind === 'codex') return `Codex CLI (${selection.model})`;
  if (selection.kind === 'opencode') return `OpenCode (${selection.model})`;
  return 'custom';
}

function safeTitle(title: string): string {
  return title.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
}

function filesSummary(files: string[]): string {
  const visible = files.slice(0, 6).map((file) => file.slice(0, 100));
  const suffix = files.length > visible.length ? `; y ${files.length - visible.length} archivos más` : '';
  return `${visible.join(', ')}${suffix}`;
}

function failureMessage(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  return safeComment(`🤖 Agente IA: no pude completar la corrección. Error: ${detail}`);
}

export class AgentWorker {
  constructor(
    private readonly config: WorkerConfig,
    private readonly api: BugPilotClient,
    private readonly coder: CoderExecutor,
    private readonly workspaces: WorkspaceFactory,
    private readonly logger: WorkerLogger,
  ) {}

  async runOnce(): Promise<{ found: number; resolved: number }> {
    this.logger.info('Iniciando sesión del Agente IA en BugPilot…');
    const agent = await this.api.login();
    const bugs = await this.api.listOpenAssignedBugs(agent.id);
    this.logger.info(`Bugs ABIERTO asignados al Agente IA: ${bugs.length}.`);
    if (!bugs.length) return { found: 0, resolved: 0 };

    const selection = await this.coder.resolve();
    if (!selection) {
      this.logger.info('No hay un ejecutor de IA instalado y autenticado; los bugs permanecen ABIERTO.');
      for (const bug of bugs) {
        await this.commentUnavailable(bug.id);
      }
      return { found: bugs.length, resolved: 0 };
    }

    let resolved = 0;
    for (const bug of bugs) {
      if (bug.status !== 'ABIERTO') continue;
      this.logger.info(`Tomando bug #${bug.id}: ${bug.title}`);
      try {
        if (await this.processBug(bug, selection)) resolved += 1;
      } catch (error) {
        this.logger.error(`Bug #${bug.id} permanece EN_PROGRESO: ${error instanceof Error ? error.message : String(error)}`);
        await this.api.addComment(bug.id, failureMessage(error)).catch((commentError: unknown) => {
          this.logger.error(
            `No se pudo publicar el comentario de error para #${bug.id}: ${commentError instanceof Error ? commentError.message : String(commentError)}`,
          );
        });
      }
    }
    return { found: bugs.length, resolved };
  }

  private async commentUnavailable(bugId: number): Promise<void> {
    await this.api.addComment(bugId, `🤖 Agente IA: ${CODER_UNAVAILABLE_COMMENT}`);
    this.logger.info(`Bug #${bugId} sigue ABIERTO; se comentó cómo instalar un ejecutor.`);
  }

  private async processBug(bug: AssignedBug, selection: CoderSelection): Promise<boolean> {
    await this.api.changeStatus(bug.id, 'EN_PROGRESO');
    await this.api.addComment(bug.id, FIRST_TAKE_COMMENT);

    let workspace: TaskWorkspace | undefined;
    let commitSha = '';
    try {
      workspace = await this.workspaces.create(bug.id);
      const result = await this.coder.run(selection, buildPrompt(bug), workspace.demoAppDir);
      if (result.exitCode !== 0) {
        throw new Error(`El ejecutor terminó con código ${result.exitCode}: ${result.output}`);
      }

      const changedFiles = await workspace.changedFiles();
      if (changedFiles.length === 0) throw new Error('El ejecutor no modificó archivos de demo-app/');
      const testOutput = await workspace.runDemoAppTests();
      await workspace.changedFiles();

      const tool = toolLabel(selection);
      const title = safeTitle(bug.title);
      const commitMessage = makeAgentCommitMessage(bug.id, title, tool);
      commitSha = await workspace.commit(commitMessage);
      let destination = `Rama local: ${workspace.branch} · commit ${commitSha.slice(0, 12)}. No se hizo push ni PR (AGENT_OPEN_PR=false); permanece EN_PROGRESO hasta que exista un PR revisable.`;
      if (this.config.openPr) {
        const pullRequest = await workspace.openPullRequest(
          `fix(demo-app): ${title}`,
          `## BugPilot #${bug.id}\n\nCorrección preparada por el Agente IA.\n\n- Archivos: ${changedFiles.join(', ')}\n- Pruebas: npm test en demo-app/ (pasó).\n- Revisión: validar el diagnóstico y los posibles riesgos relacionados antes del merge.`,
        );
        destination = `PR: ${pullRequest}`;
      }

      const report = [
        '🤖 Agente IA: corrección preparada; requiere revisión humana.',
        '',
        summarizeOutput(result.output),
        '',
        `Archivos cambiados: ${filesSummary(changedFiles)}.`,
        'Pruebas: npm test en demo-app/ pasó.',
        destination,
        'El agente no hizo merge ni cerró el bug. Un ADMIN debe revisar y cerrar.',
        `\nSalida de pruebas:\n${testOutput.slice(-180)}`,
      ].join('\n');
      await this.api.addComment(bug.id, safeComment(report));
      if (this.config.openPr) {
        await this.api.changeStatus(bug.id, 'RESUELTO');
        this.logger.info(`Bug #${bug.id} pasó a RESUELTO tras abrir el PR. ${destination}`);
        return true;
      }
      this.logger.info(`La corrección de #${bug.id} está probada y guardada localmente. ${destination}`);
      return false;
    } finally {
      if (workspace) await workspace.cleanup(commitSha.length === 0);
    }
  }
}

import { describe, expect, it, vi } from 'vitest';
import type {
  AgentUser,
  AssignedBug,
  BugPilotClient,
  CoderExecutor,
  TaskWorkspace,
  WorkerLogger,
} from '../src/contracts.js';
import type { WorkerConfig } from '../src/config.js';
import { CODER_UNAVAILABLE_COMMENT } from '../src/config.js';
import { AgentWorker } from '../src/worker.js';

const config: WorkerConfig = {
  apiUrl: 'http://bugpilot.test/api',
  agentEmail: 'agente-ia@bugpilot.dev',
  agentPassword: 'Agent123!',
  coderMode: 'auto',
  coderEffort: 'low',
  coderModel: 'opencode/deepseek-v4.1-flash-free',
  coderCommand: '',
  openCodeBin: 'opencode-cli',
  repoDir: 'C:\\repo',
  openPr: false,
  pollIntervalMs: 30_000,
};
const agent: AgentUser = {
  id: 9,
  name: 'Agente IA',
  email: 'agente-ia@bugpilot.dev',
  role: 'DEVELOPER',
  isAgent: true,
};
const bug: AssignedBug = {
  id: 14,
  title: 'El cupón descuenta dos veces',
  description: 'El total devuelve un descuento mayor al esperado.',
  stepsToReproduce: 'Agrega dos productos y aplica BIENVENIDA10.',
  status: 'ABIERTO',
};
const selection = { kind: 'opencode' as const, command: 'opencode-cli', model: 'opencode/test-free' };

function createFakes(options: { coderAvailable?: boolean; failTests?: boolean } = {}) {
  const events: string[] = [];
  const api: BugPilotClient = {
    login: vi.fn(async () => agent),
    listOpenAssignedBugs: vi.fn(async () => [bug]),
    changeStatus: vi.fn(async (_bugId, status) => {
      events.push(`status:${status}`);
    }),
    addComment: vi.fn(async (_bugId, body) => {
      events.push(`comment:${body.slice(0, 30)}`);
    }),
  };
  const coder: CoderExecutor = {
    resolve: vi.fn(async () => (options.coderAvailable === false ? null : selection)),
    run: vi.fn(async () => ({
      exitCode: 0,
      output: 'LOCAL_ONLY_DETAIL',
    })),
  };
  const workspace: TaskWorkspace = {
    branch: 'fix/bug-14-agente-ia',
    demoAppDir: 'C:\\temp\\worktree\\demo-app',
    changedFiles: vi.fn(async () => ['demo-app/src/app.ts', 'demo-app/tests/app.test.ts']),
    runDemoAppTests: vi.fn(async () => {
      if (options.failTests) throw new Error('npm test failed: https://x-access-token:secret-value@github.com/example/repo');
      return 'Tests passed';
    }),
    commit: vi.fn(async () => 'abcdef1234567890'),
    openPullRequest: vi.fn(async () => 'https://github.test/pr/1'),
    cleanup: vi.fn(async () => undefined),
  };
  const workspaces = { create: vi.fn(async () => workspace) };
  const logger: WorkerLogger = { info: vi.fn(), error: vi.fn() };
  return { api, coder, workspace, workspaces, logger, events };
}

describe('AgentWorker', () => {
  it('tests and commits locally without resolving before a PR exists', async () => {
    const fakes = createFakes();
    const worker = new AgentWorker(config, fakes.api, fakes.coder, fakes.workspaces, fakes.logger);

    const result = await worker.runOnce();

    expect(result).toEqual({ found: 1, resolved: 0 });
    expect(fakes.api.changeStatus).toHaveBeenCalledOnce();
    expect(fakes.api.changeStatus).toHaveBeenCalledWith(bug.id, 'EN_PROGRESO');
    expect(fakes.events).not.toContain('status:RESUELTO');
    expect(fakes.api.addComment).toHaveBeenCalledTimes(2);
    expect(String(vi.mocked(fakes.api.addComment).mock.calls[1][1])).toContain('Rama local');
    const publicComments = vi.mocked(fakes.api.addComment).mock.calls.map(([, body]) => body).join('\n');
    expect(publicComments).not.toContain('LOCAL_ONLY_DETAIL');
    const localInfo = vi.mocked(fakes.logger.info).mock.calls.map(([message]) => message).join('\n');
    expect(localInfo).toContain('Salida local del ejecutor');
    expect(localInfo).toContain('LOCAL_ONLY_DETAIL');
    expect(fakes.workspace.commit).toHaveBeenCalledOnce();
    expect(fakes.workspace.runDemoAppTests).toHaveBeenCalledWith(bug.title);
    expect(fakes.workspace.openPullRequest).not.toHaveBeenCalled();
    expect(fakes.workspace.cleanup).toHaveBeenCalledWith(false);
  });

  it('opens the PR and comments before marking the bug resolved', async () => {
    const fakes = createFakes();
    const worker = new AgentWorker(
      { ...config, openPr: true },
      fakes.api,
      fakes.coder,
      fakes.workspaces,
      fakes.logger,
    );

    const result = await worker.runOnce();

    expect(result).toEqual({ found: 1, resolved: 1 });
    expect(fakes.workspace.openPullRequest).toHaveBeenCalledOnce();
    expect(fakes.api.addComment).toHaveBeenCalledTimes(2);
    expect(fakes.events.at(-1)).toBe('status:RESUELTO');
  });

  it('comments installation instructions without changing OPEN status when no coder exists', async () => {
    const fakes = createFakes({ coderAvailable: false });
    const worker = new AgentWorker(config, fakes.api, fakes.coder, fakes.workspaces, fakes.logger);

    const result = await worker.runOnce();

    expect(result).toEqual({ found: 1, resolved: 0 });
    expect(fakes.api.changeStatus).not.toHaveBeenCalled();
    expect(fakes.api.addComment).toHaveBeenCalledWith(
      bug.id,
      expect.stringContaining(CODER_UNAVAILABLE_COMMENT),
    );
    expect(fakes.workspaces.create).not.toHaveBeenCalled();
  });

  it('leaves the bug in progress and removes its temporary branch when demo tests fail', async () => {
    const fakes = createFakes({ failTests: true });
    const worker = new AgentWorker(config, fakes.api, fakes.coder, fakes.workspaces, fakes.logger);

    const result = await worker.runOnce();

    expect(result).toEqual({ found: 1, resolved: 0 });
    expect(fakes.api.changeStatus).toHaveBeenCalledTimes(1);
    expect(fakes.api.changeStatus).toHaveBeenCalledWith(bug.id, 'EN_PROGRESO');
    expect(fakes.api.addComment).toHaveBeenLastCalledWith(
      bug.id,
      expect.stringContaining('AGENT_WORKER_ERROR'),
    );
    const failureComment = String(vi.mocked(fakes.api.addComment).mock.calls.at(-1)?.[1]);
    expect(failureComment).not.toContain('npm test failed');
    expect(failureComment).not.toContain('secret-value');
    const localLog = vi.mocked(fakes.logger.error).mock.calls.map(([message]) => message).join('\n');
    expect(localLog).toContain('https://[redacted]@github.com/example/repo');
    expect(localLog).not.toContain('secret-value');
    expect(fakes.workspace.cleanup).toHaveBeenCalledWith(true);
  });
});

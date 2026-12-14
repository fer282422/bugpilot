import path from 'node:path';

export type CoderMode = 'auto' | 'codex' | 'opencode' | 'custom';
export type CoderEffort = 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';

export interface WorkerConfig {
  apiUrl: string;
  agentEmail: string;
  agentPassword: string;
  coderMode: CoderMode;
  coderEffort: CoderEffort;
  coderModel: string;
  coderCommand: string;
  openCodeBin: string;
  repoDir: string;
  openPr: boolean;
  pollIntervalMs: number;
}

const DEFAULT_OPEN_CODE_MODEL = 'opencode/deepseek-v4.1-flash-free';

function booleanValue(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === '') return fallback;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error('AGENT_OPEN_PR debe ser true o false');
}

function positiveInteger(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error('POLL_INTERVAL_MS debe ser un entero positivo');
  }
  return parsed;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  const apiUrl = env.BUGPILOT_API_URL?.trim().replace(/\/+$/, '');
  const agentEmail = env.AGENT_EMAIL?.trim();
  const agentPassword = env.AGENT_PASSWORD;
  if (!apiUrl) throw new Error('Falta BUGPILOT_API_URL');
  if (!agentEmail) throw new Error('Falta AGENT_EMAIL');
  if (!agentPassword) throw new Error('Falta AGENT_PASSWORD');

  const coderMode = (env.AGENT_CODER?.trim().toLowerCase() || 'auto') as CoderMode;
  if (!['auto', 'codex', 'opencode', 'custom'].includes(coderMode)) {
    throw new Error('AGENT_CODER debe ser auto, codex, opencode o custom');
  }
  const coderEffort = (env.AGENT_CODER_EFFORT?.trim().toLowerCase() || 'low') as CoderEffort;
  if (!['minimal', 'low', 'medium', 'high', 'xhigh'].includes(coderEffort)) {
    throw new Error('AGENT_CODER_EFFORT debe ser minimal, low, medium, high o xhigh');
  }
  const localAppData = env.LOCALAPPDATA;
  const defaultOpenCodeBin = localAppData
    ? path.join(localAppData, 'Programs', 'ai.opencode.desktop', 'resources', 'opencode-cli.exe')
    : 'opencode-cli';
  const currentDir = process.cwd();
  const defaultRepoDir = path.basename(currentDir).toLowerCase() === 'agent-worker'
    ? path.dirname(currentDir)
    : currentDir;

  return {
    apiUrl,
    agentEmail,
    agentPassword,
    coderMode,
    coderEffort,
    coderModel: env.AGENT_CODER_MODEL?.trim() || DEFAULT_OPEN_CODE_MODEL,
    coderCommand: env.AGENT_CODER_CMD?.trim() ?? '',
    openCodeBin: env.OPENCODE_BIN?.trim() || defaultOpenCodeBin,
    repoDir: path.resolve(env.AGENT_REPO_DIR?.trim() || defaultRepoDir),
    openPr: booleanValue(env.AGENT_OPEN_PR, false),
    pollIntervalMs: positiveInteger(env.POLL_INTERVAL_MS, 30_000),
  };
}

export const CODER_UNAVAILABLE_COMMENT =
  'Para usar el Agente IA instala Codex CLI con tu cuenta de ChatGPT u OpenCode (gratis); ver docs/agente-ia.md';

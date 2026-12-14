import { access } from 'node:fs/promises';
import path from 'node:path';
import type { CoderExecutor, CoderResult, CoderSelection } from './contracts.js';
import type { WorkerConfig } from './config.js';
import { runProcess } from './process.js';

const CODEX_MODEL = 'gpt-6-luna';
const CODEX_LOGIN_TIMEOUT_MS = 30_000;
const CODER_TIMEOUT_MS = 30 * 60_000;

function coderEnvironment(): NodeJS.ProcessEnv {
  const secretNames = /(?:PASSWORD|SECRET|TOKEN|KEY|DATABASE_URL|BUGPILOT_API_URL)/i;
  return Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !secretNames.test(key)),
  );
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function commandResponds(command: string, args: string[], cwd: string): Promise<boolean> {
  try {
    const result = await runProcess(command, args, {
      cwd,
      env: coderEnvironment(),
      shell: process.platform === 'win32',
      timeoutMs: CODEX_LOGIN_TIMEOUT_MS,
      allowFailure: true,
    });
    return result.exitCode === 0;
  } catch {
    return false;
  }
}

export function createCoderExecutor(config: WorkerConfig): CoderExecutor {
  const codexAvailable = () => commandResponds('codex', ['login', 'status'], config.repoDir);
  const openCodeAvailable = async () => {
    if (path.isAbsolute(config.openCodeBin) || config.openCodeBin.includes(path.sep)) {
      return fileExists(config.openCodeBin);
    }
    return commandResponds(config.openCodeBin, ['--version'], config.repoDir);
  };

  const selection = (kind: CoderSelection['kind']): CoderSelection => ({
    kind,
    command:
      kind === 'codex'
        ? 'codex'
        : kind === 'opencode'
          ? config.openCodeBin
          : config.coderCommand,
    model: kind === 'codex' ? CODEX_MODEL : config.coderModel,
  });

  return {
    async resolve() {
      if (config.coderMode === 'custom') {
        return config.coderCommand ? selection('custom') : null;
      }
      if (config.coderMode === 'codex') {
        return (await codexAvailable()) ? selection('codex') : null;
      }
      if (config.coderMode === 'opencode') {
        return (await openCodeAvailable()) ? selection('opencode') : null;
      }
      if (await codexAvailable()) return selection('codex');
      if (await openCodeAvailable()) return selection('opencode');
      return null;
    },
    async run(selected, prompt, demoAppDir): Promise<CoderResult> {
      const options = {
        cwd: demoAppDir,
        env: coderEnvironment(),
        timeoutMs: CODER_TIMEOUT_MS,
      };
      let result;
      if (selected.kind === 'codex') {
        result = await runProcess(
          selected.command,
          ['exec', '-m', CODEX_MODEL, '--approve-for-me', '-'],
          { ...options, shell: process.platform === 'win32', input: prompt },
        );
      } else if (selected.kind === 'opencode') {
        result = await runProcess(
          selected.command,
          ['run', '--standalone', '-m', selected.model, prompt],
          options,
        );
      } else {
        result = await runProcess(selected.command, [], {
          ...options,
          shell: true,
          input: prompt,
        });
      }
      return { exitCode: result.exitCode, output: `${result.stdout}\n${result.stderr}`.trim() };
    },
  };
}

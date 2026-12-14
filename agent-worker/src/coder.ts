import { access } from 'node:fs/promises';
import path from 'node:path';
import type { CoderExecutor, CoderResult, CoderSelection } from './contracts.js';
import type { WorkerConfig } from './config.js';
import { runProcess } from './process.js';

const CODEX_MODEL = 'gpt-6-luna';
const CODEX_LOGIN_TIMEOUT_MS = 30_000;
const CODER_TIMEOUT_MS = 30 * 60_000;

export function coderEnvironment(
  source: NodeJS.ProcessEnv = process.env,
  repositoryDirs: string[] = [],
): NodeJS.ProcessEnv {
  const secretNames = /^(?:AGENT_|BUGPILOT_|GITHUB_)|(?:PASSWORD|SECRET|TOKEN|KEY|AUTH|DATABASE_URL)/i;
  const resolvedRepoDirs = repositoryDirs.map((directory) => path.resolve(directory));
  const isInsideRepository = (value: string) => {
    if (!path.isAbsolute(value)) return false;
    const resolvedValue = path.resolve(value);
    return resolvedRepoDirs.some((repoDir) => {
      const relative = path.relative(repoDir, resolvedValue);
      return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
    });
  };
  const containsRepositoryPath = (value: string) => {
    const normalizedValue = value.replaceAll('\\', '/').toLowerCase();
    return resolvedRepoDirs.some((repoDir) =>
      normalizedValue.includes(repoDir.replaceAll('\\', '/').toLowerCase()),
    );
  };

  return Object.fromEntries(
    Object.entries(source).flatMap(([key, value]) => {
      if (secretNames.test(key) || value === undefined) return [];
      if (key.toLowerCase() === 'path') {
        const safePath = value.split(path.delimiter).filter((entry) => !isInsideRepository(entry));
        return [[key, safePath.join(path.delimiter)]];
      }
      if (containsRepositoryPath(value)) return [];
      return [[key, value]];
    }),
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
      env: coderEnvironment(process.env, [cwd]),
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
        env: coderEnvironment(process.env, [config.repoDir, demoAppDir]),
        timeoutMs: CODER_TIMEOUT_MS,
      };
      let result;
      if (selected.kind === 'codex') {
        result = await runProcess(
          selected.command,
          [
            'exec',
            '-m',
            CODEX_MODEL,
            '--approve-for-me',
            '-c',
            `model_reasoning_effort=${config.coderEffort}`,
            '-',
          ],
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

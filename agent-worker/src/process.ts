import { spawn } from 'node:child_process';

export interface ProcessOptions {
  cwd: string;
  env?: NodeJS.ProcessEnv;
  input?: string;
  shell?: boolean;
  timeoutMs?: number;
  allowFailure?: boolean;
}

export interface ProcessResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const OUTPUT_LIMIT = 1_000_000;

export function runProcess(
  command: string,
  args: string[],
  options: ProcessOptions,
): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env ?? process.env,
      shell: options.shell ?? false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const append = (current: string, chunk: Buffer) =>
      (current + chunk.toString('utf8')).slice(-OUTPUT_LIMIT);

    const timeout = options.timeoutMs
      ? setTimeout(() => {
          child.kill();
          finish(new Error(`El comando excedió ${options.timeoutMs} ms`));
        }, options.timeoutMs)
      : undefined;

    const finish = (error?: Error, code = 1) => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      if (error) {
        reject(error);
        return;
      }
      const result = { exitCode: code, stdout, stderr };
      if (code !== 0 && !options.allowFailure) {
        reject(new Error(`${command} terminó con código ${code}: ${stderr || stdout}`));
        return;
      }
      resolve(result);
    };

    child.stdout.on('data', (chunk: Buffer) => {
      stdout = append(stdout, chunk);
    });
    child.stderr.on('data', (chunk: Buffer) => {
      stderr = append(stderr, chunk);
    });
    child.on('error', (error) => finish(error));
    child.on('close', (code) => finish(undefined, code ?? 1));
    if (options.input === undefined) child.stdin.end();
    else child.stdin.end(options.input);
  });
}

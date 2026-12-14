import { access, lstat, mkdtemp, readdir, realpath, rmdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { TaskWorkspace, WorkspaceFactory } from './contracts.js';
import type { WorkerConfig } from './config.js';
import { runProcess } from './process.js';

const COMMAND_TIMEOUT_MS = 20 * 60_000;

function parseNames(output: string): string[] {
  return output.split('\0').filter(Boolean);
}

export function assertPathsWithinDemoApp(files: string[]): void {
  const escaped = files.find((file) => {
    const normalized = file.replaceAll('\\', '/');
    return (
      normalized.startsWith('/') ||
      /^[a-zA-Z]:/.test(normalized) ||
      /[\u0000-\u001f\u007f]/.test(normalized) ||
      normalized.split('/').some((part) => part === '..') ||
      !(normalized === 'demo-app' || normalized.startsWith('demo-app/'))
    );
  });
  if (escaped) throw new Error(`El ejecutor modificó una ruta fuera de demo-app/: ${escaped}`);
}

export function createGitWorkspaceFactory(config: WorkerConfig): WorkspaceFactory {
  const gitCommand = process.platform === 'win32' ? 'git.exe' : 'git';
  const git = async (args: string[], cwd = config.repoDir, allowFailure = false) =>
    runProcess(gitCommand, args, { cwd, timeoutMs: COMMAND_TIMEOUT_MS, allowFailure });

  return {
    async create(bugId) {
      const branch = `fix/bug-${bugId}-agente-ia`;
      const existingBranch = await git(['branch', '--list', branch]);
      if (existingBranch.stdout.trim()) {
        throw new Error(`La rama local ${branch} ya existe; no se reutiliza una rama anterior`);
      }
      const currentBranch = (await git(['branch', '--show-current'])).stdout.trim();
      const base = currentBranch || (await git(['rev-parse', 'HEAD'])).stdout.trim();
      const tempBase = await mkdtemp(path.join(os.tmpdir(), 'bugpilot-agent-worker-'));
      await rmdir(tempBase);
      const worktreePath = tempBase;
      const demoAppDir = path.join(worktreePath, 'demo-app');
      try {
        await git(['worktree', 'add', '--no-checkout', '-b', branch, worktreePath, base]);
        await git(['sparse-checkout', 'set', '--no-cone', '/demo-app/**'], worktreePath);
        await git(['checkout', '--force', 'HEAD'], worktreePath);
      } catch (error) {
        await git(['worktree', 'remove', '--force', worktreePath], config.repoDir, true);
        await git(['branch', '-D', branch], config.repoDir, true);
        await rmdir(worktreePath).catch(() => undefined);
        throw error;
      }

      const assertDemoAppTree = async () => {
        const demoRoot = await realpath(demoAppDir);
        const pendingDirectories = [demoAppDir];
        while (pendingDirectories.length) {
          const directory = pendingDirectories.pop();
          if (!directory) continue;
          const entries = await readdir(directory, { withFileTypes: true });
          for (const entry of entries) {
            const absolutePath = path.join(directory, entry.name);
            const info = await lstat(absolutePath);
            if (info.isSymbolicLink()) {
              const target = await realpath(absolutePath);
              if (target !== demoRoot && !target.startsWith(`${demoRoot}${path.sep}`)) {
                throw new Error(`Un enlace simbólico apunta fuera de demo-app/: ${path.relative(demoAppDir, absolutePath)}`);
              }
            } else if (info.isDirectory()) {
              pendingDirectories.push(absolutePath);
            }
          }
        }
      };

      const assertChangedFiles = async () => {
        const [diff, untracked] = await Promise.all([
          git(['diff', '--name-only', '-z', 'HEAD'], worktreePath),
          git(['ls-files', '--others', '--exclude-standard', '-z'], worktreePath),
        ]);
        const files = [...new Set([...parseNames(diff.stdout), ...parseNames(untracked.stdout)])];
        assertPathsWithinDemoApp(files);
        await assertDemoAppTree();
        for (const file of files) {
          const absolutePath = path.resolve(worktreePath, file);
          await lstat(absolutePath).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error;
          });
        }
        return files;
      };

      const workspace: TaskWorkspace = {
        branch,
        demoAppDir,
        changedFiles: assertChangedFiles,
        async runDemoAppTests() {
          const vitestPath = path.join(demoAppDir, 'node_modules', 'vitest');
          try {
            await access(vitestPath);
          } catch {
            await runProcess(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['ci'], {
              cwd: demoAppDir,
              shell: process.platform === 'win32',
              timeoutMs: COMMAND_TIMEOUT_MS,
            });
          }
          await assertDemoAppTree();
          const result = await runProcess(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['test'], {
            cwd: demoAppDir,
            shell: process.platform === 'win32',
            timeoutMs: COMMAND_TIMEOUT_MS,
          });
          return `${result.stdout}\n${result.stderr}`.trim();
        },
        async commit(message) {
          const files = await assertChangedFiles();
          if (files.length === 0) throw new Error('El ejecutor no dejó cambios para commitear');
          await git(['add', '--', 'demo-app'], worktreePath);
          const staged = await git(['diff', '--cached', '--name-only', '-z'], worktreePath);
          assertPathsWithinDemoApp(parseNames(staged.stdout));
          await git(['commit', '-m', message], worktreePath);
          return (await git(['rev-parse', 'HEAD'], worktreePath)).stdout.trim();
        },
        async openPullRequest(title, body) {
          await git(['push', '-u', 'origin', branch]);
          const result = await runProcess(process.platform === 'win32' ? 'gh.exe' : 'gh', ['pr', 'create', '--base', 'develop', '--head', branch, '--title', title, '--body', body], {
            cwd: config.repoDir,
            timeoutMs: COMMAND_TIMEOUT_MS,
          });
          return result.stdout.trim().split(/\r?\n/).at(-1) ?? result.stdout.trim();
        },
        async cleanup(deleteUncommittedBranch) {
          await git(['worktree', 'remove', '--force', worktreePath], config.repoDir, true);
          if (deleteUncommittedBranch) {
            await git(['branch', '-D', branch], config.repoDir, true);
          }
        },
      };
      return workspace;
    },
  };
}

export function makeAgentCommitMessage(bugId: number, title: string, tool: string): string {
  const safeTitle = title.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
  const safeTool = tool.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 100);
  return [
    `fix(demo-app): corrige bug #${bugId} [agent:agente-ia]`,
    '',
    `Implementa y prueba la corrección de «${safeTitle}» (RN-18..RN-20).`,
    '',
    'Refs: #33',
    'AI-Agent: agente-ia',
    `AI-Tool: ${safeTool}`,
    'Co-authored-by: Codex Agent <codex-agent@users.noreply.github.com>',
  ].join('\n');
}

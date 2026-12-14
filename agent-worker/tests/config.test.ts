import { describe, expect, it } from 'vitest';
import { readConfig } from '../src/config.js';
import path from 'node:path';
import { coderEnvironment } from '../src/coder.js';

const baseEnv = {
  BUGPILOT_API_URL: 'http://localhost:3100/api/',
  AGENT_EMAIL: 'agente-ia@bugpilot.dev',
  AGENT_PASSWORD: 'Agent123!',
};

describe('readConfig', () => {
  it('uses automatic coder selection and documented defaults', () => {
    const config = readConfig({ ...baseEnv, LOCALAPPDATA: 'C:\\Users\\demo\\AppData\\Local' });

    expect(config.apiUrl).toBe('http://localhost:3100/api');
    expect(config.coderMode).toBe('auto');
    expect(config.coderEffort).toBe('low');
    expect(config.coderModel).toBe('opencode/deepseek-v4.1-flash-free');
    expect(config.openPr).toBe(false);
    expect(config.pollIntervalMs).toBe(30_000);
    expect(config.openCodeBin).toContain('ai.opencode.desktop');
  });

  it('accepts a configured Codex reasoning effort', () => {
    const config = readConfig({ ...baseEnv, AGENT_CODER_EFFORT: 'medium' });

    expect(config.coderEffort).toBe('medium');
  });

  it('rejects invalid polling and PR values', () => {
    expect(() => readConfig({ ...baseEnv, POLL_INTERVAL_MS: '0' })).toThrow('POLL_INTERVAL_MS');
    expect(() => readConfig({ ...baseEnv, AGENT_OPEN_PR: 'yes' })).toThrow('AGENT_OPEN_PR');
    expect(() => readConfig({ ...baseEnv, AGENT_CODER_EFFORT: 'fast' })).toThrow(
      'AGENT_CODER_EFFORT debe ser minimal, low, medium, high o xhigh',
    );
  });
});

describe('coderEnvironment', () => {
  it('quita secretos, variables del agente y rutas del repositorio', () => {
    const repositoryDir = path.resolve('workspace');
    const externalToolDir = path.resolve('tools');
    const env = coderEnvironment(
      {
        AGENT_PASSWORD: 'secret-agent-password',
        AGENT_REPO_DIR: repositoryDir,
        BUGPILOT_API_URL: 'https://bugpilot.test/api',
        BUGPILOT_TOKEN: 'secret-api-token',
        GITHUB_TOKEN: 'secret-github-token',
        GH_TOKEN: 'secret-cli-token',
        NPM_AUTH_TOKEN: 'secret-npm-token',
        PWD: path.join(repositoryDir, 'agent-worker'),
        OTHER_REPO_PATH: path.join(repositoryDir, 'backend'),
        PATH: [path.join(repositoryDir, 'node_modules', '.bin'), externalToolDir].join(path.delimiter),
        SAFE_SETTING: 'available',
      },
      [repositoryDir],
    );

    expect(env).not.toHaveProperty('AGENT_PASSWORD');
    expect(env).not.toHaveProperty('AGENT_REPO_DIR');
    expect(env).not.toHaveProperty('BUGPILOT_API_URL');
    expect(env).not.toHaveProperty('BUGPILOT_TOKEN');
    expect(env).not.toHaveProperty('GITHUB_TOKEN');
    expect(env).not.toHaveProperty('GH_TOKEN');
    expect(env).not.toHaveProperty('NPM_AUTH_TOKEN');
    expect(env).not.toHaveProperty('PWD');
    expect(env).not.toHaveProperty('OTHER_REPO_PATH');
    expect(env.PATH).toBe(externalToolDir);
    expect(env.SAFE_SETTING).toBe('available');
  });
});

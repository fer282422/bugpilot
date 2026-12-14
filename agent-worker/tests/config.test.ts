import { describe, expect, it } from 'vitest';
import { readConfig } from '../src/config.js';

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
    expect(config.coderModel).toBe('opencode/deepseek-v4.1-flash-free');
    expect(config.openPr).toBe(false);
    expect(config.pollIntervalMs).toBe(30_000);
    expect(config.openCodeBin).toContain('ai.opencode.desktop');
  });

  it('rejects invalid polling and PR values', () => {
    expect(() => readConfig({ ...baseEnv, POLL_INTERVAL_MS: '0' })).toThrow('POLL_INTERVAL_MS');
    expect(() => readConfig({ ...baseEnv, AGENT_OPEN_PR: 'yes' })).toThrow('AGENT_OPEN_PR');
  });
});

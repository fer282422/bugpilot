import { describe, expect, it, vi } from 'vitest';

const { runProcessMock } = vi.hoisted(() => ({ runProcessMock: vi.fn() }));

vi.mock('../src/process.js', () => ({ runProcess: runProcessMock }));

import { createCoderExecutor } from '../src/coder.js';
import { readConfig } from '../src/config.js';

describe('createCoderExecutor', () => {
  it('passes the configured reasoning effort to Codex before stdin marker', async () => {
    runProcessMock.mockResolvedValue({ exitCode: 0, stdout: 'done', stderr: '' });
    const config = readConfig({
      BUGPILOT_API_URL: 'http://localhost:3100/api',
      AGENT_EMAIL: 'agente-ia@bugpilot.dev',
      AGENT_PASSWORD: 'Agent123!',
      AGENT_CODER_EFFORT: 'high',
    });
    const executor = createCoderExecutor(config);

    await executor.run({ kind: 'codex', command: 'codex', model: 'gpt-6-luna' }, 'fix the bug', 'demo-app');

    expect(runProcessMock).toHaveBeenCalledWith(
      'codex',
      ['exec', '-m', 'gpt-6-luna', '--approve-for-me', '-c', 'model_reasoning_effort=high', '-'],
      expect.objectContaining({ input: 'fix the bug' }),
    );
  });
});

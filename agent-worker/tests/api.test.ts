import { describe, expect, it, vi } from 'vitest';
import { createBugPilotClient } from '../src/api.js';

describe('BugPilot API client', () => {
  it('sends the worker header at login and uses the returned token', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      if (String(input).endsWith('/auth/login')) {
        expect(new Headers(init?.headers).get('X-BugPilot-Client')).toBe('agent-worker');
        return Response.json({
          token: 'agent-token',
          user: { id: 42, name: 'Agente IA', email: 'agente-ia@bugpilot.dev', role: 'DEVELOPER', isAgent: true },
        });
      }
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer agent-token');
      return Response.json({ data: [], total: 0 });
    });
    const client = createBugPilotClient({
      baseUrl: 'http://bugpilot.test/api/',
      email: 'agente-ia@bugpilot.dev',
      password: 'Agent123!',
      fetchImpl: fetchMock,
    });

    const user = await client.login();
    expect(user.isAgent).toBe(true);
    await client.listOpenAssignedBugs(user.id);
    expect(String(fetchMock.mock.calls[1][0])).toBe(
      'http://bugpilot.test/api/bugs?status=ABIERTO&assigneeId=42&page=1&pageSize=100',
    );
  });

  it('rejects credentials that do not belong to the agent account', async () => {
    const client = createBugPilotClient({
      baseUrl: 'http://bugpilot.test/api',
      email: 'developer@bugpilot.dev',
      password: 'secret',
      fetchImpl: async () =>
        Response.json({ token: 'token', user: { id: 2, name: 'Dev', email: 'developer@bugpilot.dev', role: 'DEVELOPER', isAgent: false } }),
    });

    await expect(client.login()).rejects.toThrow('no pertenecen al usuario Agente IA');
  });
});

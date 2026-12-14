import type { AgentUser, AssignedBug, BugPilotClient } from './contracts.js';

interface ApiOptions {
  baseUrl: string;
  email: string;
  password: string;
  fetchImpl?: typeof fetch;
}

interface LoginResponse {
  token: string;
  user: AgentUser;
}

interface BugListResponse {
  data: AssignedBug[];
  total: number;
}

export function createBugPilotClient(options: ApiOptions): BugPilotClient {
  const fetchImpl = options.fetchImpl ?? fetch;
  let token = '';

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (init.body !== undefined) headers.set('Content-Type', 'application/json');
    const response = await fetchImpl(`${options.baseUrl.replace(/\/+$/, '')}${path}`, {
      ...init,
      headers,
    });
    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      payload = undefined;
    }
    if (!response.ok) {
      const error = (payload as { error?: { message?: string } } | undefined)?.error;
      throw new Error(error?.message || `BugPilot respondió HTTP ${response.status}`);
    }
    return payload as T;
  }

  return {
    async login() {
      const response = await request<LoginResponse>('/auth/login', {
        method: 'POST',
        headers: { 'X-BugPilot-Client': 'agent-worker' },
        body: JSON.stringify({ email: options.email, password: options.password }),
      });
      token = response.token;
      if (!response.user.isAgent || response.user.role !== 'DEVELOPER') {
        token = '';
        throw new Error('Las credenciales no pertenecen al usuario Agente IA del seed');
      }
      return response.user;
    },
    async listOpenAssignedBugs(agentId) {
      const pageSize = 100;
      const first = await request<BugListResponse>(
        `/bugs?status=ABIERTO&assigneeId=${agentId}&page=1&pageSize=${pageSize}`,
      );
      const pages = Math.ceil(first.total / pageSize);
      const results = [...first.data];
      for (let page = 2; page <= pages; page += 1) {
        const next = await request<BugListResponse>(
          `/bugs?status=ABIERTO&assigneeId=${agentId}&page=${page}&pageSize=${pageSize}`,
        );
        results.push(...next.data);
      }
      return results;
    },
    async changeStatus(bugId, status) {
      await request(`/bugs/${bugId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
    },
    async addComment(bugId, body) {
      await request(`/bugs/${bugId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
    },
  };
}

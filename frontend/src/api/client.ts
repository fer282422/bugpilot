import type {
  ApiErrorBody,
  BugDetail,
  BugListParams,
  Comment,
  CreateBugInput,
  CreateUserInput,
  DashboardSummary,
  HistoryEntry,
  LoginInput,
  LoginResponse,
  PaginatedBugs,
  UpdateBugInput,
  UpdateUserInput,
  User,
} from './types';

export const TOKEN_KEY = 'bugpilot.token';
const API_BASE = '/api';

const FALLBACKS: Record<number, string> = {
  400: 'La solicitud no es válida.',
  401: 'Tu sesión expiró. Inicia sesión de nuevo.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  409: 'La acción no es válida para el estado actual del bug.',
};

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorBody['error']['details'];

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiErrorBody['error']['details'],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

function fallbackMessage(status: number, path: string): string {
  if (status === 0)
    return 'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
  if (status >= 500) return 'Ocurrió un error inesperado. Inténtalo más tarde.';
  if (status === 401 && path === '/auth/login') return 'Correo o contraseña incorrectos.';
  return FALLBACKS[status] ?? 'Ocurrió un error inesperado. Inténtalo más tarde.';
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', fallbackMessage(0, path));
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const body = payload as Partial<ApiErrorBody> | undefined;
    const apiError = body?.error;
    const message =
      typeof apiError?.message === 'string' && apiError.message.trim()
        ? apiError.message
        : fallbackMessage(response.status, path);
    if (response.status === 401 && path !== '/auth/login') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem('bugpilot.user');
      window.dispatchEvent(new CustomEvent('bugpilot:unauthorized'));
    }
    throw new ApiError(response.status, apiError?.code ?? 'HTTP_ERROR', message, apiError?.details);
  }

  return payload as T;
}

export const api = {
  request,
  login: (input: LoginInput) =>
    request<LoginResponse>('/auth/login', { method: 'POST', body: input }),
  me: () => request<User>('/auth/me'),
  listUsers: (active?: boolean) => {
    const query = active === undefined ? '' : `?active=${active}`;
    return request<User[]>(`/users${query}`);
  },
  createUser: (input: CreateUserInput) => request<User>('/users', { method: 'POST', body: input }),
  updateUser: (id: number, input: UpdateUserInput) =>
    request<User>(`/users/${id}`, { method: 'PATCH', body: input }),
  listBugs: (params: BugListParams = {}) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') query.set(key, String(value));
    }
    return request<PaginatedBugs>(`/bugs${query.size ? `?${query.toString()}` : ''}`);
  },
  createBug: (input: CreateBugInput) =>
    request<BugDetail>('/bugs', { method: 'POST', body: input }),
  getBug: (id: number) => request<BugDetail>(`/bugs/${id}`),
  updateBug: (id: number, input: UpdateBugInput) =>
    request<BugDetail>(`/bugs/${id}`, { method: 'PATCH', body: input }),
  assignBug: (id: number, assigneeId: number | null) =>
    request<BugDetail>(`/bugs/${id}/assign`, { method: 'PATCH', body: { assigneeId } }),
  changeBugStatus: (id: number, status: string, comment?: string) =>
    request<BugDetail>(`/bugs/${id}/status`, {
      method: 'PATCH',
      body: comment === undefined ? { status } : { status, comment },
    }),
  listComments: (id: number) => request<Comment[]>(`/bugs/${id}/comments`),
  createComment: (id: number, body: string) =>
    request<Comment>(`/bugs/${id}/comments`, { method: 'POST', body: { body } }),
  listHistory: (id: number) => request<HistoryEntry[]>(`/bugs/${id}/history`),
  dashboard: () => request<DashboardSummary>('/dashboard/summary'),
};

export function getFieldErrors(details: ApiError['details']): Record<string, string> {
  if (!Array.isArray(details)) return {};
  return Object.fromEntries(details.map((item) => [item.path, item.message]));
}

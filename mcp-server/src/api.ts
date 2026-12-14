import { z } from 'zod';

const loginResponse = z.object({ token: z.string().min(1) });
const apiErrorResponse = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});

export class ApiError extends Error {
  constructor(readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

export interface ApiConfig {
  baseUrl: string;
  email?: string;
  password?: string;
}

export function readApiConfig(env: NodeJS.ProcessEnv): ApiConfig {
  const baseUrl = env.BUGPILOT_API_URL?.trim() || 'http://localhost:3100/api';
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw new ApiError('CONFIG_ERROR', 'BUGPILOT_API_URL debe ser una URL HTTPS válida (HTTP solo se permite para localhost).');
  }
  const isLoopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsedUrl.hostname);
  if (parsedUrl.protocol !== 'https:' && !(parsedUrl.protocol === 'http:' && isLoopback)) {
    throw new ApiError('CONFIG_ERROR', 'BUGPILOT_API_URL debe usar HTTPS; HTTP solo se permite para localhost, 127.0.0.1 o [::1].');
  }

  return {
    baseUrl,
    email: env.BUGPILOT_EMAIL?.trim(),
    password: env.BUGPILOT_PASSWORD,
  };
}

export class BugPilotApi {
  private token?: string;
  private pendingLogin?: Promise<string>;
  private readonly baseUrl: string;

  constructor(private readonly config: ApiConfig, private readonly fetchApi: typeof fetch = fetch) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, '');
  }

  async request(path: string, options: { method?: 'GET' | 'POST'; body?: object } = {}): Promise<unknown> {
    const token = await this.getToken();
    let response = await this.send(path, options, token);
    if (response.status === 401) {
      // RN-13: un 401 de autenticación ocurre antes de que la API aplique la operación.
      if (this.token === token) this.token = undefined;
      const refreshedToken = await this.getToken();
      response = await this.send(path, options, refreshedToken);
      if (response.status === 401 && this.token === refreshedToken) this.token = undefined;
    }
    return this.readResponse(response);
  }

  private async getToken(): Promise<string> {
    if (this.token) return this.token;
    this.pendingLogin ??= this.login().finally(() => { this.pendingLogin = undefined; });
    return this.pendingLogin;
  }

  private async login(): Promise<string> {
    const { email, password } = this.config;
    if (!email || !password) {
      throw new ApiError('CONFIG_ERROR', 'Configura BUGPILOT_EMAIL y BUGPILOT_PASSWORD.');
    }
    const response = await this.send(
      '/auth/login',
      { method: 'POST', body: { email, password } },
      undefined,
      { 'X-BugPilot-Client': 'agent-worker' },
    );
    const login = loginResponse.safeParse(await this.readResponse(response));
    if (!login.success) {
      throw new ApiError('INVALID_API_RESPONSE', 'La API no devolvió un token de sesión válido.');
    }
    this.token = login.data.token;
    return this.token;
  }

  private async send(
    path: string,
    { method = 'GET', body }: { method?: 'GET' | 'POST'; body?: object },
    token?: string,
    extraHeaders?: Record<string, string>,
  ): Promise<Response> {
    const headers = new Headers({ Accept: 'application/json' });
    for (const [name, value] of Object.entries(extraHeaders ?? {})) headers.set(name, value);
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (body) headers.set('Content-Type', 'application/json');

    try {
      return await this.fetchApi(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body && JSON.stringify(body),
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ApiError('API_UNAVAILABLE', 'No se pudo conectar con la API de BugPilot.');
    }
  }

  private async readResponse(response: Response): Promise<unknown> {
    const data: unknown = await response.json().catch(() => undefined);
    // RN-14: conservar el código, mensaje y detalles que devuelve la API.
    if (!response.ok) {
      const parsed = apiErrorResponse.safeParse(data);
      if (parsed.success) {
        const { code, message, details } = parsed.data.error;
        throw new ApiError(code, message, details);
      }
      throw new ApiError('API_ERROR', `La API de BugPilot devolvió HTTP ${response.status}.`);
    }
    if (data === undefined) {
      throw new ApiError('INVALID_API_RESPONSE', 'La API de BugPilot no devolvió JSON válido.');
    }
    return data;
  }
}

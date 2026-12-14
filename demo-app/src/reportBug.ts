import type { RequestHandler } from 'express';

const priorities = ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] as const;
type BugPriority = (typeof priorities)[number];

const limits = {
  title: 120,
  description: 4000,
  steps: 5000,
  context: 500,
} as const;

type BugPilotConfig = {
  apiUrl: string;
  email: string;
  password: string;
};

type BugPilotBug = {
  id: number;
  title: string;
};

const reportLimit = 5;
const reportWindowMs = 60_000;
const reportsByIp = new Map<string, { startedAt: number; count: number }>();

function consumeReportSlot(ip: string, now = Date.now()): boolean {
  for (const [address, bucket] of reportsByIp) {
    if (now - bucket.startedAt >= reportWindowMs) reportsByIp.delete(address);
  }

  const bucket = reportsByIp.get(ip);
  if (!bucket || now - bucket.startedAt >= reportWindowMs) {
    reportsByIp.set(ip, { startedAt: now, count: 1 });
    return true;
  }
  if (bucket.count >= reportLimit) return false;
  bucket.count += 1;
  return true;
}

export function resetReportBugRateLimit(): void {
  reportsByIp.clear();
}

function readConfig(): BugPilotConfig | null {
  const apiUrl = process.env.BUGPILOT_API_URL?.trim().replace(/\/+$/, '');
  const email = process.env.REPORTER_EMAIL?.trim();
  const password = process.env.REPORTER_PASSWORD;
  if (!apiUrl || !email || !password) return null;
  return { apiUrl, email, password };
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function buildDescription(description: string, pageUrl: string, browser: string): string {
  return [
    description,
    '',
    '---',
    'Contexto de la demo (RapiEntrega Mini):',
    `- Página: ${pageUrl}`,
    `- Navegador: ${browser}`,
  ].join('\n');
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    return null;
  }
}

function bugPilotMessage(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const error = (body as { error?: unknown }).error;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && typeof (error as { message?: unknown }).message === 'string') {
    return (error as { message: string }).message;
  }
  return null;
}

async function loginToBugPilot(config: BugPilotConfig): Promise<string> {
  const response = await fetch(`${config.apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: config.email, password: config.password }),
    signal: AbortSignal.timeout(8000),
  });
  const body = await readJson(response);
  if (!response.ok) {
    const reason = bugPilotMessage(body) ?? `HTTP ${response.status}`;
    throw new Error(`BugPilot rechazó la cuenta de servicio: ${reason}`);
  }
  const token = (body as { token?: unknown } | null)?.token;
  if (typeof token !== 'string' || token.length === 0) {
    throw new Error('BugPilot no devolvió un token para la cuenta de servicio');
  }
  return token;
}

async function createBug(
  config: BugPilotConfig,
  token: string,
  payload: { title: string; description: string; stepsToReproduce: string; priority: BugPriority },
): Promise<BugPilotBug> {
  const response = await fetch(`${config.apiUrl}/bugs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  const body = await readJson(response);
  if (!response.ok) {
    const reason = bugPilotMessage(body) ?? `HTTP ${response.status}`;
    throw new Error(`BugPilot no pudo crear el bug: ${reason}`);
  }
  const bug = body as Partial<BugPilotBug> | null;
  if (!bug || typeof bug.id !== 'number' || typeof bug.title !== 'string') {
    throw new Error('BugPilot devolvió una respuesta inesperada al crear el bug');
  }
  return { id: bug.id, title: bug.title };
}

export const reportBugController: RequestHandler = async (req, res) => {
  if (!consumeReportSlot(req.ip || req.socket.remoteAddress || 'unknown')) {
    res.status(429).json({
      error: {
        code: 'RATE_LIMITED',
        message: 'Se permiten hasta 5 reportes por minuto desde esta IP.',
      },
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const title = text(body.title);
  const description = text(body.description);
  const stepsToReproduce = text(body.stepsToReproduce);
  const priority = text(body.priority) as BugPriority;
  const pageUrl = (text(body.pageUrl) || req.get('referer') || 'desconocida').slice(0, limits.context);
  const browser = (text(body.browser) || req.get('user-agent') || 'desconocido').slice(0, limits.context);

  if (title.length < 5 || title.length > limits.title) {
    res.status(400).json({ error: `El título debe tener entre 5 y ${limits.title} caracteres` });
    return;
  }
  if (description.length < 10 || description.length > limits.description) {
    res.status(400).json({ error: `La descripción debe tener entre 10 y ${limits.description} caracteres` });
    return;
  }
  if (stepsToReproduce.length > limits.steps) {
    res.status(400).json({ error: `Los pasos no pueden superar ${limits.steps} caracteres` });
    return;
  }
  if (!priorities.includes(priority)) {
    res.status(400).json({ error: `La prioridad debe ser una de: ${priorities.join(', ')}` });
    return;
  }

  const config = readConfig();
  if (!config) {
    res.status(503).json({
      error:
        'El reporte de bugs no está configurado. Define BUGPILOT_API_URL, REPORTER_EMAIL y REPORTER_PASSWORD.',
    });
    return;
  }

  const fullDescription = buildDescription(description, pageUrl, browser);
  if (fullDescription.length > 5000) {
    res.status(400).json({
      error: 'La descripción con la URL y el navegador supera los 5000 caracteres permitidos.',
    });
    return;
  }

  try {
    const token = await loginToBugPilot(config);
    const bug = await createBug(config, token, {
      title,
      description: fullDescription,
      stepsToReproduce,
      priority,
    });
    res.status(201).json({ bug: { id: bug.id, title: bug.title } });
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'TimeoutError'
        ? 'BugPilot no respondió a tiempo. Verifica que el backend esté disponible e inténtalo de nuevo.'
        : error instanceof Error
          ? error.message
          : 'No fue posible contactar a BugPilot. Verifica que el backend esté disponible.';
    res.status(502).json({ error: `No pudimos crear el bug en BugPilot. ${message}` });
  }
};

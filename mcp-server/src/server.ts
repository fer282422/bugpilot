import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { ApiError, BugPilotApi } from './api.js';

// Catálogos públicos de la API (RN-05).
const bugStatus = z.enum(['ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO']);
const bugPriority = z.enum(['BAJA', 'MEDIA', 'ALTA', 'CRITICA']);
const positiveInteger = z.number().int().positive();

async function toolResult(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    const data = await action();
    return { content: [{ type: 'text', text: JSON.stringify(data) }] };
  } catch (error) {
    const failure = error instanceof ApiError
      ? { code: error.code, message: error.message, details: error.details }
      : { code: 'INTERNAL_ERROR', message: 'No se pudo completar la operación en BugPilot.' };
    return { isError: true, content: [{ type: 'text', text: JSON.stringify({ error: failure }) }] };
  }
}

export function readAllowedTools(value: string | undefined): ReadonlySet<string> | undefined {
  if (value === undefined) return undefined;
  return new Set(value.split(',').map((name) => name.trim()).filter(Boolean));
}

export function createServer(api: BugPilotApi, allowedTools?: ReadonlySet<string>): McpServer {
  const server = new McpServer({ name: 'bugpilot', version: '0.1.0' });
  const isEnabled = (name: string) => !allowedTools || allowedTools.has(name);

  if (isEnabled('list_bugs')) server.registerTool('list_bugs', {
    description: 'Lista bugs con paginación. Combina filtros por estado, prioridad, ID del asignado y texto en el título o la descripción. Devuelve data, page, pageSize y total.',
    inputSchema: z.object({
      status: bugStatus.optional(),
      priority: bugPriority.optional(),
      assigneeId: positiveInteger.optional(),
      q: z.string().trim().min(1).max(100).optional(),
      page: positiveInteger.optional(),
    }).strict(),
    annotations: { readOnlyHint: true },
  }, (filters) => toolResult(() => {
    const query = new URLSearchParams();
    for (const [name, value] of Object.entries(filters)) {
      if (value !== undefined) query.set(name, String(value));
    }
    const search = query.toString();
    return api.request(search ? `/bugs?${search}` : '/bugs');
  }));

  if (isEnabled('get_bug')) server.registerTool('get_bug', {
    description: 'Consulta un bug por ID, con su descripción, pasos de reproducción, comentarios e historial de cambios.',
    inputSchema: z.object({ id: positiveInteger }).strict(),
    annotations: { readOnlyHint: true },
  }, ({ id }) => toolResult(async () => {
    const path = `/bugs/${id}`;
    const bug = z.record(z.unknown()).safeParse(await api.request(path));
    if (!bug.success) {
      throw new ApiError('INVALID_API_RESPONSE', 'La API no devolvió un detalle de bug válido.');
    }
    const [comments, history] = await Promise.all([
      api.request(`${path}/comments`),
      api.request(`${path}/history`),
    ]);
    return { ...bug.data, comments, history };
  }));

  if (isEnabled('create_bug')) server.registerTool('create_bug', {
    description: 'Registra un bug nuevo con título, descripción, prioridad y pasos opcionales. La API lo crea abierto y sin asignar.',
    inputSchema: z.object({
      title: z.string().trim().min(5).max(120),
      description: z.string().trim().min(10).max(5000),
      priority: bugPriority,
      stepsToReproduce: z.string().trim().max(5000).nullable().optional(),
    }).strict(),
  }, (body) => toolResult(() => api.request('/bugs', { method: 'POST', body })));

  if (isEnabled('add_comment')) server.registerTool('add_comment', {
    description: 'Agrega un comentario a un bug por ID con la cuenta autenticada. El bug debe estar abierto, en progreso o resuelto.',
    inputSchema: z.object({ bugId: positiveInteger, body: z.string().trim().min(1).max(2000) }).strict(),
  }, ({ bugId, body }) => toolResult(() => api.request(`/bugs/${bugId}/comments`, { method: 'POST', body: { body } })));

  if (isEnabled('get_stats')) server.registerTool('get_stats', {
    description: 'Consulta el resumen del dashboard con totales por estado y prioridad, bugs críticos activos, asignaciones propias y bugs recientes.',
    inputSchema: z.object({}).strict(),
    annotations: { readOnlyHint: true },
  }, () => toolResult(() => api.request('/dashboard/summary')));

  if (isEnabled('list_users')) server.registerTool('list_users', {
    description: 'Lista los usuarios de BugPilot con su ID, nombre, correo, rol e indicador de cuenta activa.',
    inputSchema: z.object({}).strict(),
    annotations: { readOnlyHint: true },
  }, () => toolResult(() => api.request('/users')));

  return server;
}

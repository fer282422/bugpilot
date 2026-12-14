# AGENTS.md — Reglas para todos los agentes de BugPilot

Este archivo lo lee automáticamente **Codex CLI**, y **Claude Code** lo importa desde `CLAUDE.md`. Aplica a cualquier agente que trabaje en este repositorio.

## Contexto
BugPilot es una aplicación web para registrar y dar seguimiento a bugs de software (MVP, sin despliegue en producción).
El plan completo está en `PLAN.md`. Las especificaciones aprobadas están en `docs/specs/` y **son la fuente de verdad**.
El humano es el **director del proyecto**: tú propones, él aprueba.

## Reglas generales
1. **Spec-first:** no implementes nada que no esté en `docs/specs/`. Si falta información o hay contradicción, detente y pregunta.
2. Trabaja **solo en la rama del issue** (`feature/<n>-...`, `fix/<n>-...`, `docs/<n>-...`, `test/<n>-...`). Nunca hagas commit en `main` ni `develop`.
3. Nunca hagas merge de PRs. Solo el humano mergea.
4. Todo cambio de código va acompañado de pruebas. Corre `npm test` (y `npm run lint`) antes de terminar y muestra el resultado.
5. Commits siguiendo `skills/commit-convention/SKILL.md` (tag `[agent:<rol>]` + trailers). Commits pequeños y atómicos.
6. Al terminar una tarea, agrega una entrada en `docs/specs/ai-log.md` siguiendo `skills/ai-log-entry/SKILL.md`.
7. No inventes dependencias: usa el stack de `PLAN.md` sección 2. Para dudas de librerías usa el MCP Context7.
8. Nunca subas secretos. Usa `.env` (ignorado por git) y mantén `.env.example` actualizado.

## Stack
- Backend: Node 22, Express 4, TypeScript, Prisma + SQLite, Zod, jsonwebtoken, bcryptjs, Vitest + Supertest.
- Frontend: React 18, Vite, TypeScript, React Router, Tailwind, Recharts, `lucide-react` (íconos) y `@fontsource/inter` (tipografía), Vitest + React Testing Library.
- E2E: Playwright. CI: GitHub Actions. MCP server: `@modelcontextprotocol/sdk`.

## Convenciones de código
- TypeScript `strict`. Nada de `any` sin justificación.
- Backend por módulos: `routes → controller → service → prisma`. **Las reglas de negocio viven en los services**, nunca en controllers ni en el front.
- Autorización siempre en el backend (middleware `requireRole` + validaciones en services).
- Errores con formato `{ "error": { "code", "message", "details?" } }` (RN-14).
- Cambios de bug que tocan historial se hacen en una transacción Prisma.
- Valores de estado/prioridad/rol en constantes compartidas (`ABIERTO`, `EN_PROGRESO`, `RESUELTO`, `CERRADO`; `BAJA`, `MEDIA`, `ALTA`, `CRITICA`; `ADMIN`, `DEVELOPER`).
- Nombres de código en inglés; textos de UI y documentación en español.

## Comandos
- Backend: `cd backend && npm run dev | npm test | npm run test:coverage | npm run lint | npx prisma migrate dev | npm run seed`
- Frontend: `cd frontend && npm run dev | npm test | npm run lint`
- E2E: `cd e2e && npm run test:e2e` (Playwright levanta su propio backend en 3100 y frontend en 5273)

## Roles disponibles
Definidos en `.claude/agents/`: `product-owner`, `architect`, `backend-dev`, `frontend-dev`, `qa-tester`, `code-reviewer`, `tech-writer`.
Si el humano te dice "actúa como <rol>", lee ese archivo y respeta sus límites.

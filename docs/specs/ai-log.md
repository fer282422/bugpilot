# AI Development Log — BugPilot

## Equipo
| Rol | Quién | Herramienta / modelo |
|---|---|---|
| Director del proyecto | Humano | — |
| Orquestador, PO, arquitecto, QA, reviewer, tech writer | Claude Code | Claude Opus 5.5 (Anthropic, nube) |
| Desarrollador backend / frontend | Codex CLI | gpt-6-luna, razonamiento xhigh (OpenAI, nube) |
| Code reviewer | OpenCode | GitHub Copilot (`github-copilot/auto`, plan estudiante) |

## Resumen
| Métrica | Valor |
|---|---|
| Agentes usados | 7 roles |
| Issues totales / cerrados | |
| PRs (agente / humano) | |
| Commits (agente / humano) | |
| Bugs detectados por agentes QA/review | |
| Tiempo estimado sin IA vs real | |

## Registro
| # | Fecha | Fase | Agente | Herramienta/Modelo | Tarea (prompt resumido) | Resultado | Intervención humana | Issue/PR |
|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-03 | Idea / Planificación | orquestador | Claude Code / Claude Opus 5.5 | Leer enunciado del proyecto y generar plan, roles de agentes y reglas | PLAN.md, AGENTS.md, 7 roles, 2 skills | Cambió de OpenCode a Claude Code + Codex; aprobó el plan | #1 |
| 2 | 2026-12-06 | Setup | orquestador | Claude Code / Claude Opus 5.5 | Inicializar repo, plantillas, CI, labels, milestones e issues | Repo público, 16 labels, 4 milestones, 21 issues. El script dañó acentos (PowerShell 5.1 sin BOM): se detectó y corrigió en 10 issues | PENDIENTE | #1, PR #22 |
| 3 | 2026-12-06 | Requerimientos | product-owner | Claude Code subagente / Claude Opus 5.5 | Generar outcome, reglas de negocio RN-01..14 ampliadas y criterios de aceptación | 3 specs, 74 escenarios AC, matriz de permisos, diagrama de estados | PENDIENTE | #2 |
| 4 | 2026-12-06 | Arquitectura | architect | Claude Code subagente / Claude Opus 5.5 | Generar arquitectura, modelo de datos, API y OpenAPI | 5 archivos, 7 ADRs, 16 endpoints, openapi.yaml parseado sin errores | PENDIENTE | #3, PR #23 |
| 5 | 2026-12-06 | UX/UI | frontend-dev | Claude Code subagente / Claude Opus 5.5 | Generar spec de pantallas, navegación y accesibilidad | ux-ui.md con 6 pantallas, wireframes y estados | PENDIENTE | #4, PR #24 |
| 6 | 2026-12-06 | Code review (specs) | orquestador | Claude Code / Claude Opus 5.5 | Revisar coherencia entre specs de los 3 agentes paralelos | Detectó 5 inconsistencias (códigos de error, sort, auto-desactivación); el PO alineó sus specs con api.md | PENDIENTE | #2 |
| 7 | 2026-12-06 | Decisión | director (humano) | — | Revisar 8 decisiones abiertas de las specs | Aprobó las 8; pidió que RN-10 registre también `stepsToReproduce`; fijó presupuesto: Claude solo para orquestar, Codex luna xhigh para el trabajo pesado, Copilot/OpenCode libres | Decisión humana | #2–#4 |
| 8 | 2026-12-06 | Desarrollo | backend-dev | Codex CLI / gpt-6-luna xhigh | Implementar issues #5–#12 según specs (en paralelo con el frontend, en worktrees separados) | 9 commits, 61 tests, 97 % cobertura, seed y Swagger | PENDIENTE | #5–#12, PR #26 |
| 9 | 2026-12-06 | Desarrollo | frontend-dev | Codex CLI / gpt-6-luna xhigh | Implementar issues #13–#17 contra el contrato de api.md | 5 commits, 14 tests, build OK | PENDIENTE | #13–#17, PR #27 |
| 10 | 2026-12-06 | Code review | code-reviewer | OpenCode / GitHub Copilot | Revisar backend contra reglas de negocio y seguridad | 0 bloqueantes, 6 sugerencias (paginación en memoria, lecturas fuera de transacción, secreto JWT de ejemplo, tests faltantes) | PENDIENTE | PR #26 |
| 11 | 2026-12-06 | Code review | code-reviewer | OpenCode / GitHub Copilot | Revisar frontend contra api.md y ux-ui.md | 0 bloqueantes; todas las llamadas coinciden con el contrato; 6 sugerencias (sesión ante errores de red, enlace de críticos, paginación, accesibilidad, tests) | PENDIENTE | PR #27 |
| 12 | 2026-12-06 | Mejoras | backend-dev / frontend-dev | Codex CLI / gpt-6-luna xhigh | Aplicar las 12 sugerencias del review | Backend 66 tests (97 %), frontend 23 tests; todo verificado por el orquestador | PENDIENTE | PR #26, #27 |
| 13 | 2026-12-06 | Testing (integración) | orquestador | Claude Code / Claude Opus 5.5 | Levantar backend + frontend y probar el flujo real | Detectó BD sin datos y que `npm run seed` fallaba con el servidor corriendo (EPERM de Prisma); corregido por Codex en #12 | PENDIENTE | PR #26 |
| 14 | 2026-12-14 | Desarrollo | frontend-dev | Codex CLI / gpt-6-luna | Restaurar el landmark banner con el usuario y revisar selectores E2E | Header con nombre y rol en móvil/escritorio; fixture admin alineado con el seed; E2E 4/4 en Chrome local; frontend lint, 29 pruebas y build OK | PENDIENTE | #18 |
| 15 | 2026-12-14 | Mejoras | backend-dev | Codex CLI (gpt-6-luna) | Corregir hallazgos del review de IA para issue #33 | agent-worker: 22 tests; demo-app: 14 OK y 3 skipped; MCP: 15; backend: 75; lint worker/demo/backend OK; CI para worker y tienda | PENDIENTE | #33 |

## Lecciones aprendidas
- (completar al final)

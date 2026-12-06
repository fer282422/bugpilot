# AI Development Log — BugPilot

## Equipo
| Rol | Quién | Herramienta / modelo |
|---|---|---|
| Director del proyecto | Humano | — |
| Orquestador, PO, arquitecto, QA, reviewer, tech writer | Claude Code | Claude Opus 5.5 (Anthropic, nube) |
| Desarrollador backend / frontend | Codex CLI | GPT (OpenAI, nube) |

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

## Lecciones aprendidas
- (completar al final)

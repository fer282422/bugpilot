# AI Development Log — BugPilot

## Equipo
| Rol | Quién / herramienta | Modelo o aporte |
|---|---|---|
| Director del proyecto | Humano | Aprueba el alcance y las especificaciones; revisa PRs y decide los merges según la autorización vigente. |
| Orquestador | Claude Code | Claude Opus 5.5; coordina issues, agentes, revisiones y calidad. |
| backend-dev, frontend-dev, qa-tester | Codex CLI | gpt-6-luna; implementación y pruebas. |
| Diseñador | gpt-6.1-terra | Revisión visual y propuestas de UX/UI. |
| code-reviewer | OpenCode + GitHub Copilot | Revisión independiente con el modelo github-copilot/auto. |
| Triage Bot | Agente dentro de BugPilot, vía MCP | Revisa bugs y comenta prioridad, duplicados y responsable sugeridos. |
| Agente IA | Worker asignable dentro de BugPilot | Codex CLI con sesión o OpenCode; modelo gratuito predeterminado opencode/deepseek-v4.1-flash-free. |
## Registro
| # | Fecha | Fase | Agente | Herramienta/Modelo | Tarea (prompt resumido) | Resultado | Intervención humana | Issue/PR |
|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-03 | Idea / Planificación | orquestador | Claude Code / Claude Opus 5.5 | Leer enunciado del proyecto y generar plan, roles de agentes y reglas | PLAN.md, AGENTS.md, 7 roles, 2 skills | Cambió de OpenCode a Claude Code + Codex; aprobó el plan | #1 |
| 2 | 2026-12-06 | Setup | orquestador | Claude Code / Claude Opus 5.5 | Inicializar repo, plantillas, CI, labels, milestones e issues | Repo público, 16 labels, 4 milestones, 21 issues. El script dañó acentos (PowerShell 5.1 sin BOM): se detectó y corrigió en 10 issues | BORRADOR — el director debe confirmar | #1, PR #22 |
| 3 | 2026-12-06 | Requerimientos | product-owner | Claude Code subagente / Claude Opus 5.5 | Generar outcome, reglas de negocio RN-01..14 ampliadas y criterios de aceptación | 3 specs, 74 escenarios AC, matriz de permisos, diagrama de estados | BORRADOR — el director debe confirmar | #2 |
| 4 | 2026-12-06 | Arquitectura | architect | Claude Code subagente / Claude Opus 5.5 | Generar arquitectura, modelo de datos, API y OpenAPI | 5 archivos, 7 ADRs, 16 endpoints, openapi.yaml parseado sin errores | BORRADOR — el director debe confirmar | #3, PR #23 |
| 5 | 2026-12-06 | UX/UI | frontend-dev | Claude Code subagente / Claude Opus 5.5 | Generar spec de pantallas, navegación y accesibilidad | ux-ui.md con 6 pantallas, wireframes y estados | BORRADOR — el director debe confirmar | #4, PR #24 |
| 6 | 2026-12-06 | Code review (specs) | orquestador | Claude Code / Claude Opus 5.5 | Revisar coherencia entre specs de los 3 agentes paralelos | Detectó 5 inconsistencias (códigos de error, sort, auto-desactivación); el PO alineó sus specs con api.md | BORRADOR — el director debe confirmar | #2 |
| 7 | 2026-12-06 | Decisión | director (humano) | — | Revisar 8 decisiones abiertas de las specs | Aprobó las 8; pidió que RN-10 registre también `stepsToReproduce`; fijó presupuesto: Claude solo para orquestar, Codex luna xhigh para el trabajo pesado, Copilot/OpenCode libres | Decisión humana | #2–#4 |
| 8 | 2026-12-06 | Desarrollo | backend-dev | Codex CLI / gpt-6-luna xhigh | Implementar issues #5–#12 según specs (en paralelo con el frontend, en worktrees separados) | 9 commits, 61 tests, 97 % cobertura, seed y Swagger | BORRADOR — el director debe confirmar | #5–#12, PR #26 |
| 9 | 2026-12-06 | Desarrollo | frontend-dev | Codex CLI / gpt-6-luna xhigh | Implementar issues #13–#17 contra el contrato de api.md | 5 commits, 14 tests, build OK | BORRADOR — el director debe confirmar | #13–#17, PR #27 |
| 10 | 2026-12-06 | Code review | code-reviewer | OpenCode / GitHub Copilot | Revisar backend contra reglas de negocio y seguridad | 0 bloqueantes, 6 sugerencias (paginación en memoria, lecturas fuera de transacción, secreto JWT de ejemplo, tests faltantes) | BORRADOR — el director debe confirmar | PR #26 |
| 11 | 2026-12-06 | Code review | code-reviewer | OpenCode / GitHub Copilot | Revisar frontend contra api.md y ux-ui.md | 0 bloqueantes; todas las llamadas coinciden con el contrato; 6 sugerencias (sesión ante errores de red, enlace de críticos, paginación, accesibilidad, tests) | BORRADOR — el director debe confirmar | PR #27 |
| 12 | 2026-12-06 | Mejoras | backend-dev / frontend-dev | Codex CLI / gpt-6-luna xhigh | Aplicar las 12 sugerencias del review | Backend 66 tests (97 %), frontend 23 tests; todo verificado por el orquestador | BORRADOR — el director debe confirmar | PR #26, #27 |
| 13 | 2026-12-06 | Testing (integración) | orquestador | Claude Code / Claude Opus 5.5 | Levantar backend + frontend y probar el flujo real | Detectó BD sin datos y que `npm run seed` fallaba con el servidor corriendo (EPERM de Prisma); corregido por Codex en #12 | BORRADOR — el director debe confirmar | PR #26 |

| 14 | 2026-12-08 | Testing | qa-tester | Codex CLI / gpt-6-luna | Implementar E2E y CI para issues #18–#19 | 4 escenarios Playwright en Chromium; workflow con lint, pruebas, cobertura backend, build frontend y E2E; PR #31 | BORRADOR — el director debe confirmar; el merge de PR #31 aparece en el historial local, que no identifica quién lo aprobó | #18, #19, PR #31 |
| 15 | 2026-12-08 | Desarrollo | backend-dev | Codex CLI / gpt-6-luna | Implementar MCP, Triage Bot y seed de demo para issue #20 | MCP server por stdio, herramientas limitadas, guía de triage y datos de muestra; PR #32 | BORRADOR — el director debe confirmar; el merge de PR #32 aparece en el historial local, que no identifica quién lo aprobó | #20, PR #32 |
| 16 | 2026-12-08 | UX/UI | diseñador | gpt-6.1-terra | Revisar la interfaz y proponer dirección visual | Revisión de UI y recomendaciones documentadas en docs/design/ui-review.md | BORRADOR — el director debe confirmar; el historial registra una aprobación de UI reflejada en un commit, pero no tiene un commit etiquetado [human] que permita atribuirla | #13–#17 |
| 17 | 2026-12-08 | Mejoras | frontend-dev | Codex CLI / gpt-6-luna | Aplicar rediseño y capturas aprobadas | Tokens de marca, navegación lateral, temas claro/oscuro, mejoras móviles y accesibilidad; PR #34 | BORRADOR — el director debe confirmar; el merge de PR #34 aparece en el historial local, que no identifica quién lo aprobó | #13–#17, PR #34 |
| 18 | 2026-12-14 | Desarrollo | backend-dev / frontend-dev | Codex CLI / gpt-6-luna | Integrar el Agente IA asignable y RapiEntrega Mini | Worker aislado, cuenta Agente IA, tienda demo con botón Reportar bug y guía de demostración en la rama feature/33-agente-ia | BORRADOR — el director debe confirmar; el historial de esta rama contiene cambios de agente, sin merge de PR #33 visible en el corte | #33 |
| 19 | 2026-12-14 | Code review | orquestador | Claude Code / Claude Opus 5.5 | Registrar autorización para integrar PRs después de CI | El director autorizó explícitamente al orquestador Claude Code a hacer los merges de PR #34 en adelante la noche del 14-dic-2026, después de CI verde | BORRADOR — el director debe confirmar que esta transcripción refleja el alcance de la autorización | PR #34 en adelante |
| 20 | 2026-12-14 | Mejoras | tech-writer | Codex CLI / gpt-6-luna | Completar documentación final del issue #21 | README, CHANGELOG v1.0.0, diagrama final y AI log; 75 pruebas backend (97,7% de cobertura) y 32 frontend; E2E bloqueado por puerto 3100 ocupado | BORRADOR — el director debe confirmar tras revisar la documentación | #21, PR pendiente |
| 21 | 2026-12-14 | Desarrollo | frontend-dev | Codex CLI / gpt-6-luna | Restaurar el landmark banner con el usuario y revisar selectores E2E | Header con nombre y rol en móvil/escritorio; fixture admin alineado con el seed; E2E 4/4 en Chrome local; frontend lint, 29 pruebas y build OK | PENDIENTE | #18 |
| 22 | 2026-12-14 | Mejoras | backend-dev | Codex CLI (gpt-6-luna) | Corregir hallazgos del review de IA para issue #33 | agent-worker: 22 tests; demo-app: 14 OK y 3 skipped; MCP: 15; backend: 75; lint worker/demo/backend OK; CI para worker y tienda | PENDIENTE | #33 |
| 23 | 2026-12-14 | Mejoras | frontend-dev | Codex CLI (gpt-6-luna) | Corregir contraste de la identidad y comentarios del Agente IA en modo oscuro | Variantes dark para tarjeta, ayuda y badge; lint OK; 32 tests frontend OK; build OK | PENDIENTE | #39 |
| 24 | 2026-12-14 | Desarrollo | backend-dev | Codex CLI (gpt-6-luna) | Fijar el esfuerzo de razonamiento de Codex para issue #40 | AGENT_CODER_EFFORT validado y aplicado a Codex; agent-worker: 24 tests y lint OK | PENDIENTE | #40 |
## Lecciones aprendidas
- Definir las reglas y el contrato antes de programar ayudó a detectar cinco inconsistencias entre specs y a fijar 74 escenarios de aceptación.
- La revisión independiente de backend y frontend dejó 12 sugerencias concretas que se aplicaron antes de integrar los cambios.
- Para repetir E2E localmente, hay que liberar los puertos 3100 y 5273, que el runner inicia por su cuenta.

## Métricas

Corte de la rama antes del commit de documentación del issue #21. Los conteos de commits se obtienen de los asuntos con git log --format='%s'; PRs se cuentan desde los merges visibles en git log --all.

| Métrica | Valor |
|---|---|
| Commits | 71 en la rama: 55 con etiqueta [agent:*], 0 con [human] y 16 sin esas etiquetas. |
| PRs | 12 commits de merge con texto Merge pull request en el historial local de todas las ramas; no incluye PRs abiertos sin merge visible; gh no está instalado y el listado remoto no fue accesible. |
| Pruebas automatizadas | 111 definidas: 75 backend, 32 frontend y 4 E2E. En esta revisión local con Node 26.13.1 pasaron las 107 backend/frontend; E2E no inició porque el puerto 3100 ya estaba ocupado. |
| Cobertura backend | 97,7% de líneas y statements (768/786); 92,88% branches; 100% functions. |
| Líneas aproximadas | Conteo aproximado de archivos de código y documentación considerados; se excluyen lockfiles y assets. Backend: 3.850; frontend: 5.318; demo-app: 2.388; agent-worker: 1.148; MCP server: 561; E2E: 232; docs: 3.122; raíz: 1.002. |
| Modelos y usos | Claude Opus 5.5: orquestación; gpt-6-luna vía Codex CLI: backend, frontend y QA; gpt-6.1-terra: revisión de diseño; GitHub Copilot vía OpenCode (github-copilot/auto): code review; Agente IA: Codex CLI con sesión o OpenCode (opencode/deepseek-v4.1-flash-free). |
| Incidentes | 8-dic: se alcanzó el límite de uso de Codex y se cambió a OpenCode. En la verificación local de esta rama, E2E no pudo iniciar por el puerto 3100 ocupado. |

### Intervención humana (BORRADOR — el director debe confirmar)

- El conteo de esta rama no muestra commits etiquetados [human]. Los 12 merges registrados prueban que hubo integraciones, pero no identifican por sí solos quién aprobó cada PR.
- El director indicó expresamente que autorizó a Claude Code a hacer los merges de PR #34 en adelante durante la noche del 14-dic-2026, tras CI verde. Confirmar que la nota de la fila 19 representa el alcance deseado.

# Outcome — BugPilot

> **Estado:** borrador del agente `product-owner` para aprobación del director del proyecto.
> **Issue:** #2 · **Milestone:** M1 Specs
> **Documentos relacionados:** [`business-rules.md`](business-rules.md) · [`acceptance-criteria.md`](acceptance-criteria.md) · `architecture.md` · `data-model.md` · `api.md` · `ux-ui.md`

---

## 1. Problema

Los equipos pequeños de desarrollo (por ejemplo, equipos de curso o startups de 2 a 10 personas) suelen registrar los bugs en chats, hojas de cálculo o notas sueltas. Esto provoca:

- **Pérdida de información:** no queda claro quién reportó el bug, cómo reproducirlo ni qué prioridad tiene.
- **Falta de responsables:** nadie sabe quién está trabajando cada bug, y los bugs se duplican o se olvidan.
- **Estados inconsistentes:** un bug se da por "arreglado" sin que nadie lo verifique, o se cierra sin explicar por qué.
- **Sin trazabilidad:** no hay registro de quién cambió qué y cuándo, por lo que es imposible auditar decisiones.
- **Sin visibilidad:** no hay una vista rápida de cuántos bugs críticos siguen abiertos ni de la carga de cada desarrollador.

Las herramientas profesionales (Jira, YouTrack, etc.) resuelven esto, pero son pesadas para un equipo pequeño y no sirven como objeto de estudio de un ciclo completo de desarrollo.

## 2. Solución propuesta

**BugPilot** es una aplicación web para **registrar, asignar y dar seguimiento a bugs de software** con un flujo de estados controlado, historial inmutable de cambios y un dashboard de resumen.

En una frase: *"Un gestor de bugs simple, con reglas claras de quién puede hacer qué, y con trazabilidad completa de cada cambio."*

El proyecto además sirve como caso de estudio del curso: se construye con un **equipo de agentes de IA** (Claude Code como orquestador + Codex como desarrollador) dirigido por un humano, dejando evidencia de cada fase del ciclo de vida.

## 3. Usuarios y roles

| Rol | Quién es | Qué necesita | Permisos clave (detalle en `business-rules.md` §3) |
|---|---|---|---|
| `ADMIN` | Líder técnico / QA lead / director del equipo | Controlar quién trabaja en qué, decidir el cierre de bugs, administrar el equipo | Crea y desactiva usuarios, cambia roles, asigna/reasigna bugs, cambia prioridad, cierra y reabre bugs, edita cualquier bug |
| `DEVELOPER` | Desarrollador del equipo | Reportar bugs, ver los que tiene asignados, avanzar su estado y comentar | Crea bugs, edita los bugs que reportó, cambia el estado de los bugs asignados a él (sin cerrarlos), comenta |

Usuarios no autenticados: solo pueden ver la pantalla de login y el endpoint de salud (`/api/health`).

**Agente IA asignable (M8):** una cuenta especial `DEVELOPER` con `isAgent = true`. El ADMIN puede asignarle bugs. Un worker separado procesa únicamente el código de `demo-app/`, revisa vulnerabilidades, implementa una corrección con pruebas en una rama y abre un PR. Deja el diagnóstico y el enlace al PR en comentarios; el historial registra asignación y cambios de estado. Un ADMIN revisa el PR y cierra el bug. El worker no hace merge ni cierra bugs.

Usuario externo **(extra, M7)**: un agente de IA que, a través del MCP server de BugPilot, consulta bugs y, según las herramientas permitidas, registra bugs o agrega comentarios usando el token de un usuario real (hereda sus permisos). El agente de triage usa `list_bugs`, `get_bug`, `add_comment`, `get_stats` y `list_users`, con `BUGPILOT_TOOLS` para no registrar `create_bug`; solo comenta sugerencias y la decisión final de prioridad, asignación y estado corresponde a una persona.

Usuario externo **(extra, M7)**: un agente de IA que, a través del MCP server de BugPilot, consulta bugs y, según las herramientas permitidas, registra bugs o agrega comentarios usando el token de un usuario real (hereda sus permisos). El agente de triage usa `list_bugs`, `get_bug`, `add_comment`, `get_stats` y `list_users`, con `BUGPILOT_TOOLS` para no registrar `create_bug`; solo comenta sugerencias y la decisión final de prioridad, asignación y estado corresponde a una persona.

## 4. Objetivos del MVP (medibles)

| # | Objetivo | Indicador | Meta |
|---|---|---|---|
| O-1 | Cubrir el flujo completo de vida de un bug | Flujo *crear → asignar → EN_PROGRESO → comentar → RESUELTO → CERRADO → historial* ejecutable de principio a fin | 1 prueba E2E Playwright en verde |
| O-2 | Cumplir las reglas de negocio | Reglas RN-01..RN-14 con al menos una prueba automatizada que las verifica | 14/14 reglas cubiertas |
| O-3 | Cumplir los criterios de aceptación | Escenarios AC-xx.y trazados a pruebas (unitarias, integración, componentes o E2E) | ≥ 90% de los escenarios automatizados; el resto verificados manualmente y anotados en `test-plan.md` |
| O-4 | Calidad del backend | Cobertura de líneas del backend (`vitest --coverage`) | ≥ 70% |
| O-5 | Integración continua | PRs hacia `develop`/`main` con CI (lint + tests) en verde antes del merge | 100% de los PRs mergeados |
| O-6 | Trazabilidad del proceso | Issues con label y milestone; commits marcados `[agent:<rol>]` o `[human]`; entradas en `ai-log.md` | ≥ 20 issues, 100% de commits marcados, 1 entrada de log por fase |
| O-7 | Demo en vivo | Guion de demo (PLAN.md §12) ejecutado sin errores | ≤ 90 s |
| O-8 | Usabilidad básica | Un usuario nuevo crea un bug desde el login | ≤ 1 min y ≤ 5 clics después del login |

## 5. Alcance (incluido en el MVP)

| # | Módulo | Descripción | Historias |
|---|---|---|---|
| M1 | Autenticación y roles | Login email/contraseña → JWT (8 h). Roles `ADMIN` y `DEVELOPER`. El admin crea, edita rol y activa/desactiva usuarios. | HU-01, HU-02, HU-03 |
| M2 | Gestión de incidencias | Crear, listar (filtros, búsqueda, paginación), ver detalle, editar, asignar, cambiar estado, cerrar y reabrir bugs con estado y prioridad. | HU-04 a HU-10 |
| M3 | Comentarios e historial | Comentarios por bug (inmutables). Historial inmutable de cambios de estado, prioridad, asignado, título y descripción. | HU-11, HU-12 |
| M4 | Dashboard | Totales por estado y prioridad (gráficas), críticos abiertos, "mis bugs asignados", últimos bugs. | HU-13 |
| M5 | API REST + BD | API Express documentada con OpenAPI/Swagger (`/api/docs`), SQLite vía Prisma. | Transversal |
| M6 | Pruebas y documentación | Pruebas unitarias, integración, componentes y E2E; CI en GitHub Actions; specs, README, diagramas, AI log. | Transversal |
| M7 *(extra)* | MCP server y agente de triage | Servidor MCP (stdio) que expone la API como herramientas (`list_bugs`, `get_bug`, `create_bug`, `add_comment`, `get_stats`, `list_users`). `BUGPILOT_TOOLS` limita el registro; Triage Bot solo consulta y agrega comentarios con `list_bugs`, `get_bug`, `add_comment`, `get_stats` y `list_users`. El equipo humano decide prioridad, asignación y estado. **Es opcional**: es lo primero que se recorta si hay atraso (PLAN.md §8). | Issue #20 |
| M8 | Agente IA asignable | Usuario especial identificable por `isAgent`, login de agente restringido al cliente `agent-worker`, permisos acotados, worker aislado para `demo-app/` y revisión humana del PR antes del cierre. | Issue #33 |

## 6. Fuera de alcance

Lo siguiente **no** se implementa en este MVP (cualquier pedido en este sentido se trata como nueva propuesta para el director):

- **Despliegue en producción** (solo ejecución local; `docker-compose` opcional como "deploy" local).
- **Notificaciones por email** (ni por ningún otro canal: push, Slack, etc.).
- **Adjuntos de archivos** (capturas, logs, etc.) en bugs o comentarios.
- **Múltiples proyectos**: existe un único espacio de bugs compartido por todos los usuarios.
- **Recuperación o cambio de contraseña** por el propio usuario ("olvidé mi contraseña").
- Borrado físico de usuarios, bugs, comentarios o registros de historial (los usuarios se **desactivan**).
- Edición o borrado de comentarios y del historial.
- Registro público de usuarios (solo el ADMIN crea cuentas).
- Etiquetas, componentes, versiones, sprints, estimaciones o SLA.
- Internacionalización (la UI es solo en español).
- Login con proveedores externos (OAuth/SSO) y refresh tokens.

## 7. Supuestos

| # | Supuesto |
|---|---|
| S-1 | La aplicación se ejecuta localmente (back en `:3000`, front en el puerto de Vite) para un único equipo. |
| S-2 | Existe al menos un usuario `ADMIN` creado por el seed (`npm run seed`): 1 admin, 3 devs y ~20 bugs variados para la demo. |
| S-3 | Todos los usuarios autenticados pueden **ver** todos los bugs, comentarios e historial (no hay bugs privados). |
| S-4 | El volumen de datos es pequeño (cientos de bugs), por lo que SQLite es suficiente. |
| S-5 | Navegadores de escritorio modernos (Chrome/Edge/Firefox actuales); no se optimiza para móvil. |
| S-6 | La hora de los registros se guarda en UTC y la UI la muestra en hora local. |
| S-7 | Las especificaciones de `docs/specs/` son la fuente de verdad; ante contradicción, los agentes se detienen y preguntan al director. |

## 8. Riesgos

| # | Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|---|
| R-1 | Plazo corto (entrega 14 dic) | Alta | Alto | Orden de recorte de PLAN.md §8: (1) MCP server, (2) admin de usuarios en front, (3) gráficas. Nunca recortar tests, specs ni AI log. |
| R-2 | Los agentes implementan reglas distintas a las aprobadas (alucinación o interpretación libre) | Media | Alto | Spec-first, criterios Given/When/Then numerados, tests por regla, code review por un agente/modelo distinto. |
| R-3 | Autorización solo en el front (botones ocultos) | Media | Alto | Toda regla de permisos vive en el backend (middleware `requireRole` + services); pruebas de integración 403. |
| R-4 | Historial inconsistente si una operación falla a mitad | Baja | Medio | Cambio del bug + historial (+ comentario de cierre) en una sola transacción Prisma. |
| R-5 | Ambigüedades en las specs que bloquean el desarrollo | Media | Medio | Lista de decisiones pendientes al final de cada spec; el director decide antes del milestone M2. |
| R-6 | Fallo de la demo en vivo | Media | Alto | Video de respaldo grabado y BD con seed lista. |
| R-7 | Filtrado de secretos (JWT secret) al repo | Baja | Medio | `.env` en `.gitignore` y `.env.example` actualizado. |

## 9. Métricas de éxito

El MVP se considera **exitoso** si, al cierre del milestone M4:

1. Las 13 historias (HU-01..HU-13) están implementadas y sus criterios de aceptación pasan.
2. Las 14 reglas de negocio están cubiertas por pruebas automatizadas (O-2).
3. La cobertura del backend es ≥ 70% y el CI está en verde en `main` (O-4, O-5).
4. La demo de PLAN.md §12 se ejecuta en ≤ 90 s, incluyendo un intento de transición inválida que devuelve **409** (O-7).
5. El repositorio muestra trazabilidad completa issue → rama → commits marcados → PR → review → merge, y el `ai-log.md` registra al menos una intervención humana por fase (O-6).
6. *(Extra)* Un agente de IA consulta "¿qué bugs críticos hay abiertos?" a través del MCP server y obtiene la respuesta correcta.

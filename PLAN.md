# BugPilot — Plan del Proyecto Final (Tópicos Especiales II, 1GS-242)

> **Pregunta del curso:** ¿Cómo usar IA con multiagentes para acelerar el ciclo completo de desarrollo de software sin sacrificar calidad?
> **Respuesta de este proyecto:** construir **BugPilot** (gestor de incidencias) con un equipo de agentes de IA con roles definidos (**Claude Code como orquestador + Codex como desarrollador**), donde tú eres el **director del proyecto**: apruebas specs, revisas PRs y decides. Cada fase deja evidencia: issues, ramas, commits marcados (humano/agente), PRs, pruebas y un AI Development Log.

---

## 0. Fechas clave (¡ojo con la discrepancia!)

| Qué | Fecha |
|---|---|
| Hoy | Jue 3 dic 2026 |
| **Presentación + demo** (máx. 4 min, 5 láminas) | **Lun 14 dic, 6:30 PM, Salón 3-418** |
| Entrega en Teams según **la asignación** | **14 dic 5:30 PM** (cierra 8:30 PM) |
| Entrega según **el PDF** | 16 dic 5:30 PM |

**Recomendación:** entrega todo en Teams **antes del 14 dic 5:30 PM** (la asignación lo marca así; se permiten varios envíos, así que puedes reenviar una versión mejorada hasta el 16 si el profe lo confirma). Pregúntale por chat cuál fecha vale.

**Peso de la nota:** 40% repo/issues/commits/specs/app/temas — **60% presentación + respuestas**. Es decir: entender tu propio código y saber explicarlo vale más que tener muchas funciones.

---

## 1. Funcionalidad real del MVP (lo aprobado)

| # | Módulo | Qué hace realmente |
|---|---|---|
| M1 | **Autenticación y roles** | Login con email/contraseña → JWT. Roles `ADMIN` y `DEVELOPER`. El admin crea/desactiva usuarios. |
| M2 | **Gestión de incidencias** | Crear, listar (filtros + búsqueda + paginación), ver detalle, editar, asignar, cambiar estado, cerrar y reabrir bugs con **estado** y **prioridad**. |
| M3 | **Comentarios e historial** | Comentarios por bug. Cada cambio (estado, prioridad, asignado, título, descripción) queda en un historial inmutable: quién, qué campo, valor anterior → nuevo, cuándo. |
| M4 | **Dashboard** | Totales por estado y por prioridad (gráficas), críticos abiertos, "mis bugs asignados", últimos bugs. |
| M5 | **API REST + BD** | API Express documentada con OpenAPI/Swagger, base de datos SQLite vía Prisma. |
| M6 | **Pruebas y documentación** | Unitarias, integración API, componentes y E2E; CI en GitHub Actions; specs, README, diagramas, AI log. |
| M7 *(recomendado, extra)* | **MCP server de BugPilot** | Pequeño servidor MCP que expone la API como herramientas (`list_bugs`, `create_bug`, `get_stats`…) para que un agente de IA consulte/registre bugs. Cumple el punto "MCP" del PDF y es una demo muy vistosa. |

**Fuera de alcance (dilo explícitamente en `outcome.md`):** despliegue en producción, notificaciones por email, adjuntos de archivos, múltiples proyectos, recuperación de contraseña.

---

## 2. Stack técnico (un solo lenguaje: TypeScript)

| Capa | Tecnología | Por qué |
|---|---|---|
| Runtime | Node.js 22 LTS | Un solo lenguaje en front y back; los agentes lo manejan muy bien |
| Backend | Express 4 + TypeScript | Simple y explicable en la defensa |
| ORM / BD | Prisma + SQLite | Sin instalar servidor de BD; migraciones y modelo de datos claros |
| Validación | Zod | Reglas de entrada en un solo lugar |
| Auth | jsonwebtoken + bcryptjs | JWT 8h, contraseñas con hash |
| Docs API | OpenAPI 3 (`openapi.yaml`) + swagger-ui-express | Spec `api.md` + Swagger en `/api/docs` |
| Frontend | React 18 + Vite + TypeScript + React Router | Estándar |
| UI | Tailwind CSS + Recharts (gráficas del dashboard) + `lucide-react` (íconos) + `@fontsource/inter` (tipografía Inter) | Rápido de maquetar; identidad visual y modo oscuro aprobados (issue #13) |
| Pruebas back | Vitest + Supertest | Unitarias (servicios) + integración (endpoints) |
| Pruebas front | Vitest + React Testing Library | Componentes |
| E2E | Playwright | Flujo completo en navegador |
| Calidad | ESLint + Prettier | Code review automatizable |
| CI | GitHub Actions | Corre lint + tests en cada PR |
| "Deploy" local | `docker-compose.yml` *(opcional)* | Cubre la fase "deployment" del ciclo sin producción |
| MCP server | `@modelcontextprotocol/sdk` | Módulo M7 |

---

## 3. Herramientas de IA y cómo se reparten

| Herramienta | Uso | Modelo sugerido |
|---|---|---|
| **Claude Code** (app de escritorio) | **Orquestador**: divide por issue, lanza a Codex, revisa, corre tests, abre PRs. Además ejecuta los subagentes PO, arquitecto, QA, reviewer y tech writer (`.claude/agents/*.md`) | Claude Opus (nube, Anthropic) |
| **Codex CLI** | **Desarrollador**: implementa backend y frontend. Claude Code lo invoca con `codex exec --full-auto "<prompt>"` o tú lo usas directo | GPT (nube, OpenAI) |
| **GitHub CLI (`gh`)** | Issues, ramas, PRs desde terminal | — |
| **MCP servers** (`.mcp.json` para Claude Code, `~/.codex/config.toml` para Codex) | GitHub MCP (issues/PRs), Playwright MCP (QA prueba la UI), Context7 (docs actualizadas de librerías) | — |

**Clave para la defensa:** el código lo escribe un modelo (GPT, vía Codex) y lo revisa otro de otra empresa (Claude). Es una revisión independiente, como la de un compañero de equipo, y es tu mejor respuesta a "¿cómo no sacrificaste calidad?".

MCP en Codex (agrega a `%USERPROFILE%\.codex\config.toml`):
```toml
[mcp_servers.playwright]
command = "npx"
args = ["-y", "@playwright/mcp@latest"]

[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
```

### Equipo de agentes (tú eres el director)

| Agente | Rol | Fases | Entregables |
|---|---|---|---|
| `product-owner` | Analista / PO | Descubrimiento, requerimientos, backlog | `outcome.md`, `business-rules.md`, `acceptance-criteria.md`, issues |
| `architect` | Arquitecto | Arquitectura, modelo de datos, API | `architecture.md`, `data-model.md`, `api.md`, `openapi.yaml`, diagramas |
| `backend-dev` *(Codex)* | Dev backend | Desarrollo | `backend/` + tests unitarios/integración |
| `frontend-dev` *(Codex)* | Dev frontend / UX | UX/UI, desarrollo | `ux-ui.md`, `frontend/` + tests de componentes |
| `qa-tester` | QA | Testing | `test-plan.md`, tests E2E, reporte de bugs encontrados |
| `code-reviewer` | Revisor (solo lectura) | Code review | Comentarios en cada PR |
| `tech-writer` | Documentación | Documentación, mejoras | README, CHANGELOG, actualización del AI log |

Los archivos de rol están en `.claude/agents/` (Claude Code los carga como subagentes). A Codex se le pasa el rol en el prompt: *"Actúa como el agente definido en `.claude/agents/backend-dev.md`"*. El resto de agentes son subagentes de Claude Code.

---

## 4. Estructura del repositorio

```
bugpilot/
├── AGENTS.md                  # reglas para TODOS los agentes (Codex lo lee; Claude lo importa)
├── CLAUDE.md                  # importa AGENTS.md + rol de orquestador
├── PLAN.md                    # este archivo
├── README.md
├── CHANGELOG.md               # historial de cambios (Keep a Changelog)
├── .mcp.json                  # MCP servers para Claude Code
├── .claude/agents/*.md        # roles de los agentes
├── skills/                    # skills reutilizables (commit, ai-log)
├── .github/
│   ├── workflows/ci.yml
│   ├── ISSUE_TEMPLATE/{feature.md,bug.md}
│   └── pull_request_template.md
├── docs/
│   ├── specs/
│   │   ├── outcome.md
│   │   ├── architecture.md
│   │   ├── business-rules.md
│   │   ├── api.md
│   │   ├── acceptance-criteria.md
│   │   ├── data-model.md
│   │   ├── ux-ui.md
│   │   ├── test-plan.md
│   │   └── ai-log.md          # AI Development Log
│   ├── diagrams/              # arquitectura original + final (Mermaid + PNG)
│   └── presentation/          # láminas
├── backend/
│   ├── prisma/{schema.prisma, seed.ts, migrations/}
│   ├── src/
│   │   ├── app.ts / server.ts
│   │   ├── config/
│   │   ├── middlewares/       # auth, requireRole, validate, errorHandler
│   │   ├── modules/
│   │   │   ├── auth/          # routes, controller, service, schemas
│   │   │   ├── users/
│   │   │   ├── bugs/          # incluye transiciones de estado
│   │   │   ├── comments/
│   │   │   ├── history/
│   │   │   └── dashboard/
│   │   └── docs/openapi.yaml
│   └── tests/{unit,integration}/
├── frontend/
│   ├── src/{api/, components/, pages/, hooks/, context/AuthContext.tsx, routes.tsx}
│   └── tests/
├── e2e/                       # Playwright
└── mcp-server/                # M7 (opcional recomendado)
```

---

## 5. Specs técnicas (contenido mínimo de cada documento)

### 5.1 Reglas de negocio (`business-rules.md`)

| ID | Regla |
|---|---|
| RN-01 | Roles: `ADMIN`, `DEVELOPER`. Solo ADMIN crea usuarios, cambia roles y activa/desactiva. |
| RN-02 | Un usuario desactivado no puede iniciar sesión ni ser asignado a bugs. |
| RN-03 | Cualquier usuario autenticado puede crear un bug. Estado inicial `ABIERTO`; `reporter` = usuario actual. |
| RN-04 | Obligatorios: título (5–120 caracteres), descripción (≥10), prioridad. Pasos para reproducir: opcional. |
| RN-05 | Prioridades: `BAJA`, `MEDIA`, `ALTA`, `CRITICA`. Estados: `ABIERTO`, `EN_PROGRESO`, `RESUELTO`, `CERRADO`. |
| RN-06 | Transiciones válidas (cualquier otra → error 409): |
| | `ABIERTO → EN_PROGRESO` (requiere asignado) |
| | `EN_PROGRESO → RESUELTO` |
| | `RESUELTO → EN_PROGRESO` (solución rechazada) |
| | `RESUELTO → CERRADO` (solo ADMIN) |
| | `ABIERTO/EN_PROGRESO → CERRADO` (solo ADMIN, requiere comentario de motivo, p. ej. "no se arreglará") |
| | `CERRADO → ABIERTO` (reabrir, solo ADMIN) |
| RN-07 | Solo ADMIN asigna/reasigna. Un DEVELOPER solo cambia el estado de bugs **asignados a él**. |
| RN-08 | DEVELOPER edita título/descripción/pasos solo de bugs que **él reportó**; ADMIN edita cualquiera. Solo ADMIN cambia prioridad. |
| RN-09 | Un bug `CERRADO` no se puede editar ni comentar hasta reabrirlo. |
| RN-10 | Todo cambio de estado, prioridad, asignado, título o descripción crea un registro en el historial (campo, valor anterior, valor nuevo, usuario, fecha). El historial es **inmutable** (no hay endpoint para editarlo/borrarlo). |
| RN-11 | Comentarios: 1–2000 caracteres, inmutables. |
| RN-12 | `closedAt` se fija al cerrar y se limpia al reabrir. |
| RN-13 | Contraseñas: mínimo 8 caracteres, guardadas con bcrypt. JWT expira en 8 h. |
| RN-14 | Todos los errores responden `{ "error": { "code", "message", "details?" } }` con el HTTP status correcto (400, 401, 403, 404, 409). |

### 5.2 Modelo de datos (`data-model.md` + `schema.prisma`)

```mermaid
erDiagram
  USER ||--o{ BUG : "reporta"
  USER ||--o{ BUG : "es asignado"
  USER ||--o{ COMMENT : "escribe"
  USER ||--o{ BUG_HISTORY : "realiza"
  BUG ||--o{ COMMENT : "tiene"
  BUG ||--o{ BUG_HISTORY : "registra"

  USER {
    int id PK
    string name
    string email UK
    string passwordHash
    string role "ADMIN|DEVELOPER"
    boolean active
    datetime createdAt
  }
  BUG {
    int id PK
    string title
    string description
    string stepsToReproduce "nullable"
    string status
    string priority
    int reporterId FK
    int assigneeId FK "nullable"
    datetime createdAt
    datetime updatedAt
    datetime closedAt "nullable"
  }
  COMMENT {
    int id PK
    int bugId FK
    int authorId FK
    string body
    datetime createdAt
  }
  BUG_HISTORY {
    int id PK
    int bugId FK
    int userId FK
    string field
    string oldValue "nullable"
    string newValue "nullable"
    datetime createdAt
  }
```

> SQLite no soporta `enum` en Prisma: guarda `status`/`priority`/`role` como `String` y valida los valores con Zod + constantes TypeScript.

### 5.3 API REST (`api.md` + `openapi.yaml`)

Base: `/api`. Todas (salvo login y health) requieren `Authorization: Bearer <token>`.

| Método | Ruta | Rol | Descripción |
|---|---|---|---|
| GET | `/health` | público | Estado del servicio |
| POST | `/auth/login` | público | `{email,password}` → `{token,user}` |
| GET | `/auth/me` | auth | Usuario actual |
| GET | `/users` | auth | Lista usuarios (campos públicos; `?active=true`) |
| POST | `/users` | ADMIN | Crear usuario |
| PATCH | `/users/:id` | ADMIN | Cambiar nombre, rol o `active` |
| GET | `/bugs` | auth | Filtros: `status, priority, assigneeId, reporterId, q`, `page, pageSize`, `sort` |
| POST | `/bugs` | auth | Crear bug |
| GET | `/bugs/:id` | auth | Detalle (incluye reporter y assignee) |
| PATCH | `/bugs/:id` | auth (RN-08) | Editar título/descr./pasos/prioridad |
| PATCH | `/bugs/:id/assign` | ADMIN | `{assigneeId}` (null = desasignar) |
| PATCH | `/bugs/:id/status` | auth (RN-06/07) | `{status, comment?}` |
| GET | `/bugs/:id/comments` | auth | Lista comentarios |
| POST | `/bugs/:id/comments` | auth | `{body}` |
| GET | `/bugs/:id/history` | auth | Historial del bug |
| GET | `/dashboard/summary` | auth | `{total, byStatus, byPriority, openCritical, assignedToMe, recent[]}` |

Swagger UI en `http://localhost:3000/api/docs`.

### 5.4 Arquitectura (`architecture.md`)

```mermaid
flowchart LR
  subgraph Cliente
    U[Usuario: Admin / Dev] --> SPA[React SPA<br/>Vite + Tailwind]
  end
  SPA -- "REST/JSON + JWT" --> API
  subgraph Backend["Backend Node/Express"]
    API[Routes] --> MW[Middlewares<br/>auth · roles · Zod · errores]
    MW --> C[Controllers]
    C --> S[Services<br/>reglas de negocio + historial]
    S --> P[Prisma ORM]
  end
  P --> DB[(SQLite)]
  AGT[Agente IA externo] -- "MCP stdio" --> MCP[BugPilot MCP Server] -- REST --> API
```

Y un segundo diagrama del **proceso de desarrollo con agentes** (esto es lo que el profe quiere ver):

```mermaid
flowchart TB
  D((Tú: Director)) --> PO[product-owner] & AR[architect]
  PO -->|specs + issues| GH[(GitHub: issues · ramas · PRs · Actions)]
  AR -->|arquitectura + modelo + API| GH
  D --> OR[Claude Code · orquestador]
  OR --> BE[backend-dev · Codex] & FE[frontend-dev · Codex]
  BE & FE -->|ramas feature + PR| GH
  GH --> CR[code-reviewer · Claude] --> D
  GH --> QA[qa-tester · Playwright MCP] --> D
  D -->|aprueba y mergea| GH
  TW[tech-writer] --> GH
```

Guarda el diagrama **original** (el que enviaste al profe) en `docs/diagrams/arquitectura-original.*` y el **final** en `arquitectura-final.*`. En la presentación muestras ambos y explicas qué cambió (p. ej. "se agregó el MCP server").

### 5.5 UX/UI (`ux-ui.md`)

| Ruta | Pantalla | Contenido |
|---|---|---|
| `/login` | Login | Email, contraseña, error claro |
| `/` | Dashboard | 4 tarjetas (total, abiertos, críticos abiertos, asignados a mí), gráfica por estado (barras), por prioridad (dona), últimos 5 bugs |
| `/bugs` | Lista | Tabla con badges de estado/prioridad, filtros, búsqueda, paginación, botón "Nuevo bug" |
| `/bugs/new` | Formulario | Título, descripción, pasos, prioridad; validación en vivo |
| `/bugs/:id` | Detalle | Datos, acciones según rol (asignar, cambiar estado, editar, cerrar/reabrir), pestañas **Comentarios** e **Historial** |
| `/admin/users` | Usuarios (ADMIN) | Lista, crear, activar/desactivar, cambiar rol |

Rutas protegidas: sin token → `/login`; DEVELOPER en `/admin/*` → 403/redirección.

### 5.6 Criterios de aceptación (`acceptance-criteria.md`) — formato Given/When/Then

Ejemplo (haz uno por historia):
> **HU-09 Cambiar estado** — *Dado* un bug `ABIERTO` sin asignado, *cuando* un dev intenta pasarlo a `EN_PROGRESO`, *entonces* recibe 409 "El bug debe estar asignado". *Dado* un bug asignado al dev, *cuando* lo pasa a `EN_PROGRESO`, *entonces* el estado cambia y se crea un registro en historial `status: ABIERTO → EN_PROGRESO`.

---

## 6. Backlog (cada fila = 1 issue en GitHub)

Etiquetas: `feature`, `bug`, `docs`, `test`, `chore` + `agent:<rol>` o `human` + `prio:alta/media/baja`.
Milestones: **M1 Specs**, **M2 Backend**, **M3 Frontend**, **M4 Calidad y Docs**.

| ID | Historia / tarea | Milestone | Agente |
|---|---|---|---|
| #1 | Setup repo, estructura, AGENTS.md, CI básico | M1 | human |
| #2 | Specs: outcome + business rules + acceptance criteria | M1 | product-owner |
| #3 | Specs: arquitectura + modelo de datos + API (openapi) | M1 | architect |
| #4 | Spec UX/UI (wireframes en texto/Mermaid) | M1 | frontend-dev |
| #5 | HU-01 Login + JWT + `/auth/me` | M2 | backend-dev |
| #6 | HU-02/03 Usuarios (CRUD admin) + middleware de roles | M2 | backend-dev |
| #7 | HU-04/05/06 Crear, listar (filtros/paginación), detalle de bug | M2 | backend-dev |
| #8 | HU-07/08 Editar y asignar bug + historial | M2 | backend-dev |
| #9 | HU-09/10 Máquina de estados (cerrar/reabrir) + historial | M2 | backend-dev |
| #10 | HU-11 Comentarios | M2 | backend-dev |
| #11 | HU-13 Endpoint dashboard | M2 | backend-dev |
| #12 | Seed de datos demo + Swagger | M2 | backend-dev |
| #13 | Front: layout, login, AuthContext, rutas protegidas | M3 | frontend-dev |
| #14 | Front: lista de bugs + filtros + crear bug | M3 | frontend-dev |
| #15 | Front: detalle (acciones, comentarios, historial) | M3 | frontend-dev |
| #16 | Front: dashboard con gráficas | M3 | frontend-dev |
| #17 | Front: administración de usuarios | M3 | frontend-dev |
| #18 | Test plan + E2E Playwright del flujo principal | M4 | qa-tester |
| #19 | Cobertura ≥ 70% backend, CI con tests en PR | M4 | qa-tester |
| #20 | MCP server de BugPilot (M7) | M4 | backend-dev |
| #21 | README, CHANGELOG, diagramas finales, AI log | M4 | tech-writer |
| #22 | Bugs encontrados por QA/review (los que salgan) | M4 | varios |

> Tip para la nota: los bugs reales que encuentre el QA o el reviewer, regístralos como issues con label `bug` y arréglalos en ramas `fix/...`. Eso demuestra el ciclo "testing → feedback → mejoras".

---

## 7. Flujo Git (lo que el profe va a revisar)

**Ramas:** `main` (protegida, solo vía PR) · `develop` (integración) · `feature/<n>-descripcion` · `fix/<n>-...` · `docs/<n>-...` · `test/<n>-...`

**Ciclo por issue:**
1. `git checkout develop && git pull`
2. `git checkout -b feature/7-crud-bugs`
3. El agente implementa + tests → commits marcados.
4. `gh pr create --base develop --title "feat(bugs): CRUD de bugs (#7)" --body-file .github/pull_request_template.md`
5. `code-reviewer` revisa el PR → comentarios → correcciones.
6. CI verde → **tú** apruebas y haces merge (commit humano).
7. Al final de cada milestone: PR `develop → main` + tag (`v0.1.0`, `v0.2.0`, …, `v1.0.0`).

**Commits identificables** (convención en `skills/commit-convention/SKILL.md`):
```
feat(bugs): agregar máquina de estados [agent:backend-dev]

Implementa transiciones RN-06 y registro en historial RN-10.

Refs: #9
AI-Agent: backend-dev
AI-Tool: Codex CLI (gpt-x)
Co-authored-by: Codex Agent <codex-agent@users.noreply.github.com>
```
```
docs(specs): ajustar reglas de cierre [human]

Refs: #2
```
Con esto puedes mostrar `git log --grep "\[agent:"` vs `git log --grep "\[human\]"` en la presentación.

---

## 8. Cronograma día a día

| Día | Fecha | Fase del ciclo | Trabajo | Issues |
|---|---|---|---|---|
| 1 | Jue 3 | Idea / setup | Instalar herramientas, crear repo GitHub, ramas, labels, milestones, subir AGENTS.md + agentes + templates | #1 |
| 2 | Vie 4 | Descubrimiento, requerimientos, backlog, arquitectura | PO y arquitecto generan specs; **tú revisas y corriges** (registra correcciones en ai-log); crear issues | #2 #3 #4 |
| 3 | Sáb 5 | Desarrollo back | Setup backend, Prisma, auth, usuarios | #5 #6 |
| 4 | Dom 6 | Desarrollo back | Bugs CRUD, editar, asignar, estados, historial | #7 #8 #9 |
| 5 | Lun 7 | Desarrollo back + testing | Comentarios, dashboard, seed, Swagger; tests unit/integración; merge develop→main `v0.2.0` | #10 #11 #12 |
| 6 | Mar 8 | UX/UI + desarrollo front | Layout, login, lista, crear | #13 #14 |
| 7 | Mié 9 | Desarrollo front | Detalle, dashboard, admin usuarios | #15 #16 #17 |
| 8 | Jue 10 | Code review + testing | Review de todo, E2E Playwright, CI completo, corregir bugs encontrados | #18 #19 #22 |
| 9 | Vie 11 | Extra MCP + docs | MCP server, README, CHANGELOG, diagrama final, completar ai-log; `v1.0.0` | #20 #21 |
| 10 | Sáb 12 | Presentación | 5 láminas + guion de demo + grabar video de respaldo de la demo | — |
| 11 | Dom 13 | Ensayo | Ensayar 3 veces con cronómetro (≤ 4 min), preparar respuestas | — |
| 12 | **Lun 14** | **Presentación** | Entregar en Teams **antes de 5:30 PM** y presentar 6:30 PM | — |

Si te atrasas, recorta en este orden: (1) MCP server, (2) admin de usuarios en el front (deja el seed), (3) gráficas (deja tarjetas). **Nunca** recortes tests, specs ni el AI log: son parte de la nota.

---

## 9. Prompts listos para pegar (por fase)

> Antes de cada prompt: crea la rama del issue. Después: revisa el diff tú mismo, corre los tests y anota la entrada en `docs/specs/ai-log.md`.

> **Modo orquestado:** pídele a Claude Code "ejecuta el issue #N" y él elige el prompt, lanza a Codex o al subagente, revisa y abre el PR. Los prompts de abajo sirven también si quieres usar Codex directo.

**P1 – Specs de negocio (Claude Code, subagente `product-owner`)**
```
Lee PLAN.md secciones 1, 5.1, 5.6 y 6. Genera docs/specs/outcome.md (problema, usuarios, objetivos medibles, alcance y fuera de alcance),
docs/specs/business-rules.md (tabla RN-01..RN-14 ampliada) y docs/specs/acceptance-criteria.md (Given/When/Then para cada HU del backlog).
No escribas código. Al final lista dudas o ambigüedades que yo deba decidir.
```

**P2 – Arquitectura y API (Claude Code, subagente `architect`)**
```
Lee PLAN.md secciones 2, 4, 5.2-5.4 y docs/specs/business-rules.md. Genera docs/specs/architecture.md (con diagrama Mermaid y decisiones
técnicas tipo ADR), docs/specs/data-model.md, docs/specs/api.md y backend/src/docs/openapi.yaml (OpenAPI 3.0 completo con esquemas
de error RN-14). No implementes código.
```

**P3 – Setup backend (Codex, rol `backend-dev`)** — issue #5
```
Actúa como el agente de .claude/agents/backend-dev.md y sigue AGENTS.md. Crea el proyecto backend/ (Express + TS + Prisma SQLite + Zod +
Vitest + Supertest + ESLint/Prettier) con la estructura de PLAN.md sección 4. Implementa schema.prisma según docs/specs/data-model.md,
middleware de errores (RN-14), POST /api/auth/login y GET /api/auth/me con JWT (RN-13). Escribe tests de integración para login exitoso,
credenciales inválidas, usuario inactivo y token faltante. Corre los tests y muéstrame el resultado. Haz commits según skills/commit-convention.
```

**P4 – Máquina de estados (Codex, `backend-dev`)** — issue #9
```
Implementa PATCH /api/bugs/:id/status según RN-06, RN-07, RN-09, RN-10 y RN-12. Centraliza las transiciones en
backend/src/modules/bugs/bug-status.ts como una tabla de transiciones pura (sin acceso a BD) para poder probarla con tests unitarios.
Escribe tests unitarios para CADA transición válida e inválida y tests de integración de permisos (dev no asignado → 403, transición
inválida → 409). Registra cada cambio en BugHistory dentro de una transacción Prisma.
```
(Repite el patrón para #6, #7, #8, #10, #11, #12 cambiando las reglas referenciadas.)

**P5 – Frontend (Codex, `frontend-dev`)** — issues #13–#17
```
Actúa como .claude/agents/frontend-dev.md. Crea frontend/ con Vite + React + TS + Tailwind + React Router. Implementa según
docs/specs/ux-ui.md: cliente API tipado en src/api/ que adjunta el JWT, AuthContext, rutas protegidas por rol y la pantalla <X>.
Consume solo endpoints definidos en docs/specs/api.md. Agrega tests con React Testing Library para los componentes con lógica.
```

**P6 – Code review (Claude Code, subagente `code-reviewer`)**
```
Revisa el PR #<n> (usa `gh pr diff <n>`). Verifica: cumplimiento de business-rules.md, validaciones, manejo de errores, seguridad
(JWT, hashes, autorización por rol en el BACKEND, no solo en el front), tests suficientes y legibilidad. Responde con una lista
priorizada (bloqueante / sugerencia) y publica el resumen con `gh pr review <n> --comment --body-file -`.
```

**P7 – QA (Claude Code, subagente `qa-tester` + Playwright MCP)**
```
Lee docs/specs/acceptance-criteria.md. Escribe docs/specs/test-plan.md y pruebas E2E en e2e/ con Playwright para: login admin →
crear bug → asignar a dev → login dev → EN_PROGRESO → comentar → RESUELTO → login admin → CERRADO → verificar historial y dashboard.
Explora la app con el MCP de Playwright buscando fallos; por cada fallo crea un issue con label bug usando gh.
```

**P8 – MCP server (Codex, `backend-dev`)** — issue #20
```
Crea mcp-server/ con @modelcontextprotocol/sdk (TypeScript, transporte stdio). Herramientas: list_bugs(filtros), get_bug(id),
create_bug(title, description, priority), add_comment(bugId, body), get_stats(). Llama a la API REST de BugPilot usando
BUGPILOT_API_URL y BUGPILOT_TOKEN de variables de entorno. Incluye README con la configuración para Claude Code y Codex.
```

**P9 – Documentación (Claude Code, subagente `tech-writer`)**
```
Genera README.md (descripción, capturas, stack, requisitos, instalación, scripts, usuarios demo, cómo correr tests, estructura, equipo
de agentes, enlaces a specs) y CHANGELOG.md a partir de `git log --oneline` y los tags. Revisa que docs/specs/ai-log.md tenga una
entrada por fase y completa el resumen final de métricas.
```

---

## 10. AI Development Log (`docs/specs/ai-log.md`)

Llénalo **mientras trabajas**, no al final. Plantilla:

```markdown
## Resumen
| Métrica | Valor |
|---|---|
| Agentes usados | 7 |
| Herramientas / modelos | Claude Code (Claude Opus) orquestador + Codex (GPT-x) desarrollador |
| Issues totales / cerrados | |
| PRs (agente / humano) | |
| Commits (agente / humano) | |
| Bugs detectados por agentes QA/review | |
| Tiempo estimado sin IA vs real | |

## Registro
| # | Fecha | Fase | Agente | Herramienta/Modelo | Tarea (prompt resumido) | Resultado | Intervención humana | Issue/PR |
|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-04 | Requerimientos | product-owner | Claude Code / Claude Opus | Generar business rules | 14 reglas | Corregí RN-06: agregar cierre por admin con motivo | #2 |

## Lecciones aprendidas
- Qué hizo bien la IA / dónde falló / cómo se controló la calidad (tests, review, specs primero).
```

Lo más valioso para la defensa es la columna **"Intervención humana"**: demuestra que eres el director y que la calidad no se sacrificó.

---

## 11. Calidad (cómo respondes "sin sacrificar calidad")

1. **Spec-first:** ningún agente programa sin spec aprobada por ti.
2. **Tests obligatorios** en cada PR; CI bloquea el merge si fallan.
3. **Cobertura** backend ≥ 70% (`vitest --coverage`), mostrar el número en el README.
4. **Code review por agente distinto** (y modelo distinto) al que escribió el código.
5. **Autorización en el backend**, no solo ocultar botones en el front.
6. **Trazabilidad:** issue → rama → commits → PR → review → merge → CHANGELOG.

---

## 12. Presentación (≤ 4 min, ≤ 5 láminas)

| Lámina | Contenido | Tiempo |
|---|---|---|
| 1 | Problema + BugPilot en una frase + equipo de agentes (tabla de roles) | 30 s |
| 2 | Arquitectura original vs final + diagrama del proceso multiagente | 40 s |
| 3 | 4 elementos de "Entregar": **Repo (ramas/PRs)**, **Commits humano vs agente**, **Pruebas + cobertura/CI**, **Modelo de datos** | 40 s |
| 4 | AI Development Log: métricas + 2 ejemplos donde corregiste a la IA | 30 s |
| 5 | DEMO en vivo | 90 s |

**Guion de demo (90 s):** login admin → dashboard → crear bug crítico → asignarlo a dev → (otra ventana) dev lo pasa a En progreso y comenta → admin intenta un estado inválido (muestra el error 409 = regla de negocio) → resuelve/cierra → pestaña Historial → dashboard actualizado → (si hay MCP) preguntarle al agente "¿qué bugs críticos hay abiertos?".
Ten un **video grabado** de la demo por si falla algo en el salón, y la BD con seed listo.

**Preguntas probables (prepáralas):**
- ¿Cómo se identifica qué commit hizo un agente? → tag `[agent:x]` + trailers.
- ¿Cómo evitaste que la IA metiera errores? → specs, tests, review por otro agente/modelo, CI.
- ¿Dónde se valida que un dev no cierre bugs? → middleware `requireRole` + servicio de estados en backend.
- ¿Por qué JWT / SQLite / Prisma? → justificación en `architecture.md` (ADRs).
- ¿Qué es MCP y para qué lo usaste? → protocolo estándar para conectar LLMs con herramientas; GitHub/Playwright MCP en desarrollo y tu propio MCP server.
- ¿Qué parte hiciste tú y qué la IA? → ai-log.
- ¿Qué pasa si se borra un usuario? → no se borra, se desactiva (RN-02), por integridad del historial.

---

## 13. CHECKLIST MAESTRO

### Setup
- [ ] Node 22, Git, GitHub CLI (`gh auth login`), VS Code instalados
- [ ] Codex CLI instalado y con sesión iniciada (`codex` responde en PowerShell)
- [ ] Claude Code (esta app) abierto en la carpeta del proyecto
- [ ] Repo GitHub `bugpilot` creado, ramas `main` y `develop`, `main` protegida
- [ ] Labels, milestones M1–M4, templates de issue y PR
- [ ] AGENTS.md, CLAUDE.md, `.claude/agents/*`, `skills/*`, `.mcp.json` subidos
- [ ] MCP servers configurados (GitHub, Playwright, Context7)

### Specs (`docs/specs/`)
- [ ] outcome.md
- [ ] architecture.md (+ diagrama original y final)
- [ ] business-rules.md
- [ ] api.md + openapi.yaml
- [ ] acceptance-criteria.md
- [ ] data-model.md
- [ ] ux-ui.md
- [ ] test-plan.md
- [ ] ai-log.md (actualizado en cada fase)

### Backend
- [ ] Prisma schema + migración + seed (1 admin, 3 devs, ~20 bugs variados)
- [ ] Auth login / me + JWT + bcrypt
- [ ] Middlewares: auth, requireRole, validate (Zod), errorHandler
- [ ] Usuarios (admin)
- [ ] Bugs: crear, listar con filtros/paginación, detalle, editar
- [ ] Asignar + máquina de estados + cerrar/reabrir
- [ ] Historial automático (en transacción)
- [ ] Comentarios
- [ ] Dashboard summary
- [ ] Swagger en `/api/docs`

### Frontend
- [ ] Login + AuthContext + rutas protegidas
- [ ] Dashboard con tarjetas y gráficas
- [ ] Lista con filtros, búsqueda y paginación
- [ ] Crear / editar bug con validación
- [ ] Detalle: acciones por rol, comentarios, historial
- [ ] Admin de usuarios
- [ ] Mensajes de error y estados de carga/vacío

### Pruebas
- [ ] Unitarias: transiciones de estado, permisos, validaciones
- [ ] Integración API: todos los endpoints (casos OK y error)
- [ ] Componentes React
- [ ] E2E Playwright del flujo principal
- [ ] Cobertura backend ≥ 70%
- [ ] CI GitHub Actions verde en PRs

### Git / evidencia
- [ ] ≥ 20 issues con labels y milestones
- [ ] Ramas por issue
- [ ] Commits marcados `[agent:…]` / `[human]`
- [ ] PRs con review (agente) y aprobación (tú)
- [ ] Tags de versión + CHANGELOG.md

### Extra
- [ ] MCP server de BugPilot funcionando desde Claude Code/Codex
- [ ] (Opcional) docker-compose para "deploy" local

### Entrega y presentación
- [ ] README completo con capturas
- [ ] Diagrama de arquitectura final
- [ ] 5 láminas + video de respaldo de la demo
- [ ] Ensayado ≤ 4 min
- [ ] Entregado en Teams (link del repo + PDF de láminas + ZIP del repo) **antes del 14 dic 5:30 PM**
- [ ] Llegar puntual al 3-418 (cuenta asistencia)

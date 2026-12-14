# Arquitectura — BugPilot

> Estado: **propuesta** (issue #3) — pendiente de aprobación del director del proyecto.
> Fuente de verdad de reglas: `docs/specs/business-rules.md` (RN-01..RN-20). Stack: `PLAN.md` sección 2 y `AGENTS.md`.
> Documentos relacionados: [`data-model.md`](./data-model.md), [`api.md`](./api.md), [`backend/src/docs/openapi.yaml`](../../backend/src/docs/openapi.yaml).

## 1. Visión general

BugPilot es una aplicación web de tres piezas que se ejecutan localmente (MVP sin despliegue en producción):

| Pieza | Tecnología | Responsabilidad |
|---|---|---|
| **Frontend** (`frontend/`) | React 18 + Vite + TypeScript + React Router + Tailwind + Recharts + `lucide-react` (íconos) + `@fontsource/inter` (tipografía Inter) | SPA: pantallas de login, dashboard, lista/detalle de bugs y administración de usuarios. Solo presenta datos y oculta acciones según rol (ayuda de UX, **no** es la autorización). |
| **Backend** (`backend/`) | Node 22 + Express 4 + TypeScript + Zod + Prisma | API REST JSON bajo `/api`. Autenticación JWT, autorización por rol, validación, **reglas de negocio**, historial y Swagger UI en `/api/docs`. |
| **Base de datos** | SQLite (archivo local) vía Prisma | Persistencia de usuarios, bugs, comentarios e historial. |
| **MCP server** (`mcp-server/`, opcional M7) | `@modelcontextprotocol/sdk`, transporte stdio | Expone la API REST como herramientas para agentes de IA (`list_bugs`, `get_bug`, `create_bug`, `add_comment`, `get_stats`). Es un **cliente más** de la API; no accede a la BD. |
| **Agent worker** (`agent-worker/`, componente futuro) | Node 22 + TypeScript; cliente REST de BugPilot y herramientas Git | Detecta bugs abiertos asignados a la cuenta Agente IA, actúa con su JWT, revisa y corrige solo `demo-app/`, ejecuta sus pruebas y abre un PR. No hace merge ni cierra bugs (RN-15..RN-20). |
| **App de demostración** (`demo-app/`) | Node 22 + Express 4 + TypeScript + Vitest + Supertest; datos en memoria | App pequeña con catálogo, carrito, búsqueda HTML y login; contiene exactamente tres fallos documentados para probar el ciclo del agente. Tiene `package.json` propio y no usa base de datos. |

Principios:

1. **Backend como única autoridad.** Toda regla de negocio (RN-01..RN-20) y toda autorización se aplican en el backend; el front, el worker y el MCP server son clientes.
2. **Capas estrictas:** `routes → middlewares → controller → service → Prisma`. Las reglas viven solo en los *services*.
3. **Contrato primero:** `api.md` y `openapi.yaml` definen el contrato; el front consume solo lo documentado.
4. **Trazabilidad de cambios:** cada modificación relevante de un bug escribe `BugHistory` en la misma transacción (RN-10).

## 2. Diagrama de arquitectura (sistema)

```mermaid
flowchart LR
  subgraph Cliente
    U["Usuario: ADMIN / DEVELOPER"] --> SPA["React SPA<br/>Vite + Tailwind + Recharts + lucide-react"]
  end

  SPA -- "REST/JSON + Authorization: Bearer JWT" --> R

  subgraph Backend["Backend Node 22 / Express 4 (TypeScript)"]
    R["Routes<br/>/api/auth · /users · /bugs · /dashboard · /health"] --> MW["Middlewares<br/>authenticate · requireRole · validate (Zod)"]
    MW --> C["Controllers<br/>HTTP in/out, sin reglas"]
    C --> S["Services<br/>reglas de negocio · máquina de estados · historial"]
    S --> P["Prisma Client<br/>transacciones"]
    EH["errorHandler<br/>formato RN-14"]
    MW -. "errores" .-> EH
    C -. "errores" .-> EH
    S -. "AppError" .-> EH
    DOCS["Swagger UI /api/docs<br/>openapi.yaml"]
  end

  P --> DB[("SQLite<br/>dev.db")]

  AGT["Agente IA externo<br/>Claude Code / Codex"] -- "MCP stdio" --> MCP["BugPilot MCP Server<br/>(opcional M7)"]
  MCP -- "REST + JWT" --> R
  W["Agent worker<br/>proceso automático"] -- "REST + JWT<br/>login: X-BugPilot-Client: agent-worker" --> R
  W --> D["demo-app/<br/>RapiEntrega Mini"]
```

### Capas del backend

| Capa | Carpeta | Hace | No hace |
|---|---|---|---|
| Routes | `src/modules/<m>/<m>.routes.ts` | Declara método + ruta y encadena middlewares y controller. | Lógica. |
| Middlewares | `src/middlewares/` | `authenticate` (verifica JWT y que el usuario siga activo), `requireRole(...roles)`, `validate(schema)` (Zod sobre `params`, `query`, `body`), `errorHandler`. | Reglas que dependen del estado del bug. |
| Controllers | `src/modules/<m>/<m>.controller.ts` | Extrae datos ya validados, llama al service, elige el status HTTP. | Reglas de negocio, acceso a Prisma. |
| Services | `src/modules/<m>/<m>.service.ts` | Reglas RN-02..RN-12, permisos finos (p. ej. "dev solo cambia estado de bugs asignados a él"), transacciones e historial. Lanzan `AppError(status, code, message, details?)`. | Conocer `req`/`res`. |
| Dominio puro | `src/modules/bugs/bug-status.ts` | Tabla de transiciones RN-06 como función pura, probada con tests unitarios. | Acceso a BD. |
| Datos | `src/config/prisma.ts` + `prisma/schema.prisma` | Cliente Prisma único. | — |
| Constantes | `src/constants.ts` (compartible con el front) | `BUG_STATUS`, `BUG_PRIORITY`, `ROLES` como `as const`. | — |

## 3. Proceso de desarrollo multiagente

```mermaid
flowchart TB
  D(("Director humano")) -->|"aprueba specs"| PO["product-owner<br/>subagente Claude"]
  D -->|"aprueba diseño"| AR["architect<br/>subagente Claude"]
  D -->|"ejecuta un issue"| OR["Claude Code<br/>orquestador"]

  PO -->|"outcome · business-rules · acceptance-criteria"| GH[("GitHub<br/>issues · ramas · PRs · Actions")]
  AR -->|"architecture · data-model · api · openapi"| GH

  OR -->|"codex exec"| BE["backend-dev<br/>Codex (GPT)"]
  OR -->|"codex exec"| FE["frontend-dev<br/>Codex (GPT)"]
  OR -->|"subagente"| QA["qa-tester<br/>Playwright MCP"]
  OR -->|"subagente"| CR["code-reviewer<br/>Claude (solo lectura)"]
  OR -->|"subagente"| TW["tech-writer<br/>Claude"]

  BE & FE -->|"rama feature/N + commits [agent:x]"| GH
  OR -->|"gh pr create"| GH
  GH -->|"CI: lint + tests"| CI["GitHub Actions"]
  CI --> GH
  GH --> CR -->|"review bloqueante / sugerencias"| D
  GH --> QA -->|"issues label bug"| GH
  TW -->|"README · CHANGELOG · ai-log"| GH
  D -->|"aprueba y mergea (commit humano)"| GH
```

Puntos clave: el código lo escribe un modelo (GPT vía Codex) y lo revisa otro de otra empresa (Claude); nadie excepto el director hace merge; CI bloquea PRs con pruebas fallidas.

## 4. Estructura de carpetas

```
bugpilot/
├── AGENTS.md · CLAUDE.md · PLAN.md · README.md · CHANGELOG.md · .mcp.json
├── .claude/agents/*.md          # roles de agentes
├── skills/                      # commit-convention, ai-log-entry
├── .github/{workflows/ci.yml, ISSUE_TEMPLATE/, pull_request_template.md}
├── docs/
│   ├── specs/                   # fuente de verdad (este archivo, api.md, data-model.md, ...)
│   ├── diagrams/                # arquitectura-original.md, arquitectura-final.md
│   └── presentation/
├── backend/
│   ├── prisma/{schema.prisma, seed.ts, migrations/}
│   ├── src/
│   │   ├── app.ts               # crea la app Express (sin listen, para Supertest)
│   │   ├── server.ts            # listen(PORT)
│   │   ├── constants.ts         # estados, prioridades, roles
│   │   ├── config/{env.ts, prisma.ts}
│   │   ├── errors/AppError.ts
│   │   ├── middlewares/{authenticate.ts, requireRole.ts, validate.ts, errorHandler.ts}
│   │   ├── modules/
│   │   │   ├── auth/{auth.routes.ts, auth.controller.ts, auth.service.ts, auth.schemas.ts}
│   │   │   ├── users/           # idem
│   │   │   ├── bugs/            # idem + bug-status.ts (transiciones puras)
│   │   │   ├── comments/
│   │   │   ├── history/
│   │   │   └── dashboard/
│   │   └── docs/openapi.yaml
│   └── tests/{unit/, integration/}
├── frontend/
│   ├── src/{api/, components/, pages/, hooks/, context/AuthContext.tsx, routes.tsx}
│   └── tests/
├── e2e/                         # Playwright
└── mcp-server/                  # M7 opcional
```

## 5. Flujo de una petición autenticada: `PATCH /api/bugs/:id/status`

Ejemplo: un DEVELOPER pasa el bug 42 de `ABIERTO` a `EN_PROGRESO`.

```mermaid
sequenceDiagram
  autonumber
  actor U as Developer
  participant SPA as React SPA
  participant R as bugs.routes
  participant A as authenticate
  participant V as validate (Zod)
  participant C as bugs.controller
  participant S as bugs.service
  participant T as bug-status.ts
  participant P as Prisma
  participant DB as SQLite

  U->>SPA: Clic "Pasar a En progreso"
  SPA->>R: PATCH /api/bugs/42/status {status: "EN_PROGRESO"} + Bearer JWT
  R->>A: authenticate
  A->>A: jwt.verify(token, JWT_SECRET)
  A->>P: user.findUnique(sub)
  P->>DB: SELECT User
  alt token ausente/inválido/expirado o usuario inactivo
    A-->>SPA: 401 {error:{code:"UNAUTHORIZED"}}
  end
  A->>V: req.user = {id, role}
  V->>V: params {id: int>0}, body {status, comment?}
  alt entrada inválida
    V-->>SPA: 400 {error:{code:"VALIDATION_ERROR", details}}
  end
  V->>C: next()
  C->>S: changeStatus(req.user, 42, body)
  S->>P: bug.findUnique(42)
  P->>DB: SELECT Bug
  alt no existe
    S-->>SPA: 404 NOT_FOUND (vía errorHandler)
  end
  S->>T: evaluateTransition(from, to, actor, bug)
  T-->>S: ok | INVALID_TRANSITION 409 | ASSIGNEE_REQUIRED 409 | FORBIDDEN 403 | COMMENT_REQUIRED 400
  alt regla violada
    S-->>SPA: status + {error:{code, message}} (vía errorHandler)
  end
  S->>P: $transaction(...)
  P->>DB: BEGIN
  P->>DB: UPDATE Bug SET status, closedAt, updatedAt
  P->>DB: INSERT BugHistory (field="status", old, new, userId)
  opt comment presente
    P->>DB: INSERT Comment
  end
  P->>DB: COMMIT (o ROLLBACK si algo falla)
  S-->>C: BugDetail
  C-->>SPA: 200 BugDetail
  SPA-->>U: Badge actualizado + nueva entrada en Historial
```

El orden de verificaciones del service está fijado en [`api.md`](./api.md#patch-apibugsidstatus) para que los códigos de error sean deterministas.

## 6. Seguridad

| Tema | Decisión |
|---|---|
| Contraseñas | `bcryptjs` con *cost* 10. Nunca se devuelve `passwordHash` en ninguna respuesta (los services seleccionan campos públicos). Longitud mínima 8 (RN-13). |
| Token | JWT HS256 firmado con `JWT_SECRET` (variable de entorno, en `.env`, nunca en git). Payload `{ sub: userId, role }`. Expira en **8 h** (`expiresIn: "8h"`, RN-13). Sin refresh token (fuera de alcance). |
| Verificación | `authenticate` valida firma y expiración y **relee el usuario en BD** en cada petición: si no existe o está inactivo → 401. Así, desactivar a un usuario o cambiar su rol surte efecto inmediato (RN-02) y el rol usado es el de BD, no el del token. |
| Autorización | Gruesa con `requireRole("ADMIN")` en las rutas exclusivas (POST/PATCH `/users`, `PATCH /bugs/:id/assign`). Fina en services (RN-06, RN-07, RN-08). El front solo oculta botones. |
| Login | Mensaje genérico ante email inexistente o contraseña errónea (no revela qué falló). |
| Validación | Zod en todas las entradas (`params`, `query`, `body`); objetos `strict()` para rechazar campos desconocidos. |
| Inyección SQL | Prisma parametriza todas las consultas; no se usa `$queryRawUnsafe`. |
| CORS | Solo se permite el origen del front (`CORS_ORIGIN`, por defecto `http://localhost:5173`). |
| Cabeceras | Sin dependencias extra (no se añade `helmet` porque no está en el stack aprobado); se desactiva `x-powered-by`. |
| Secretos | `.env` ignorado; `.env.example` con `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN`. |

## 7. Manejo de errores (RN-14)

Todas las respuestas de error tienen el formato:

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "No se puede pasar de CERRADO a RESUELTO", "details": [] } }
```

- Los services lanzan `AppError(status, code, message, details?)`.
- `validate` convierte un `ZodError` en `400 VALIDATION_ERROR` con `details: [{ path, message }]`.
- `authenticate` → `401 UNAUTHORIZED`; `requireRole` → `403 FORBIDDEN`.
- Ruta inexistente → `404 NOT_FOUND`. JSON mal formado → `400 VALIDATION_ERROR`.
- Cualquier error no controlado → `500 INTERNAL_ERROR` con mensaje genérico (el detalle solo va al log del servidor).
- El catálogo completo de códigos está en [`api.md`](./api.md#catálogo-de-códigos-de-error).

## 8. Decisiones técnicas (ADR)

### ADR-01 — TypeScript en todo el stack
- **Contexto:** equipo de una persona dirigiendo agentes de IA; plazo de ~10 días; hay que explicar el código en la defensa.
- **Decisión:** TypeScript `strict` en backend, frontend, E2E y MCP server, sobre Node 22 LTS.
- **Alternativas:** Python (FastAPI) + React; Java (Spring) + React.
- **Consecuencias:** un solo lenguaje y tooling (npm, ESLint, Vitest); tipos que detectan errores de los agentes en compilación; constantes de estado/prioridad compartibles. Costo: configuración de `tsconfig` en cada paquete.

### ADR-02 — Express 4 con arquitectura por capas y módulos
- **Contexto:** la API es pequeña (16 endpoints) y debe ser fácil de explicar.
- **Decisión:** Express 4 con módulos por dominio (`auth`, `users`, `bugs`, `comments`, `history`, `dashboard`) y capas `routes → controller → service → prisma`.
- **Alternativas:** NestJS (más estructura pero mucha magia de decoradores), Fastify (más rápido, menos familiar para el equipo).
- **Consecuencias:** mínimo código ceremonial y gran cantidad de ejemplos para los agentes. La disciplina de capas no la impone el framework: se verifica en code review.

### ADR-03 — Prisma + SQLite
- **Contexto:** MVP local sin servidor de base de datos; se necesita un modelo de datos claro y migraciones versionadas.
- **Decisión:** Prisma ORM sobre SQLite (archivo `dev.db`; BD separada para tests).
- **Alternativas:** PostgreSQL en Docker (más realista, más setup); TypeORM / Knex (menos tipado o más manual).
- **Consecuencias:** cero instalación y tipos generados. Limitaciones: SQLite **no soporta enums** en Prisma → `String` + constantes + Zod; concurrencia de escritura limitada (aceptable para un MVP); `contains` sin `mode: insensitive` (la búsqueda es insensible a mayúsculas solo para ASCII). Migrar a PostgreSQL solo exige cambiar el `provider` y volver a generar migraciones.

### ADR-04 — Autenticación con JWT sin estado (8 h)
- **Contexto:** SPA separada del backend; RN-13 exige expiración de 8 h.
- **Decisión:** JWT HS256 (`jsonwebtoken`) en cabecera `Authorization: Bearer`, guardado por el front en `localStorage`; contraseñas con `bcryptjs`. El middleware relee el usuario en BD para respetar desactivaciones.
- **Alternativas:** sesiones con cookie `httpOnly` (más seguro ante XSS, requiere store y CSRF); OAuth/proveedor externo (fuera de alcance).
- **Consecuencias:** simple para el front, el MCP server y las pruebas con Supertest. Riesgo XSS por `localStorage` mitigado porque React escapa contenido y no se usa `dangerouslySetInnerHTML`. No hay revocación de tokens individuales (mitigado por la relectura del usuario en BD).

### ADR-05 — Validación con Zod
- **Contexto:** reglas de entrada (longitudes, valores permitidos) deben estar en un solo lugar y coincidir con la documentación.
- **Decisión:** esquemas Zod por módulo (`*.schemas.ts`) aplicados con el middleware `validate`; los tipos TS se infieren con `z.infer`.
- **Alternativas:** `express-validator`, Joi, validación manual.
- **Consecuencias:** una única definición para validación y tipos; errores uniformes `400 VALIDATION_ERROR`. El `openapi.yaml` se mantiene a mano y debe revisarse cuando cambien los esquemas.

### ADR-06 — Estrategia de pruebas: Vitest + Supertest + RTL + Playwright
- **Contexto:** la calidad se demuestra con pruebas automáticas en CI (cobertura backend ≥ 70 %).
- **Decisión:** Vitest para unitarias (services, `bug-status.ts`) e integración de API con Supertest sobre `app.ts`; Vitest + React Testing Library para componentes; Playwright para el flujo E2E.
- **Alternativas:** Jest (más lento con TS/ESM), Cypress (E2E).
- **Consecuencias:** misma herramienta en back y front, compatible nativamente con Vite/TS. Las pruebas de integración usan una BD SQLite de prueba que se reinicia por suite.

### ADR-07 — Monorepo simple con `backend/` y `frontend/` independientes
- **Contexto:** un solo repositorio facilita la trazabilidad issue → rama → PR que se evalúa.
- **Decisión:** un repo con carpetas `backend/`, `frontend/`, `e2e/`, `mcp-server/`, `agent-worker/` y `demo-app/`, cada una con su `package.json`. Sin npm workspaces ni Turborepo.
- **Alternativas:** dos repositorios; monorepo con workspaces/Turborepo.
- **Consecuencias:** cero configuración extra y CI con un job por carpeta. Las constantes compartidas se duplican (backend y frontend) en lugar de un paquete común; se controla en review.

### ADR-08 — Agente IA aislado y con revisión humana
- **Contexto:** el ADMIN debe poder delegar una corrección a un usuario identificable y revisar el resultado antes de cerrar el bug. La automatización no debe tener alcance sobre el propio BugPilot.
- **Decisión:** se registra el Agente IA como `DEVELOPER` con `isAgent = true`; un proceso `agent-worker/` consume por REST los bugs `ABIERTO` asignados a esa cuenta y usa el login con `X-BugPilot-Client: agent-worker`. El worker solo opera bajo `demo-app/`, crea una rama, ejecuta pruebas y abre un PR. Deja diagnóstico, revisión de vulnerabilidades y enlace al PR como comentarios; los cambios de estado quedan en historial. Pasa a `RESUELTO` tras abrir el PR. Un ADMIN revisa el PR y cierra el bug.
- **Alternativas:** dar permisos de escritura generales al agente sobre el monorepo; crear un rol adicional para la automatización; ejecutar las correcciones dentro de la API de BugPilot.
- **Consecuencias:** las capacidades quedan separadas por usuario y directorio y las acciones del bug son auditables. El worker debe comprobar la ruta final de cada operación y limitar la rama a `demo-app/`. `X-BugPilot-Client` es solo un identificador de cliente; la contraseña sigue siendo necesaria y el header no es una frontera de seguridad por sí solo. El worker no tiene capacidad de merge o cierre.

## 9. Ciclo del Agente IA asignable

El worker es un proceso separado del backend. En el diseño previsto, consulta por REST los bugs abiertos asignados a la cuenta agente; no accede directamente a SQLite ni requiere un evento nuevo del backend. Los endpoints existentes de asignación, estado, comentarios e historial conservan la autoridad y trazabilidad.

```mermaid
flowchart TD
  A[ADMIN asigna bug a Agente IA] --> H[API guarda assigneeId e historial]
  H --> P[Worker consulta bugs ABIERTO asignados]
  P --> L[Login con credenciales y X-BugPilot-Client: agent-worker]
  L --> S[API pasa bug a EN_PROGRESO]
  S --> I[Worker inspecciona demo-app y revisa vulnerabilidades]
  I --> C[Comentario con diagnóstico y hallazgos]
  C --> B[Worker crea rama y corrige demo-app]
  B --> T[Ejecuta pruebas; activa pruebas de regresión]
  T --> PR[Abre PR y comenta su enlace]
  PR --> R[API pasa bug a RESUELTO; historial registra el cambio]
  R --> V[ADMIN revisa el PR]
  V -->|Aprueba| X[ADMIN cierra bug]
  V -->|Solicita cambios| Y[ADMIN devuelve a EN_PROGRESO con comentario]
  Y --> I
```

### Componentes y fronteras

| Componente | Lee | Escribe / ejecuta | Límite |
|---|---|---|---|
| `agent-worker/` | Bugs asignados y código bajo `demo-app/` | API REST como Agente IA; rama y PR con archivos de `demo-app/`; pruebas de la demo | Sin acceso de escritura a otros directorios; sin merge ni endpoint de cierre. |
| BugPilot API | Datos y credenciales del usuario en SQLite | Historial y comentarios; estado según RN-06/RN-17 | Valida identidad, asignación y permisos en services. |
| `demo-app/` | Datos en memoria y su propio código | Catálogo, carrito, búsqueda HTML y login | No tiene base de datos ni acceso a credenciales de BugPilot. |

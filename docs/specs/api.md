# API REST — BugPilot

> Estado: **propuesta** (issue #3). Contrato máquina: [`backend/src/docs/openapi.yaml`](../../backend/src/docs/openapi.yaml) (debe corresponder 1:1 con este documento). Swagger UI: `http://localhost:3000/api/docs`.
> Reglas: RN-01..RN-20 (`docs/specs/business-rules.md`). Modelo: [`data-model.md`](./data-model.md).

## 1. Convenciones

| Tema | Convención |
|---|---|
| Base URL | `http://localhost:3000/api` (todas las rutas de este documento son relativas a `/api`). |
| Formato | JSON UTF-8 (`Content-Type: application/json`). Fechas en ISO 8601 UTC (`2026-12-05T14:30:00.000Z`). |
| Autenticación | `Authorization: Bearer <token>` en todas las rutas excepto `GET /health` y `POST /auth/login`. Token JWT válido 8 h (RN-13). |
| Roles | `auth` = cualquier usuario autenticado y activo; `ADMIN` = solo administradores. |
| IDs | Enteros positivos. Un `:id` no numérico → `400 VALIDATION_ERROR`. |
| Validación | Zod. Los cuerpos rechazan campos desconocidos (`400 VALIDATION_ERROR`). Los textos se recortan (`trim`) antes de validar longitudes. |
| Paginación | Solo `GET /bugs`. Query `page` (≥ 1, default 1) y `pageSize` (1–100, default 10). Respuesta `{ "data": [...], "page", "pageSize", "total" }`. |
| Creación | `201 Created` con el recurso creado en el cuerpo. |
| Actualización | `200 OK` con el recurso actualizado. |
| Datos sensibles | `passwordHash` nunca aparece en una respuesta. |

### Formato de error (RN-14)

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Datos de entrada inválidos",
    "details": [{ "path": "title", "message": "Debe tener entre 5 y 120 caracteres" }]
  }
}
```

`details` es opcional y solo se envía en errores de validación (lista de `{ path, message }`).

### Catálogo de códigos de error

| HTTP | `code` | Cuándo |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Params, query o body no cumplen el esquema; JSON mal formado. |
| 400 | `COMMENT_REQUIRED` | Cierre desde `ABIERTO`/`EN_PROGRESO` sin `comment` (RN-06). |
| 401 | `UNAUTHORIZED` | Token ausente, mal formado, con firma inválida, expirado, o usuario del token inexistente/inactivo. |
| 401 | `INVALID_CREDENTIALS` | Login con email inexistente o contraseña incorrecta (mensaje genérico). |
| 403 | `USER_INACTIVE` | Login con credenciales correctas de un usuario desactivado (RN-02). |
| 403 | `AGENT_LOGIN_RESTRICTED` | Login del Agente IA sin `X-BugPilot-Client: agent-worker` (RN-16). |
| 403 | `FORBIDDEN` | Rol o propiedad insuficiente (RN-01, RN-06, RN-07, RN-08). |
| 404 | `NOT_FOUND` | Recurso (bug, usuario, usuario asignado) o ruta inexistente. |
| 409 | `EMAIL_IN_USE` | Email ya registrado. |
| 409 | `INVALID_TRANSITION` | Transición de estado no permitida por RN-06 (incluye "mismo estado"). |
| 409 | `ASSIGNEE_REQUIRED` | Pasar a `EN_PROGRESO` sin asignado, o desasignar un bug que no está `ABIERTO`. |
| 409 | `ASSIGNEE_INACTIVE` | Asignar a un usuario desactivado (RN-02). |
| 409 | `BUG_CLOSED` | Editar, asignar o comentar un bug `CERRADO` (RN-09). |
| 409 | `SELF_MODIFICATION` | Un ADMIN intenta desactivarse o quitarse el rol ADMIN a sí mismo. |
| 409 | `AGENT_IMMUTABLE` | Un ADMIN intenta cambiar el rol de la cuenta Agente IA (RN-15). |
| 500 | `INTERNAL_ERROR` | Error no controlado (mensaje genérico). |

Errores comunes a toda ruta protegida: `401 UNAUTHORIZED`. Errores comunes a toda ruta con `:id`: `400 VALIDATION_ERROR` (id inválido) y `404 NOT_FOUND`.

### Objetos de respuesta

**User** (campos públicos, incluido `isAgent`)
```json
{ "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "role": "DEVELOPER", "active": true, "isAgent": false, "createdAt": "2026-12-05T10:00:00.000Z" }
```

**UserRef** (usuario embebido en otros recursos)
```json
{ "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false }
```

`isAgent` también aparece en `reporter`, `assignee`, `author` y `user` embebidos en bugs, comentarios e historial. `passwordHash` nunca se expone.

**Bug** (elemento de lista)
```json
{
  "id": 42, "title": "Login falla con email en mayúsculas", "status": "EN_PROGRESO", "priority": "ALTA",
  "reporter": { "id": 1, "name": "Admin", "email": "admin@bugpilot.dev", "isAgent": false },
  "assignee": { "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false },
  "createdAt": "2026-12-05T10:00:00.000Z", "updatedAt": "2026-12-05T11:00:00.000Z", "closedAt": null
}
```

**BugDetail** = **Bug** + `description` + `stepsToReproduce` (string o `null`).

**Comment**
```json
{ "id": 7, "bugId": 42, "body": "Reproducido en Chrome 131.", "author": { "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false }, "createdAt": "2026-12-05T11:05:00.000Z" }
```

**HistoryEntry**
```json
{ "id": 15, "bugId": 42, "field": "status", "oldValue": "ABIERTO", "newValue": "EN_PROGRESO", "user": { "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false }, "createdAt": "2026-12-05T11:00:00.000Z" }
```

---

## 2. Health

### `GET /api/health`
- **Rol:** público.
- **Request:** sin parámetros.
- **200:**
```json
{ "status": "ok", "timestamp": "2026-12-05T10:00:00.000Z" }
```
- **Errores:** ninguno esperado (`500 INTERNAL_ERROR` ante fallo inesperado).

---

## 3. Autenticación

### `POST /api/auth/login`
- **Rol:** público.
- **Header opcional:** `X-BugPilot-Client: agent-worker`. Obligatorio solo para las credenciales del usuario con `isAgent: true` (RN-16); worker y MCP lo envían. No reemplaza las credenciales.
- **Body:**

| Campo | Tipo | Validación |
|---|---|---|
| `email` | string | Obligatorio, formato email (se normaliza a minúsculas). |
| `password` | string | Obligatorio, 1–128 caracteres (no se valida mínimo 8 aquí para no revelar reglas). |

- **200:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { "id": 1, "name": "Admin", "email": "admin@bugpilot.dev", "role": "ADMIN", "active": true, "isAgent": false, "createdAt": "2026-12-05T10:00:00.000Z" }
}
```
- **Errores:** `400 VALIDATION_ERROR`; `401 INVALID_CREDENTIALS` (email inexistente o contraseña incorrecta); `403 USER_INACTIVE` (RN-02), `AGENT_LOGIN_RESTRICTED` (credenciales correctas del agente sin la cabecera requerida).

### `GET /api/auth/me`
- **Rol:** auth.
- **200:** objeto **User** del usuario autenticado.
- **Errores:** `401 UNAUTHORIZED`.

---

## 4. Usuarios

### `GET /api/users`
- **Rol:** auth (necesario para filtros y selector de asignado). Devuelve solo campos públicos.
- **Query:**

| Param | Tipo | Validación |
|---|---|---|
| `active` | `"true"` \| `"false"` | Opcional. Si se omite, devuelve todos. |

- **Orden:** `name` ascendente. Sin paginación (pocos usuarios en el MVP).
- **200:** array de **User**.
```json
[{ "id": 1, "name": "Admin", "email": "admin@bugpilot.dev", "role": "ADMIN", "active": true, "createdAt": "2026-12-05T10:00:00.000Z" }]
```
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### `POST /api/users`
- **Rol:** ADMIN (RN-01).
- **Body:**

| Campo | Tipo | Validación |
|---|---|---|
| `name` | string | Obligatorio, 2–80. |
| `email` | string | Obligatorio, email válido, único (se normaliza a minúsculas). |
| `password` | string | Obligatorio, 8–128 (RN-13). Se guarda con bcrypt. |
| `role` | `"ADMIN"` \| `"DEVELOPER"` | Obligatorio. |

`isAgent` no es un campo aceptado: los usuarios creados por la API siempre tienen `isAgent: false` (RN-15).

- **201:** **User** creado (`active: true`).
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN` (no ADMIN), `409 EMAIL_IN_USE`.

### `PATCH /api/users/:id`
- **Rol:** ADMIN (RN-01).
- **Params:** `id` entero > 0.
- **Body** (al menos un campo):

| Campo | Tipo | Validación |
|---|---|---|
| `name` | string | Opcional, 2–80. |
| `role` | `"ADMIN"` \| `"DEVELOPER"` | Opcional. |
| `active` | boolean | Opcional. `false` = desactivar (RN-02). |

`isAgent` no se puede cambiar por esta ruta. No se permite cambiar a `DEVELOPER` el rol de la cuenta agente (RN-15).

- **Reglas:** un ADMIN no puede poner `active: false` ni `role: "DEVELOPER"` sobre sí mismo (evita quedarse sin administradores). Desactivar no desasigna bugs.
- **200:** **User** actualizado.
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 SELF_MODIFICATION`, `AGENT_IMMUTABLE`.

---

## 5. Bugs

### `GET /api/bugs`
- **Rol:** auth (todos ven todos los bugs).
- **Query:**

| Param | Tipo | Validación / semántica |
|---|---|---|
| `status` | enum estado | Opcional. Igualdad. |
| `priority` | enum prioridad | Opcional. Igualdad. |
| `assigneeId` | entero > 0 | Opcional. |
| `reporterId` | entero > 0 | Opcional. |
| `q` | string | Opcional, 1–100. Subcadena en `title` o `description` (insensible a mayúsculas solo para ASCII, limitación de SQLite). |
| `page` | entero ≥ 1 | Default 1. |
| `pageSize` | entero 1–100 | Default 10. |
| `sort` | `createdAt` \| `-createdAt` \| `updatedAt` \| `-updatedAt` | Default `-createdAt` (prefijo `-` = descendente). |

Los filtros se combinan con AND. Una página fuera de rango devuelve `data: []` con el `total` real.

- **200:**
```json
{
  "data": [{ "id": 42, "title": "Login falla con email en mayúsculas", "status": "EN_PROGRESO", "priority": "ALTA",
             "reporter": { "id": 1, "name": "Admin", "email": "admin@bugpilot.dev", "isAgent": false },
             "assignee": { "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false },
             "createdAt": "2026-12-05T10:00:00.000Z", "updatedAt": "2026-12-05T11:00:00.000Z", "closedAt": null }],
  "page": 1, "pageSize": 10, "total": 1
}
```
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### `POST /api/bugs`
- **Rol:** auth (RN-03).
- **Body:**

| Campo | Tipo | Validación |
|---|---|---|
| `title` | string | Obligatorio, 5–120 (RN-04). |
| `description` | string | Obligatorio, 10–5000 (RN-04). |
| `stepsToReproduce` | string \| null | Opcional, máximo 5000. |
| `priority` | enum prioridad | Obligatorio (RN-04, RN-05). |

- **Efectos:** `status = ABIERTO`, `reporterId = usuario actual`, `assigneeId = null` (RN-03). No genera historial (la creación es el estado inicial).
- **201:** **BugDetail**.
```json
{ "id": 43, "title": "Botón guardar no responde", "description": "Al pulsar guardar en el perfil no ocurre nada.", "stepsToReproduce": "1. Ir a perfil\n2. Pulsar Guardar", "status": "ABIERTO", "priority": "MEDIA",
  "reporter": { "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false }, "assignee": null,
  "createdAt": "2026-12-05T12:00:00.000Z", "updatedAt": "2026-12-05T12:00:00.000Z", "closedAt": null }
```
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`.

### `GET /api/bugs/:id`
- **Rol:** auth.
- **Params:** `id` entero > 0.
- **200:** **BugDetail** (incluye `reporter` y `assignee`).
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### `PATCH /api/bugs/:id`
- **Rol:** auth con reglas RN-08.
- **Params:** `id` entero > 0.
- **Body** (al menos un campo):

| Campo | Tipo | Validación |
|---|---|---|
| `title` | string | Opcional, 5–120. |
| `description` | string | Opcional, 10–5000. |
| `stepsToReproduce` | string \| null | Opcional, máximo 5000 (`null` = borrar). |
| `priority` | enum prioridad | Opcional. **Solo ADMIN**. |

- **Orden de verificación:** 1) existe (404) → 2) permisos: DEVELOPER que no es el reportero, o DEVELOPER que envía `priority` → 403 → 3) bug `CERRADO` → 409 `BUG_CLOSED`.
- **Efectos:** transacción que actualiza el bug e inserta una entrada de historial por cada campo **realmente cambiado** entre `title`, `description`, `priority` y `stepsToReproduce` (RN-10).
- **200:** **BugDetail**.
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 BUG_CLOSED`.

### `PATCH /api/bugs/:id/assign`
- **Rol:** ADMIN (RN-07).
- **Params:** `id` entero > 0.
- **Body:**

| Campo | Tipo | Validación |
|---|---|---|
| `assigneeId` | entero > 0 \| null | Obligatorio. `null` = desasignar. |

- **Orden de verificación:** 1) bug existe (404) → 2) bug `CERRADO` → 409 `BUG_CLOSED` → 3) si `assigneeId` no es null: usuario existe (404) y está activo (409 `ASSIGNEE_INACTIVE`, RN-02) → 4) si es null y el bug no está `ABIERTO` → 409 `ASSIGNEE_REQUIRED` (un bug en curso o resuelto siempre tiene responsable).
- **Efectos:** transacción con historial `field = "assigneeId"`, `oldValue`/`newValue` = id como texto o `null`. Si no cambia, responde 200 sin historial.
- **200:** **BugDetail**.
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 BUG_CLOSED`, `409 ASSIGNEE_INACTIVE`, `409 ASSIGNEE_REQUIRED`.

### `PATCH /api/bugs/:id/status`
- **Rol:** auth con reglas RN-06/RN-07.
- **Params:** `id` entero > 0.
- **Body:**

| Campo | Tipo | Validación |
|---|---|---|
| `status` | enum estado | Obligatorio. |
| `comment` | string | Opcional, 1–2000 (RN-11). Obligatorio al cerrar desde `ABIERTO`/`EN_PROGRESO`. |

- **Transiciones permitidas (RN-06):**

| Desde | Hacia | Quién | Requisitos | Efectos extra |
|---|---|---|---|---|
| `ABIERTO` | `EN_PROGRESO` | ADMIN o DEVELOPER asignado | Bug con asignado | — |
| `EN_PROGRESO` | `RESUELTO` | ADMIN o DEVELOPER asignado | — | — |
| `RESUELTO` | `EN_PROGRESO` | ADMIN o DEVELOPER asignado | — | (solución rechazada) |
| `RESUELTO` | `CERRADO` | ADMIN | — | `closedAt = now()` |
| `ABIERTO` / `EN_PROGRESO` | `CERRADO` | ADMIN | `comment` obligatorio (motivo) | `closedAt = now()` |
| `CERRADO` | `ABIERTO` | ADMIN | — | `closedAt = null` (RN-12); se conserva el asignado |

Para un usuario `isAgent: true` (RN-17), solo están permitidas las dos primeras transiciones y únicamente cuando el bug está asignado a ese usuario. No puede pedir las demás transiciones aunque sea el asignado.

- **Orden de verificación (determinista):**
  1. Bug existe → si no, `404 NOT_FOUND`.
  2. La transición está en la tabla (un cambio al mismo estado no lo está) → si no, `409 INVALID_TRANSITION`.
  3. Destino `EN_PROGRESO` y bug sin asignado → `409 ASSIGNEE_REQUIRED` ("El bug debe estar asignado").
  4. Permisos: transición solo-ADMIN pedida por DEVELOPER, o DEVELOPER que no es el asignado → `403 FORBIDDEN` (RN-07).
  5. Cierre desde `ABIERTO`/`EN_PROGRESO` sin `comment` → `400 COMMENT_REQUIRED`.
- **Efectos:** una transacción Prisma que actualiza `status` (y `closedAt` cuando aplica), inserta `BugHistory { field: "status", oldValue, newValue }` y, si viene `comment`, inserta un `Comment` del usuario actual.
- **200:** **BugDetail** actualizado.
- **Errores:** `400 VALIDATION_ERROR`, `400 COMMENT_REQUIRED`, `401 UNAUTHORIZED`, `403 FORBIDDEN`, `404 NOT_FOUND`, `409 INVALID_TRANSITION`, `409 ASSIGNEE_REQUIRED`.

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "No se puede pasar de ABIERTO a RESUELTO" } }
```

---

## 6. Comentarios

### `GET /api/bugs/:id/comments`
- **Rol:** auth.
- **Params:** `id` entero > 0.
- **Orden:** `createdAt` ascendente. Sin paginación.
- **200:** array de **Comment**.
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

### `POST /api/bugs/:id/comments`
- **Rol:** auth (cualquier usuario, aunque no esté asignado).
- **Params:** `id` entero > 0.
- **Body:**

| Campo | Tipo | Validación |
|---|---|---|
| `body` | string | Obligatorio, 1–2000 tras `trim` (RN-11). |

- **Reglas:** bug `CERRADO` → `409 BUG_CLOSED` (RN-09). No genera historial. Excepción RN-17: el usuario agente solo puede comentar bugs asignados a él.
- **201:** **Comment** creado.
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`, `409 BUG_CLOSED`.

---

## 7. Historial

### `GET /api/bugs/:id/history`
- **Rol:** auth. Solo lectura: no existen rutas para crear, editar o borrar historial (RN-10).
- **Params:** `id` entero > 0.
- **Orden:** `createdAt` ascendente (y `id` ascendente como desempate).
- **200:** array de **HistoryEntry**.
```json
[
  { "id": 14, "bugId": 42, "field": "assigneeId", "oldValue": null, "newValue": "2", "user": { "id": 1, "name": "Admin", "email": "admin@bugpilot.dev", "isAgent": false }, "createdAt": "2026-12-05T10:30:00.000Z" },
  { "id": 15, "bugId": 42, "field": "status", "oldValue": "ABIERTO", "newValue": "EN_PROGRESO", "user": { "id": 2, "name": "Ana Dev", "email": "ana@bugpilot.dev", "isAgent": false }, "createdAt": "2026-12-05T11:00:00.000Z" }
]
```
- **Errores:** `400 VALIDATION_ERROR`, `401 UNAUTHORIZED`, `404 NOT_FOUND`.

---

## 8. Dashboard

### `GET /api/dashboard/summary`
- **Rol:** auth.
- **Semántica:**

| Campo | Definición |
|---|---|
| `total` | Número total de bugs. |
| `byStatus` | Conteo por cada estado (siempre las 4 claves, con 0 si no hay). |
| `byPriority` | Conteo por cada prioridad (siempre las 4 claves). |
| `openCritical` | Bugs `CRITICA` con estado `ABIERTO` o `EN_PROGRESO`. |
| `assignedToMe` | Bugs asignados al usuario actual con estado distinto de `CERRADO`. |
| `recent` | Los 5 bugs más recientes por `createdAt` (objetos **Bug**). |

- **200:**
```json
{
  "total": 20,
  "byStatus": { "ABIERTO": 6, "EN_PROGRESO": 5, "RESUELTO": 4, "CERRADO": 5 },
  "byPriority": { "BAJA": 4, "MEDIA": 7, "ALTA": 6, "CRITICA": 3 },
  "openCritical": 2,
  "assignedToMe": 3,
  "recent": [{ "id": 20, "title": "Error 500 al exportar", "status": "ABIERTO", "priority": "CRITICA",
               "reporter": { "id": 1, "name": "Admin", "email": "admin@bugpilot.dev", "isAgent": false }, "assignee": null,
               "createdAt": "2026-12-05T12:00:00.000Z", "updatedAt": "2026-12-05T12:00:00.000Z", "closedAt": null }]
}
```
- **Errores:** `401 UNAUTHORIZED`.

---

## 9. Resumen de endpoints

| Método | Ruta | Rol | Éxito |
|---|---|---|---|
| GET | `/health` | público | 200 |
| POST | `/auth/login` | público | 200 |
| GET | `/auth/me` | auth | 200 |
| GET | `/users` | auth | 200 |
| POST | `/users` | ADMIN | 201 |
| PATCH | `/users/:id` | ADMIN | 200 |
| GET | `/bugs` | auth | 200 |
| POST | `/bugs` | auth | 201 |
| GET | `/bugs/:id` | auth | 200 |
| PATCH | `/bugs/:id` | auth (RN-08) | 200 |
| PATCH | `/bugs/:id/assign` | ADMIN | 200 |
| PATCH | `/bugs/:id/status` | auth (RN-06/07) | 200 |
| GET | `/bugs/:id/comments` | auth | 200 |
| POST | `/bugs/:id/comments` | auth | 201 |
| GET | `/bugs/:id/history` | auth | 200 |
| GET | `/dashboard/summary` | auth | 200 |

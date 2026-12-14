# Reglas de negocio — BugPilot

> **Estado:** RN-01..RN-14 existentes y RN-15..RN-20 aprobadas para "Agente IA asignable" por el director el 14-dic-2026.
> **Issue:** #33 · **Milestone:** M8 Agente IA asignable
> **Fuente de verdad:** la tabla RN-01..RN-14 de `PLAN.md` §5.1 más RN-15..RN-20 aprobadas aquí. Este documento amplía las reglas con justificación, errores y puntos de aplicación. Las ampliaciones pendientes están marcadas como **(propuesta)**; las decisiones aprobadas por el director se resumen en §7.
> **Dónde se implementan:** en los *services* del backend (`backend/src/modules/*/…service.ts`) y en los middlewares `auth` / `requireRole` / `validate`. Nunca solo en el front (el front puede ocultar botones, pero el backend siempre valida).

---

## 1. Tabla resumen (texto aprobado)

| ID | Regla |
|---|---|
| RN-01 | Roles: `ADMIN`, `DEVELOPER`. Solo ADMIN crea usuarios, cambia roles y activa/desactiva. |
| RN-02 | Un usuario desactivado no puede iniciar sesión ni ser asignado a bugs. |
| RN-03 | Cualquier usuario autenticado puede crear un bug. Estado inicial `ABIERTO`; `reporter` = usuario actual. |
| RN-04 | Obligatorios: título (5–120 caracteres), descripción (≥10), prioridad. Pasos para reproducir: opcional. |
| RN-05 | Prioridades: `BAJA`, `MEDIA`, `ALTA`, `CRITICA`. Estados: `ABIERTO`, `EN_PROGRESO`, `RESUELTO`, `CERRADO`. |
| RN-06 | Transiciones válidas (cualquier otra → error 409): `ABIERTO → EN_PROGRESO` (requiere asignado); `EN_PROGRESO → RESUELTO`; `RESUELTO → EN_PROGRESO` (solución rechazada); `RESUELTO → CERRADO` (solo ADMIN); `ABIERTO/EN_PROGRESO → CERRADO` (solo ADMIN, requiere comentario de motivo); `CERRADO → ABIERTO` (reabrir, solo ADMIN). |
| RN-07 | Solo ADMIN asigna/reasigna. Un DEVELOPER solo cambia el estado de bugs **asignados a él**. |
| RN-08 | DEVELOPER edita título/descripción/pasos solo de bugs que **él reportó**; ADMIN edita cualquiera. Solo ADMIN cambia prioridad. |
| RN-09 | Un bug `CERRADO` no se puede editar ni comentar hasta reabrirlo. |
| RN-10 | Todo cambio de estado, prioridad, asignado, título, descripción o pasos para reproducir crea un registro en el historial (campo, valor anterior, valor nuevo, usuario, fecha). El historial es **inmutable** (no hay endpoint para editarlo/borrarlo). |
| RN-11 | Comentarios: 1–2000 caracteres, inmutables. |
| RN-12 | `closedAt` se fija al cerrar y se limpia al reabrir. |
| RN-13 | Contraseñas: mínimo 8 caracteres, guardadas con bcrypt. JWT expira en 8 h. |
| RN-14 | Todos los errores responden `{ "error": { "code", "message", "details?" } }` con el HTTP status correcto (400, 401, 403, 404, 409). |
| RN-15 | El Agente IA es un usuario de sistema `DEVELOPER` con `isAgent = true`; los usuarios normales tienen `isAgent = false`. El campo se expone en respuestas públicas y no puede asignarse ni cambiarse mediante la API de administración. |
| RN-16 | El usuario Agente IA solo puede iniciar sesión si la solicitud incluye `X-BugPilot-Client: agent-worker`, además de credenciales válidas. El header identifica al cliente, no reemplaza la contraseña. |
| RN-17 | El Agente IA solo puede comentar y cambiar estado en bugs asignados a él: `ABIERTO → EN_PROGRESO` y `EN_PROGRESO → RESUELTO`. No puede crear o editar bugs, asignar, cambiar prioridad, cerrar ni reabrir bugs. |
| RN-18 | El worker solo puede leer y modificar archivos dentro de `demo-app/`; no cambia BugPilot, otros proyectos ni secretos. |
| RN-19 | Cada acción del agente sobre un bug se atribuye a la cuenta Agente IA. Asignación y cambios de estado quedan en `BugHistory`; diagnóstico, revisión de vulnerabilidades y enlace al PR quedan en comentarios inmutables. |
| RN-20 | El agente prepara una corrección probada en una rama y abre un PR. Un ADMIN humano revisa el PR y cierra el bug; el agente no hace merge ni cierra bugs. |

---

## 2. Catálogo de códigos de error

Formato único (RN-14):

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "No se puede pasar de ABIERTO a RESUELTO", "details": { "from": "ABIERTO", "to": "RESUELTO" } } }
```

| Código | HTTP | Cuándo | `message` sugerido (español) |
|---|---|---|---|
| `VALIDATION_ERROR` | 400 | Cuerpo, parámetros o query inválidos (Zod), JSON mal formado. `details` es una lista `[{ path, message }]`. | "Datos de entrada inválidos" |
| `COMMENT_REQUIRED` | 400 | Cierre desde `ABIERTO`/`EN_PROGRESO` sin `comment` de motivo (RN-06). | "El motivo de cierre es obligatorio" |
| `UNAUTHORIZED` | 401 | Token ausente, mal formado, con firma inválida, expirado, o usuario del token inexistente/desactivado. | "No autenticado" |
| `INVALID_CREDENTIALS` | 401 | Login con email inexistente o contraseña incorrecta (mismo mensaje genérico en ambos casos). | "Credenciales inválidas" |
| `USER_INACTIVE` | 403 | Login con credenciales correctas de un usuario desactivado (RN-02). | "Usuario desactivado" |
| `AGENT_LOGIN_RESTRICTED` | 403 | Login del usuario Agente IA sin `X-BugPilot-Client: agent-worker` (RN-16). | "El usuario Agente IA solo puede iniciar sesión desde agent-worker" |
| `FORBIDDEN` | 403 | Usuario autenticado sin permiso para la acción (rol o propiedad). | "No tienes permiso para esta acción" |
| `NOT_FOUND` | 404 | Bug o usuario inexistente (incluye `assigneeId` que no existe) o ruta inexistente. | "Bug no encontrado" / "Usuario no encontrado" |
| `EMAIL_IN_USE` | 409 | Crear usuario con un email ya registrado. | "El email ya está registrado" |
| `INVALID_TRANSITION` | 409 | Transición de estado no incluida en la tabla de RN-06 (incluye "mismo estado"). | "No se puede pasar de X a Y" |
| `ASSIGNEE_REQUIRED` | 409 | `ABIERTO → EN_PROGRESO` en un bug sin asignado; o desasignar un bug que no está `ABIERTO`. | "El bug debe estar asignado" |
| `ASSIGNEE_INACTIVE` | 409 | Asignar un bug a un usuario desactivado (RN-02). | "No se puede asignar a un usuario desactivado" |
| `BUG_CLOSED` | 409 | Editar, comentar o asignar un bug `CERRADO` (RN-09). | "El bug está cerrado; reábrelo para modificarlo" |
| `SELF_MODIFICATION` | 409 | Un ADMIN intenta desactivarse o quitarse el rol ADMIN a sí mismo. | "No puedes desactivarte ni quitarte el rol de administrador" |
| `AGENT_IMMUTABLE` | 409 | La administración intenta cambiar el rol de la cuenta del agente (RN-15). | "La identidad del Agente IA es administrada por el sistema" |
| `INTERNAL_ERROR` | 500 | Error no controlado. No expone stack traces. | "Error interno del servidor" |

### 2.1 Orden de evaluación de errores

Para que pruebas e implementación coincidan, cada endpoint evalúa en este orden y devuelve **el primer** error encontrado:

1. **401** autenticación (`auth` middleware).
2. **403** por rol fijo del endpoint (`requireRole('ADMIN')`), cuando el endpoint completo es solo ADMIN.
3. **400** validación de entrada (Zod).
4. **404** recurso inexistente.
5. **403** permisos que dependen del recurso (propiedad: reporter / assignee).
6. **409** conflictos de estado (`BUG_CLOSED`, `ASSIGNEE_INACTIVE`, `ASSIGNEE_REQUIRED`, `EMAIL_IN_USE`, `SELF_MODIFICATION`).

**Excepción en `PATCH /bugs/:id/status`** (orden de `api.md`): 404 → 409 `INVALID_TRANSITION` → 409 `ASSIGNEE_REQUIRED` → 403 `FORBIDDEN` → 400 `COMMENT_REQUIRED`. Los 409 se evalúan **antes** que el 403 por propiedad para cumplir el ejemplo aprobado en PLAN.md §5.6 ("un dev intenta pasar a `EN_PROGRESO` un bug `ABIERTO` sin asignado → 409 *El bug debe estar asignado*"), y `COMMENT_REQUIRED` va al final. Ver §4.3.

**Orden en `PATCH /bugs/:id/assign`** (`api.md`): bug existe (404) → bug `CERRADO` (409 `BUG_CLOSED`) → si `assigneeId` no es `null`: usuario existe (404) y activo (409 `ASSIGNEE_INACTIVE`) → si es `null` y el bug no está `ABIERTO`: 409 `ASSIGNEE_REQUIRED`.

---

## 3. Reglas ampliadas

### RN-01 — Roles y administración de usuarios

| Aspecto | Detalle |
|---|---|
| Descripción | Existen exactamente dos roles: `ADMIN` y `DEVELOPER` (constantes compartidas). Solo un ADMIN puede crear usuarios, cambiar el rol de un usuario y activarlo/desactivarlo. Al crear un usuario se indica `name`, `email`, `password` y `role`; queda `active = true`. |
| Justificación | Separar la administración del equipo del trabajo diario; evita que cualquiera se auto-otorgue privilegios. |
| Error si se viola | DEVELOPER llama a `POST /users` o `PATCH /users/:id` → **403 `FORBIDDEN`**. Rol fuera de `ADMIN`/`DEVELOPER` → **400 `VALIDATION_ERROR`**. Usuario inexistente → **404 `NOT_FOUND`**. Email duplicado → **409 `EMAIL_IN_USE`**. ADMIN que se desactiva o se quita el rol ADMIN a sí mismo → **409 `SELF_MODIFICATION`**. |
| Dónde se aplica | `POST /api/users`, `PATCH /api/users/:id` (middleware `requireRole('ADMIN')` + `users.service`). `GET /api/users` es accesible a cualquier autenticado y **nunca** devuelve `passwordHash`. |
| Detalles | Email con formato válido, único y comparado sin distinguir mayúsculas (se guarda en minúsculas). `name` obligatorio, no vacío. `PATCH /users/:id` solo permite `name`, `role` y `active` (email y contraseña no se cambian en el MVP). Los usuarios **no se borran**, se desactivan (integridad del historial). Un ADMIN no puede desactivarse ni quitarse el rol ADMIN a sí mismo (evita quedarse sin administradores) → 409 `SELF_MODIFICATION`. |

### RN-02 — Usuarios desactivados

| Aspecto | Detalle |
|---|---|
| Descripción | Un usuario con `active = false` no puede iniciar sesión ni ser asignado a bugs. |
| Justificación | Permite dar de baja a alguien sin perder la trazabilidad (sus bugs, comentarios e historial siguen apuntando a él). |
| Error si se viola | Login de usuario desactivado (con contraseña correcta) → **403 `USER_INACTIVE`**. Asignar un bug a un usuario desactivado → **409 `ASSIGNEE_INACTIVE`**. |
| Dónde se aplica | `POST /api/auth/login` (`auth.service`), `PATCH /api/bugs/:id/assign` (`bugs.service`). El middleware `auth` también rechaza tokens vigentes de usuarios desactivados (o inexistentes) con **401 `UNAUTHORIZED`**, consultando `active` en BD en cada petición (según `api.md`). |
| Detalles | Desactivar un usuario **no** desasigna sus bugs: el ADMIN debe reasignarlos manualmente. Los usuarios desactivados siguen apareciendo como autor/reporter/asignado en datos históricos. `GET /users?active=true` devuelve solo activos (para el selector de asignación). Reactivar (`active = true`) restaura el acceso. |

### RN-03 — Creación de bugs

| Aspecto | Detalle |
|---|---|
| Descripción | Cualquier usuario autenticado (ADMIN o DEVELOPER) puede crear un bug. El servidor fija `status = ABIERTO`, `reporterId = usuario actual`, `assigneeId = null`, `closedAt = null`. |
| Justificación | Cualquiera del equipo puede descubrir un bug; el estado inicial y el reporter no deben poder falsificarse. |
| Error si se viola | Sin token → **401 `UNAUTHORIZED`**. Si el cliente envía `status`, `reporterId`, `assigneeId` o `closedAt`, se **ignoran** (o se rechazan con 400 si el esquema Zod es estricto; decide `api.md`). |
| Dónde se aplica | `POST /api/bugs` (`bugs.service.create`). |
| Detalles | La creación **no** genera registro en el historial (el historial registra cambios, RN-10). La asignación se hace después con HU-08. |

### RN-04 — Campos obligatorios del bug

| Aspecto | Detalle |
|---|---|
| Descripción | `title`: obligatorio, 5–120 caracteres. `description`: obligatoria, ≥ 10 caracteres. `priority`: obligatoria, valor de RN-05. `stepsToReproduce`: opcional (puede ser `null` o vacío). |
| Justificación | Un bug sin título claro, descripción mínima o prioridad no es accionable. |
| Error si se viola | **400 `VALIDATION_ERROR`** con `details` por campo (p. ej. `[{ "path": "title", "message": "Debe tener entre 5 y 120 caracteres" }]`). |
| Dónde se aplica | `POST /api/bugs` y `PATCH /api/bugs/:id` (esquemas Zod en `bugs/schemas`). |
| Detalles | Las longitudes se miden **después de recortar espacios** (`trim`). En `PATCH`, los campos son opcionales pero si se envían deben cumplir la misma validación. **(propuesta)** Límite superior de `description` y `stepsToReproduce`: 5000 caracteres. |

### RN-05 — Catálogo de prioridades y estados

| Aspecto | Detalle |
|---|---|
| Descripción | Prioridades: `BAJA`, `MEDIA`, `ALTA`, `CRITICA`. Estados: `ABIERTO`, `EN_PROGRESO`, `RESUELTO`, `CERRADO`. |
| Justificación | Vocabulario cerrado para filtros, gráficas y máquina de estados. SQLite no tiene `enum`: se guardan como `String` y se validan con Zod + constantes TypeScript compartidas. |
| Error si se viola | Cualquier valor fuera del catálogo (en body o en query `?status=`, `?priority=`) → **400 `VALIDATION_ERROR`**. |
| Dónde se aplica | `POST /bugs`, `PATCH /bugs/:id`, `PATCH /bugs/:id/status`, `GET /bugs` (filtros), `GET /dashboard/summary` (agrupaciones). |
| Detalles | Los valores son sensibles a mayúsculas (exactamente como arriba). Orden de severidad (referencia para la UI; la API no ordena por prioridad, ver RD-04): `CRITICA > ALTA > MEDIA > BAJA`. Etiquetas de UI: Baja, Media, Alta, Crítica / Abierto, En progreso, Resuelto, Cerrado. |

### RN-06 — Máquina de estados

| Aspecto | Detalle |
|---|---|
| Descripción | Solo se permiten las transiciones de la tabla §4.1. Cualquier otra (incluido "mismo estado → mismo estado") se rechaza. |
| Justificación | Garantiza un flujo verificable: nadie cierra sin pasar por resolución, salvo un ADMIN que deja constancia del motivo. |
| Error si se viola | Transición no permitida → **409 `INVALID_TRANSITION`** (`details: { from, to }`). `ABIERTO → EN_PROGRESO` sin asignado → **409 `ASSIGNEE_REQUIRED`**. Transición solo-ADMIN pedida por DEVELOPER → **403 `FORBIDDEN`**. Cierre desde `ABIERTO`/`EN_PROGRESO` sin comentario → **400 `COMMENT_REQUIRED`**. |
| Dónde se aplica | `PATCH /api/bugs/:id/status` con body `{ status, comment? }`. Tabla de transiciones pura en `backend/src/modules/bugs/bug-status.ts` (sin BD, testeable unitariamente). |
| Detalles | Si se envía `comment` (en cualquier transición), se guarda como un **comentario normal** del bug (autor = usuario actual, misma validación de RN-11) en la **misma transacción** que el cambio de estado y el registro de historial. |

### RN-07 — Asignación y permiso para cambiar estado

| Aspecto | Detalle |
|---|---|
| Descripción | Solo un ADMIN asigna, reasigna o desasigna (`assigneeId = null`). Un DEVELOPER solo puede cambiar el estado de bugs cuyo `assigneeId` es él mismo (y solo en las transiciones no reservadas a ADMIN). |
| Justificación | El líder controla la carga de trabajo; un dev no puede mover bugs ajenos. |
| Error si se viola | DEVELOPER en `PATCH /bugs/:id/assign` → **403 `FORBIDDEN`**. DEVELOPER cambia estado de un bug no asignado a él → **403 `FORBIDDEN`** (salvo los 409 de la excepción §2.1). Asignado inexistente → **404 `NOT_FOUND`**. Asignado desactivado → **409 `ASSIGNEE_INACTIVE`**. Bug cerrado → **409 `BUG_CLOSED`**. Desasignar un bug que no está `ABIERTO` → **409 `ASSIGNEE_REQUIRED`**. |
| Dónde se aplica | `PATCH /api/bugs/:id/assign` (`requireRole('ADMIN')` + `bugs.service.assign`) y `PATCH /api/bugs/:id/status` (`bugs.service.changeStatus`). |
| Detalles | Se puede asignar a cualquier usuario **activo**, sea ADMIN o DEVELOPER. Asignar al mismo usuario que ya está asignado es una operación sin cambios: responde 200 y **no** crea historial. Un ADMIN puede cambiar el estado de cualquier bug. Desasignar (`assigneeId: null`) solo se permite si el bug está `ABIERTO`; en `EN_PROGRESO` o `RESUELTO` (un bug en curso o resuelto siempre tiene responsable) → 409 `ASSIGNEE_REQUIRED`. |

### RN-08 — Edición de bugs

| Aspecto | Detalle |
|---|---|
| Descripción | Campos editables vía `PATCH /bugs/:id`: `title`, `description`, `stepsToReproduce`, `priority`. Un DEVELOPER solo edita `title`/`description`/`stepsToReproduce` de bugs donde él es `reporter`. Un ADMIN edita cualquier bug. Solo ADMIN cambia `priority`. |
| Justificación | El reporter es dueño de la redacción del bug; la prioridad es una decisión de gestión. |
| Error si se viola | DEVELOPER edita un bug que no reportó → **403 `FORBIDDEN`**. DEVELOPER envía `priority` (aunque sea en su propio bug) → **403 `FORBIDDEN`**. Body vacío o sin campos editables → **400 `VALIDATION_ERROR`**. |
| Dónde se aplica | `PATCH /api/bugs/:id` (`bugs.service.update`). Estado y asignado **no** se cambian por este endpoint (tienen los suyos). |
| Detalles | La edición es atómica: si un campo es inválido o no permitido, no se aplica ningún cambio. Solo se crean registros de historial para los campos cuyo valor realmente cambió (RN-10). |

### RN-09 — Bugs cerrados son de solo lectura

| Aspecto | Detalle |
|---|---|
| Descripción | Mientras un bug está `CERRADO` no se puede editar (`PATCH /bugs/:id`) ni comentar (`POST /bugs/:id/comments`). Para modificarlo, un ADMIN debe reabrirlo (`CERRADO → ABIERTO`). |
| Justificación | Lo cerrado es una decisión final; reabrir deja constancia en el historial. |
| Error si se viola | **409 `BUG_CLOSED`**. |
| Dónde se aplica | `PATCH /api/bugs/:id`, `POST /api/bugs/:id/comments` y `PATCH /api/bugs/:id/assign` (asignar también es modificar; así lo define `api.md`). En `PATCH /bugs/:id/status`, cualquier transición desde `CERRADO` distinta de `→ ABIERTO` responde `INVALID_TRANSITION` (no `BUG_CLOSED`). |
| Detalles | La lectura (detalle, comentarios, historial) sigue permitida. |

### RN-10 — Historial inmutable

| Aspecto | Detalle |
|---|---|
| Descripción | Cada cambio de `status`, `priority`, `assigneeId`, `title`, `description` o `stepsToReproduce` crea **un registro por campo** en `BugHistory`: `bugId`, `userId` (quien hizo el cambio), `field`, `oldValue`, `newValue`, `createdAt`. |
| Justificación | Auditoría: saber quién cambió qué y cuándo. |
| Error si se viola | No aplica error al cliente: no existen endpoints `PUT/PATCH/DELETE` de historial (cualquier ruta inexistente → 404). Si falla la escritura del historial, falla toda la operación (transacción). |
| Dónde se aplica | Services de `PATCH /bugs/:id`, `PATCH /bugs/:id/assign`, `PATCH /bugs/:id/status`, siempre en **una transacción Prisma** junto con el cambio. Lectura: `GET /api/bugs/:id/history` (orden cronológico ascendente). |
| Detalles | Valores como texto; `null` cuando no hay valor (p. ej. `assigneeId: null → 3` al asignar por primera vez). Para `assigneeId` se guarda el id; para `stepsToReproduce`, el texto anterior y nuevo o `null`. La API de historial puede resolver el nombre del asignado a partir de `GET /users`. No se registran la creación del bug, los comentarios ni los cambios de `closedAt`. Si un `PATCH` no cambia ningún valor, no se crea registro. |

### RN-11 — Comentarios

| Aspecto | Detalle |
|---|---|
| Descripción | Cualquier usuario autenticado puede comentar cualquier bug no cerrado. `body`: 1–2000 caracteres. Los comentarios no se editan ni se borran. |
| Justificación | Conversación técnica trazable sobre el bug. |
| Error si se viola | `body` vacío, solo espacios o > 2000 → **400 `VALIDATION_ERROR`**. Bug inexistente → **404 `NOT_FOUND`**. Bug cerrado → **409 `BUG_CLOSED`**. |
| Dónde se aplica | `POST /api/bugs/:id/comments`, `GET /api/bugs/:id/comments` (orden cronológico ascendente, incluye nombre del autor). También el `comment` opcional de `PATCH /bugs/:id/status` (RN-06). |
| Detalles | Longitud medida tras `trim`. No hay endpoints de edición/borrado. |

### RN-12 — Fecha de cierre

| Aspecto | Detalle |
|---|---|
| Descripción | Al pasar a `CERRADO` (desde cualquier origen permitido) se fija `closedAt = ahora`. Al reabrir (`CERRADO → ABIERTO`) se pone `closedAt = null`. |
| Justificación | Permite medir tiempo de resolución y distinguir bugs cerrados. |
| Error si se viola | No aplica error; el cliente no puede enviar `closedAt` (se ignora o 400 según esquema). |
| Dónde se aplica | `PATCH /api/bugs/:id/status` (`bugs.service.changeStatus`). |
| Detalles | Al reabrir se **conserva** el asignado (la reapertura vuelve a `ABIERTO`; un ADMIN puede reasignar después). `updatedAt` cambia en toda modificación. |

### RN-13 — Contraseñas y sesión

| Aspecto | Detalle |
|---|---|
| Descripción | Contraseña de al menos 8 caracteres; se guarda solo su hash bcrypt (`passwordHash`). El login devuelve un JWT firmado que expira a las 8 h e incluye al menos el id y el rol del usuario. |
| Justificación | Seguridad mínima razonable para un MVP. |
| Error si se viola | Contraseña < 8 al crear usuario → **400 `VALIDATION_ERROR`**. Email inexistente o contraseña incorrecta → **401 `INVALID_CREDENTIALS`** con el **mismo** mensaje genérico ("Credenciales inválidas") para no revelar qué falló. Token expirado o mal firmado → **401 `UNAUTHORIZED`**. |
| Dónde se aplica | `POST /api/users` (hash), `POST /api/auth/login`, middleware `auth` (todas las rutas salvo `/health` y `/auth/login`). |
| Detalles | El secreto JWT viene de `.env` (`JWT_SECRET`), nunca del código. `passwordHash` jamás se devuelve en ninguna respuesta. No hay refresh token: al expirar, el front redirige a `/login`. |

### RN-14 — Formato de errores

| Aspecto | Detalle |
|---|---|
| Descripción | Toda respuesta de error usa `{ "error": { "code", "message", "details?" } }` con el HTTP status correcto (400, 401, 403, 404, 409). |
| Justificación | El front y el MCP server manejan errores de forma uniforme; las pruebas pueden verificar `code`. |
| Error si se viola | — (es la regla de formato). |
| Dónde se aplica | Middleware `errorHandler` global; errores de Zod se transforman en `VALIDATION_ERROR` con `details` por campo; rutas inexistentes → 404 `NOT_FOUND`. |
| Detalles | `message` en español y entendible para el usuario final. Códigos según el catálogo §2. |

---

## 4. Máquina de estados (RN-05, RN-06, RN-07, RN-09, RN-10, RN-12)

### 4.1 Tabla de transiciones

| # | Origen | Destino | ADMIN | DEVELOPER | Condiciones | Efectos |
|---|---|---|---|---|---|---|
| T1 | `ABIERTO` | `EN_PROGRESO` | Sí | Sí, si es el asignado | El bug **debe tener asignado** (`ASSIGNEE_REQUIRED`) | Historial `status` |
| T2 | `EN_PROGRESO` | `RESUELTO` | Sí | Sí, si es el asignado | — | Historial `status` |
| T3 | `RESUELTO` | `EN_PROGRESO` | Sí | Sí, si es el asignado | Solución rechazada; comentario opcional (recomendado) | Historial `status` |
| T4 | `RESUELTO` | `CERRADO` | Sí | No (403) | Comentario opcional | Historial `status`; `closedAt = ahora` |
| T5 | `ABIERTO` | `CERRADO` | Sí | No (403) | **Comentario de motivo obligatorio** (1–2000) | Historial `status`; comentario creado; `closedAt = ahora` |
| T6 | `EN_PROGRESO` | `CERRADO` | Sí | No (403) | **Comentario de motivo obligatorio** (1–2000) | Historial `status`; comentario creado; `closedAt = ahora` |
| T7 | `CERRADO` | `ABIERTO` | Sí | No (403) | Reabrir; comentario opcional | Historial `status`; `closedAt = null`; se conserva el asignado |

**Transiciones inválidas (409 `INVALID_TRANSITION`)** — todas las demás, por ejemplo:

| Origen | Destino inválido |
|---|---|
| `ABIERTO` | `ABIERTO`, `RESUELTO` |
| `EN_PROGRESO` | `EN_PROGRESO`, `ABIERTO` |
| `RESUELTO` | `RESUELTO`, `ABIERTO` |
| `CERRADO` | `CERRADO`, `EN_PROGRESO`, `RESUELTO` |

En todas las transiciones válidas, si se envía `comment`, se guarda como comentario (RN-11). Bug, historial y comentario se escriben en **una sola transacción**.

### 4.2 Diagrama

```mermaid
stateDiagram-v2
    [*] --> ABIERTO: crear bug (RN-03)
    ABIERTO --> EN_PROGRESO: T1 · ADMIN o dev asignado · requiere asignado
    EN_PROGRESO --> RESUELTO: T2 · ADMIN o dev asignado
    RESUELTO --> EN_PROGRESO: T3 · solución rechazada · ADMIN o dev asignado
    RESUELTO --> CERRADO: T4 · solo ADMIN
    ABIERTO --> CERRADO: T5 · solo ADMIN · motivo obligatorio
    EN_PROGRESO --> CERRADO: T6 · solo ADMIN · motivo obligatorio
    CERRADO --> ABIERTO: T7 · reabrir · solo ADMIN · closedAt = null
    note right of CERRADO
        Solo lectura (RN-09):
        no se edita ni se comenta
        hasta reabrir
    end note
```

### 4.3 Orden de validación en `PATCH /bugs/:id/status`

Pasos previos comunes (middlewares): token válido y usuario activo → si no, **401 `UNAUTHORIZED`**; esquema del body (`status` ∈ RN-05; `comment` opcional de 1–2000) → si no, **400 `VALIDATION_ERROR`**. Después, en el service (orden de `api.md`):

1. Bug existe → si no, **404 `NOT_FOUND`**.
2. `(origen, destino)` está en la tabla §4.1 → si no, **409 `INVALID_TRANSITION`**.
3. Destino `EN_PROGRESO` (T1) y `assigneeId` es `null` → **409 `ASSIGNEE_REQUIRED`**.
4. Permisos: si el usuario es DEVELOPER y (la transición es T4–T7, o no es el asignado) → **403 `FORBIDDEN`**.
5. Si es T5 o T6 y no hay `comment` → **400 `COMMENT_REQUIRED`**.
6. Transacción: actualizar `status` (y `closedAt` en T4–T7), crear `BugHistory(field="status")`, crear comentario si se envió.

---

## 5. Matriz de permisos (rol × acción)

Leyenda: **Sí** = permitido · **No** = 403 · **Propio** = solo si se cumple la condición indicada (si no, 403).

| Acción | Endpoint | ADMIN | DEVELOPER | Reglas |
|---|---|---|---|---|
| Ver estado del servicio | `GET /health` | Sí (público) | Sí (público) | — |
| Iniciar sesión | `POST /auth/login` | Sí si activo | Sí si activo | RN-02, RN-13 |
| Ver usuario actual | `GET /auth/me` | Sí | Sí | RN-13 |
| Listar usuarios (campos públicos) | `GET /users` | Sí | Sí | RN-01 |
| Crear usuario | `POST /users` | Sí | No | RN-01, RN-13 |
| Cambiar nombre / rol / activar-desactivar usuario | `PATCH /users/:id` | Sí (no a sí mismo para desactivarse o quitarse ADMIN) | No | RN-01, RN-02 |
| Crear bug | `POST /bugs` | Sí | Sí | RN-03, RN-04 |
| Listar / buscar bugs | `GET /bugs` | Sí (todos) | Sí (todos) | RN-05 |
| Ver detalle de bug | `GET /bugs/:id` | Sí | Sí | — |
| Editar título / descripción / pasos | `PATCH /bugs/:id` | Sí (cualquiera, no cerrado) | Propio: si es el reporter y no está cerrado | RN-08, RN-09, RN-10 |
| Cambiar prioridad | `PATCH /bugs/:id` | Sí (no cerrado) | No | RN-08, RN-09, RN-10 |
| Asignar / reasignar / desasignar | `PATCH /bugs/:id/assign` | Sí (asignado activo, bug no cerrado; desasignar solo en `ABIERTO`) | No | RN-02, RN-07, RN-09, RN-10 |
| `ABIERTO → EN_PROGRESO` | `PATCH /bugs/:id/status` | Sí (con asignado) | Propio: si es el asignado | RN-06, RN-07 |
| `EN_PROGRESO → RESUELTO` | `PATCH /bugs/:id/status` | Sí | Propio: si es el asignado | RN-06, RN-07 |
| `RESUELTO → EN_PROGRESO` | `PATCH /bugs/:id/status` | Sí | Propio: si es el asignado | RN-06, RN-07 |
| Cerrar (`RESUELTO → CERRADO`) | `PATCH /bugs/:id/status` | Sí | No | RN-06, RN-12 |
| Cerrar con motivo (`ABIERTO`/`EN_PROGRESO → CERRADO`) | `PATCH /bugs/:id/status` | Sí (comentario obligatorio) | No | RN-06, RN-11, RN-12 |
| Reabrir (`CERRADO → ABIERTO`) | `PATCH /bugs/:id/status` | Sí | No | RN-06, RN-12 |
| Ver comentarios | `GET /bugs/:id/comments` | Sí | Sí | RN-11 |
| Comentar | `POST /bugs/:id/comments` | Sí (no cerrado) | Sí (no cerrado) | RN-09, RN-11 |
| Editar / borrar comentario | — (no existe) | No | No | RN-11 |
| Ver historial | `GET /bugs/:id/history` | Sí | Sí | RN-10 |
| Editar / borrar historial | — (no existe) | No | No | RN-10 |
| Ver dashboard | `GET /dashboard/summary` | Sí | Sí | — |
| Acceder a `/admin/users` (front) | — | Sí | No (redirección / 403) | RN-01 |

---

## 6. Reglas derivadas para listados y dashboard

Estas reglas detallan comportamientos de PLAN.md §5.3 que no están en RN-01..RN-14. Son **(propuesta)** hasta que el director las apruebe; `api.md` define el formato exacto.

| ID | Regla (propuesta) |
|---|---|
| RD-01 | `GET /bugs`: `page` ≥ 1 (por defecto 1); `pageSize` 1–100 (por defecto 10). Valores fuera de rango → 400 `VALIDATION_ERROR`. Una página más allá del total devuelve lista vacía (200) con el `total` real. |
| RD-02 | `GET /bugs?q=`: búsqueda de texto parcial, sin distinguir mayúsculas, en `title` y `description`. |
| RD-03 | Filtros combinables con AND: `status`, `priority`, `assigneeId`, `reporterId`, `q`. |
| RD-04 | `sort`: valores admitidos `createdAt`, `-createdAt`, `updatedAt`, `-updatedAt` (prefijo `-` = descendente); por defecto `-createdAt` (más recientes primero). Cualquier otro valor → 400 `VALIDATION_ERROR`. No se ordena por `priority` ni `status`: en SQLite se guardan como texto y ordenarían alfabéticamente, no por severidad. |
| RD-05 | Dashboard: `total` = todos los bugs; `byStatus` y `byPriority` incluyen **todas** las claves del catálogo (con 0 si no hay); `openCritical` = bugs `CRITICA` con estado `ABIERTO` o `EN_PROGRESO`; `assignedToMe` = bugs asignados al usuario actual con estado distinto de `CERRADO`; `recent` = últimos 5 bugs por `createdAt` descendente. |

---

## 7. Decisiones del director aplicadas

1. `PATCH /bugs/:id/status` evalúa 404 → `INVALID_TRANSITION` → `ASSIGNEE_REQUIRED` → 403 → `COMMENT_REQUIRED`.
2. RN-10 incluye cambios reales en `stepsToReproduce`.
3. Un ADMIN no puede desactivarse ni quitarse el rol ADMIN; desasignar solo se permite en `ABIERTO`.
4. La autenticación relee el usuario activo en la base de datos en cada petición; desactivar no desasigna bugs.
5. `GET /bugs` usa `pageSize` por defecto 10, máximo 100 y solo acepta los cuatro valores de `sort` definidos en `api.md`.

## 8. Reglas aprobadas para el Agente IA (RN-15..RN-20)

### RN-15 — Identidad especial del Agente IA

Existe una cuenta especial con `role = DEVELOPER` e `isAgent = true`. Toda cuenta creada por un ADMIN mediante `POST /users` tiene `isAgent = false`. El campo es de solo lectura para clientes y se expone en toda respuesta pública que incluya usuarios. El seed mantiene la cuenta del agente. El ADMIN puede desactivarla/reactivarla según RN-02, pero no cambiar su rol; ese intento responde `409 AGENT_IMMUTABLE`.

### RN-16 — Login del Agente IA

Las credenciales del agente solo son aceptadas si la solicitud incluye exactamente `X-BugPilot-Client: agent-worker`; el cliente web no envía esa cabecera y el worker y el cliente MCP que inicia sesión como agente sí. Sin cabecera se responde `403 AGENT_LOGIN_RESTRICTED`; con contraseña incorrecta se mantiene `401 INVALID_CREDENTIALS`. La cabecera identifica al cliente, no es un secreto ni reemplaza la contraseña. Se comprueba después de validar credenciales y estado activo.

### RN-17 — Permisos del Agente IA

El agente solo puede comentar y realizar `ABIERTO → EN_PROGRESO` y `EN_PROGRESO → RESUELTO` en bugs asignados a su propio usuario. No puede crear ni editar bugs, asignar, cambiar prioridad, reabrir ni cerrar. Las acciones no permitidas responden `403 FORBIDDEN`; las transiciones inválidas siguen el orden de errores de RN-06 y §4.3. Una reasignación revoca de inmediato su permiso para actuar sobre ese bug. Las reglas son iguales por API y MCP.

### RN-18 — Límite de archivos del worker

El worker lee, escribe y ejecuta pruebas únicamente dentro de `demo-app/`. No modifica `backend/`, `frontend/`, documentación de BugPilot ni otros directorios, y no lee ni copia secretos. La rama que prepara contiene exclusivamente cambios de `demo-app/`; las rutas fuera de ese directorio se rechazan antes de leer o escribir.

### RN-19 — Trazabilidad de acciones del agente

Toda modificación del bug usa la cuenta autenticada Agente IA. Asignación y cambios de estado se registran con RN-10; diagnóstico, revisión de vulnerabilidades y enlace al PR se guardan en comentarios inmutables según RN-11. El comentario inicial resume diagnóstico y seguridad. Otro comentario incluye el enlace al PR. `RESUELTO` solo se establece después de que exista el PR y pasen las pruebas.

### RN-20 — Revisión humana, merge y cierre

El agente crea una rama, implementa una corrección con pruebas y abre un PR; nunca hace merge ni cierra el bug. Un ADMIN humano revisa el PR y decide el cierre según RN-06. Un intento del agente de pasar a `CERRADO` responde `403 FORBIDDEN`. El agente pasa a `RESUELTO` después de comentar el enlace al PR.

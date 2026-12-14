# Criterios de aceptación — BugPilot

> **Estado:** borrador del agente `product-owner` para aprobación del director del proyecto.
> **Issue:** #2 · **Milestone:** M1 Specs
> **Formato:** cada historia (HU-xx) tiene su enunciado *Como… quiero… para…*, las reglas de negocio relacionadas (ver [`business-rules.md`](business-rules.md)) y escenarios **Dado / Cuando / Entonces** numerados `AC-xx.y`. QA debe referenciar el ID del escenario en el nombre o comentario de cada prueba (p. ej. `it('AC-09.2 dev asignado pasa a EN_PROGRESO', …)`).
> **Nivel sugerido de prueba:** `API` = integración Vitest + Supertest · `UNIT` = unitaria de service · `UI` = componente React Testing Library · `E2E` = Playwright.

---

## Contexto común (datos de prueba)

Salvo que el escenario diga otra cosa, se asume:

| Alias | Rol | Estado | Notas |
|---|---|---|---|
| **Admin** | `ADMIN` | activo | — |
| **Dev1** | `DEVELOPER` | activo | — |
| **Dev2** | `DEVELOPER` | activo | — |
| **DevInactivo** | `DEVELOPER` | desactivado (`active = false`) | — |

- Contraseña válida de prueba: de al menos 8 caracteres.
- "Error `X` (HTTP)" significa respuesta con ese status y cuerpo `{ "error": { "code": "X", "message": "...", "details?": ... } }` (RN-14).
- Rutas relativas a `/api`.

---

## HU-01 — Iniciar sesión

**Como** usuario del equipo (ADMIN o DEVELOPER), **quiero** iniciar sesión con mi email y contraseña, **para** acceder a BugPilot con los permisos de mi rol.

- **Issue:** #5 (back), #13 (front) · **Reglas:** RN-02, RN-13, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-01.1 | **Dado** que Dev1 está activo, **cuando** envía `POST /auth/login` con su email y contraseña correctos, **entonces** recibe 200 con `{ token, user }`, `user` contiene `id`, `name`, `email`, `role` y **no** contiene `passwordHash`, y el token expira 8 h después de emitido. | API |
| AC-01.2 | **Dado** un email registrado, **cuando** se envía una contraseña incorrecta, **entonces** recibe error `INVALID_CREDENTIALS` (401) con mensaje "Credenciales inválidas"; **y dado** un email no registrado, el error y el mensaje son **idénticos**. | API |
| AC-01.3 | **Dado** que DevInactivo tiene la contraseña correcta, **cuando** intenta iniciar sesión, **entonces** recibe error `USER_INACTIVE` (403) y no se emite token; **y dado** que DevInactivo envía una contraseña incorrecta, recibe `INVALID_CREDENTIALS` (401). | API |
| AC-01.4 | **Dado** un body sin `email` o con email de formato inválido o sin `password`, **cuando** se envía `POST /auth/login`, **entonces** recibe error `VALIDATION_ERROR` (400) con `details` del campo. | API |
| AC-01.5 | **Dado** un token válido de Dev1, **cuando** llama a `GET /auth/me`, **entonces** recibe 200 con los datos públicos de Dev1; **y dado** que no envía token, recibe `UNAUTHORIZED` (401). | API |
| AC-01.6 | **Dado** que el usuario está en `/login`, **cuando** ingresa credenciales correctas, **entonces** es redirigido al dashboard (`/`) y ve su nombre en el layout; **cuando** ingresa credenciales incorrectas, **entonces** permanece en `/login` y ve el mensaje de error en español. | UI / E2E |

---

## HU-02 — Administrar usuarios

**Como** ADMIN, **quiero** crear usuarios, cambiar su nombre y rol, y activarlos o desactivarlos, **para** controlar quién forma parte del equipo y qué puede hacer.

- **Issue:** #6 (back), #17 (front) · **Reglas:** RN-01, RN-02, RN-13, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-02.1 | **Dado** que Admin está autenticado, **cuando** envía `POST /users` con `name`, `email` nuevo, `password` de ≥ 8 caracteres y `role: DEVELOPER`, **entonces** recibe 201 con el usuario creado (`active: true`, sin `passwordHash`), la contraseña queda guardada como hash bcrypt y el nuevo usuario puede iniciar sesión. | API |
| AC-02.2 | **Dado** que ya existe un usuario con email `dev1@…`, **cuando** Admin crea otro usuario con ese email (en mayúsculas o minúsculas), **entonces** recibe error `EMAIL_IN_USE` (409). | API |
| AC-02.3 | **Dado** que Admin crea un usuario con contraseña de 7 caracteres, o con `role` distinto de `ADMIN`/`DEVELOPER`, o sin `name`, **entonces** recibe error `VALIDATION_ERROR` (400) con `details` del campo y no se crea el usuario. | API |
| AC-02.4 | **Dado** que Dev1 está activo y tiene un bug asignado, **cuando** Admin envía `PATCH /users/:id` con `{ active: false }`, **entonces** recibe 200, Dev1 ya no puede iniciar sesión (`USER_INACTIVE`, 403), su token vigente deja de funcionar (`UNAUTHORIZED`, 401), no aparece en `GET /users?active=true` y el bug conserva su asignación; **cuando** Admin lo reactiva, Dev1 vuelve a poder iniciar sesión. | API |
| AC-02.5 | **Dado** que Admin cambia el rol de Dev1 a `ADMIN` con `PATCH /users/:id`, **cuando** Dev1 vuelve a iniciar sesión, **entonces** su token y `/auth/me` reflejan el rol `ADMIN`; **y dado** un `:id` inexistente, recibe `NOT_FOUND` (404); **y cuando** Admin intenta desactivarse o cambiarse a `DEVELOPER` a sí mismo, recibe `SELF_MODIFICATION` (409) y no cambia nada. | API |
| AC-02.6 | **Dado** que Dev1 está autenticado, **cuando** llama a `POST /users` o `PATCH /users/:id`, **entonces** recibe `FORBIDDEN` (403); **y cuando** llama a `GET /users`, recibe 200 con la lista de usuarios sin `passwordHash`. | API |

---

## HU-03 — Control de acceso por autenticación y rol

**Como** responsable del sistema, **quiero** que cada endpoint y pantalla verifique la sesión y el rol, **para** que nadie realice acciones que su rol no permite, aunque manipule el front.

- **Issue:** #6 (back), #13 (front) · **Reglas:** RN-01, RN-07, RN-13, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-03.1 | **Dado** cualquier endpoint protegido (todos salvo `GET /health` y `POST /auth/login`), **cuando** se llama sin cabecera `Authorization`, **entonces** recibe `UNAUTHORIZED` (401) con el formato RN-14. | API |
| AC-03.2 | **Dado** un token expirado (más de 8 h), con firma inválida, o perteneciente a un usuario que fue desactivado después del login, **cuando** se llama a `GET /bugs`, **entonces** recibe `UNAUTHORIZED` (401). | API |
| AC-03.3 | **Dado** que Dev1 está autenticado, **cuando** llama a un endpoint solo-ADMIN (`POST /users`, `PATCH /users/:id`, `PATCH /bugs/:id/assign`), **entonces** recibe `FORBIDDEN` (403) y no se modifica ningún dato, aunque el body sea inválido. | API |
| AC-03.4 | **Dado** que no hay sesión en el navegador, **cuando** el usuario abre `/bugs` (o cualquier ruta protegida), **entonces** es redirigido a `/login`. | UI / E2E |
| AC-03.5 | **Dado** que Dev1 tiene sesión, **cuando** abre `/admin/users`, **entonces** es redirigido (o ve una página "403 – Sin permiso") y no se muestra el enlace "Usuarios" en el menú. | UI |
| AC-03.6 | **Dado** que el token expira durante la sesión, **cuando** el front recibe un 401 de la API, **entonces** borra la sesión y redirige a `/login`. | UI |

---

## HU-04 — Crear bug

**Como** usuario autenticado, **quiero** registrar un bug con título, descripción, pasos para reproducir y prioridad, **para** que el equipo lo conozca y lo atienda.

- **Issue:** #7 (back), #14 (front) · **Reglas:** RN-03, RN-04, RN-05, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-04.1 | **Dado** que Dev1 está autenticado, **cuando** envía `POST /bugs` con título de 5–120 caracteres, descripción ≥ 10, prioridad `ALTA` y sin pasos, **entonces** recibe 201 con el bug creado: `status: ABIERTO`, `reporterId` = Dev1, `assigneeId: null`, `closedAt: null`, `stepsToReproduce` nulo/vacío. | API |
| AC-04.2 | **Dado** que el cliente envía además `status: CERRADO`, `reporterId` de otro usuario o `assigneeId`, **cuando** crea el bug, **entonces** esos valores no se aplican: el bug queda `ABIERTO`, con reporter = usuario actual y sin asignado (o se rechaza con 400, según `api.md`). | API |
| AC-04.3 | **Dado** un título de 4 caracteres, o de 121, o una descripción de 9 caracteres (tras recortar espacios), **cuando** se envía `POST /bugs`, **entonces** recibe `VALIDATION_ERROR` (400) con `details` del campo y no se crea el bug. | API |
| AC-04.4 | **Dado** que falta `priority` o vale `URGENTE`, **cuando** se envía `POST /bugs`, **entonces** recibe `VALIDATION_ERROR` (400). | API |
| AC-04.5 | **Dado** que el usuario está en `/bugs/new`, **cuando** escribe un título de menos de 5 caracteres, **entonces** ve el error de validación en vivo y el botón "Guardar" no envía la petición; **cuando** completa datos válidos y guarda, **entonces** es llevado al detalle del bug nuevo con estado "Abierto". | UI / E2E |

---

## HU-05 — Listar y buscar bugs

**Como** usuario autenticado, **quiero** ver la lista de bugs con filtros, búsqueda y paginación, **para** encontrar rápidamente los bugs que me interesan.

- **Issue:** #7 (back), #14 (front) · **Reglas:** RN-05, RN-14 · Reglas derivadas RD-01..RD-04 *(propuesta)*

| ID | Escenario | Nivel |
|---|---|---|
| AC-05.1 | **Dado** que existen 25 bugs, **cuando** Dev1 llama a `GET /bugs` sin parámetros, **entonces** recibe 200 con los 10 más recientes (orden `createdAt` descendente), `total: 25`, `page: 1`, `pageSize: 10`, y cada bug incluye estado, prioridad, reporter y asignado. | API |
| AC-05.2 | **Dado** bugs con distintos estados y prioridades, **cuando** se llama a `GET /bugs?status=ABIERTO&priority=CRITICA`, **entonces** solo se devuelven bugs que cumplen **ambos** filtros y `total` refleja el conteo filtrado; lo mismo aplica a `assigneeId` y `reporterId`. | API |
| AC-05.3 | **Dado** un bug con título "Error al guardar factura", **cuando** se busca `GET /bugs?q=FACTURA`, **entonces** el bug aparece en los resultados (búsqueda parcial sin distinguir mayúsculas en título y descripción). | API |
| AC-05.4 | **Dado** 25 bugs, **cuando** se pide `GET /bugs?page=3&pageSize=10`, **entonces** se reciben 5 bugs; **y cuando** se pide `page=4`, se recibe una lista vacía con `total: 25`. | API |
| AC-05.5 | **Dado** `GET /bugs?status=PENDIENTE` o `pageSize=0` o `pageSize=101` o `sort=priority` o `sort=campoInexistente`, **cuando** se llama, **entonces** recibe `VALIDATION_ERROR` (400); **y dado** `sort=updatedAt`, recibe 200 con los bugs en orden ascendente de `updatedAt` (valores admitidos: `createdAt`, `-createdAt`, `updatedAt`, `-updatedAt`). | API |
| AC-05.6 | **Dado** que el usuario está en `/bugs`, **cuando** selecciona el filtro "Crítica" y escribe en la búsqueda, **entonces** la tabla se actualiza con badges de estado/prioridad, la paginación se reinicia a la página 1, y si no hay resultados ve el mensaje "No se encontraron bugs". | UI |

---

## HU-06 — Ver detalle de un bug

**Como** usuario autenticado, **quiero** ver toda la información de un bug, **para** entender el problema y saber qué acciones puedo realizar.

- **Issue:** #7 (back), #15 (front) · **Reglas:** RN-05, RN-07, RN-08, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-06.1 | **Dado** un bug existente reportado por Dev1 y asignado a Dev2, **cuando** cualquier usuario autenticado llama a `GET /bugs/:id`, **entonces** recibe 200 con título, descripción, pasos, estado, prioridad, fechas (`createdAt`, `updatedAt`, `closedAt`) y los datos públicos de `reporter` y `assignee` (sin `passwordHash`). | API |
| AC-06.2 | **Dado** un id que no existe, **cuando** se llama a `GET /bugs/9999`, **entonces** recibe `NOT_FOUND` (404); **y dado** un id no numérico (`/bugs/abc`), recibe `VALIDATION_ERROR` (400). | API |
| AC-06.3 | **Dado** que Dev2 (asignado, no reporter) abre el detalle de un bug `ABIERTO`, **entonces** ve la acción "Pasar a En progreso" pero **no** ve "Editar", "Asignar" ni "Cerrar". | UI |
| AC-06.4 | **Dado** que Admin abre el detalle de un bug `RESUELTO`, **entonces** ve las acciones "Editar", "Asignar", "Cerrar" y "Rechazar solución (En progreso)", y las pestañas **Comentarios** e **Historial**. | UI |
| AC-06.5 | **Dado** un bug `CERRADO`, **cuando** cualquier usuario abre su detalle, **entonces** ve la fecha de cierre, no ve acciones de edición ni el formulario de comentario, y solo Admin ve la acción "Reabrir". | UI |

---

## HU-07 — Editar bug

**Como** reporter de un bug (o ADMIN), **quiero** corregir su título, descripción y pasos, y como ADMIN cambiar su prioridad, **para** mantener la información precisa.

- **Issue:** #8 (back), #15 (front) · **Reglas:** RN-04, RN-05, RN-08, RN-09, RN-10, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-07.1 | **Dado** un bug `ABIERTO` reportado por Dev1, **cuando** Dev1 envía `PATCH /bugs/:id` con un nuevo `title` válido, **entonces** recibe 200 con el título actualizado y se crea un registro de historial `title: <anterior> → <nuevo>` con usuario Dev1. | API |
| AC-07.2 | **Dado** un bug reportado por Dev1, **cuando** Dev2 intenta editar su descripción, **entonces** recibe `FORBIDDEN` (403) y el bug no cambia. | API |
| AC-07.3 | **Dado** un bug reportado por Dev1, **cuando** Dev1 envía `{ priority: "CRITICA" }` (solo o junto con otros campos), **entonces** recibe `FORBIDDEN` (403) y **ningún** campo se modifica. | API |
| AC-07.4 | **Dado** cualquier bug no cerrado, **cuando** Admin cambia `priority` de `MEDIA` a `CRITICA` y `description` en la misma petición, **entonces** recibe 200 y se crean **dos** registros de historial (`priority: MEDIA → CRITICA` y `description: … → …`); si un campo enviado tiene el mismo valor que antes, no genera registro. | API |
| AC-07.5 | **Dado** un bug `CERRADO`, **cuando** Admin (o su reporter) intenta editarlo, **entonces** recibe `BUG_CLOSED` (409). | API |
| AC-07.6 | **Dado** un body vacío `{}` o un `title` de 3 caracteres, **cuando** el reporter envía `PATCH /bugs/:id`, **entonces** recibe `VALIDATION_ERROR` (400) y el bug no cambia. | API |
| AC-07.7 | **Dado** un bug con pasos de reproducción, **cuando** ADMIN o su reporter cambia o borra `stepsToReproduce`, **entonces** se crea un registro `stepsToReproduce` en el historial con los valores anterior y nuevo (o `null` al borrar), dentro de la transacción de actualización. | API |

---

## HU-08 — Asignar bug

**Como** ADMIN, **quiero** asignar, reasignar o desasignar un bug a un usuario activo, **para** repartir el trabajo del equipo.

- **Issue:** #8 (back), #15 (front) · **Reglas:** RN-02, RN-07, RN-09, RN-10, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-08.1 | **Dado** un bug `ABIERTO` sin asignado, **cuando** Admin envía `PATCH /bugs/:id/assign` con `{ assigneeId: <Dev1> }`, **entonces** recibe 200, el bug queda asignado a Dev1 y se crea historial `assigneeId: null → <Dev1>`. | API |
| AC-08.2 | **Dado** un bug `ABIERTO` asignado a Dev1, **cuando** Admin lo reasigna a Dev2, **entonces** se crea historial `assigneeId: <Dev1> → <Dev2>`; **y cuando** envía `{ assigneeId: null }`, el bug queda sin asignado con historial `<Dev2> → null`; **y dado** un bug `EN_PROGRESO` o `RESUELTO`, desasignarlo devuelve `ASSIGNEE_REQUIRED` (409) y el asignado no cambia (reasignar a otro usuario activo sí se permite). | API |
| AC-08.3 | **Dado** que Dev1 está autenticado, **cuando** intenta asignar cualquier bug (incluso a sí mismo), **entonces** recibe `FORBIDDEN` (403). | API |
| AC-08.4 | **Dado** DevInactivo, **cuando** Admin intenta asignarle un bug, **entonces** recibe `ASSIGNEE_INACTIVE` (409) y el asignado no cambia; **y dado** un `assigneeId` inexistente, recibe `NOT_FOUND` (404); **y dado** un bug `CERRADO`, cualquier asignación devuelve `BUG_CLOSED` (409). | API |
| AC-08.5 | **Dado** un bug asignado a Dev1, **cuando** Admin lo asigna de nuevo a Dev1, **entonces** recibe 200 y **no** se crea registro de historial. | API |
| AC-08.6 | **Dado** que Admin abre el selector "Asignar" en el detalle, **entonces** solo aparecen usuarios activos (`GET /users?active=true`); al confirmar, el nombre del asignado se actualiza sin recargar la página. | UI |

---

## HU-09 — Cambiar estado de un bug

**Como** desarrollador asignado (o ADMIN), **quiero** avanzar el estado del bug según el flujo definido, **para** que el equipo sepa en qué punto está su resolución.

- **Issue:** #9 (back), #15 (front) · **Reglas:** RN-05, RN-06, RN-07, RN-10, RN-14 · Transiciones T1–T3 de `business-rules.md` §4.1

| ID | Escenario | Nivel |
|---|---|---|
| AC-09.1 | **Dado** un bug `ABIERTO` sin asignado, **cuando** Dev1 (o Admin) intenta pasarlo a `EN_PROGRESO`, **entonces** recibe `ASSIGNEE_REQUIRED` (409) con mensaje "El bug debe estar asignado" y el estado no cambia. | API / UNIT |
| AC-09.2 | **Dado** un bug `ABIERTO` asignado a Dev1, **cuando** Dev1 envía `PATCH /bugs/:id/status` con `{ status: "EN_PROGRESO" }`, **entonces** recibe 200, el estado cambia y se crea historial `status: ABIERTO → EN_PROGRESO` con usuario Dev1. | API |
| AC-09.3 | **Dado** un bug `EN_PROGRESO` asignado a Dev1, **cuando** Dev1 lo pasa a `RESUELTO`, **entonces** el estado cambia con su historial; **y dado** un bug `RESUELTO` asignado a Dev1, **cuando** Admin o Dev1 lo pasan a `EN_PROGRESO` con `comment: "La solución no funciona en Firefox"`, **entonces** el estado cambia, se crea el historial y el comentario queda guardado en el bug. | API |
| AC-09.4 | **Dado** un bug `EN_PROGRESO` asignado a Dev1, **cuando** Dev2 intenta pasarlo a `RESUELTO`, **entonces** recibe `FORBIDDEN` (403). | API |
| AC-09.5 | **Dado** un bug `ABIERTO` asignado a Dev1, **cuando** Admin o Dev1 intentan pasarlo directamente a `RESUELTO` (o a `ABIERTO`, mismo estado), **entonces** reciben `INVALID_TRANSITION` (409) con `details: { from: "ABIERTO", to: "RESUELTO" }`. Cada transición inválida de la tabla §4.1 tiene una prueba unitaria. | API / UNIT |
| AC-09.6 | **Dado** un `status` fuera del catálogo (`"TERMINADO"`) o un `comment` de más de 2000 caracteres, **cuando** se envía `PATCH /bugs/:id/status`, **entonces** recibe `VALIDATION_ERROR` (400). | API |
| AC-09.7 | **Dado** que una petición coincide con más de un error de negocio, **cuando** se cambia el estado, **entonces** el service responde el primero en este orden: bug inexistente (404), transición inválida (409), asignado requerido (409), permiso insuficiente (403) y motivo de cierre requerido (400). | API |

---

## HU-10 — Cerrar y reabrir bugs

**Como** ADMIN, **quiero** cerrar bugs resueltos, cerrar con motivo los que no se arreglarán y reabrir bugs cerrados, **para** mantener el control final del ciclo de vida.

- **Issue:** #9 (back), #15 (front) · **Reglas:** RN-06, RN-07, RN-09, RN-10, RN-11, RN-12, RN-14 · Transiciones T4–T7

| ID | Escenario | Nivel |
|---|---|---|
| AC-10.1 | **Dado** un bug `RESUELTO`, **cuando** Admin lo pasa a `CERRADO` (sin comentario), **entonces** recibe 200, `closedAt` queda con la fecha actual y se crea historial `status: RESUELTO → CERRADO`. | API |
| AC-10.2 | **Dado** un bug `ABIERTO` o `EN_PROGRESO`, **cuando** Admin lo pasa a `CERRADO` **sin** `comment`, **entonces** recibe `COMMENT_REQUIRED` (400) y el bug no cambia; **cuando** lo envía con `comment: "No se arreglará: comportamiento esperado"`, **entonces** el bug queda `CERRADO`, `closedAt` fijado, historial creado y el motivo aparece como comentario. | API |
| AC-10.3 | **Dado** un bug `RESUELTO` asignado a Dev1, **cuando** Dev1 intenta pasarlo a `CERRADO`, **entonces** recibe `FORBIDDEN` (403). | API |
| AC-10.4 | **Dado** un bug `CERRADO` con `closedAt` fijado, **cuando** Admin lo pasa a `ABIERTO`, **entonces** recibe 200, `closedAt` queda `null`, el asignado se conserva y se crea historial `status: CERRADO → ABIERTO`; **y cuando** Dev1 intenta reabrirlo, recibe `FORBIDDEN` (403). | API |
| AC-10.5 | **Dado** un bug `CERRADO`, **cuando** Admin intenta pasarlo a `EN_PROGRESO` o `RESUELTO`, **entonces** recibe `INVALID_TRANSITION` (409). | API / UNIT |
| AC-10.6 | **Dado** que Admin elige "Cerrar" en un bug `EN_PROGRESO` desde el detalle, **entonces** se abre un diálogo que exige el motivo antes de habilitar "Confirmar"; al confirmar, el badge cambia a "Cerrado" y el motivo aparece en la pestaña Comentarios. | UI / E2E |

---

## HU-11 — Comentar un bug

**Como** usuario autenticado, **quiero** agregar comentarios a un bug y leer los de los demás, **para** discutir el problema y su solución.

- **Issue:** #10 (back), #15 (front) · **Reglas:** RN-09, RN-11, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-11.1 | **Dado** un bug no cerrado, **cuando** Dev2 (aunque no sea reporter ni asignado) envía `POST /bugs/:id/comments` con `{ body: "Lo reproduzco en Chrome 120" }`, **entonces** recibe 201 con el comentario (autor Dev2, fecha) y aparece al final de `GET /bugs/:id/comments`. | API |
| AC-11.2 | **Dado** un `body` vacío, solo espacios o de 2001 caracteres, **cuando** se envía el comentario, **entonces** recibe `VALIDATION_ERROR` (400); **y dado** un `body` de exactamente 1 y de 2000 caracteres, se acepta (201). | API |
| AC-11.3 | **Dado** un bug `CERRADO`, **cuando** cualquier usuario intenta comentar, **entonces** recibe `BUG_CLOSED` (409); **y cuando** lee `GET /bugs/:id/comments`, recibe 200 con los comentarios existentes. | API |
| AC-11.4 | **Dado** un bug inexistente, **cuando** se envía o se pide comentarios, **entonces** recibe `NOT_FOUND` (404). | API |
| AC-11.5 | **Dado** un comentario existente, **cuando** se intenta `PATCH` o `DELETE` sobre `/bugs/:id/comments/:commentId`, **entonces** recibe 404 (no existe la ruta) y el comentario no cambia. | API |
| AC-11.6 | **Dado** que el usuario está en la pestaña Comentarios, **cuando** escribe y envía un comentario válido, **entonces** este aparece en la lista con su nombre y la fecha, y el campo de texto se limpia. | UI |

---

## HU-12 — Consultar historial de cambios

**Como** usuario autenticado, **quiero** ver el historial de cambios de un bug, **para** saber quién cambió qué, cuándo y desde qué valor.

- **Issue:** #8 y #9 (back, se genera al modificar), #15 (front) · **Reglas:** RN-10, RN-12, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-12.1 | **Dado** un bug que fue asignado a Dev1, pasado a `EN_PROGRESO` y luego a `RESUELTO`, **cuando** se llama a `GET /bugs/:id/history`, **entonces** recibe 200 con 3 registros en orden cronológico ascendente, cada uno con `field`, `oldValue`, `newValue`, usuario (id y nombre) y `createdAt`. | API |
| AC-12.2 | **Dado** un bug recién creado sin cambios, **cuando** se consulta su historial, **entonces** recibe 200 con lista vacía (la creación no genera registro). | API |
| AC-12.3 | **Dado** que una operación de cambio de estado falla a mitad (p. ej. error al escribir el historial), **entonces** ni el estado del bug ni el comentario se guardan (transacción). | UNIT / API |
| AC-12.4 | **Dado** un registro de historial, **cuando** se intenta `PUT`, `PATCH` o `DELETE` sobre `/bugs/:id/history` o `/bugs/:id/history/:hid`, **entonces** recibe 404 y el historial no cambia. | API |
| AC-12.5 | **Dado** que el usuario abre la pestaña Historial, **entonces** ve cada cambio como "<Usuario> cambió <campo> de <anterior> a <nuevo> — <fecha>", con etiquetas legibles (p. ej. "Estado: Abierto → En progreso", "Asignado: (ninguno) → Dev1"). | UI / E2E |

---

## HU-13 — Ver dashboard

**Como** usuario autenticado, **quiero** ver un resumen del estado de los bugs, **para** conocer de un vistazo la carga de trabajo y los bugs críticos.

- **Issue:** #11 (back), #16 (front) · **Reglas:** RN-05, RN-14 · Regla derivada RD-05 *(propuesta)*

| ID | Escenario | Nivel |
|---|---|---|
| AC-13.1 | **Dado** un conjunto conocido de bugs (seed de prueba), **cuando** Dev1 llama a `GET /dashboard/summary`, **entonces** recibe 200 con `total`, `byStatus` y `byPriority` cuyos conteos coinciden con los datos, e incluyen **las 4 claves** de cada catálogo aunque su valor sea 0. | API |
| AC-13.2 | **Dado** 2 bugs `CRITICA` en `ABIERTO`, 1 `CRITICA` en `EN_PROGRESO` y 1 `CRITICA` en `CERRADO`, **cuando** se consulta el resumen, **entonces** `openCritical` = 3 (según RD-05, pendiente de aprobación). | API |
| AC-13.3 | **Dado** 3 bugs asignados a Dev1 (uno de ellos `CERRADO`) y 2 asignados a Dev2, **cuando** Dev1 consulta el resumen, **entonces** `assignedToMe` = 2; **y cuando** lo consulta Dev2, `assignedToMe` = 2. | API |
| AC-13.4 | **Dado** más de 5 bugs, **cuando** se consulta el resumen, **entonces** `recent` contiene exactamente los 5 más recientes por fecha de creación, en orden descendente; **y sin token**, recibe `UNAUTHORIZED` (401). | API |
| AC-13.5 | **Dado** que el usuario abre `/`, **entonces** ve 4 tarjetas (total, abiertos, críticos abiertos, asignados a mí), una gráfica de barras por estado, una de dona por prioridad y la lista de los últimos 5 bugs con enlace a su detalle; **y dado** que se cierra un bug, al volver al dashboard los números se actualizan. | UI / E2E |

---

## HU-14 — Agente IA asignable

**Como** ADMIN, **quiero** asignar un bug al usuario especial Agente IA, **para** que prepare una corrección revisable con trazabilidad y sin cerrar el bug por sí solo.

- **Issue:** #33 · **Reglas:** RN-15..RN-20, RN-06, RN-10, RN-11, RN-14

| ID | Escenario | Nivel |
|---|---|---|
| AC-14.1 | **Dado** el usuario especial del seed, **cuando** un usuario autenticado consulta `GET /users` o un bug asignado, **entonces** la respuesta incluye `isAgent: true` para Agente IA y `isAgent: false` para usuarios normales; `passwordHash` no se expone. Los campos `isAgent` enviados en creación/edición se rechazan como inválidos y el rol de la cuenta agente no puede cambiarse. | API |
| AC-14.2 | **Dado** que las credenciales del Agente IA son correctas, **cuando** inicia sesión sin `X-BugPilot-Client: agent-worker`, **entonces** recibe `403 AGENT_LOGIN_RESTRICTED`; con la cabecera exacta recibe 200 e `user.isAgent: true`. Credenciales incorrectas continúan dando `401 INVALID_CREDENTIALS`. | API |
| AC-14.3 | **Dado** un bug asignado al Agente IA, **cuando** actúa como ese usuario, **entonces** puede pasarlo de `ABIERTO` a `EN_PROGRESO`, comentarlo y pasarlo de `EN_PROGRESO` a `RESUELTO`; cada cambio de estado identifica al agente en el historial. Un bug no asignado al agente no puede ser modificado o comentado por él. | API |
| AC-14.4 | **Dado** un usuario Agente IA autenticado, **cuando** intenta crear/editar/asignar un bug, cambiar su prioridad, reabrirlo o pasarlo a `CERRADO`, **entonces** no obtiene permiso para la acción; un ADMIN sí puede cerrar el bug después de revisar el PR. | API |
| AC-14.5 | **Dado** el seed, **cuando** se listan los 3 bugs dirigidos a `demo-app/`, **entonces** están en `ABIERTO`, sin asignado, y sus títulos, descripciones y pasos coinciden exactamente con las tres entradas de `demo-app/PLANTED_BUGS.md`. | API / Datos |
| AC-14.6 | **Dado** `demo-app/`, **cuando** se ejecutan sus pruebas, **entonces** los flujos normales de catálogo, carrito, búsqueda y login pasan; cada vulnerabilidad/bug plantado tiene una prueba de regresión `it.skip` cuyo nombre empieza `bug plantado:`. | UNIT / API |
| AC-14.7 | **Dado** que el worker toma un bug asignado, **cuando** completa el ciclo, **entonces** inspecciona solo `demo-app/`, comenta diagnóstico y revisión de vulnerabilidades, implementa y prueba en una rama, abre un PR y comenta el enlace antes de pasar el bug a `RESUELTO`; nunca hace merge ni cierra el bug. El ADMIN revisa el PR y decide el cierre. | Integración / Revisión |
| AC-14.8 | Dado que el worker atiende un bug, cuando ejecuta las pruebas, entonces la prueba `bug plantado:` correspondiente aparece como `passed`; si está `skipped`, no crea commit ni marca el bug resuelto. | UNIT / Integración |
| AC-14.9 | Dado el endpoint de tienda `POST /api/report-bug`, cuando una IP supera cinco solicitudes en un minuto, entonces recibe `429` con `{ error: { code, message } }` conforme a RN-14. | API |

## Matriz de trazabilidad HU → reglas → issues

| HU | Título | Reglas | Issue back | Issue front | Escenarios |
|---|---|---|---|---|---|
| HU-01 | Iniciar sesión | RN-02, RN-13, RN-14 | #5 | #13 | AC-01.1 – AC-01.6 |
| HU-02 | Administrar usuarios | RN-01, RN-02, RN-13, RN-14 | #6 | #17 | AC-02.1 – AC-02.6 |
| HU-03 | Control de acceso | RN-01, RN-07, RN-13, RN-14 | #6 | #13 | AC-03.1 – AC-03.6 |
| HU-04 | Crear bug | RN-03, RN-04, RN-05, RN-14 | #7 | #14 | AC-04.1 – AC-04.5 |
| HU-05 | Listar y buscar | RN-05, RN-14, RD-01..04 | #7 | #14 | AC-05.1 – AC-05.6 |
| HU-06 | Detalle | RN-05, RN-07, RN-08, RN-14 | #7 | #15 | AC-06.1 – AC-06.5 |
| HU-07 | Editar | RN-04, RN-05, RN-08, RN-09, RN-10, RN-14 | #8 | #15 | AC-07.1 – AC-07.6 |
| HU-08 | Asignar | RN-02, RN-07, RN-09, RN-10, RN-14 | #8 | #15 | AC-08.1 – AC-08.6 |
| HU-09 | Cambiar estado | RN-05, RN-06, RN-07, RN-10, RN-14 | #9 | #15 | AC-09.1 – AC-09.6 |
| HU-10 | Cerrar y reabrir | RN-06, RN-07, RN-09, RN-10, RN-11, RN-12, RN-14 | #9 | #15 | AC-10.1 – AC-10.6 |
| HU-11 | Comentarios | RN-09, RN-11, RN-14 | #10 | #15 | AC-11.1 – AC-11.6 |
| HU-12 | Historial | RN-10, RN-12, RN-14 | #8, #9 | #15 | AC-12.1 – AC-12.5 |
| HU-13 | Dashboard | RN-05, RN-14, RD-05 | #11 | #16 | AC-13.1 – AC-13.5 |
| HU-14 | Agente IA asignable | RN-06, RN-10, RN-11, RN-14..RN-20 | #33 | — | AC-14.1 - AC-14.9 |

### Cobertura de reglas por escenarios

| Regla | Escenarios que la verifican |
|---|---|
| RN-01 | AC-02.1, AC-02.5, AC-02.6, AC-03.3, AC-03.5 |
| RN-02 | AC-01.3, AC-02.4, AC-08.4, AC-08.6 |
| RN-03 | AC-04.1, AC-04.2 |
| RN-04 | AC-04.3, AC-04.5, AC-07.6 |
| RN-05 | AC-04.4, AC-05.2, AC-05.5, AC-09.6, AC-13.1 |
| RN-06 | AC-09.1, AC-09.2, AC-09.3, AC-09.5, AC-09.7, AC-10.1, AC-10.2, AC-10.4, AC-10.5 |
| RN-07 | AC-08.1, AC-08.3, AC-09.2, AC-09.4, AC-10.3 |
| RN-08 | AC-07.1, AC-07.2, AC-07.3, AC-07.4, AC-06.3 |
| RN-09 | AC-07.5, AC-08.4, AC-11.3, AC-06.5 |
| RN-10 | AC-07.1, AC-07.4, AC-07.7, AC-08.1, AC-08.2, AC-08.5, AC-09.2, AC-12.1 – AC-12.4 |
| RN-11 | AC-09.3, AC-10.2, AC-11.1, AC-11.2, AC-11.5 |
| RN-12 | AC-10.1, AC-10.2, AC-10.4 |
| RN-13 | AC-01.1, AC-01.2, AC-02.1, AC-02.3, AC-03.2 |
| RN-14 | Todos los escenarios de error (verifican `error.code`) |
| RN-15 | AC-14.1 |
| RN-16 | AC-14.2 |
| RN-17 | AC-14.3, AC-14.4 |
| RN-18 | AC-14.7 |
| RN-19 | AC-14.3, AC-14.7 |
| RN-20 | AC-14.4, AC-14.7 |

### Flujo E2E principal (PLAN.md §9 P7)

Encadena AC-01.6 → AC-04.5 → AC-08.1 → AC-09.2 → AC-11.6 → AC-09.3 → AC-10.1 → AC-12.5 → AC-13.5: *login admin → crear bug → asignar a dev → login dev → EN_PROGRESO → comentar → RESUELTO → login admin → CERRADO → verificar historial y dashboard.*

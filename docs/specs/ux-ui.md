# Especificación UX/UI — BugPilot

> **Issue:** #4 · **Autor:** agente `frontend-dev` · **Estado:** borrador para aprobación del director humano
> **Fuentes de verdad:** `PLAN.md` §1, §5.1 (RN-01..RN-14), §5.3 (endpoints), §5.5 (pantallas). Ante cualquier contradicción con `business-rules.md` o `api.md`, **ganan esos documentos** y este archivo se actualiza.

> **Nota importante (seguridad):** ocultar o deshabilitar botones según el rol es **solo UX**. La autorización real vive en el **backend** (middleware `requireRole` + validaciones en los services). El frontend **no** replica reglas de negocio como fuente de verdad: si el backend rechaza una acción (401/403/409), la UI muestra el mensaje que devuelve el backend (`error.message`, formato RN-14) y no asume que la acción se hizo.

---

## 1. Principios de diseño

| Principio | Cómo se aplica |
|---|---|
| **Simple** | Una tarea principal por pantalla. Máximo una acción primaria visible (botón azul). Sin animaciones decorativas. |
| **Claro** | Estado y prioridad siempre visibles como badges con **texto** (nunca solo color). Mensajes de error que dicen qué pasó y qué hacer. |
| **Accesible** | WCAG 2.1 AA: contraste ≥ 4.5:1 en texto, foco visible, todo operable con teclado, `label` en todos los campos (ver §7). |
| **En español** | Toda la UI en español (es-PA). Los valores técnicos (`EN_PROGRESO`) se muestran con etiqueta legible ("En progreso"). Fechas con `Intl.DateTimeFormat('es-PA')`, p. ej. "6 dic 2026, 14:30". |
| **Coherente** | Mismos componentes base en todas las pantallas (§2.4). Mismos textos para las mismas acciones. |
| **Honesta** | La UI refleja lo que respondió el servidor: no hay actualizaciones optimistas en cambios de estado/asignación; se recarga el bug tras cada acción exitosa. |

---

## 2. Guía visual

### 2.1 Paleta base (clases Tailwind)

| Uso | Clase | Notas de contraste |
|---|---|---|
| Fondo de la app | `bg-gray-50` | — |
| Superficies (cards, tablas, modales) | `bg-white` + `border border-gray-200` | — |
| Texto principal | `text-gray-900` | 17.7:1 sobre blanco |
| Texto secundario | `text-gray-600` | 7.6:1 sobre blanco (no usar `gray-400` para texto) |
| Primario (acciones) | `bg-blue-700 hover:bg-blue-800 text-white` | 6.7:1 |
| Peligro (cerrar bug, desactivar) | `bg-red-700 hover:bg-red-800 text-white` | 6.5:1 |
| Éxito (toast) | `bg-green-50 text-green-800 border-green-300` | ≥ 7:1 |
| Error (texto de campo / alerta) | `text-red-700`, alerta `bg-red-50 text-red-800 border-red-300` | ≥ 6:1 |
| Anillo de foco | `focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2` | Visible sobre blanco y gris |

### 2.2 Badges de estado (forma: píldora `rounded-full`)

| Valor (API) | Etiqueta UI | Clases Tailwind | Contraste aprox. |
|---|---|---|---|
| `ABIERTO` | Abierto | `bg-blue-100 text-blue-800` | 8.2:1 |
| `EN_PROGRESO` | En progreso | `bg-violet-100 text-violet-800` | 8.0:1 |
| `RESUELTO` | Resuelto | `bg-green-100 text-green-800` | 6.6:1 |
| `CERRADO` | Cerrado | `bg-gray-200 text-gray-800` | 10.4:1 |

### 2.3 Badges de prioridad (forma: rectángulo `rounded-md` con punto `●` a la izquierda)

| Valor (API) | Etiqueta UI | Clases Tailwind | Contraste aprox. |
|---|---|---|---|
| `BAJA` | Baja | `bg-slate-100 text-slate-700` | 9.0:1 |
| `MEDIA` | Media | `bg-yellow-100 text-yellow-800` | 6.0:1 |
| `ALTA` | Alta | `bg-orange-100 text-orange-800` | 5.9:1 |
| `CRITICA` | Crítica | `bg-red-700 text-white font-semibold` | 6.5:1 |

- Estado y prioridad usan **formas distintas** (píldora vs. rectángulo con punto) para no depender solo del color.
- Las etiquetas se definen en un único mapa compartido del front (`STATUS_LABELS`, `PRIORITY_LABELS`) a partir de las constantes `ABIERTO…`, `BAJA…`.
- Mismos colores en las gráficas del dashboard (usar el tono `-500`/`-600` de cada color como relleno de barra/sector, con leyenda textual).

### 2.4 Tipografía

- Fuente del sistema: `font-sans` (stack por defecto de Tailwind). Tamaño base 16 px (`text-base`).
- Títulos de página: `text-2xl font-semibold`. Títulos de sección/card: `text-lg font-semibold`. Texto de tabla y formularios: `text-sm`/`text-base`. Badges: `text-xs font-medium`.
- Interlineado por defecto de Tailwind; descripciones largas con `whitespace-pre-wrap` para respetar saltos de línea.

### 2.5 Espaciado y layout

- Escala Tailwind de 4 px. Padding de página `p-4 md:p-6`; separación entre secciones `space-y-6`; dentro de cards `p-4`; entre campos de formulario `space-y-4`.
- Ancho máximo del contenido `max-w-6xl mx-auto`; formularios `max-w-2xl`.
- Breakpoints: móvil `< md` (768 px), escritorio `≥ md`.
- **Layout autenticado:** barra superior con logo "BugPilot", navegación (Dashboard, Bugs, Usuarios* solo ADMIN), nombre del usuario + badge de rol y botón "Cerrar sesión". En móvil la navegación se colapsa en un botón "Menú" (`aria-expanded`).

### 2.6 Componentes base

| Componente | Variantes / props clave | Reglas de comportamiento |
|---|---|---|
| `Button` | `variant: primary \| secondary \| danger \| ghost`, `loading`, `disabled`, `type` | En `loading` muestra `Spinner` + texto ("Guardando…") y queda deshabilitado para evitar doble envío. Altura mínima 40 px. |
| `Input` / `Textarea` | `label` (obligatorio), `error`, `hint`, `required`, `maxLength` | `label` asociado por `htmlFor`/`id`. Error debajo en `text-red-700` con `aria-describedby` y `aria-invalid="true"`. Contador de caracteres opcional (`hint`). |
| `Select` | `label`, `options`, `placeholder`, `error` | `<select>` nativo (accesible por defecto). |
| `Badge` | `kind: status \| priority`, `value` | Renderiza etiqueta legible + `aria-label` (§7). |
| `Card` | `title?`, `children` | Contenedor `bg-white rounded-lg border shadow-sm p-4`. |
| `Table` | `columns`, `rows`, `caption` | `<table>` semántica con `<caption class="sr-only">` y `<th scope="col">`. En móvil se renderiza como lista de `Card` (§8). |
| `Modal` | `title`, `open`, `onClose` | `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; atrapa el foco, `Esc` cierra, al cerrar devuelve el foco al botón que lo abrió. |
| `Tabs` | `tabs: {id,label}[]` | Patrón WAI-ARIA: `role="tablist"/"tab"/"tabpanel"`, flechas ←/→ para cambiar pestaña. |
| `Toast` | `type: success \| error \| info`, `message` | Esquina superior derecha, desaparece a los 5 s (los de error permanecen hasta cerrarlos). Contenedor `aria-live="polite"` (`assertive` para errores). |
| `EmptyState` | `title`, `description`, `action?` | Ícono neutro + texto + acción opcional (p. ej. "Crear el primer bug"). |
| `Spinner` | `label` | `role="status"` con texto oculto "Cargando…". |
| `ErrorAlert` | `message`, `onRetry?` | `role="alert"`, botón "Reintentar" cuando aplique. |

---

## 3. Mapa de navegación y rutas

### 3.1 Rutas

| Ruta | Pantalla | Acceso | Guarda |
|---|---|---|---|
| `/login` | Login | Público | Si ya hay sesión válida → redirige a `/`. |
| `/` | Dashboard | Autenticado | Sin token → `/login`. |
| `/bugs` | Lista de bugs | Autenticado | Sin token → `/login`. |
| `/bugs/new` | Nuevo bug | Autenticado (RN-03: cualquier rol) | Sin token → `/login`. |
| `/bugs/:id` | Detalle de bug | Autenticado | Sin token → `/login`. `id` no numérico o 404 → estado "Bug no encontrado". |
| `/admin/users` | Administración de usuarios | Solo `ADMIN` | Sin token → `/login`. `DEVELOPER` → redirige a `/` con toast "No tienes permiso para acceder a esa sección." |
| `*` | No encontrada | — | Página "Página no encontrada" con enlace "Ir al dashboard". |

**Guardas (componentes de ruta):**
- `ProtectedRoute`: si no hay token en `AuthContext` → `<Navigate to="/login" state={{ from }} />`. Tras login se vuelve a `from` (o `/`).
- `RoleRoute roles={['ADMIN']}`: si el rol del usuario no está en la lista → redirige a `/`.
- Al iniciar la app con token guardado, se llama a `GET /api/auth/me` para validar la sesión (muestra `Spinner` de pantalla completa mientras tanto).
- **Cualquier respuesta 401** del cliente API → se borra la sesión y se redirige a `/login` con el aviso "Tu sesión expiró. Inicia sesión de nuevo." (JWT de 8 h, RN-13).

### 3.2 Diagrama de navegación

```mermaid
flowchart TD
  START([Abrir app]) --> TOK{¿Hay token válido?<br/>GET /auth/me}
  TOK -- No --> LOGIN[/login<br/>Login/]
  TOK -- Sí --> DASH
  LOGIN -- Credenciales OK --> DASH["/ Dashboard"]
  DASH --> LIST["/bugs Lista de bugs"]
  DASH -- clic en bug reciente --> DETAIL
  DASH -- tarjeta 'Asignados a mí' --> LIST
  LIST -- botón 'Nuevo bug' --> NEW["/bugs/new Nuevo bug"]
  LIST -- clic en fila --> DETAIL["/bugs/:id Detalle"]
  NEW -- creado --> DETAIL
  NEW -- Cancelar --> LIST
  DETAIL -- Volver --> LIST
  DASH --> ROLE{¿Rol ADMIN?}
  ROLE -- Sí --> USERS["/admin/users Usuarios"]
  ROLE -- No --> DASH
  DASH & LIST & DETAIL & USERS -- Cerrar sesión / 401 --> LOGIN
```

---

## 4. Cliente API y manejo de errores (contrato de UI)

- Todas las llamadas pasan por `src/api/` (cliente tipado) con base `/api` y cabecera `Authorization: Bearer <token>`.
- Los errores se leen con el formato RN-14 `{ error: { code, message, details? } }`.
- **Regla de presentación:** la UI muestra `error.message` del backend. Si no existe (error de red o respuesta no JSON) usa el mensaje por defecto:

| Situación | Mensaje por defecto en la UI |
|---|---|
| Sin conexión / error de red | "No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo." |
| 400 con `details` | Errores asignados a cada campo del formulario (por nombre de campo); encabezado "Revisa los campos marcados." |
| 400 sin `details` | "La solicitud no es válida." |
| 401 | "Tu sesión expiró. Inicia sesión de nuevo." (excepto en login, ver §5.1) |
| 403 | "No tienes permiso para realizar esta acción." |
| 404 | "El recurso solicitado no existe." |
| 409 | Siempre se muestra `error.message` del backend (p. ej. "El bug debe estar asignado"). Fallback: "La acción no es válida para el estado actual del bug." |
| 5xx | "Ocurrió un error inesperado. Inténtalo más tarde." |

---

## 5. Pantallas

### 5.1 Login (`/login`)

**Objetivo:** que un usuario activo inicie sesión con email y contraseña.

```
+--------------------------------------------------+
|                                                  |
|                 [logo] BugPilot                  |
|        Gestión de bugs para tu equipo            |
|                                                  |
|   +------------------------------------------+   |
|   | Iniciar sesión                           |   |
|   |                                          |   |
|   | Correo electrónico *                     |   |
|   | [ usuario@empresa.com               ]    |   |
|   | Contraseña *                             |   |
|   | [ ********                     ] [Ver]   |   |
|   |                                          |   |
|   | (!) Correo o contraseña incorrectos.     |   |
|   |                                          |   |
|   | [        Iniciar sesión         ]        |   |
|   +------------------------------------------+   |
+--------------------------------------------------+
```

| Aspecto | Detalle |
|---|---|
| Elementos | Campo email (`type="email"`, `autocomplete="email"`), campo contraseña (`type="password"`, `autocomplete="current-password"`) con botón "Ver/Ocultar" (`aria-pressed`), botón "Iniciar sesión", `ErrorAlert`. |
| Endpoint | `POST /api/auth/login` `{email, password}` → `{token, user}`. Guarda token + usuario en `AuthContext` (y `localStorage`). Redirige a `from` o `/`. |
| Acciones por rol | Igual para ambos roles. |
| Carga | Botón en `loading` ("Ingresando…"), campos deshabilitados. |
| Vacío | N/A. |
| Error | 401/400 del backend → `ErrorAlert` con `error.message` (p. ej. credenciales inválidas o usuario desactivado, RN-02). Fallback 401: "Correo o contraseña incorrectos." Red: mensaje de §4. El foco se mueve al `ErrorAlert`. |

**Validaciones (al enviar y al salir del campo):**

| Campo | Regla | Mensaje |
|---|---|---|
| Correo | Requerido | "El correo es obligatorio." |
| Correo | Formato email | "Ingresa un correo válido." |
| Contraseña | Requerida | "La contraseña es obligatoria." |

> No se valida longitud mínima en login (eso aplica al crear usuarios, RN-13), para no revelar información.

---

### 5.2 Dashboard (`/`)

**Objetivo:** dar una visión rápida del estado del proyecto y del trabajo propio.

```
+------------------------------------------------------------------+
| BugPilot   Dashboard  Bugs  Usuarios*        Ana (ADMIN) [Salir] |
+------------------------------------------------------------------+
| Dashboard                                          [+ Nuevo bug] |
|                                                                  |
| +-------------+ +-------------+ +----------------+ +-------------+|
| | Total       | | Abiertos    | | Críticos       | | Asignados   ||
| |    42       | |    12       | | abiertos  3    | | a mí   5    ||
| +-------------+ +-------------+ +----------------+ +-------------+|
|                                                                  |
| +------------------------------+ +-----------------------------+ |
| | Bugs por estado              | | Bugs por prioridad          | |
| |  ##                          | |        .---.                | |
| |  ##  ##                      | |      /  o  \   ● Baja  10   | |
| |  ##  ##  ##  ##              | |      \     /   ● Media 15   | |
| |  Abi EnP Res Cer             | |        '---'   ● Alta   9   | |
| +------------------------------+ |                ● Crítica 8  | |
|                                  +-----------------------------+ |
| Últimos bugs                                                     |
| +--------------------------------------------------------------+ |
| | #42 Error al guardar perfil   [Abierto] [● Crítica]  hace 2h | |
| | #41 Botón desalineado         [En progreso] [● Baja] hace 5h | |
| | ... (5 filas)                                                | |
| +--------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

| Aspecto | Detalle |
|---|---|
| Elementos | 4 tarjetas (Total, Abiertos, Críticos abiertos, Asignados a mí); gráfica de barras por estado (Recharts `BarChart`); gráfica de dona por prioridad (Recharts `PieChart` con `innerRadius`); lista de los 5 últimos bugs (id, título, badges, fecha relativa). Botón "Nuevo bug". |
| Endpoint | `GET /api/dashboard/summary` → `{total, byStatus, byPriority, openCritical, assignedToMe, recent[]}`. Tarjeta "Abiertos" = `byStatus.ABIERTO`. "Críticos abiertos" = `openCritical`. "Asignados a mí" = `assignedToMe`. Últimos = primeros 5 de `recent[]`. |
| Navegación | Clic en tarjeta "Asignados a mí" → `/bugs?assigneeId=<miId>`; "Críticos abiertos" → `/bugs?priority=CRITICA&status=ABIERTO`; "Abiertos" → `/bugs?status=ABIERTO`; clic en bug reciente → `/bugs/:id`. |
| Acciones por rol | ADMIN y DEVELOPER ven lo mismo (los datos los calcula el backend). |
| Carga | Esqueletos grises (`animate-pulse`) en tarjetas y gráficas; `Spinner` con "Cargando dashboard…". |
| Vacío | Si `total = 0`: tarjetas en 0, gráficas reemplazadas por `EmptyState` "Aún no hay bugs registrados." con acción "Crear el primer bug" (→ `/bugs/new`). |
| Error | `ErrorAlert` "No se pudo cargar el dashboard." + botón "Reintentar". |

**Accesibilidad de gráficas:** cada gráfica tiene título visible, `role="img"` con `aria-label` resumen (p. ej. "Bugs por estado: Abierto 12, En progreso 8, Resuelto 10, Cerrado 12") y una tabla `sr-only` con los mismos datos.

---

### 5.3 Lista de bugs (`/bugs`)

**Objetivo:** encontrar bugs rápidamente con filtros, búsqueda y paginación.

```
+------------------------------------------------------------------+
| Bugs                                               [+ Nuevo bug] |
|                                                                  |
| Buscar               Estado        Prioridad     Asignado        |
| [ título o desc.. ]  [Todos   v]   [Todas    v]  [Todos      v]  |
| Ordenar              [x] Solo mis bugs       [Limpiar filtros]   |
| [Más recientes v]                                                |
|                                                                  |
| +----+-----------------------+-----------+---------+-------+----+|
| | #  | Título                | Estado    | Prior.  |Asign. |Act.||
| +----+-----------------------+-----------+---------+-------+----+|
| | 42 | Error al guardar...   |[Abierto]  |[●Crít.] | —     |2h  ||
| | 41 | Botón desalineado     |[En prog.] |[●Baja]  | Luis  |5h  ||
| | .. |                       |           |         |       |    ||
| +----+-----------------------+-----------+---------+-------+----+|
|                                                                  |
| Mostrando 1–10 de 42      [< Anterior] Página 1 de 5 [Siguiente >]|
+------------------------------------------------------------------+
```

| Aspecto | Detalle |
|---|---|
| Elementos | Búsqueda (`q`, con *debounce* de 300 ms), selects Estado / Prioridad / Asignado (incluye "Sin asignar" solo si `api.md` lo soporta; si no, se omite), orden, casilla "Solo mis bugs" (atajo de `assigneeId = usuario actual`), botón "Limpiar filtros", tabla (id, título, estado, prioridad, asignado, reportado por, actualizado), paginación (10 por página). |
| Endpoints | `GET /api/bugs?status&priority&assigneeId&reporterId&q&page&pageSize&sort`; `GET /api/users` para poblar el filtro "Asignado". |
| Estado en URL | Filtros, página y orden se sincronizan con los *query params* (se puede compartir/recargar). Cambiar un filtro reinicia a página 1. |
| Acciones por rol | Ambos roles: ver, filtrar, crear (RN-03). No hay acciones de edición en la lista. |
| Carga | Filas esqueleto (5) dentro de la tabla; los filtros siguen usables. `aria-busy="true"` en la tabla. |
| Vacío (sin bugs) | `EmptyState` "Aún no hay bugs registrados." + "Crear el primer bug". |
| Vacío (con filtros) | `EmptyState` "No hay bugs que coincidan con los filtros." + botón "Limpiar filtros". |
| Error | `ErrorAlert` "No se pudo cargar la lista de bugs." + "Reintentar". |

Cada fila es un enlace (`<a>` en el título) a `/bugs/:id`; toda la fila es clicable pero el foco de teclado va al enlace del título.

---

### 5.4 Nuevo bug (`/bugs/new`)

**Objetivo:** registrar un bug con los datos mínimos (RN-03, RN-04).

```
+------------------------------------------------------------------+
| < Volver a bugs                                                  |
| Nuevo bug                                                        |
|                                                                  |
| Título *                                              23 / 120   |
| [ Error al guardar el perfil                               ]     |
|                                                                  |
| Descripción *                                                    |
| [ Al pulsar "Guardar" aparece una pantalla en blanco...    ]     |
| [                                                          ]     |
|                                                                  |
| Pasos para reproducir (opcional)                                 |
| [ 1. Ir a Perfil  2. Cambiar nombre  3. Guardar            ]     |
|                                                                  |
| Prioridad *                                                      |
| [ Selecciona una prioridad   v]                                  |
|                                                                  |
|                              [Cancelar]  [   Crear bug   ]       |
+------------------------------------------------------------------+
```

| Aspecto | Detalle |
|---|---|
| Elementos | Título (con contador), Descripción (textarea), Pasos para reproducir (textarea, opcional), Prioridad (select Baja/Media/Alta/Crítica, sin valor por defecto), botones "Cancelar" y "Crear bug". |
| Endpoint | `POST /api/bugs` `{title, description, stepsToReproduce?, priority}`. El estado (`ABIERTO`) y el reporter los fija el backend (RN-03); la UI **no** los envía. |
| Acciones por rol | ADMIN y DEVELOPER pueden crear (RN-03). |
| Carga (envío) | Botón "Creando…" deshabilitado. |
| Éxito | Toast "Bug creado correctamente." y navegación a `/bugs/:id` del nuevo bug. |
| Error | 400 con `details` → errores por campo. Otro error → `ErrorAlert` arriba del formulario con el mensaje de §4. Los datos escritos **no** se pierden. |
| Salida con cambios | "Cancelar" con datos escritos → confirmación "¿Descartar los cambios? Lo que escribiste se perderá." [Seguir editando] [Descartar]. |

**Validación en vivo** (se valida al salir del campo y luego en cada cambio; el botón "Crear bug" siempre está habilitado y al pulsarlo con errores se enfoca el primer campo inválido):

| Campo | Regla (RN-04) | Mensaje exacto |
|---|---|---|
| Título | Requerido (tras `trim`) | "El título es obligatorio." |
| Título | ≥ 5 caracteres | "El título debe tener al menos 5 caracteres." |
| Título | ≤ 120 caracteres | "El título no puede superar 120 caracteres." |
| Descripción | Requerida | "La descripción es obligatoria." |
| Descripción | ≥ 10 caracteres | "La descripción debe tener al menos 10 caracteres." |
| Prioridad | Requerida | "Selecciona una prioridad." |
| Pasos | Opcional | — |

> Estas validaciones son ayuda inmediata al usuario; el backend vuelve a validar con Zod y su respuesta manda.

---

### 5.5 Detalle de bug (`/bugs/:id`)

**Objetivo:** ver toda la información del bug y ejecutar las acciones permitidas: editar, asignar, cambiar estado, cerrar/reabrir, comentar y revisar el historial.

```
+------------------------------------------------------------------+
| < Volver a bugs                                                  |
| #42 Error al guardar el perfil                         [Editar]  |
| [Abierto]  [● Crítica]                                           |
|                                                                  |
| +-------------------------------+ +----------------------------+ |
| | Descripción                   | | Detalles                   | |
| | Al pulsar "Guardar" aparece   | | Reportado por: Ana López   | |
| | una pantalla en blanco...     | | Asignado a:   Luis Pérez   | |
| |                               | |   [Asignar v] [Guardar]*   | |
| | Pasos para reproducir         | | Creado:  6 dic 2026 09:10  | |
| | 1. Ir a Perfil ...            | | Actualizado: 6 dic 14:30   | |
| +-------------------------------+ | Cerrado: —                 | |
|                                   +----------------------------+ |
| Acciones de estado                                               |
| [Pasar a En progreso]  [Cerrar bug]*                             |
|                                                                  |
| [ Comentarios (3) ] [ Historial ]                                |
| ---------------------------------------------------------------- |
| Luis Pérez · 6 dic 2026 10:02                                    |
|   Lo reviso hoy.                                                 |
| Ana López · 6 dic 2026 11:15                                     |
|   Gracias, es urgente.                                           |
|                                                                  |
| Nuevo comentario                                       0 / 2000  |
| [                                                          ]     |
|                                              [Comentar]          |
+------------------------------------------------------------------+
  * Solo visible para ADMIN
```

**Pestaña Historial:**

```
| [ Comentarios (3) ] [ Historial ]                                |
| ---------------------------------------------------------------- |
| 6 dic 2026 14:30 · Luis Pérez                                    |
|   Estado: Abierto → En progreso                                  |
| 6 dic 2026 09:40 · Ana López                                     |
|   Asignado: (sin asignar) → Luis Pérez                           |
| 6 dic 2026 09:20 · Ana López                                     |
|   Prioridad: Alta → Crítica                                      |
```

**Datos que consume:**

| Bloque | Endpoint |
|---|---|
| Datos del bug | `GET /api/bugs/:id` (incluye reporter y assignee) |
| Comentarios | `GET /api/bugs/:id/comments` |
| Historial | `GET /api/bugs/:id/history` (se carga al abrir la pestaña y se recarga tras cada acción) |
| Opciones de asignación | `GET /api/users?active=true` (solo usuarios activos, RN-02) |
| Editar | `PATCH /api/bugs/:id` `{title?, description?, stepsToReproduce?, priority?}` |
| Asignar / desasignar | `PATCH /api/bugs/:id/assign` `{assigneeId}` (`null` = desasignar) |
| Cambiar estado | `PATCH /api/bugs/:id/status` `{status, comment?}` |
| Comentar | `POST /api/bugs/:id/comments` `{body}` |

**Visibilidad de acciones por rol (solo UX; el backend decide):**

| Acción | ADMIN | DEVELOPER | Regla |
|---|---|---|---|
| Editar título / descripción / pasos | Siempre (si no está `CERRADO`) | Solo si **él es el reporter** y no está `CERRADO` | RN-08, RN-09 |
| Editar prioridad (campo dentro del modal Editar) | Sí | No (el campo no se muestra) | RN-08 |
| Asignar / reasignar / desasignar | Sí (si no está `CERRADO`) | No (se muestra el asignado como texto) | RN-07, RN-09 |
| Cambiar estado (no cierre) | Sí | Solo si el bug está **asignado a él** | RN-06, RN-07 |
| Cerrar bug | Sí | No | RN-06 |
| Reabrir bug | Sí (solo en `CERRADO`) | No | RN-06 |
| Comentar | Sí, si no está `CERRADO` | Sí, si no está `CERRADO` | RN-09, RN-11 |
| Ver comentarios e historial | Sí | Sí | — |

**Botones de estado mostrados según el estado actual (RN-06):**

| Estado actual | Botones posibles | Visibles para |
|---|---|---|
| `ABIERTO` | "Pasar a En progreso" · "Cerrar bug" | En progreso: ADMIN o dev asignado. Cerrar: ADMIN. |
| `EN_PROGRESO` | "Marcar como resuelto" · "Cerrar bug" | Resuelto: ADMIN o dev asignado. Cerrar: ADMIN. |
| `RESUELTO` | "Rechazar solución" (→ `EN_PROGRESO`) · "Cerrar bug" | Rechazar: ADMIN o dev asignado. Cerrar: ADMIN. |
| `CERRADO` | "Reabrir bug" (→ `ABIERTO`) | ADMIN. |

- En `ABIERTO` sin asignado, "Pasar a En progreso" se muestra **habilitado**: si el backend responde 409 ("El bug debe estar asignado") se muestra ese mensaje en un toast de error. Así la UI no duplica la regla y el error de negocio es visible (también útil en la demo). Junto al botón se muestra la pista "Requiere un responsable asignado." cuando `assignee` es `null`.
- Si ningún botón aplica al usuario, la sección "Acciones de estado" muestra: "No tienes acciones disponibles para este bug."

**Modales de acción:**

| Modal | Contenido | Confirmación | Mensaje de éxito |
|---|---|---|---|
| Cambiar estado (En progreso / Resuelto / Rechazar) | Texto "¿Cambiar el estado de *Abierto* a *En progreso*?" + campo opcional "Comentario (opcional)" | [Cancelar] [Confirmar] | "Estado actualizado a En progreso." |
| Cerrar bug desde `ABIERTO` o `EN_PROGRESO` | Campo **obligatorio** "Motivo del cierre" (p. ej. "No se arreglará") | [Cancelar] [Cerrar bug] (rojo) | "Bug cerrado." |
| Cerrar bug desde `RESUELTO` | Texto "¿Cerrar este bug? No se podrá editar ni comentar hasta reabrirlo." + "Comentario (opcional)" | [Cancelar] [Cerrar bug] (rojo) | "Bug cerrado." |
| Reabrir | "¿Reabrir este bug? Volverá al estado Abierto." + "Comentario (opcional)" | [Cancelar] [Reabrir] | "Bug reabierto." |
| Editar | Mismos campos y validaciones que §5.4 (prioridad solo ADMIN), precargados | [Cancelar] [Guardar cambios] | "Cambios guardados." |
| Asignar | Select "Responsable" con usuarios activos + opción "Sin asignar" (inline en la card Detalles, botón "Guardar") | — | "Responsable actualizado." / "Bug desasignado." |

**Validaciones específicas:**

| Campo | Regla | Mensaje exacto |
|---|---|---|
| Motivo del cierre (desde ABIERTO/EN_PROGRESO) | Requerido, 1–2000 caracteres | "Indica el motivo del cierre." / "El motivo no puede superar 2000 caracteres." |
| Comentario opcional en cambio de estado | ≤ 2000 caracteres | "El comentario no puede superar 2000 caracteres." |
| Nuevo comentario | Requerido (tras `trim`) | "El comentario no puede estar vacío." |
| Nuevo comentario | ≤ 2000 caracteres (RN-11) | "El comentario no puede superar 2000 caracteres." |
| Editar (título, descripción, prioridad) | Igual que §5.4 | Igual que §5.4 |

**Estados:**

| Estado | Comportamiento |
|---|---|
| Carga inicial | Esqueleto del encabezado y cards; `Spinner` "Cargando bug…". |
| Carga de acción | El botón de la acción en `loading`; el resto de acciones deshabilitadas hasta terminar. Al terminar: se recargan bug, comentarios e historial. |
| Bug `CERRADO` | Banner informativo gris: "Este bug está cerrado. Para editarlo o comentar, primero debe reabrirse." Se ocultan Editar, Asignar y el formulario de comentario (RN-09). |
| Vacío comentarios | "Todavía no hay comentarios. Sé el primero en comentar." |
| Vacío historial | "Este bug aún no tiene cambios registrados." |
| Error 404 | Página "Bug no encontrado" + enlace "Volver a la lista de bugs". |
| Error al cargar | `ErrorAlert` "No se pudo cargar el bug." + "Reintentar". Error en pestaña → `ErrorAlert` solo dentro de la pestaña. |
| Error 403/409 en una acción | Toast de error con `error.message` del backend; el modal permanece abierto con los datos escritos. |

**Formato del historial:** cada entrada muestra fecha, usuario y "Campo: valor anterior → valor nuevo". Nombres de campo traducidos: `status` → Estado, `priority` → Prioridad, `assigneeId`/`assignee` → Asignado, `title` → Título, `description` → Descripción. Los valores de estado/prioridad se muestran con su etiqueta; `null` se muestra como "(sin asignar)" o "(vacío)". Para título/descripción largos se trunca a 120 caracteres con opción "Ver completo". El historial es solo lectura (RN-10): no hay botones de editar ni borrar.

---

### 5.6 Administración de usuarios (`/admin/users`, solo ADMIN)

**Objetivo:** crear usuarios, cambiar su rol y activarlos/desactivarlos (RN-01, RN-02).

```
+------------------------------------------------------------------+
| Usuarios                                       [+ Nuevo usuario] |
|                                                                  |
| +----------------+----------------------+-----------+--------+--------------+
| | Nombre         | Correo               | Rol       | Estado | Acciones     |
| +----------------+----------------------+-----------+--------+--------------+
| | Ana López      | ana@bugpilot.dev     | [Admin v] | Activo | (tú)         |
| | Luis Pérez     | luis@bugpilot.dev    | [Dev   v] | Activo | [Desactivar] |
| | Marta Ruiz     | marta@bugpilot.dev   | [Dev   v] |Inactivo| [Activar]    |
| +----------------+----------------------+-----------+--------+--------------+
+------------------------------------------------------------------+

Modal "Nuevo usuario"
+------------------------------------------+
| Nuevo usuario                        [x] |
| Nombre *            [               ]    |
| Correo electrónico * [              ]    |
| Contraseña *        [               ]    |
|   Mínimo 8 caracteres.                   |
| Rol *               [Developer     v]    |
|                  [Cancelar] [Crear]      |
+------------------------------------------+
```

| Aspecto | Detalle |
|---|---|
| Elementos | Tabla de usuarios (nombre, correo, rol, estado, acciones), select de rol por fila (Admin / Developer), botón Activar/Desactivar, botón "Nuevo usuario" con modal. |
| Endpoints | `GET /api/users`; `POST /api/users` `{name, email, password, role}`; `PATCH /api/users/:id` `{name?, role?, active?}`. |
| Acciones por rol | Solo ADMIN llega a esta pantalla (`RoleRoute`). El enlace "Usuarios" no aparece en la navegación del DEVELOPER. |
| Cambiar rol | Al cambiar el select se abre confirmación "¿Cambiar el rol de Luis Pérez a Admin?" → `PATCH`. Éxito: "Rol actualizado." |
| Desactivar | Confirmación "¿Desactivar a Luis Pérez? No podrá iniciar sesión ni ser asignado a bugs." (botón rojo "Desactivar"). Éxito: "Usuario desactivado." |
| Activar | Sin confirmación. Éxito: "Usuario activado." |
| Usuario actual | En su propia fila se muestra "(tú)" en lugar de botones de rol/activación (solo UX, para evitar bloquearse por error). |
| Carga | Filas esqueleto; acciones por fila en `loading` individual. |
| Vacío | `EmptyState` "No hay usuarios registrados." (caso teórico; siempre existe al menos el admin). |
| Error | Carga: `ErrorAlert` "No se pudo cargar la lista de usuarios." + "Reintentar". Acción: toast con `error.message` (p. ej. 409 por correo duplicado se muestra en el campo Correo del modal). |

**Validaciones del modal "Nuevo usuario":**

| Campo | Regla | Mensaje exacto |
|---|---|---|
| Nombre | Requerido | "El nombre es obligatorio." |
| Correo | Requerido | "El correo es obligatorio." |
| Correo | Formato email | "Ingresa un correo válido." |
| Contraseña | Requerida | "La contraseña es obligatoria." |
| Contraseña | ≥ 8 caracteres (RN-13) | "La contraseña debe tener al menos 8 caracteres." |
| Rol | Requerido (por defecto Developer) | "Selecciona un rol." |

Éxito: toast "Usuario creado correctamente." y se recarga la tabla.

---

### 5.7 Página no encontrada (`*`)

```
+--------------------------------------+
|  Página no encontrada                |
|  La dirección que buscas no existe.  |
|  [Ir al dashboard]                   |
+--------------------------------------+
```

---

## 6. Flujo principal del usuario

```mermaid
sequenceDiagram
  autonumber
  actor A as Admin
  actor D as Developer
  participant UI as BugPilot (SPA)
  participant API as API /api

  A->>UI: Inicia sesión (/login)
  UI->>API: POST /auth/login
  API-->>UI: {token, user: ADMIN}
  A->>UI: /bugs/new → completa título, descripción, prioridad CRITICA
  UI->>API: POST /bugs
  API-->>UI: 201 bug ABIERTO
  UI-->>A: Toast "Bug creado correctamente." → /bugs/:id
  A->>UI: Asigna a Developer (card Detalles)
  UI->>API: PATCH /bugs/:id/assign {assigneeId}
  API-->>UI: 200 (historial: assignee)

  D->>UI: Inicia sesión → Dashboard "Asignados a mí"
  D->>UI: Abre el bug → "Pasar a En progreso"
  UI->>API: PATCH /bugs/:id/status {status: EN_PROGRESO}
  API-->>UI: 200 (historial: status)
  D->>UI: Escribe comentario → "Comentar"
  UI->>API: POST /bugs/:id/comments {body}
  API-->>UI: 201
  D->>UI: "Marcar como resuelto"
  UI->>API: PATCH /bugs/:id/status {status: RESUELTO}
  API-->>UI: 200

  A->>UI: Abre el bug → "Cerrar bug"
  UI->>API: PATCH /bugs/:id/status {status: CERRADO}
  API-->>UI: 200 (closedAt fijado, RN-12)
  UI-->>A: Banner "Este bug está cerrado…" · pestaña Historial con todos los cambios

  Note over A,API: Caso de error (demo): una transición no permitida → 409<br/>UI muestra error.message del backend en un toast
```

---

## 7. Accesibilidad

- **Labels:** todo `input`/`select`/`textarea` tiene `<label>` visible asociado. Campos obligatorios marcados con `*` y `aria-required="true"`; leyenda "Los campos con * son obligatorios." al inicio de cada formulario.
- **Errores de formulario:** `aria-invalid="true"` + `aria-describedby` al mensaje; al enviar con errores, el foco va al primer campo inválido. Los errores globales usan `role="alert"`.
- **Foco visible:** nunca se elimina el `outline` sin reemplazo; se usa `focus-visible:ring-2 ring-blue-600 ring-offset-2` en botones, enlaces, inputs, pestañas y filas.
- **Teclado:** orden de tabulación lógico; enlace "Saltar al contenido" como primer elemento; modales con trampa de foco, `Esc` para cerrar y retorno del foco; pestañas con flechas ←/→; menús y selects nativos.
- **Badges:** texto visible siempre; además `aria-label="Estado: En progreso"` / `aria-label="Prioridad: Crítica"` para que el lector de pantalla tenga contexto en tablas.
- **Contraste:** todas las combinaciones de §2 cumplen AA (≥ 4.5:1). No se usa color como único portador de información.
- **Regiones vivas:** toasts en `aria-live` (polite/assertive); spinners con `role="status"`; tablas en carga con `aria-busy`.
- **Estructura:** un `<h1>` por página, landmarks `<header>`, `<nav aria-label="Principal">`, `<main id="contenido">`. Título del documento por ruta: "Bugs · BugPilot", "Bug #42 · BugPilot", etc.
- **Movimiento:** respetar `prefers-reduced-motion` (sin `animate-pulse` en ese caso).

## 8. Responsive

| Elemento | Escritorio (≥ md) | Móvil (< md) |
|---|---|---|
| Navegación | Barra horizontal | Botón "Menú" que despliega la lista (`aria-expanded`, `aria-controls`) |
| Tarjetas del dashboard | 4 columnas (`grid-cols-4`) | 2 columnas (`grid-cols-2`) |
| Gráficas | 2 columnas | 1 columna, altura 240 px |
| **Lista de bugs** | `Table` | **Tarjetas apiladas**: "#42 · título" (enlace), fila de badges, "Asignado: Luis · hace 2 h" |
| Filtros | En una fila | Botón "Filtros" que despliega los controles en bloque |
| Detalle | 2 columnas (descripción / detalles) | 1 columna; acciones de estado en ancho completo |
| Usuarios | `Table` | Tarjetas con nombre, correo, rol y botones |
| Modales | Centrados `max-w-lg` | Pantalla casi completa con márgenes de 16 px |

Objetivos táctiles de al menos 40×40 px. Sin scroll horizontal en anchos ≥ 360 px.

## 9. Trazabilidad con reglas de negocio

| Regla | Dónde se refleja en la UI |
|---|---|
| RN-01 | Enlace y ruta `/admin/users` solo para ADMIN (§3, §5.6) |
| RN-02 | Selector de asignación solo con usuarios activos; desactivar en §5.6; mensaje de login de backend |
| RN-03 | "Nuevo bug" visible para ambos roles; la UI no envía estado ni reporter |
| RN-04 | Validaciones de §5.4 |
| RN-05 | Badges y etiquetas de §2.2–2.3 |
| RN-06 | Botones por estado y modal de cierre con motivo (§5.5) |
| RN-07 | Asignar solo ADMIN; cambio de estado visible para el dev asignado |
| RN-08 | Editar visible para ADMIN o reporter; prioridad solo ADMIN |
| RN-09 | Banner de bug cerrado; se ocultan editar/asignar/comentar |
| RN-10 | Pestaña Historial de solo lectura |
| RN-11 | Límite 2000 caracteres en comentarios |
| RN-12 | Campo "Cerrado" en Detalles (fecha o "—") |
| RN-13 | Contraseña ≥ 8 al crear usuario; 401 → sesión expirada |
| RN-14 | Cliente API y tabla de mensajes de §4 |

> Recordatorio final: todo lo anterior sobre visibilidad por rol es **experiencia de usuario**. Si alguien llama a la API directamente o manipula el front, el backend sigue siendo quien autoriza y valida.

# Plan de pruebas de BugPilot

La matriz sigue los [criterios de aceptación](acceptance-criteria.md). Los escenarios de navegador verifican el [flujo principal y los mensajes de la interfaz](ux-ui.md).

## Estrategia y ejecución local

Usa Node.js 22 y ejecuta `npm ci` en `backend/`, `frontend/` y `e2e/` según los niveles que quieras verificar. Para correr Vitest en el backend, genera primero el cliente con `npx prisma generate` desde `backend/`.

| Nivel | Qué verifica | Comando desde la raíz |
|---|---|---|
| Unitarias | Catálogo de transiciones de estado y validación de la configuración del backend con Vitest. | `npm test --prefix backend -- src/tests/unit` |
| Integración API | Respuestas de Express, autenticación, permisos y persistencia con Vitest, Supertest y SQLite (`backend/prisma/test.db`). | `npm test --prefix backend -- src/tests/integration` |
| Componentes | Interacciones, mensajes y rutas de React con Vitest y React Testing Library. Incluye pruebas del cliente API con respuestas simuladas. | `npm test --prefix frontend` |
| E2E | Flujo de un bug entre dos sesiones y errores visibles de autenticación, permisos y estado con Chromium y los servicios reales. | Después de instalar Chromium en `e2e/`, `npm run test:e2e --prefix e2e`. |

Para instalar el navegador y ejecutar E2E desde una terminal:

```sh
cd e2e
npx playwright install chromium
npm run test:e2e
```

En Linux, `npx playwright install --with-deps chromium` instala también las dependencias del sistema. Playwright arranca la API en `127.0.0.1:3100` y Vite en `127.0.0.1:5273`, con `BUGPILOT_API_PROXY_TARGET` apuntando a la API de prueba. Cada ejecución aplica las migraciones en `backend/prisma/e2e.db`, carga los datos demo y genera un secreto JWT aleatorio. Los escenarios crean sus propios bugs con títulos únicos y usan las cuentas demo de Admin y Ana. El informe de navegador queda en `e2e/playwright-report/index.html`.

Ejecuta `npm test --prefix backend` para correr los dos niveles del backend juntos. Para medir cobertura, usa `npm run test:coverage --prefix backend`. La meta es **≥ 70 %** en sentencias, funciones y líneas, con **≥ 65 %** en ramas según la configuración de Vitest. Verifica el análisis estático con `npm run lint --prefix backend` y `npm run lint --prefix frontend`.

## Matriz de trazabilidad

**Parcial** indica que el archivo comprueba solo parte del criterio. **Pendiente** indica que falta una prueba específica para la condición descrita.

| Criterio | Archivo de prueba | Verificación |
|---|---|---|
| AC-01.1 | [auth API] | Parcial. Login con cuenta activa, JWT de 8 h y respuesta sin hash. Falta comprobar explícitamente el nombre y el correo. |
| AC-01.2 | [auth API], [E2E] | Error idéntico para correo desconocido y contraseña incorrecta. El navegador muestra «Credenciales inválidas». |
| AC-01.3 | [auth API] | Parcial. Comprueba 403 y 401 para la cuenta inactiva. Falta comprobar la ausencia de token en el 403. |
| AC-01.4 | [auth API] | Parcial. Cuerpo inválido y campo adicional. Faltan casos separados por campo y comprobaciones de `details`. |
| AC-01.5 | [auth API] | Parcial. `/me` comprueba ID, rol y ausencia del hash. También prueba el 401 sin token. |
| AC-01.6 | [login UI], [E2E] | Inicio de sesión, redirección, nombre en el layout y error visible sin salir de `/login`. |
| AC-02.1 | [usuarios API], [usuarios UI] | Parcial. Creación de un DEVELOPER activo, verificación del hash bcrypt y confirmación del formulario. Falta el login del usuario recién creado. |
| AC-02.2 | [usuarios API] | Correo duplicado con una combinación de mayúsculas y minúsculas. |
| AC-02.3 | [usuarios API] | Parcial. Contraseña corta y ausencia de escrituras. Faltan el rol inválido, el nombre omitido y `details`. |
| AC-02.4 | [usuarios API], [auth API] | Parcial. Desactivación, asignación conservada, filtro de activos y rechazo de tokens y credenciales. Falta el login tras reactivar. |
| AC-02.5 | [usuarios API] | Parcial. Rol nuevo en `/me`, usuario inexistente y restricciones de automodificación. Falta comprobar el JWT de un nuevo login. |
| AC-02.6 | [usuarios API] | Parcial. POST y PATCH prohibidos y campos públicos en el listado de activos como admin. Falta comprobar GET como DEVELOPER. |
| AC-03.1 | [auth API], [usuarios API], [bugs API], [edición y asignación API], [estado API], [comentarios API], [historial y dashboard API] | Rutas de la API protegidas con 401 sin token. |
| AC-03.2 | [auth API], [usuarios API] | Parcial. Token inválido o de usuario inactivo en `/auth/me`. Faltan el token expirado y los casos en `GET /bugs`. |
| AC-03.3 | [usuarios API], [edición y asignación API] | Parcial. Los tres endpoints devuelven 403 ante cuerpos inválidos. Se comprueba el número de usuarios tras rechazar la creación. |
| AC-03.4 | [E2E] | Redirección de `/bugs` a `/login` sin sesión. |
| AC-03.5 | [rutas UI], [E2E] | Redirección con aviso para DEVELOPER y ausencia del enlace «Usuarios». |
| AC-03.6 | [cliente API UI] | Parcial. El cliente borra la sesión y emite el evento de 401. Falta verificar la navegación. |
| AC-04.1 | [bugs API] | DEVELOPER crea un bug de prioridad alta sin pasos. Se verifican el estado inicial, el reporter, el responsable y la fecha de cierre. |
| AC-04.2 | [bugs API] | Parcial. Rechaza `status` en la creación. Faltan `reporterId` y `assigneeId` como campos de entrada. |
| AC-04.3 | [bugs API] | Parcial. Rechaza título y descripción cortos junto con una prioridad inválida. Faltan comprobaciones aisladas, límite superior y `details`. |
| AC-04.4 | [bugs API], [formulario UI] | Parcial. Prioridad inválida en la API y requerida en el formulario. Falta comprobar la omisión en la API. |
| AC-04.5 | [formulario UI], [E2E] | Parcial. El formulario muestra errores de validación y evita el POST. El E2E llega al detalle con «Abierto» al guardar. Falta comprobar el error antes de pulsar «Crear bug». |
| AC-05.1 | [bugs API] | Parcial. Página y tamaño por defecto, total y reporter. Falta comprobar todo el orden y los campos por fila. |
| AC-05.2 | [bugs API] | Parcial. Combina búsqueda, prioridad y asignado con total filtrado. Faltan las combinaciones con estado y reporter. |
| AC-05.3 | [bugs API] | Parcial. Búsqueda por título sin distinguir mayúsculas. Falta un resultado que coincida solo por descripción. |
| AC-05.4 | [bugs API] | Parcial. Comprueba el tamaño de la última página y el total fuera de rango. Falta comprobar la lista vacía fuera de rango. |
| AC-05.5 | [bugs API] | Parcial. Comprueba parámetros inválidos y una consulta ordenada con un resultado. Falta verificar el orden de varios resultados por fecha de actualización. |
| AC-05.6 | [lista UI], [badges UI] | Parcial. Reinicio de página al filtrar, estado vacío y etiquetas accesibles. Falta comprobar los badges y el vacío para la búsqueda con filtro. |
| AC-06.1 | [bugs API] | Parcial. Comprueba descripción, pasos e IDs del reporter y responsable. Faltan el resto de los campos del detalle y la ausencia del hash. |
| AC-06.2 | [bugs API] | ID inexistente y no numérico. |
| AC-06.3 | [detalle UI], [E2E] | Ana, asignada y distinta del reporter, puede avanzar un bug abierto. El E2E comprueba las acciones ocultas. |
| AC-06.4 | [detalle UI] | Parcial. Comprueba edición, asignación y cierre para ADMIN con un bug resuelto. Faltan el rechazo de la solución y las pestañas. |
| AC-06.5 | [E2E] | Parcial. Se comprueba el estado visible tras el cierre. Faltan la fecha y las acciones por rol en el detalle cerrado. |
| AC-07.1 | [edición y asignación API] | Parcial. Cambio de título con historial como ADMIN. Falta el cambio por el reporter. |
| AC-07.2 | [edición y asignación API] | Parcial. 403 y ausencia de historial al editar un bug ajeno. Falta comprobar el valor persistido. |
| AC-07.3 | [edición y asignación API] | Parcial. 403 al cambiar prioridad como reporter y ausencia de historial. Falta el cuerpo con campos mixtos y la comparación de los valores persistidos. |
| AC-07.4 | [edición y asignación API] | Parcial. Actualiza varios campos con una entrada por campo y omite valores sin cambios. Falta comprobar los valores anterior y nuevo de prioridad y descripción. |
| AC-07.5 | [edición y asignación API] | Parcial. Edición de un bug cerrado por ADMIN rechazada. Falta el intento del reporter. |
| AC-07.6 | [edición y asignación API] | Parcial. Valida cuerpo vacío y título corto. Falta comprobar el bug tras el rechazo. |
| AC-07.7 | [edición y asignación API] | Parcial. Verifica el cambio de pasos y los valores del historial. Falta el borrado a `null`. |
| AC-08.1 | [edición y asignación API], [E2E] | Asigna un bug abierto y verifica la entrada de historial. |
| AC-08.2 | [edición y asignación API] | Parcial. Reasignación y desasignación de un bug abierto, y rechazo de desasignación en progreso. Faltan el caso resuelto y la reasignación desde estados no abiertos. |
| AC-08.3 | [edición y asignación API] | DEVELOPER recibe 403 al intentar asignar. |
| AC-08.4 | [edición y asignación API] | Parcial. Rechaza responsables inactivos o inexistentes y bugs cerrados. Falta comprobar que se conserva el responsable tras el rechazo. |
| AC-08.5 | [edición y asignación API] | Parcial. Comprueba que repetir una desasignación no agrega historial. Falta repetir una asignación al mismo usuario. |
| AC-08.6 | [detalle UI], [E2E] | Parcial. Ana aparece como opción y su nombre se actualiza al guardar. Falta comprobar la exclusión de inactivos y el filtro de la petición. |
| AC-09.1 | [estado API], [estado unitario], [E2E] | Requiere responsable. El E2E comprueba el 409, el mensaje y que el estado sigue abierto. |
| AC-09.2 | [estado API], [E2E] | Ana pasa el bug asignado a «En progreso». Se comprueban el estado y la entrada de historial con su autora. |
| AC-09.3 | [estado API], [E2E] | Resolución por la persona asignada y rechazo de una solución con historial y comentario. |
| AC-09.4 | [estado API] | Parcial. 403 para DEVELOPER no asignado al intentar avanzar un bug abierto. Falta el intento de resolver uno en progreso. |
| AC-09.5 | [estado API], [estado unitario] | Parcial. Las unitarias recorren todas las transiciones. En API falta verificar `details` y el intento de guardar el mismo estado. |
| AC-09.6 | [estado API] | Rechaza el estado desconocido y el comentario de más de 2000 caracteres. |
| AC-09.7 | [estado API] | Precedencia de errores de transición, asignación, permiso y motivo, junto con el caso de bug inexistente. |
| AC-10.1 | [estado API], [E2E] | Cierre de un bug resuelto sin comentario, fecha de cierre presente e historial de estado. |
| AC-10.2 | [estado API] | Parcial. Motivo requerido desde ambos estados, conservación del estado en progreso tras el error, y motivo guardado como comentario. Falta verificar el historial y la fecha en ambos casos. |
| AC-10.3 | [estado API] | DEVELOPER recibe 403 al intentar cerrar un bug resuelto que tiene asignado. |
| AC-10.4 | [estado API] | Parcial. ADMIN reabre conservando responsable y limpiando la fecha de cierre. DEVELOPER recibe 403. Falta comprobar el historial de reapertura. |
| AC-10.5 | [estado unitario] | Parcial. Ambas transiciones están prohibidas en la tabla unitaria. Faltan los 409 en la API. |
| AC-10.6 | [estado API] | Pendiente en UI. La integración comprueba el requisito del motivo. Falta el diálogo de cierre desde «En progreso» y la aparición del motivo en Comentarios. |
| AC-11.1 | [comentarios API] | Parcial. Un usuario autenticado comenta y la API devuelve el autor. El orden se verifica en una prueba de lectura. Falta comprobar la posición al añadirlo a un hilo existente. |
| AC-11.2 | [comentarios API] | Límites de 1 y 2000 caracteres, vacío, espacios y exceso de longitud. |
| AC-11.3 | [comentarios API] | Parcial. Rechaza nuevos comentarios en un bug cerrado. Falta comprobar la lectura de sus comentarios existentes. |
| AC-11.4 | [comentarios API] | 404 al leer o escribir comentarios de un bug inexistente. |
| AC-11.5 | — | Pendiente. Faltan pruebas de rechazo de PATCH y DELETE sobre un comentario existente. |
| AC-11.6 | [E2E] | Comentario visible con nombre y fecha. Se limpia el campo al publicar. |
| AC-12.1 | [historial y dashboard API], [E2E] | Parcial. La API verifica orden y autor para cambios precargados. El E2E comprueba las transiciones y sus autores tras acciones reales. Falta comprobar la respuesta completa de la secuencia de tres cambios. |
| AC-12.2 | [historial y dashboard API], [bugs API] | Historial vacío para un bug sin cambios y ausencia de historial inicial al crear un bug. |
| AC-12.3 | — | Pendiente. Falta simular un fallo durante la escritura del historial y comprobar la reversión de estado y comentario. |
| AC-12.4 | [historial y dashboard API] | Parcial. Comprueba el 404 de PATCH sobre la colección. Faltan PUT, DELETE y la ruta con ID de historial. |
| AC-12.5 | [detalle UI], [E2E] | Historial con etiquetas legibles, valores anterior y nuevo, autor y fecha. |
| AC-13.1 | [historial y dashboard API] | Conteos totales y ambos catálogos, incluidos estados y prioridades con valor cero. |
| AC-13.2 | [historial y dashboard API] | Parcial. Verifica el conteo de críticos abiertos con datos de prueba. Falta comprobar todas las combinaciones del conjunto descrito en el criterio. |
| AC-13.3 | [historial y dashboard API] | Parcial. Compara el conteo para dos sesiones y excluye cerrados. Falta el caso con bugs asignados a ambos desarrolladores. |
| AC-13.4 | [historial y dashboard API] | Parcial. Comprueba cinco resultados, el más reciente y el 401 sin token. Falta comprobar el orden completo. |
| AC-13.5 | [dashboard UI], [E2E] | Parcial. Tarjetas de abiertos y críticos, gráficas accesibles, enlace reciente y recuento de cerrados tras cerrar un bug. Falta verificar juntos los cinco enlaces y las cuatro tarjetas. |

[auth API]: ../../backend/src/tests/integration/auth.integration.test.ts
[usuarios API]: ../../backend/src/tests/integration/users.integration.test.ts
[bugs API]: ../../backend/src/tests/integration/bugs-crud.integration.test.ts
[edición y asignación API]: ../../backend/src/tests/integration/bugs-edit-assign.integration.test.ts
[estado API]: ../../backend/src/tests/integration/bug-status.integration.test.ts
[estado unitario]: ../../backend/src/tests/unit/bug-status.unit.test.ts
[comentarios API]: ../../backend/src/tests/integration/comments.integration.test.ts
[historial y dashboard API]: ../../backend/src/tests/integration/history-dashboard.integration.test.ts
[login UI]: ../../frontend/src/pages/LoginPage.test.tsx
[usuarios UI]: ../../frontend/src/pages/UserAdminPage.test.tsx
[rutas UI]: ../../frontend/src/components/Routes.test.tsx
[cliente API UI]: ../../frontend/src/api/client.test.ts
[formulario UI]: ../../frontend/src/pages/BugFormPage.test.tsx
[lista UI]: ../../frontend/src/pages/BugListPage.test.tsx
[badges UI]: ../../frontend/src/components/Badge.test.tsx
[detalle UI]: ../../frontend/src/pages/BugDetailPage.test.tsx
[dashboard UI]: ../../frontend/src/pages/DashboardPage.test.tsx
[E2E]: ../../e2e/tests/bugpilot.spec.ts

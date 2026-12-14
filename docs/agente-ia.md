# Demo del Agente IA: de la tienda a la corrección

Este guion recorre el ciclo completo de BugPilot con una tienda visible: se reproduce un fallo en
**RapiEntrega Mini**, se reporta con el botón flotante **🐞 Reportar bug**, se asigna el bug al
**Agente IA** y el worker prepara la corrección en una rama. Al final se levanta la tienda desde esa
rama para comprobar que el fallo desapareció.

La tienda vive en [`demo-app/`](../demo-app/) y sus tres fallos están descritos en
[`demo-app/PLANTED_BUGS.md`](../demo-app/PLANTED_BUGS.md). **No los corrijas a mano durante la demo**:
el objetivo es que el Agente IA los diagnostique y los arregle.

## 1. Componentes y puertos

| Componente | Directorio | Puerto sugerido | Notas |
| --- | --- | --- | --- |
| API BugPilot | `backend/` | `3100` | REST + SQLite local. |
| Tienda RapiEntrega | `demo-app/` | `4000` | `PORT` configurable; valor por defecto del script `npm start`. |
| Interfaz BugPilot | `frontend/` | `5181` | Se usa `--port 5181` para no chocar con los puertos reservados de otros procesos. |
| Worker del Agente IA | `agent-worker/` | — | Proceso aparte; ver la sección 7. |

No uses `3000`, `3300`, `5173` ni `5180` mientras preparas la demo. Si un puerto está ocupado, cambia
`PORT` (tienda) o `--port` (frontend).

## 2. Preparar BugPilot

Desde la raíz del repositorio, en una terminal:

```powershell
cd backend
npm ci
npx prisma migrate dev
npm run seed
$env:PORT = '3100'
npm run dev
```

El seed crea la cuenta de servicio que usa la tienda:

| Campo | Valor |
| --- | --- |
| Nombre | `Tienda RapiEntrega (reportes)` |
| Correo | `tienda@bugpilot.dev` |
| Contraseña | `Tienda123!` |
| Rol | `DEVELOPER` (activo, no es agente) |

También deja disponibles las cuentas habituales de la demo, entre ellas el ADMIN
`admin@bugpilot.dev / Admin123!` y el Agente IA `agente-ia@bugpilot.dev / Agent123!`.

Comprueba la API:

```powershell
Invoke-RestMethod http://localhost:3100/api/health
```

En una segunda terminal, levanta la interfaz de BugPilot:

```powershell
cd frontend
npm ci
$env:BUGPILOT_API_PROXY_TARGET = 'http://localhost:3100'
npm run dev -- --port 5181
```

Abre `http://localhost:5181` e inicia sesión como ADMIN.

## 3. Preparar la tienda

En una tercera terminal:

```powershell
cd demo-app
npm ci
Copy-Item .env.example .env
npm start
```

`npm start` usa `PORT` si existe y, si no, el puerto **4000**. Abre `http://localhost:4000`.

Variables de entorno de la tienda (`.env`):

| Variable | Ejemplo | Uso |
| --- | --- | --- |
| `PORT` | `4000` | Puerto de la tienda. |
| `BUGPILOT_API_URL` | `http://localhost:3100/api` | Base de la API de BugPilot, incluido `/api`. |
| `REPORTER_EMAIL` | `tienda@bugpilot.dev` | Cuenta de servicio que crea los bugs. |
| `REPORTER_PASSWORD` | `Tienda123!` | Contraseña de la cuenta de servicio. |

La cuenta de servicio es un `DEVELOPER` activo. Puede iniciar sesión y crear bugs, pero no es ADMIN:
la asignación al Agente IA y el cierre del bug siguen siendo decisiones humanas (RN-08, RN-17).

## 4. Recorrido: ver los tres fallos en la tienda

La página tiene una **Guía rápida de la demo** plegable al final, con el mismo recorrido. El detalle:

### 4.1 Cupón aplicado dos veces (prioridad ALTA)

1. En **Catálogo**, agrega **Café molido** (USD 3.33) y **Pan artesanal** (USD 2.50).
2. Abre **Carrito**. El subtotal es **USD 5.83**.
3. Aplica el cupón `BIENVENIDA10` y pulsa **Aplicar**.
4. La tienda muestra **USD 4.72**. Con un descuento único del 10 % y redondeo a dos decimales se
   espera **USD 5.25** (descuento **USD 0.58**).

El fallo está en `GET /api/cart/total?coupon=BIENVENIDA10`: el backend aplica el 10 % dos veces y
trunca el resultado. La página solo refleja lo que responde la API.

### 4.2 Búsqueda con HTML reflejado (prioridad CRÍTICA)

1. Abre **Buscar**.
2. Pulsa la sugerencia `<script>alert('XSS')</script>` (o escríbela) y pulsa **Buscar**.
3. La página `/search?q=...` ejecuta el script: el navegador muestra una alerta.

El HTML generado por `GET /search` inserta el término `q` sin escapar. Es la página donde se ve el
XSS plantado; el resto de la tienda es estático.

### 4.3 Datos de clientes sin sesión (prioridad CRÍTICA)

1. Abre **Clientes** sin iniciar sesión (la insignia dice «Sin sesión»).
2. La vista muestra nombres, correos y direcciones de clientes.

La página llama a `GET /api/admin/customers` sin enviar `Authorization` y la API responde con datos
personales. Lo esperado es `401` mientras no haya una sesión administrativa.

## 5. Reportar el bug con el botón 🐞

El botón flotante **🐞 Reportar bug** está en todas las vistas. Abre un formulario con:

- **Título** (5–120 caracteres).
- **Descripción** (10–4000 caracteres).
- **Pasos para reproducir** (opcional, hasta 5000 caracteres).
- **Prioridad sugerida**: Baja, Media, Alta o Crítica.

Al enviar, la página hace `POST /api/report-bug` a la tienda con:

```json
{
  "title": "El total con BIENVENIDA10 no coincide",
  "description": "Con Café molido y Pan artesanal el total muestra USD 4.72.",
  "stepsToReproduce": "1. Agrega Café molido.\n2. Agrega Pan artesanal.\n3. Aplica BIENVENIDA10.",
  "priority": "ALTA",
  "pageUrl": "http://localhost:4000/",
  "browser": "Mozilla/5.0 ..."
}
```

La tienda añade automáticamente a la descripción la URL de la página y el navegador:

```text
Contexto de la demo (RapiEntrega Mini):
- Página: http://localhost:4000/
- Navegador: Mozilla/5.0 ...
```

Después inicia sesión en BugPilot con la cuenta de servicio y crea el bug con
`POST /api/bugs`. El bug queda en estado `ABIERTO`, sin asignado y con
`Tienda RapiEntrega (reportes)` como reporter. El formulario confirma con el número de bug creado.

Mensajes de error que debes conocer:

| Situación | Respuesta visible |
| --- | --- |
| Falta configuración | `El reporte de bugs no está configurado. Define BUGPILOT_API_URL, REPORTER_EMAIL y REPORTER_PASSWORD.` |
| BugPilot caído o inaccesible | `No pudimos crear el bug en BugPilot...` con el detalle de la conexión. |
| Credenciales de servicio inválidas | `BugPilot rechazó la cuenta de servicio...`; vuelve a ejecutar `npm run seed` en `backend/`. |
| Validación del formulario | Mensaje en rojo bajo el formulario; no se llama a BugPilot. |

La tienda nunca crea el bug directamente en SQLite: siempre pasa por la API y respeta las reglas de
BugPilot (RN-03, RN-04 y RN-14).

## 6. Asignar el bug al Agente IA

1. En la interfaz de BugPilot, entra al bug recién reportado (busca el título que escribiste o el
   reporter `Tienda RapiEntrega (reportes)`).
2. Pulsa **Asignar** y elige **Agente IA**. Solo un ADMIN puede asignar (RN-17).
3. Verifica en el historial que se registró el cambio de `assigneeId`.

En este punto el bug está `ABIERTO` y asignado al agente. El worker ya puede tomarlo.

## 7. Ejecutar el worker con `AGENT_OPEN_PR=false`

El worker es un proceso separado (`agent-worker/`) que inicia sesión con la cuenta del Agente IA
usando la cabecera `X-BugPilot-Client: agent-worker` (RN-16). Configura la URL de BugPilot y las
credenciales del agente según el README de esa carpeta y, para la demo, desactiva la apertura de PR:

```powershell
$env:BUGPILOT_API_URL = 'http://localhost:3100/api'
$env:AGENT_OPEN_PR = 'false'
# Credenciales del Agente IA según agent-worker/README.md
npm start --prefix agent-worker
```

Con `AGENT_OPEN_PR=false` el worker no abre un PR: deja la corrección en una rama local y publica en
el bug un comentario con el diagnóstico, la revisión de vulnerabilidades y el nombre de la rama o el
SHA del commit. Después pasa el bug a `RESUELTO`. Nunca hace merge ni cierra el bug; el cierre queda
para el ADMIN (RN-15, RN-19, RN-20).

Si el worker no está en tu rama actual, ejecútalo desde la rama donde esté implementado. Los cambios
que produce siempre están limitados a `demo-app/` (RN-18).

## 8. Ver la tienda corregida

### Opción A: levantar la tienda desde la rama del worker

El comentario del worker indica la rama. Desde la raíz del repositorio:

```powershell
git fetch
git branch --all | Select-String 'agent'
git worktree add ..\rapientrega-fix <rama-del-worker>
cd ..\rapientrega-fix\demo-app
npm ci
$env:PORT = '4001'
npm start
```

Abre `http://localhost:4001`. Así comparas la tienda original en `4000` con la corregida en `4001`.
Al terminar puedes eliminar el worktree con `git worktree remove ..\rapientrega-fix`.

### Opción B: aplicar el commit sobre una rama temporal

```powershell
git switch -c demo/verificar-fix
git cherry-pick <sha-del-fix>
cd demo-app
$env:PORT = '4001'
npm start
```

También puedes revisar solo los archivos con `git show <sha> -- demo-app` antes de aplicar nada.

### Comprobación del resultado

Con la tienda corregida abierta:

1. **Carrito:** con Café molido y Pan artesanal, el subtotal sigue en USD 5.83 y `BIENVENIDA10` deja
   el total en **USD 5.25** con descuento **USD 0.58**.
2. **Búsqueda:** el término `<script>alert('XSS')</script>` se muestra como texto escapado y no se
   ejecuta ninguna alerta.
3. **Clientes:** sin sesión, la vista ya no recibe datos personales; la API responde `401` y la
   página muestra el aviso correspondiente.
4. **Pruebas:** en `demo-app/`, las tres pruebas `bug plantado:` dejan de estar en `it.skip` y pasan:

   ```powershell
   cd demo-app
   npm test
   npm run lint
   ```

5. En BugPilot, el ADMIN revisa el comentario y la rama, y decide si cierra el bug (`RESUELTO` →
   `CERRADO`). El worker no lo hace.

## 9. Problemas frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| El formulario dice que falta configuración | `.env` ausente o variables vacías | Copia `.env.example`, completa las tres variables y reinicia `npm start`. |
| «No pudimos crear el bug en BugPilot» | Backend detenido o URL incorrecta | Verifica `http://localhost:3100/api/health` y que `BUGPILOT_API_URL` termine en `/api`. |
| «BugPilot rechazó la cuenta de servicio» | Seed antiguo sin `tienda@bugpilot.dev` | Ejecuta `npm run seed` en `backend/`. |
| El puerto 4000 está ocupado | Otro proceso local | Arranca con `$env:PORT='4001'; npm start`. |
| La búsqueda no ejecuta la alerta | El navegador bloquea diálogos o el worker ya corrigió el fallo | Prueba en una ventana limpia o revisa si estás en la rama con la corrección. |
| El worker no toma el bug | Bug sin asignar o credenciales incorrectas | Confirma la asignación al Agente IA y la cabecera `X-BugPilot-Client: agent-worker`. |

## 10. Referencias

- Fallos plantados: [`demo-app/PLANTED_BUGS.md`](../demo-app/PLANTED_BUGS.md).
- Reglas del agente: [`docs/specs/business-rules.md`](specs/business-rules.md) (RN-15 a RN-20).
- API de bugs: [`docs/specs/api.md`](specs/api.md).
- Criterios de aceptación: [`docs/specs/acceptance-criteria.md`](specs/acceptance-criteria.md)
  (AC-14.x).

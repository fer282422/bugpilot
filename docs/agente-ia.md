# Demo del Agente IA: de la tienda a la corrección

Este guion recorre el ciclo completo de BugPilot con una tienda visible: se reproduce un fallo en
**RapiEntrega Mini**, se reporta con el botón flotante **🐞 Reportar bug**, se asigna el bug al
**Agente IA** y el worker prepara la corrección en una rama. Al final se levanta la tienda desde esa
rama para comprobar que el fallo desapareció.

La tienda vive en [`demo-app/`](../demo-app/) y sus tres fallos están descritos en
[`demo-app/PLANTED_BUGS.md`](../demo-app/PLANTED_BUGS.md). **No los corrijas a mano durante la demo**:
el objetivo es que el Agente IA los diagnostique y los arregle.

## Requisitos para probar el Agente IA

Se necesita Node.js 22+, Git y acceso local a la API de BugPilot. El worker funciona sin instalar un
motor de IA: al no encontrar uno deja el bug `ABIERTO` y comenta cómo instalarlo. En Windows puedes
usar cualquiera de estas opciones:

### Codex CLI (ChatGPT)

En PowerShell instala Codex CLI con el instalador oficial y después inicia sesión con tu cuenta de
ChatGPT:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
codex
codex login status
```

En la primera ejecución de `codex`, elige **Sign in with ChatGPT**. El worker utiliza el modelo
`gpt-6-luna` y `codex exec`.

### OpenCode (preset gratuito)

Descarga e instala OpenCode Desktop para Windows desde [opencode.ai](https://opencode.ai/download).
El worker busca su CLI en
`%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe`. Si lo instalaste en otra
ruta, define `OPENCODE_BIN` con la ruta completa del ejecutable. El preset usa
`opencode/deepseek-v4.1-flash-free`; OpenCode ofrece binarios CLI independientes y documentación en
[opencode.ai/docs](https://opencode.ai/docs/).

El modo `auto` prefiere Codex CLI si `codex login status` confirma una sesión; si no, prueba
OpenCode. No es necesario instalar ambos.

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

| Variable | Default | Uso |
| --- | --- | --- |
| `BUGPILOT_API_URL` | `http://localhost:3100/api` | URL base de la API, incluido `/api`. |
| `AGENT_EMAIL` / `AGENT_PASSWORD` | credenciales del seed | Cuenta especial del Agente IA. |
| `AGENT_CODER` | `auto` | `auto`, `codex`, `opencode` o `custom`. `auto` intenta Codex con sesión y luego OpenCode. |
| `AGENT_CODER_EFFORT` | `low` | Esfuerzo de razonamiento para Codex CLI (`minimal`, `low`, `medium`, `high` o `xhigh`); `low` suele resolver bugs pequeños en 1–3 min y se puede subir a `medium` o `high` para bugs complejos. No aplica a OpenCode ni `custom`. |
| `AGENT_CODER_MODEL` | `opencode/deepseek-v4.1-flash-free` | Modelo predeterminado gratuito de OpenCode. |
| `AGENT_CODER_CMD` | vacío | Comando para `AGENT_CODER=custom`; lee el prompt desde stdin. |
| `OPENCODE_BIN` | `%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe` | Ruta alternativa al ejecutable OpenCode. |
| `AGENT_REPO_DIR` | raíz del repositorio actual | Ruta de la raíz del repositorio Git que contiene `demo-app/`. |
| `AGENT_OPEN_PR` | `false` | `false`: commit local, sin push; `true`: push y PR a `develop` con `gh`. |
| `POLL_INTERVAL_MS` | `30000` | Intervalo del modo daemon, en milisegundos. |

Define estas variables en `agent-worker/.env` o en el entorno de PowerShell. El archivo de ejemplo es
[`agent-worker/.env.example`](../agent-worker/.env.example).

```powershell
$env:BUGPILOT_API_URL = 'http://localhost:3100/api'
$env:AGENT_OPEN_PR = 'false'
# Credenciales del Agente IA según agent-worker/README.md
npm start --prefix agent-worker
```

Con `AGENT_OPEN_PR=false` el worker no hace push: deja el commit en la rama local y publica en el bug
el diagnóstico, la revisión de vulnerabilidades, el resultado de pruebas y el nombre de la rama/SHA.
El bug permanece `EN_PROGRESO` hasta que exista un PR revisable; RN-19 requiere que el enlace al PR se
comente antes de pasarlo a `RESUELTO`. Para probar el ciclo completo con PR, configura
`AGENT_OPEN_PR=true` y autentica GitHub CLI (`gh auth login`). Nunca hace merge ni cierra el bug; el
cierre queda para el ADMIN (RN-15, RN-19, RN-20).

Si el worker no esta en tu rama actual, ejecutalo desde la rama donde este implementado.
El worker limita por Git la rama y los cambios que confirma a `demo-app/` (RN-18). El proceso conserva los permisos del usuario; consulta el riesgo residual a continuacion.

### Aislamiento del proceso coder

El worker mantiene `AGENT_REPO_DIR` para localizar el repositorio, pero elimina del entorno del coder las variables `AGENT_*`, `BUGPILOT_*`, `GITHUB_*`, las variables con contraseñas/tokens y los valores de entorno que contienen rutas del repositorio. Antes de instalar dependencias, ejecutar pruebas, crear un commit o hacer push, valida que las rutas pertenezcan a `demo-app/`; además, rechaza cambios del coder a los scripts de `demo-app/package.json`.

**Riesgo residual:** el coder no se ejecuta en un contenedor ni en una cuenta aislada. Un ejecutor o comando personalizado corre con los permisos del mismo usuario y puede intentar recorrer otros archivos locales o usar la red; el filtrado de variables y el worktree sparse no son una barrera del sistema operativo. Usa un ejecutor confiable y no configures `AGENT_CODER_CMD` con comandos no confiables.

`POST /api/report-bug` acepta hasta cinco solicitudes por minuto desde una IP en memoria. Al superar el límite responde `429 RATE_LIMITED`; al reiniciar la tienda, el contador se reinicia.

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
- Instalación de Codex CLI: [guía oficial de Windows](https://github.com/openai/codex#quickstart).
- Instalación de OpenCode: [sitio oficial](https://opencode.ai/download) y [documentación CLI](https://opencode.ai/docs/).

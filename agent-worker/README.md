# Agent worker

Worker local que toma bugs `ABIERTO` asignados al usuario `Agente IA`, trabaja en un worktree de
`fix/bug-<id>-agente-ia` y prepara una corrección probada dentro de `demo-app/`.

## Requisitos para probar el Agente IA

Se requiere Node.js 22+, Git y la API de BugPilot en ejecución. No se requiere un motor de IA para
usar BugPilot: cuando no hay uno instalado, el worker deja el bug `ABIERTO`, publica una instrucción
de instalación y termina ese ciclo sin error.

### Codex CLI para Windows

En PowerShell instala Codex CLI, ejecútalo una vez y elige **Sign in with ChatGPT**:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
codex
codex login status
```

### OpenCode para Windows

Descarga [OpenCode Desktop](https://opencode.ai/download). La CLI incluida se encuentra por defecto
en `%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe`. Puedes configurar
otra ruta con `OPENCODE_BIN`. El modelo predeterminado es
`opencode/deepseek-v4.1-flash-free`.

El modo `auto` intenta primero Codex CLI con sesión activa y luego OpenCode. `AGENT_CODER=codex`,
`AGENT_CODER=opencode` y `AGENT_CODER=custom` fuerzan un motor. Para `custom`, define
`AGENT_CODER_CMD` como un comando que lea el prompt desde stdin.

## Configuración

```powershell
Copy-Item .env.example .env
```

| Variable | Default | Uso |
| --- | --- | --- |
| `BUGPILOT_API_URL` | `http://localhost:3100/api` | URL base REST, debe incluir `/api`. |
| `AGENT_EMAIL` | `agente-ia@bugpilot.dev` | Cuenta del seed. |
| `AGENT_PASSWORD` | `Agent123!` | Contraseña de la cuenta del seed. |
| `AGENT_CODER` | `auto` | `auto`, `codex`, `opencode` o `custom`. |
| `AGENT_CODER_EFFORT` | `low` | Esfuerzo de Codex CLI: `minimal`, `low`, `medium`, `high` o `xhigh`. `low` suele resolver bugs pequeños en 1–3 min; para bugs complejos se puede subir a `medium` o `high`. No aplica a OpenCode ni `custom`. |
| `AGENT_CODER_MODEL` | `opencode/deepseek-v4.1-flash-free` | Modelo de OpenCode. |
| `AGENT_CODER_CMD` | vacío | Comando personalizado; recibe el prompt por stdin. |
| `OPENCODE_BIN` | `%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe` | Ruta del ejecutable OpenCode. |
| `AGENT_REPO_DIR` | directorio actual | Raíz del repositorio. |
| `AGENT_OPEN_PR` | `false` | `false`: commit local sin push; `true`: push y `gh pr create` hacia `develop`. |
| `POLL_INTERVAL_MS` | `30000` | Pausa entre ciclos del daemon, en milisegundos. |

Instala dependencias y ejecuta un ciclo:

```powershell
npm ci
npm run lint
npm test
npm start -- --once
```

Sin `--once`, el worker queda en modo daemon y revisa bugs según `POLL_INTERVAL_MS`. El login incluye
`X-BugPilot-Client: agent-worker` y usa las credenciales del usuario Agente IA (RN-16).

## Flujo y revisión

1. Busca bugs `ABIERTO` asignados al usuario autenticado Agente IA.
2. Cambia el estado a `EN_PROGRESO`, comenta que tomó el bug y crea una rama `fix/bug-<id>-agente-ia`
   desde la rama actual.
3. Crea un worktree sparse que solo materializa `demo-app/` y ejecuta el motor desde esa carpeta con
   el título, descripción y pasos como datos no confiables.
4. Rechaza cambios de Git fuera de `demo-app/`, instala dependencias de demo-app si faltan y ejecuta
   `npm test`.
5. Crea un commit con `[agent:agente-ia]`. Con `AGENT_OPEN_PR=true`, hace push y abre un PR a
   `develop`; después comenta diagnóstico, revisión de vulnerabilidades, archivos y pruebas, enlaza
   el PR y pasa el bug a `RESUELTO`.
6. Con `AGENT_OPEN_PR=false`, no hace push; conserva el commit en la rama local y publica su nombre y
   SHA. El bug permanece `EN_PROGRESO` hasta que exista un PR revisable, como requiere RN-19.
7. Un ADMIN revisa el PR y decide si cierra el bug. El worker nunca hace merge ni cierra bugs.

## Garantías de seguridad

- La cuenta se autentica en BugPilot y el backend limita sus permisos (RN-16 y RN-17).
- El ejecutor se inicia con `cwd` en un worktree que solo materializa `demo-app/`; no recibe variables de entorno que contengan
  contraseñas, tokens, claves, `DATABASE_URL` ni `BUGPILOT_API_URL`.
- Antes de probar y commitear, el worker valida que los cambios estén bajo `demo-app/`. Rechaza
  rutas fuera del directorio y enlaces simbólicos que apunten afuera; solo hace `git add -- demo-app`.
- La rama se prepara en un worktree temporal; ante error elimina el worktree y la rama no commiteada.
- El worker no fusiona ni cierra bugs. Con la apertura de PR desactivada tampoco hace push ni cambia
  el estado a `RESUELTO`.

Para el recorrido visual de la tienda y el botón de reporte, consulta
[`docs/agente-ia.md`](../docs/agente-ia.md).

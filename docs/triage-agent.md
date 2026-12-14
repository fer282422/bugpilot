# Agente de triage de BugPilot

Triage Bot revisa bugs abiertos sin asignar y comenta la prioridad sugerida, posibles duplicados y a quién convendría asignarlos según la carga actual. El equipo decide qué cambios aplicar. El agente usa el servidor MCP de BugPilot con la cuenta de demo `triage-bot@bugpilot.dev` y sigue [la skill de triage](../skills/triage/SKILL.md). Las ejecuciones sucesivas omiten los bugs que ya tienen un comentario de triage. Ejecuta una instancia a la vez para evitar escrituras simultáneas sobre el mismo bug.

Para defensa en profundidad, `BUGPILOT_TOOLS` limita las herramientas que registra el servidor MCP. Si no está definida se registran todas; si está definida, incluso como cadena vacía, se registran solo las herramientas enumeradas separadas por comas. Las configuraciones del proyecto en [opencode.json](../opencode.json) y [.mcp.json](../.mcp.json) usan `list_bugs,get_bug,add_comment,get_stats,list_users` para el agente de triage y excluyen `create_bug`. Esta lista reduce la superficie disponible, pero no sustituye la autorización del backend.

## Preparar la demo y compilar el MCP

Con Node.js 22 y la base SQLite de desarrollo, aplica las migraciones y carga el seed según [la guía del backend](../backend/README.md). En la terminal del backend, establece `PORT=3100` (en PowerShell, `$env:PORT = '3100'`) y arranca con `npm run dev`.

Desde una segunda terminal en la raíz del repositorio:

```powershell
npm ci --prefix mcp-server
npm run build --prefix mcp-server

$env:BUGPILOT_API_URL = 'http://localhost:3100/api'
$env:BUGPILOT_EMAIL = 'triage-bot@bugpilot.dev'
$env:BUGPILOT_PASSWORD = 'Triage123!'
$prompt = "Ejecuta el triage ahora con el MCP bugpilot siguiendo estas instrucciones:`n" +
  (Get-Content -Encoding utf8 -Raw skills/triage/SKILL.md)
```

La contraseña del ejemplo corresponde al seed local. Pasa las credenciales del entorno que uses como variables del proceso. `BUGPILOT_API_URL` exige HTTPS salvo cuando el host es `localhost`, `127.0.0.1` o `[::1]`, para permitir la demo local.

## OpenCode con GitHub Copilot

Abre `opencode`, usa `/connect`, elige GitHub Copilot y completa el inicio de sesión. En versiones con `/login`, usa ese comando para conectar el proveedor. Cierra la interfaz y ejecuta lo siguiente desde la raíz, en la terminal donde definiste las variables. [Documentación de GitHub Copilot en OpenCode](https://opencode.ai/docs/providers/#copilot).

```powershell
opencode models github-copilot
$modelo = Read-Host 'Copia el identificador completo del modelo de Copilot'
opencode run --model $modelo $prompt
```

[opencode.json](../opencode.json) registra el MCP local `bugpilot` y le pasa las variables anteriores. [Configuración de servidores MCP en OpenCode](https://opencode.ai/docs/mcp-servers/).

## Codex

Agrega la siguiente tabla al archivo `.codex/config.toml` de tu configuración local, sin reemplazar las demás secciones. Usa una ruta absoluta al binario JavaScript compilado de este worktree. [Configuración de MCP en Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=cli).

```toml
[mcp_servers.bugpilot]
command = "node"
args = ["C:/ruta/al/repositorio/mcp-server/dist/index.js"]
env_vars = ["BUGPILOT_API_URL", "BUGPILOT_TOOLS", "BUGPILOT_EMAIL", "BUGPILOT_PASSWORD"]
enabled_tools = ["list_bugs", "get_bug", "add_comment", "get_stats", "list_users"]
```

Desde la misma terminal de PowerShell, inicia una sesión con `codex $prompt`.

## Claude Code

Abre Claude Code desde la raíz con las mismas variables de entorno. El proyecto registra el servidor en [.mcp.json](../.mcp.json). Verifica la conexión con `/mcp` y usa el mismo prompt. [Configuración de MCP en Claude Code](https://code.claude.com/docs/en/mcp).

## Ejemplo de comentario

```text
🤖 Triage IA — Prioridad sugerida: CRITICA (reintentar después de una espera crea un segundo cargo confirmado). Posible duplicado: #10. Sugerencia de asignación: Luis Mendoza (tiene 3 bugs activos frente a los 5 de Ana).
```

El ID del duplicado es ilustrativo y puede cambiar al volver a cargar el seed.

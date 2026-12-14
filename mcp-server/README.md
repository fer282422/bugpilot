# MCP de BugPilot

Servidor local por stdio. Usa Node.js 22 y se compila desde la raíz con `npm ci --prefix mcp-server` y `npm run build --prefix mcp-server`. El comando del cliente MCP es `node mcp-server/dist/index.js` desde la raíz del repositorio.

El cliente debe pasar `BUGPILOT_EMAIL` y `BUGPILOT_PASSWORD` en el entorno del proceso. `BUGPILOT_API_URL` apunta a la base de la API, exige HTTPS salvo para `localhost`, `127.0.0.1` y `[::1]`, y si se omite usa `http://localhost:3100/api`. `BUGPILOT_TOOLS` es opcional: limita las herramientas registradas a los nombres separados por comas; si se omite, se registran todas. El servidor inicia sesión cuando se llama a la primera herramienta y renueva el JWT ante un 401.

Consulta la [guía del agente de triage](../docs/triage-agent.md) para preparar y configurar Claude Code, OpenCode o Codex.

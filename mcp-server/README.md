# MCP de BugPilot

Servidor local por stdio. Usa Node.js 22 y se compila desde la raíz con `npm ci --prefix mcp-server` y `npm run build --prefix mcp-server`. El comando del cliente MCP es `node mcp-server/dist/index.js` desde la raíz del repositorio.

El cliente debe pasar `BUGPILOT_EMAIL` y `BUGPILOT_PASSWORD` en el entorno del proceso. `BUGPILOT_API_URL` apunta a la base de la API y, si se omite, toma el valor `http://localhost:3000/api`. El servidor inicia sesión cuando se llama a la primera herramienta y renueva el JWT ante un 401.

Consulta la [guía del agente de triage](../docs/triage-agent.md) para preparar y configurar Claude Code, OpenCode o Codex.

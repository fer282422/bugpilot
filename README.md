# BugPilot

[![CI](https://github.com/fer282422/bugpilot/actions/workflows/ci.yml/badge.svg)](https://github.com/fer282422/bugpilot/actions/workflows/ci.yml)

Aplicación web para registrar y dar seguimiento a incidencias (bugs) de software, desarrollada con un equipo de agentes de IA
(Claude Code como orquestador + Codex como desarrollador) bajo la dirección de un humano.

> Proyecto Final — Tópicos Especiales II (UTP, FISC, 1GS-242). En construcción: ver [PLAN.md](PLAN.md).

- Especificaciones: [`docs/specs/`](docs/specs/)
- Reglas para agentes: [`AGENTS.md`](AGENTS.md)
- AI Development Log: [`docs/specs/ai-log.md`](docs/specs/ai-log.md)

## Requisitos para probar el Agente IA

El worker de `agent-worker/` requiere Node.js 22+, Git y una instancia local de BugPilot. No requiere
un motor de IA para el resto de la aplicación: sin Codex CLI ni OpenCode deja el bug `ABIERTO` y
comenta cómo instalarlos.

En Windows, instala Codex CLI con tu cuenta de ChatGPT desde PowerShell:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
codex
```

En la primera ejecución, inicia sesión con **Sign in with ChatGPT**. Como alternativa, para OpenCode
en Windows:

1. Descarga la versión Windows x64 de [OpenCode Desktop](https://opencode.ai/download) y ejecuta el
   instalador.
2. El worker usa por defecto el modelo gratuito `opencode/deepseek-v4.1-flash-free` y busca su CLI
   bajo `%LOCALAPPDATA%\Programs\ai.opencode.desktop\resources\opencode-cli.exe`; si lo instalaste
   en otra ruta, configura `OPENCODE_BIN`.

La guía completa está en [`docs/agente-ia.md`](docs/agente-ia.md).

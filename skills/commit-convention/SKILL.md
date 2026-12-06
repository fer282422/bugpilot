---
name: commit-convention
description: Cómo escribir commits identificables (humano vs agente) en BugPilot. Úsalo antes de cada git commit.
---

# Convención de commits

Formato (Conventional Commits + tag de autoría):

```
<tipo>(<ámbito>): <resumen en español, imperativo, ≤ 72 chars> [agent:<rol>]

<qué y por qué, citando reglas RN-xx o HU-xx si aplica>

Refs: #<issue>
AI-Agent: <rol>
AI-Tool: <Codex CLI | Claude Code> (<modelo>)
Co-authored-by: <Herramienta> Agent <agent@users.noreply.github.com>
```

- `tipo`: feat, fix, test, docs, refactor, chore, ci.
- `ámbito`: auth, users, bugs, comments, history, dashboard, web, e2e, mcp, specs, ci.
- Commits hechos por el humano usan `[human]` y no llevan trailers `AI-*`.

Ejemplo:
```
test(bugs): cubrir transiciones inválidas de estado [agent:backend-dev]

Agrega pruebas para RN-06: CERRADO→EN_PROGRESO y ABIERTO→RESUELTO devuelven 409.

Refs: #9
AI-Agent: backend-dev
AI-Tool: Codex CLI (gpt-x)
Co-authored-by: Codex Agent <agent@users.noreply.github.com>
```

Para usar varias líneas en PowerShell: `git commit -F mensaje.txt` (archivo temporal) o varios `-m`.

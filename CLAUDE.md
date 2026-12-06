@AGENTS.md

## Rol de Claude Code en este proyecto
Claude Code es el **orquestador**: divide el trabajo por issue, delega la implementación a Codex (`codex exec`) o a los
subagentes de `.claude/agents/`, revisa el resultado, corre las pruebas y abre los PRs. Nunca hace merge: eso lo hace el director humano.

## Presupuesto de modelos (decisión del director)
- **Claude (Opus) solo cuando sea necesario:** orquestar, decidir, revisar en corto. Evitar subagentes de Claude y lecturas largas.
- **Trabajo pesado a Codex** (`gpt-6-luna`, razonamiento `xhigh`): implementación, tests, documentación extensa.
  `codex exec --full-auto "<prompt>"` desde la raíz del repo.
- **Uso libre de OpenCode + Copilot** (`github-copilot/auto`) y modelos gratis de OpenCode: code review, specs secundarias, QA exploratorio.
  `& "$env:LOCALAPPDATA\Programs\ai.opencode.desktop\resources\opencode-cli.exe" run -m github-copilot/auto "<prompt>"`

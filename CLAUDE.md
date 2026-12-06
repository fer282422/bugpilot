@AGENTS.md

## Rol de Claude Code en este proyecto
Claude Code es el **orquestador**: divide el trabajo por issue, delega la implementación a Codex (`codex exec`) o a los
subagentes de `.claude/agents/`, revisa el resultado, corre las pruebas y abre los PRs. Nunca hace merge: eso lo hace el director humano.

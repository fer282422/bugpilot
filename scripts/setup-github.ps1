# Crea labels, milestones e issues del backlog de BugPilot en el repo actual de GitHub.
# Requisito: gh instalado, `gh auth login` hecho y el repo ya creado con remoto `origin`.
# Uso: powershell -ExecutionPolicy Bypass -File scripts\setup-github.ps1

$ErrorActionPreference = 'Stop'

# ---------- Labels ----------
$labels = @(
  @('feature','1D76DB','Nueva funcionalidad'),
  @('bug','D73A4A','Algo no funciona'),
  @('docs','0075CA','Documentación / specs'),
  @('test','FBCA04','Pruebas'),
  @('chore','C5DEF5','Setup, CI, mantenimiento'),
  @('human','000000','Trabajo hecho por el director humano'),
  @('agent:product-owner','7057FF','Agente PO'),
  @('agent:architect','7057FF','Agente arquitecto'),
  @('agent:backend-dev','7057FF','Agente backend (Codex)'),
  @('agent:frontend-dev','7057FF','Agente frontend (Codex)'),
  @('agent:qa-tester','7057FF','Agente QA'),
  @('agent:code-reviewer','7057FF','Agente revisor'),
  @('agent:tech-writer','7057FF','Agente documentador'),
  @('prio:alta','B60205','Prioridad alta'),
  @('prio:media','FBCA04','Prioridad media'),
  @('prio:baja','0E8A16','Prioridad baja')
)
foreach ($l in $labels) { gh label create $l[0] --color $l[1] --description $l[2] --force | Out-Null }
Write-Host "Labels listos"

# ---------- Milestones ----------
$milestones = @('M1 Specs','M2 Backend','M3 Frontend','M4 Calidad y Docs')
$existing = gh api 'repos/{owner}/{repo}/milestones?state=all' --jq '.[].title'
foreach ($m in $milestones) {
  if ($existing -notcontains $m) { gh api 'repos/{owner}/{repo}/milestones' -f title=$m | Out-Null }
}
Write-Host "Milestones listos"

# ---------- Issues ----------
# titulo | milestone | labels | cuerpo
$issues = @(
  @('Setup del repositorio, AGENTS.md, plantillas y CI','M1 Specs','chore,human,prio:alta','Estructura base, ramas main/develop, reglas y roles de agentes, plantillas de issue/PR y workflow de CI.'),
  @('Specs: outcome, reglas de negocio y criterios de aceptación','M1 Specs','docs,agent:product-owner,prio:alta','Generar docs/specs/outcome.md, business-rules.md (RN-01..RN-14) y acceptance-criteria.md (Given/When/Then por HU).'),
  @('Specs: arquitectura, modelo de datos y API (OpenAPI)','M1 Specs','docs,agent:architect,prio:alta','Generar architecture.md (con ADRs), data-model.md, api.md y backend/src/docs/openapi.yaml. Diagrama de arquitectura original.'),
  @('Spec UX/UI: pantallas y flujos','M1 Specs','docs,agent:frontend-dev,prio:media','Generar docs/specs/ux-ui.md: pantallas, estados (carga/vacío/error) y acciones por rol.'),
  @('HU-01 Login con JWT y /auth/me','M2 Backend','feature,agent:backend-dev,prio:alta','Setup backend (Express+TS+Prisma+SQLite+Vitest). POST /api/auth/login, GET /api/auth/me. RN-13, RN-14.'),
  @('HU-02/03 Gestión de usuarios y control de acceso por rol','M2 Backend','feature,agent:backend-dev,prio:alta','GET/POST/PATCH /api/users, middleware requireRole. RN-01, RN-02.'),
  @('HU-04/05/06 Crear, listar (filtros/paginación) y ver detalle de bugs','M2 Backend','feature,agent:backend-dev,prio:alta','POST/GET /api/bugs, GET /api/bugs/:id. RN-03, RN-04, RN-05.'),
  @('HU-07/08 Editar y asignar bugs con historial','M2 Backend','feature,agent:backend-dev,prio:alta','PATCH /api/bugs/:id y /assign. RN-07, RN-08, RN-10.'),
  @('HU-09/10 Máquina de estados, cerrar y reabrir','M2 Backend','feature,agent:backend-dev,prio:alta','PATCH /api/bugs/:id/status. RN-06, RN-07, RN-09, RN-10, RN-12. Tabla de transiciones pura con tests unitarios.'),
  @('HU-11 Comentarios por bug','M2 Backend','feature,agent:backend-dev,prio:media','GET/POST /api/bugs/:id/comments. RN-09, RN-11.'),
  @('HU-12/13 Historial y endpoint de dashboard','M2 Backend','feature,agent:backend-dev,prio:media','GET /api/bugs/:id/history y GET /api/dashboard/summary.'),
  @('Seed de datos demo y Swagger UI','M2 Backend','chore,agent:backend-dev,prio:media','prisma/seed.ts (1 admin, 3 devs, ~20 bugs) y /api/docs.'),
  @('Front: layout, login, AuthContext y rutas protegidas','M3 Frontend','feature,agent:frontend-dev,prio:alta','Vite+React+TS+Tailwind. Cliente API con JWT, rutas protegidas por rol.'),
  @('Front: lista de bugs con filtros y formulario de creación','M3 Frontend','feature,agent:frontend-dev,prio:alta','/bugs y /bugs/new con validación.'),
  @('Front: detalle de bug con acciones, comentarios e historial','M3 Frontend','feature,agent:frontend-dev,prio:alta','/bugs/:id con acciones según rol y pestañas.'),
  @('Front: dashboard con gráficas','M3 Frontend','feature,agent:frontend-dev,prio:media','Tarjetas + gráficas por estado y prioridad (Recharts).'),
  @('Front: administración de usuarios','M3 Frontend','feature,agent:frontend-dev,prio:baja','/admin/users solo para ADMIN.'),
  @('Plan de pruebas y E2E con Playwright','M4 Calidad y Docs','test,agent:qa-tester,prio:alta','docs/specs/test-plan.md y e2e/ con el flujo principal completo.'),
  @('Cobertura backend >= 70% y CI con tests en PR','M4 Calidad y Docs','test,agent:qa-tester,prio:media','vitest --coverage y CI verde en cada PR.'),
  @('MCP server de BugPilot','M4 Calidad y Docs','feature,agent:backend-dev,prio:baja','mcp-server/ con list_bugs, get_bug, create_bug, add_comment, get_stats.'),
  @('README, CHANGELOG, diagrama final y AI log','M4 Calidad y Docs','docs,agent:tech-writer,prio:alta','Documentación final del proyecto.')
)
$have = gh issue list --state all --limit 200 --json title --jq '.[].title'
foreach ($i in $issues) {
  if ($have -contains $i[0]) { Write-Host "Ya existe: $($i[0])"; continue }
  gh issue create --title $i[0] --milestone $i[1] --label $i[2] --body $i[3] | Out-Null
  Write-Host "Creado: $($i[0])"
}
Write-Host "Backlog listo"

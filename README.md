<p align="center">
  <img src="frontend/public/bugpilot.svg" alt="BugPilot" width="150">
</p>

<h1 align="center">BugPilot</h1>

<p align="center">
  <a href="https://github.com/fer282422/bugpilot/actions/workflows/ci.yml">
    <img src="https://github.com/fer282422/bugpilot/actions/workflows/ci.yml/badge.svg" alt="Estado de CI">
  </a>
</p>

BugPilot es una aplicación web para registrar, priorizar y dar seguimiento a bugs de software. Centraliza los reportes, responsables, comentarios, historial de cambios y métricas del equipo en un solo flujo, desde que se reporta un problema hasta que una persona verifica su resolución.

Proyecto final de Tópicos Especiales II (UTP, FISC, 1GS-242). MVP local, sin despliegue en producción.

## Funcionalidades

- **Roles ADMIN y DEVELOPER.** El administrador gestiona usuarios, asigna bugs y controla cambios de prioridad; los desarrolladores trabajan en los bugs que tienen asignados.
- **Ciclo de vida del bug.** Reportar, asignar, pasar de ABIERTO a EN_PROGRESO, resolver y cerrar; el administrador también puede reabrir un bug cerrado.
- **Comentarios e historial.** Los comentarios y los cambios de estado, prioridad, responsable, título y descripción quedan asociados a su autor y fecha.
- **Dashboard.** Resumen por estado y prioridad, bugs críticos abiertos, bugs asignados al usuario y reportes recientes.
- **Triage IA vía MCP.** Triage Bot consulta bugs abiertos, propone prioridad y responsable, detecta posibles duplicados y comenta sus sugerencias para que el equipo decida.
- **Agente IA asignable.** Un administrador puede asignar un bug a Agente IA. El worker prepara una corrección aislada para la tienda demo, ejecuta sus pruebas y deja un commit y un comentario para revisión humana. El agente no hace merge ni cierra bugs.
- **RapiEntrega Mini.** Tienda de demostración en la carpeta demo-app, disponible en el puerto 4000. El botón **Reportar bug** crea el reporte en BugPilot por medio de la API.

## Capturas

| Inicio de sesión | Dashboard claro |
| --- | --- |
| ![Inicio de sesión de BugPilot](docs/design/after/login-desktop.png) | ![Dashboard en tema claro](docs/design/after/dashboard-desktop.png) |

| Dashboard oscuro | Lista de bugs |
| --- | --- |
| ![Dashboard en tema oscuro](docs/design/after/dashboard-oscuro.png) | ![Lista de bugs](docs/design/after/lista-bugs-desktop.png) |

| Detalle de bug | Detalle de bug oscuro |
| --- | --- |
| ![Detalle de bug](docs/design/after/detalle-desktop.png) | ![Detalle de bug en tema oscuro](docs/design/after/detalle-oscuro.png) |

## Arquitectura

~~~mermaid
flowchart LR
  subgraph Personas
    Admin["ADMIN / DEVELOPER"]
    Browser["Navegador"]
  end

  subgraph Aplicaciones
    Web["BugPilot Web<br/>React 18 + Vite"]
    Store["RapiEntrega Mini<br/>demo-app :4000"]
  end

  Admin --> Browser
  Browser --> Web
  Browser --> Store
  Web -- "REST/JSON + JWT" --> API
  Store -- "POST de reporte + cuenta de servicio" --> API

  subgraph Backend["BugPilot API · Node 22 + Express"]
    API["Rutas /api"] --> MW["Auth · roles · Zod"]
    MW --> Ctrl["Controllers"] --> Svc["Services<br/>reglas e historial"]
    Svc --> Prisma["Prisma"]
  end
  Prisma --> DB[("SQLite")]

  subgraph Integraciones
    Triage["Triage Bot"]
    MCP["MCP Server<br/>stdio"]
    Worker["Agent Worker"]
    Coder["Codex CLI o OpenCode"]
    Worktree["Worktree aislado<br/>demo-app/"]
    Triage -- "herramientas MCP" --> MCP
    MCP -- "REST + JWT" --> API
    Worker -- "consulta y comentarios REST" --> API
    Worker --> Coder --> Worktree
    Worktree -- "npm test" --> Worker
  end

  Worker -- "rama / PR opcional" --> GitHub["GitHub"]
  GitHub --> CI["GitHub Actions<br/>lint · tests · coverage · E2E"]
~~~

El diagrama ampliado y la comparación con el diseño inicial están en [arquitectura-final.md](docs/diagrams/arquitectura-final.md). MCP, la tienda y el worker se comunican con la API; no acceden directamente a SQLite.

## Stack

| Capa | Tecnologías |
| --- | --- |
| Backend | Node.js 22, Express 4, TypeScript, Prisma, SQLite, Zod, jsonwebtoken y bcryptjs |
| Frontend | React 18, Vite, TypeScript, React Router, Tailwind CSS, Recharts, lucide-react e Inter |
| Pruebas | Vitest, Supertest, React Testing Library y Playwright |
| MCP y agentes | @modelcontextprotocol/sdk, Triage Bot y Agent Worker |
| Calidad y CI | ESLint, Prettier y GitHub Actions |

## Ejecutar en Windows

Requisitos: Node.js 22, Git y PowerShell. Ejecuta cada bloque en una terminal separada. La API usa el puerto 3100 en estos pasos para coincidir con la tienda y los ejemplos de MCP.

### 1. Clonar el repositorio

~~~powershell
git clone https://github.com/fer282422/bugpilot.git
cd bugpilot
~~~

### 2. Preparar la base y arrancar el backend

~~~powershell
cd backend
Copy-Item .env.example .env
~~~

Edita **backend/.env**: configura **JWT_SECRET** con un valor aleatorio de al menos 32 caracteres, distinto del texto de ejemplo. Luego:

~~~powershell
npm ci
npx prisma migrate dev
npm run seed
$env:PORT = '3100'
npm run dev
~~~

La API queda en http://localhost:3100/api; Swagger está en http://localhost:3100/api/docs.

### 3. Arrancar la interfaz web

En una segunda terminal, desde la raíz del repositorio:

~~~powershell
cd frontend
npm ci
$env:BUGPILOT_API_PROXY_TARGET = 'http://localhost:3100'
npm run dev -- --port 5173
~~~

Abre http://localhost:5173.

### 4. Probar la tienda de demostración

En una tercera terminal:

~~~powershell
cd demo-app
Copy-Item .env.example .env
npm ci
npm start
~~~

Abre http://localhost:4000. El botón flotante **Reportar bug** envía el reporte a BugPilot mediante la cuenta de servicio configurada en **demo-app/.env**.

### Usuarios de demostración

La contraseña del seed es solo para uso local.

| Cuenta | Correo | Contraseña | Rol / uso |
| --- | --- | --- | --- |
| Camila Rojas | admin@bugpilot.dev | Admin123! | ADMIN |
| Ana García | ana@bugpilot.dev | Dev12345! | DEVELOPER |
| Luis Mendoza | luis@bugpilot.dev | Dev12345! | DEVELOPER |
| Sofía Torres | sofia@bugpilot.dev | Dev12345! | DEVELOPER inactiva; no puede iniciar sesión |
| Triage Bot | triage-bot@bugpilot.dev | Triage123! | Cuenta DEVELOPER para el agente MCP |
| Agente IA | agente-ia@bugpilot.dev | Agent123! | Cuenta DEVELOPER del worker |
| RapiEntrega | tienda@bugpilot.dev | Tienda123! | Cuenta de servicio que reporta bugs desde la tienda |

Para regenerar datos de muestra, ejecuta **npm run seed** desde **backend/**.

## Requisitos para probar el Agente IA

El worker requiere Node.js 22+, Git, la API en ejecución y **AGENT_CODER=auto**. Instala **Codex CLI con una sesión iniciada** (Sign in with ChatGPT) o **OpenCode con su modelo gratuito**. En el modo auto, el worker intenta Codex CLI con sesión activa y luego OpenCode (opencode/deepseek-v4.1-flash-free). No es necesario instalar ambos.

~~~powershell
$env:AGENT_CODER = 'auto'
~~~

Sin una IA instalada, el resto de BugPilot funciona; el worker deja el bug abierto y comenta que no hay un motor disponible y cómo configurarlo. La configuración del worker y el recorrido completo están en [docs/agente-ia.md](docs/agente-ia.md).

## Pruebas y cobertura

Ejecuta desde cada carpeta:

~~~powershell
# Backend
cd backend
npx prisma generate
npm test
npm run test:coverage
npm run lint

# Frontend
cd ..\frontend
npm test
npm run lint

# E2E (Playwright levanta API y Vite; requiere libres los puertos 3100 y 5273)
cd ..\e2e
npm ci
npx playwright install chromium
npm run test:e2e
~~~

El backend informa cobertura de statements, branches, functions y lines. La ejecución de documentación de esta rama obtuvo 75 pruebas backend (97,7% de líneas) y 32 frontend; E2E define 4 escenarios del flujo en Chromium. CI ejecuta lint, pruebas y coverage backend, build frontend y E2E.

## MCP y agentes

- [Agente de triage vía MCP](docs/triage-agent.md): compilar y conectar el servidor a Claude Code, Codex u OpenCode.
- [Demo del Agente IA asignable](docs/agente-ia.md): preparar RapiEntrega, reportar un fallo y revisar la corrección del worker.
- [Reglas de los agentes](AGENTS.md) y [registro de desarrollo con IA](docs/specs/ai-log.md).

## Cómo se construyó con IA multiagente

El director humano definió prioridades, revisó entregables y conserva la decisión sobre el merge. Cada rol trabajó con una tarea acotada y las especificaciones aprobadas como fuente de verdad. El 14-dic-2026 autorizó expresamente al orquestador Claude Code a hacer los merges de PR #34 en adelante, después de CI verde; el registro de esa decisión queda como borrador para confirmación.

| Integrante | Herramienta | Aporte |
| --- | --- | --- |
| Orquestador | Claude Code | Descompone issues, coordina agentes y revisa el flujo. |
| backend-dev, frontend-dev, qa-tester | Codex CLI (gpt-6-luna) | Backend, frontend, pruebas y correcciones. |
| Diseñador | gpt-6.1-terra | Revisión visual y propuestas de interfaz. |
| code-reviewer | OpenCode + GitHub Copilot | Revisión independiente de cambios. |
| Triage Bot y Agente IA | Agentes dentro de BugPilot | Triage por MCP y preparación asignable de correcciones. |
| Director del proyecto | Humano | Aprueba el alcance y las especificaciones, revisa PRs y hace merge. |

Flujo habitual:

~~~mermaid
flowchart LR
  Issue["Issue + spec aprobada"] --> Agent["Agente del rol"]
  Agent --> PR["Pull request"]
  PR --> Review["Revisión y CI"]
  Review --> Human["Director humano aprueba y hace merge"]
~~~

## Estructura del repositorio

~~~text
bugpilot/
├── backend/          API, Prisma, migraciones, seed y pruebas
├── frontend/         SPA React, componentes y pruebas
├── e2e/              pruebas de navegador con Playwright
├── mcp-server/       servidor MCP por stdio
├── agent-worker/     worker aislado del Agente IA
├── demo-app/         tienda local RapiEntrega Mini
├── docs/
│   ├── specs/        reglas, API, aceptación, pruebas y AI log
│   ├── diagrams/     arquitectura original y final
│   └── design/       capturas anteriores y posteriores al rediseño
├── skills/           convenciones y skills de agentes
└── .github/workflows/ CI de GitHub Actions
~~~

## Especificaciones y planificación

- [Plan del proyecto](PLAN.md)
- [Resultado y alcance](docs/specs/outcome.md)
- [Reglas de negocio](docs/specs/business-rules.md)
- [Criterios de aceptación](docs/specs/acceptance-criteria.md)
- [Arquitectura inicial](docs/specs/architecture.md) y [diagrama original](docs/diagrams/arquitectura-original.md)
- [Modelo de datos](docs/specs/data-model.md)
- [Contrato de API](docs/specs/api.md)
- [UX/UI](docs/specs/ux-ui.md)
- [Plan de pruebas](docs/specs/test-plan.md)
- [AI Development Log](docs/specs/ai-log.md)
- [Changelog](CHANGELOG.md)
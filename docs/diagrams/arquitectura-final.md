# Arquitectura final de BugPilot

> Estado documentado al 14 de diciembre de 2026. El backend conserva la API REST como único acceso a la lógica de negocio y a SQLite.

~~~mermaid
flowchart LR
  subgraph Personas["Personas y navegador"]
    Admin["ADMIN / DEVELOPER"]
    Browser["Navegador"]
    Admin --> Browser
  end

  subgraph WebApps["Aplicaciones web locales"]
    SPA["BugPilot Web<br/>React 18 · Vite"]
    Store["RapiEntrega Mini<br/>demo-app · puerto 4000"]
  end
  Browser --> SPA
  Browser --> Store

  subgraph Backend["Backend BugPilot · Node.js 22 · Express 4"]
    API["API REST /api"]
    Auth["Autenticación · roles · validación Zod"]
    Routes["Rutas y controllers"]
    Services["Services<br/>reglas de negocio e historial"]
    Prisma["Prisma ORM"]
    API --> Auth --> Routes --> Services --> Prisma
  end

  SPA -- "REST/JSON · JWT" --> API
  Store -- "reporte por API<br/>cuenta de servicio" --> API
  Prisma --> DB[("SQLite")]

  subgraph MCP["Integración MCP"]
    Triage["Triage Bot<br/>prompt / agente"]
    MCPServer["BugPilot MCP Server<br/>stdio · @modelcontextprotocol/sdk"]
    Triage -- "list_bugs · get_bug · add_comment<br/>get_stats · list_users" --> MCPServer
  end
  MCPServer -- "REST · JWT" --> API

  subgraph Agent["Agente IA asignable"]
    Worker["Agent Worker"]
    Coder["Codex CLI con sesión<br/>o OpenCode gratuito"]
    Isolated["Worktree aislado<br/>solo demo-app/"]
    Verify["npm test · validación de rutas"]
    Worker --> Coder --> Isolated --> Verify
  end
  Worker -- "consulta de bugs asignados<br/>cambios de estado y comentarios" --> API

  subgraph GitHub["GitHub"]
    Repo["Ramas y pull requests"]
    Actions["GitHub Actions CI<br/>lint · tests · coverage · build · E2E"]
    Repo --> Actions
  end
  Worker -- "commit local<br/>PR opcional con gh" --> Repo
~~~

## Componentes y límites

- **Frontend:** React consume la API con JSON y JWT. RapiEntrega Mini tiene su propio servidor demo y reporta bugs a través de la API con la cuenta de servicio; no escribe en la base de datos.
- **Backend:** las rutas y middlewares autentican, autorizan por rol y validan entradas. Los services aplican las reglas de negocio y registran el historial; Prisma persiste en SQLite.
- **MCP y Triage Bot:** el servidor MCP expone herramientas seleccionadas para leer datos y comentar sugerencias. Usa la misma API y permisos que el resto del sistema.
- **Agent Worker:** busca bugs abiertos asignados a Agente IA, crea un worktree temporal limitado a demo-app, ejecuta el motor configurado y las pruebas, y publica el resultado. La apertura de pull request es opcional. El worker no hace merge ni cierra bugs.
- **CI:** GitHub Actions valida backend, frontend y E2E en cambios de ramas principales; publica el reporte de cobertura del backend.

## Original vs final

El diseño original está preservado en [arquitectura-original.md](arquitectura-original.md) y en la spec [architecture.md](../specs/architecture.md).

| Parte | Arquitectura original | Arquitectura final | Motivo del cambio |
| --- | --- | --- | --- |
| Aplicación web | SPA React para la gestión de bugs | SPA con marca propia, navegación lateral, temas claro/oscuro y soporte móvil | Hacer más clara la navegación y completar la revisión UX/UI. |
| Backend y datos | API Express por capas, Prisma y SQLite local | Se conserva el mismo núcleo REST y la separación routes → controllers → services → Prisma | Mantener las reglas y permisos en el backend como definió la arquitectura aprobada. |
| Servidor MCP | Extensión opcional para un agente externo | Servidor MCP local por stdio, con una lista de herramientas limitada para triage | Convertir la integración prevista en un flujo demostrable y reducir herramientas disponibles al agente. |
| Triage | Agente externo genérico | Triage Bot consulta bugs abiertos y agrega comentarios con prioridad, posibles duplicados y asignación sugerida | Llevar el triage a la API y dejar la decisión en manos del equipo. |
| Corrección automática | No estaba en el alcance inicial del diagrama | Agente IA asignable con worker local, motor Codex/OpenCode y worktree aislado sobre demo-app | Permitir una corrección acotada, probada y revisable por PR. |
| Aplicación de demostración | No incluida | RapiEntrega Mini en puerto 4000 reporta bugs a BugPilot por REST | Dar un escenario reproducible para demostrar el triage y el agente asignable. |
| Calidad | Pruebas y CI aparecían como objetivo del proyecto | Workflow automatizado con lint, pruebas backend/frontend, cobertura, build y E2E con Playwright | Verificar cambios en cada PR y conservar reportes de cobertura. |

Los principales incrementos se especificaron e integraron en los issues [#18](https://github.com/fer282422/bugpilot/issues/18), [#19](https://github.com/fer282422/bugpilot/issues/19), [#20](https://github.com/fer282422/bugpilot/issues/20) y [#33](https://github.com/fer282422/bugpilot/issues/33), y en los PR [#31](https://github.com/fer282422/bugpilot/pull/31), [#32](https://github.com/fer282422/bugpilot/pull/32) y [#34](https://github.com/fer282422/bugpilot/pull/34).
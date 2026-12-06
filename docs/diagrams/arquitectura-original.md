# Arquitectura original — BugPilot

> Versión: **original** (diseño inicial, issue #3, diciembre 2026). Se conserva sin cambios para compararla con `arquitectura-final.md` al cierre del proyecto.

```mermaid
flowchart LR
  subgraph Cliente
    U["Usuario: ADMIN / DEVELOPER"] --> SPA["React SPA<br/>Vite + Tailwind + Recharts"]
  end

  SPA -- "REST/JSON + JWT" --> API

  subgraph Backend["Backend Node 22 / Express 4"]
    API["Routes /api"] --> MW["Middlewares<br/>auth · requireRole · Zod · errores"]
    MW --> C["Controllers"]
    C --> S["Services<br/>reglas de negocio + historial"]
    S --> P["Prisma ORM"]
  end

  P --> DB[("SQLite")]

  AGT["Agente IA externo"] -- "MCP stdio" --> MCP["BugPilot MCP Server<br/>(opcional)"]
  MCP -- "REST + JWT" --> API
```

**Explicación.** BugPilot se diseñó como una SPA en React que consume una API REST en Express mediante JSON y un token JWT. El backend se organiza en capas: las rutas reciben la petición, los middlewares autentican, verifican el rol y validan la entrada con Zod, los controllers traducen HTTP a llamadas de servicio y los services concentran todas las reglas de negocio (máquina de estados, permisos, historial) antes de persistir con Prisma en una base SQLite local. Como extensión opcional se contempla un servidor MCP que expone la misma API como herramientas para agentes de IA, sin acceder directamente a la base de datos. Al cierre del proyecto se documentará en `arquitectura-final.md` qué partes cambiaron respecto a este diseño.

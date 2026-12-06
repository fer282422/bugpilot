---
name: ai-log-entry
description: Cómo registrar una entrada en el AI Development Log (docs/specs/ai-log.md) al terminar cualquier tarea hecha con IA.
---

# Registrar entrada en el AI Development Log

Al terminar una tarea, agrega **una fila** al final de la tabla "Registro" de `docs/specs/ai-log.md`:

| # | Fecha | Fase | Agente | Herramienta/Modelo | Tarea (prompt resumido) | Resultado | Intervención humana | Issue/PR |

- **Fase:** Idea, Descubrimiento, Requerimientos, Backlog, UX/UI, Arquitectura, Desarrollo, Code review, Testing, Deployment, Feedback, Mejoras.
- **Resultado:** concreto y medible (archivos creados, endpoints, nº de tests que pasan, cobertura).
- **Intervención humana:** deja la celda como `PENDIENTE` — la completa el director después de revisar (qué aceptó, qué corrigió, qué rechazó).
- Fecha en formato `AAAA-MM-DD`. Numeración consecutiva.

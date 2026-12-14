# Changelog

Los cambios notables de BugPilot se documentan aquí siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Las versiones siguen [SemVer](https://semver.org/lang/es/).

## [1.0.0] - 2026-12-14

### Added

- Autenticación con JWT, roles ADMIN y DEVELOPER, gestión de usuarios y datos de demostración con seed. Issues [#5](https://github.com/fer282422/bugpilot/issues/5)–[#12](https://github.com/fer282422/bugpilot/issues/12), [PR #26](https://github.com/fer282422/bugpilot/pull/26)
- Gestión de bugs con filtros, búsqueda, asignación, prioridades, ciclo de estados, comentarios, historial inmutable y dashboard. [PR #26](https://github.com/fer282422/bugpilot/pull/26), [PR #27](https://github.com/fer282422/bugpilot/pull/27)
- Pruebas E2E con Playwright y workflow CI para lint, pruebas, cobertura backend, build frontend y navegador Chromium. [Issues #18](https://github.com/fer282422/bugpilot/issues/18) y [#19](https://github.com/fer282422/bugpilot/issues/19), [PR #31](https://github.com/fer282422/bugpilot/pull/31)
- Servidor MCP por stdio y Triage Bot, con herramientas para consultar bugs, estadísticas y usuarios, y agregar comentarios. [Issue #20](https://github.com/fer282422/bugpilot/issues/20), [PR #32](https://github.com/fer282422/bugpilot/pull/32)
- Tienda local RapiEntrega Mini con bugs de demostración y botón para reportarlos en BugPilot. [Issue #33](https://github.com/fer282422/bugpilot/issues/33)
- Agente IA asignable con worker aislado, ejecución de pruebas sobre demo-app y comentarios con resultados para revisión humana. [Issue #33](https://github.com/fer282422/bugpilot/issues/33)
- Especificaciones de producto, arquitectura, API, UX/UI y pruebas, además de instrucciones de agentes y AI Development Log. [PR #22](https://github.com/fer282422/bugpilot/pull/22), [PR #23](https://github.com/fer282422/bugpilot/pull/23), [PR #24](https://github.com/fer282422/bugpilot/pull/24), [PR #25](https://github.com/fer282422/bugpilot/pull/25), [PR #28](https://github.com/fer282422/bugpilot/pull/28)

### Changed

- Rediseño de la interfaz con marca, navegación lateral, tema claro y oscuro, adaptación móvil y nuevas capturas. Issues #13–#17, [PR #34](https://github.com/fer282422/bugpilot/pull/34)
- Seed ampliado con Triage Bot, Agente IA, cuenta de servicio de RapiEntrega y escenarios listos para la demo. [PR #32](https://github.com/fer282422/bugpilot/pull/32), [Issue #33](https://github.com/fer282422/bugpilot/issues/33)
- Documentación de inicio actualizada para Windows, RapiEntrega y los agentes MCP. Issue [#21](https://github.com/fer282422/bugpilot/issues/21).

### Fixed

- Validaciones de bugs y comentarios dentro de transacciones, paginación en base de datos, controles de sesión y navegación protegida, y etiquetas accesibles para los flujos de usuario. [PR #26](https://github.com/fer282422/bugpilot/pull/26), [PR #27](https://github.com/fer282422/bugpilot/pull/27), [PR #34](https://github.com/fer282422/bugpilot/pull/34)
- Compatibilidad de CI con Playwright y consistencia del entorno Linux del workflow. [PR #34](https://github.com/fer282422/bugpilot/pull/34)

### Security

- El backend rechaza el secreto JWT de ejemplo y requiere una clave configurada de al menos 32 caracteres. [PR #26](https://github.com/fer282422/bugpilot/pull/26)
- El acceso a las acciones de Agente IA se limita por rol; el worker procesa cambios en un worktree que materializa demo-app y valida las rutas antes de aceptar cambios. [Issue #33](https://github.com/fer282422/bugpilot/issues/33)
- El servidor MCP acepta HTTPS fuera de localhost y permite limitar las herramientas expuestas al agente de triage. [PR #32](https://github.com/fer282422/bugpilot/pull/32)

# Revisión UI/UX y propuesta de identidad visual para BugPilot

Fecha: 2026-12-08 · Issue #13 · Rama `feature/ui-polish` · Propuesta para revisión del director

## Alcance y método

Revisión visual de la aplicación local con los datos del seed (20 bugs, 4 usuarios), sesión de administrador y Playwright a 1440 × 900 y 390 × 844 píxeles CSS. Las 16 capturas en [`before/`](before/) incluyen la parte superior del detalle y, por separado, sus pestañas desplazadas hasta quedar visibles. Se revisaron las pantallas en su estado cargado; no se probaron exhaustivamente errores, modales, navegación por teclado ni tecnologías de asistencia. La propuesta no modifica la aplicación ni sustituye las especificaciones aprobadas. En particular, el menú lateral, el modo oscuro y la nueva identidad requieren aprobación y actualización de `docs/specs/ux-ui.md` antes de implementarse; la especificación actual define navegación horizontal en escritorio.

## Diagnóstico

- **Identidad y jerarquía.** El login es limpio y legible, pero la marca se reduce a texto azul sobre una tarjeta blanca centrada; podría pertenecer a cualquier panel administrativo ([escritorio](before/login-desktop.png), [móvil](before/login-movil.png)). La fuente del sistema, los bordes grises y el azul dominante dan coherencia básica, aunque no construyen una personalidad propia. Los títulos, cifras y enlaces compiten con numerosos contenedores de apariencia idéntica.
- **Espaciado y densidad.** El dashboard de escritorio reparte bien el contenido, pero las cuatro tarjetas son visualmente intercambiables y los gráficos ocupan mucho espacio respecto a la información que aportan ([dashboard](before/dashboard-desktop.png)). En el detalle, las dos tarjetas tienen la misma altura aunque la descripción sea corta, creando un gran bloque vacío ([detalle](before/detalle-desktop.png)). En usuarios, la tabla queda aislada sobre una superficie muy extensa ([usuarios](before/usuarios-desktop.png)).
- **Color y tipografía.** Los badges de estado y prioridad ayudan a escanear, pero el arcoíris de gráficos y etiquetas carece de una jerarquía común; los textos de la leyenda amarilla y naranja parecen débiles sobre blanco y requieren medición ([dashboard](before/dashboard-desktop.png)). El uso uniforme de pesos y tamaños no diferencia suficientemente dato, etiqueta y acción. No se ha realizado una auditoría de contraste de la interfaz actual.
- **Tablas y navegación.** La lista de escritorio es útil, aunque el panel de filtros ocupa dos filas y los enlaces subrayados atraen más atención que estado y prioridad ([lista](before/lista-bugs-desktop.png)). La navegación superior no tiene iconos y la marca no aporta orientación visual. Los botones rojos de desactivar usuarios dominan cada fila ([usuarios](before/usuarios-desktop.png)).
- **Estados vacíos.** En el bug #18, comentarios muestra un círculo genérico y un mensaje claro, pero la gran caja punteada parece un marcador de posición más que una guía contextual ([comentarios](before/detalle-comentarios-desktop.png)). Esta observación corresponde a comentarios vacíos; no se simularon todos los demás vacíos ni errores.
- **Móvil.** Ya existen menú desplegable, filtros plegables y tarjetas, lo que da una base adaptable. Sin embargo, cada tarjeta de bug repite el número y el asignado y ocupa mucho alto ([lista móvil](before/lista-bugs-movil.png)); en usuarios se repiten etiquetas y controles, de modo que caben pocas personas por pantalla ([usuarios móvil](before/usuarios-movil.png)). En el detalle hay que recorrer descripción, metadatos y acciones antes de llegar a comentarios e historial ([comentarios](before/detalle-comentarios-movil.png), [historial](before/detalle-historial-movil.png)). El formulario se extiende más allá del primer viewport ([nuevo bug](before/nuevo-bug-movil.png)). No se observó desbordamiento horizontal en estas capturas; hace falta comprobarlo en más estados y tamaños.

## Identidad propuesta: «torre de control»

BugPilot ayuda a un equipo a orientarse, priorizar y llevar incidencias a buen puerto. La referencia a aviación debe sentirse en la precisión de una brújula o un panel de instrumentos: líneas limpias, señales claras y un acento azul de navegación. El insecto se sugiere en el símbolo sin caricaturas, aviones decorativos ni metáforas que dificulten la tarea. Voz directa, tranquila y en español.

### Paleta y contraste

Los pares siguientes son combinaciones concretas de **texto / fondo** calculadas con luminancia relativa WCAG, sin redondear los valores de color; todos superan 4,5:1 para texto normal. Los ratios se muestran redondeados a dos decimales. No se garantiza el contraste de combinaciones distintas, transparencia, bordes o estados interactivos: deben medirse al implementarlos. El color no comunica estado por sí solo.

| Uso | Claro: texto / fondo | Ratio | Oscuro: texto / fondo | Ratio |
|---|---|---:|---|---:|
| Texto principal / lienzo | `#14243A` / `#F5F8FC` | 14,68:1 | `#E9F1FF` / `#101B2B` | 15,24:1 |
| Texto secundario / superficie | `#42566F` / `#FFFFFF` | 7,52:1 | `#B7C7DA` / `#15263C` | 8,87:1 |
| Botón principal | `#FFFFFF` / `#1649B7` | 7,86:1 | `#10213A` / `#9DC6FF` | 9,19:1 |
| Enlace / superficie | `#1649B7` / `#FFFFFF` | 7,86:1 | `#9DC6FF` / `#15263C` | 8,70:1 |
| Abierto | `#154B95` / `#E3EFFF` | 7,30:1 | `#C8DEFF` / `#203B5D` | 8,32:1 |
| En progreso | `#6140A0` / `#EEE9FF` | 6,45:1 | `#E2D3FF` / `#3E3159` | 8,38:1 |
| Resuelto | `#14623B` / `#DCF5E6` | 6,42:1 | `#A8EAC7` / `#173F32` | 8,51:1 |
| Cerrado / neutro | `#48596E` / `#E8EDF3` | 6,09:1 | `#D2DBE7` / `#344458` | 7,11:1 |
| Crítica / error | `#8F251E` / `#FFE6E2` | 7,21:1 | `#FFC9C2` / `#522B2D` | 8,26:1 |
| Advertencia | `#744800` / `#FFF0C2` | 6,93:1 | `#FFE1A0` / `#4D3B1D` | 8,44:1 |

Usar las superficies `#FFFFFF` y `#15263C` para tarjetas; el lienzo de cada tema va en la primera fila. Los tonos semánticos son para texto sobre sus fondos definidos, no para pintar todo el panel. Los gráficos deben tener etiquetas y tabla equivalente; comprobar también el contraste de elementos gráficos y foco (mínimo 3:1 frente a colores adyacentes cuando corresponda).

### Tipografía, geometría y componentes

- **Google Font: Inter**, con `system-ui, sans-serif` como respaldo. Cuerpo 16/24 px; ayuda y metadatos 14/20; título de página 28/34 en escritorio y 24/30 en móvil; métricas 32/38 con cifras tabulares. Pesos 400, 500 y 600. No usar tamaño pequeño para información esencial.
- **Espaciado:** escala de 4 px; 8 entre etiqueta y control, 16 entre campos relacionados, 24 entre secciones; 16 px de margen móvil y 24–32 px en escritorio. Ancho de lectura de formularios moderado.
- **Radios:** 6 px en controles, 12 px en tarjetas y 999 px en badges. **Sombras:** tarjetas `0 1px 3px rgba(16,33,58,.08)`; menú/modal `0 12px 32px rgba(16,33,58,.16)`. En oscuro priorizar borde visible sobre sombra. No usar sombra como único indicador de foco.
- **Iconos:** `lucide-react`, trazos de 2 px y tamaño 20 px; Dashboard `LayoutDashboard`, Bugs `Bug`, Usuarios `Users`, nuevo `Plus`, tema `Sun`/`Moon`. Acompañar con texto o nombre accesible; iconos decorativos ocultos a lectores. La incorporación de la dependencia requiere aprobación y actualización del stack antes de implementar.
- **Movimiento:** transiciones de color y elevación de 120–160 ms y expansión de 180 ms como máximo; sin desplazamientos innecesarios. Respetar `prefers-reduced-motion` y mantener inmediata la respuesta a acciones.

### Logo SVG propuesto

Símbolo de rumbo con cuerpo de insecto, pensado para 32–48 px. Usar texto real «BugPilot» a su lado; el SVG no debe ser la única identificación. Si acompaña al nombre, marcarlo decorativo; si se usa solo, darle nombre accesible.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" role="img" aria-labelledby="logo-title">
  <title id="logo-title">BugPilot</title>
  <rect x="2" y="2" width="44" height="44" rx="12" fill="#1649B7"/>
  <path d="M24 8 33 22 24 19 15 22Z" fill="#FFFFFF"/>
  <path d="M18 27c0-4 2.7-7 6-7s6 3 6 7v3c0 4-2.7 7-6 7s-6-3-6-7z" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
  <path d="M24 21v15M18 27h12M15 25l-3-2m3 8-3 2m21-8 3-2m-3 8 3 2" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
</svg>
```

## Cambios por prioridad

### P0 — mayor impacto

1. **Estructura y navegación:** proponer una barra lateral de 224–240 px en escritorio con símbolo, nombre, iconos y etiquetas, estado activo inequívoco y cuenta en el pie. En móvil conservar un menú activado por botón, con cierre, foco gestionado y `aria-expanded`; no reservar ancho fijo para la barra. Mantener acceso por rol. Requiere cambiar la especificación que hoy pide barra horizontal.
2. **Lista de bugs:** compactar filtros en escritorio, agrupar búsqueda y filtros secundarios y conservar etiquetas visibles. En móvil eliminar duplicados de ID y asignado; presentar título, estado y prioridad, seguido de responsable y fecha una sola vez. Mantener orden, paginación, enlaces y controles existentes. Mejorar cabeceras, alineación y estados de hover/foco de tabla.
3. **Dashboard:** dar jerarquía al número y al nombre de cada métrica, añadir icono discreto con etiqueta y conservar el enlace de cada tarjeta. Reducir espacio sobrante de gráficos y dar valores/leyenda legibles sin depender de color. En móvil mantener dos columnas de métricas y una de gráficos, revisando etiquetas a 390 px.
4. **Detalle:** separar título/ID y badges, reducir el espacio vacío de descripción y mantener metadatos compactos. Acercar actividad y acciones al contenido principal sin cambiar reglas ni permisos; en móvil priorizar descripción, acciones y pestañas y revisar el orden de metadatos. Reforzar la línea temporal con fecha, autor y cambio; conservar comentarios, formulario y navegación accesible por pestañas.
5. **Sistema visual y temas:** aplicar tokens de color, tipografía, espaciado y badges comunes a todas las vistas. Ofrecer selector claro/oscuro con nombre accesible y estado expuesto; iniciar con preferencia del sistema y recordar la elección explícita. Validar cada estado en ambos temas. Requiere aprobación de especificación.

### P1 — coherencia y acabado

6. **Login:** incorporar símbolo, título y una breve frase de orientación, manteniendo el formulario como elemento principal, labels y mostrar contraseña. En móvil usar una sola columna, evitar ilustración que empuje el botón fuera de pantalla y conservar los mensajes de error.
7. **Nuevo bug:** agrupar campos por propósito con indicaciones concisas, anchura cómoda y contador legible; destacar una sola acción primaria. En móvil apilar las acciones cuando sea necesario y mantener errores junto a su campo. No cambiar validaciones ni reglas.
8. **Usuarios:** compactar filas y tarjetas, agrupar nombre y correo, usar badge textual para activo/inactivo y reducir el peso visual de «Desactivar» sin ocultar su carácter destructivo. Mantener confirmación, restricciones y controles con nombres accesibles; no depender solo del color rojo.
9. **Vacíos, carga y error:** crear una familia común con icono Lucide discreto, título que describa la situación, explicación breve y acción solo cuando exista una acción válida. Para comentarios vacíos, invitar a usar el formulario existente; para búsquedas sin resultados, ofrecer limpiar filtros. Mantener esqueleto, reintento y anuncio accesible según la especificación.
10. **Microinteracciones:** transición breve en botones, cambio de pestaña y menú, con estados de carga y confirmación inequívocos. Mantener tiempos reducidos y desactivar movimiento no esencial según preferencia del sistema.

## Lista de verificación de accesibilidad

- [ ] Contraste de texto normal ≥ 4,5:1; texto grande ≥ 3:1; controles, indicadores gráficos y foco ≥ 3:1 cuando aplique, en ambos temas y estados.
- [ ] Color acompañado de texto, icono o patrón; badges con nombre y contexto, gráficos con datos equivalentes en texto o tabla.
- [ ] Un `h1`, landmarks, orden lógico y enlace «Saltar al contenido» por pantalla; títulos de documento por ruta.
- [ ] Labels visibles asociados a cada campo; obligatorios, ayudas y errores asociados; foco al primer error y alertas anunciadas.
- [ ] Operación completa con teclado, foco visible, orden predecible; menú con estado expandido; pestañas con flechas y estado seleccionado.
- [ ] Modales con nombre, foco inicial y contenido, trampa de foco, Escape y retorno al disparador; confirmación en acciones destructivas.
- [ ] Objetivos táctiles al menos 40 × 40 px según la especificación; sin desplazamiento horizontal a partir de 360 px; comprobar zoom y textos largos.
- [ ] Carga, resultados, errores y confirmaciones anunciados sin interrumpir innecesariamente; no transmitir información solo mediante animación.
- [ ] Respetar `prefers-reduced-motion`, probar con lectores de pantalla y navegación con teclado, y verificar contraste real tras implementar.

# Bugs plantados — RapiEntrega Mini

Estas tres incidencias describen los casos reproducibles preparados para asignar al Agente IA. Los campos título, descripción y pasos coinciden con los tres registros del seed de BugPilot.

## 1. El cupón de bienvenida se aplica dos veces al total del carrito

**Descripción:** Al consultar el total con el cupón BIENVENIDA10, el descuento del 10% se aplica dos veces y el redondeo no coincide con una sola aplicación monetaria a dos decimales. Para un subtotal de USD 5.83, el total esperado es USD 5.25, pero la API devuelve un monto menor.

**Pasos para reproducir:**

1. Agregar Café molido (USD 3.33) al carrito.
2. Agregar Pan artesanal (USD 2.50) al carrito.
3. Consultar GET /api/cart/total?coupon=BIENVENIDA10.
4. Comparar el resultado con un descuento único del 10% y redondeo final a dos decimales.

## 2. La búsqueda refleja HTML del término sin escapar

**Descripción:** La página de búsqueda inserta directamente en su respuesta HTML el término enviado en q. Un término que contiene etiquetas script se devuelve como marcado ejecutable en lugar de texto escapado.

**Pasos para reproducir:**

1. Solicitar GET /search?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E.
2. Revisar el HTML de la respuesta.
3. Confirmar que el elemento script se devuelve sin escapar.

## 3. El endpoint de clientes devuelve datos personales sin autenticación

**Descripción:** GET /api/admin/customers expone nombres, correos y direcciones de clientes sin verificar una sesión administrativa. Cualquier cliente puede consultar esos datos aunque no haya iniciado sesión.

**Pasos para reproducir:**

1. Omitir la cabecera Authorization.
2. Solicitar GET /api/admin/customers.
3. Confirmar que la respuesta contiene nombres, correos y direcciones de clientes.

# Tema MakeDrop COD para Shopify

Tema listo para vender **contra entrega** en Latinoamérica. El alumno solo cambia su logo, colores, nombre, país y WhatsApp.

## Cómo instalarlo
1. En Shopify entra a **Tienda online → Temas**.
2. En «Biblioteca de temas» pulsa **Agregar tema → Cargar archivo zip** y sube `makedrop-cod-v1.zip` (está en `public/temas/` y se descarga desde la academia en /temas/makedrop-cod-v1.zip).
3. Pulsa **Personalizar** en el tema nuevo.
4. En **Configuración del tema** (ícono de engranaje):
   - **Mi tienda**: logo, nombre de la tienda, país, ciudad de despacho y WhatsApp.
   - **Colores**: color principal, color de acento, botones y barra de anuncio.
   - **Contra entrega**: envío gratis, pago contra entrega y días de entrega.
5. En la portada elige tu **producto destacado** y tus **categorías** (colecciones).
6. Cuando esté listo, pulsa **Publicar**.

## Lo que trae
- **Portada**: barra de anuncio, buscador, portada «Pídelo hoy, págalo cuando llegue» con producto destacado, 4 garantías, categorías, productos más pedidos, «Así de fácil», «Compra tranquilo», preguntas frecuentes y llamado final.
- **Página de producto**: galería, precio grande con % de descuento y ahorro, variantes, botón de compra, «Compra segura en {tienda}», envío y fecha de entrega automática, garantía, derecho de retracto (solo Colombia), aviso de WhatsApp, descripción y barra fija de compra en celular.
- **Soporta Releasit** u otro formulario contra entrega: en el producto agrega su bloque de aplicación.
- Botón flotante de WhatsApp.

## Detalles opcionales por producto
- **Etiqueta roja** en la tarjeta: agrega al producto la etiqueta (tag) `badge:COMBO` (o el texto que quieras después de `badge:`).
- **Frase corta** debajo del nombre: metacampo `custom.subtitulo` (texto de una línea).
- **Oferta en rojo** («Lleva 2 por $X»): metacampo `custom.oferta` (texto de una línea).

Los metacampos se crean en **Configuración → Metacampos y metaobjetos → Productos**.

## Para el equipo
- Código del tema: `makedrop-cod/`. Validación: Shopify Theme Check (0 errores).
- Para generar el ZIP: `cd makedrop-cod && zip -r ../../public/temas/makedrop-cod-v1.zip . -x '.*'`

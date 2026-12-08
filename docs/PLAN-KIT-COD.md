# Plan de mejoras del Kit COD (agentes para estudiantes)

Alcance: solo las herramientas del Kit COD que reciben los estudiantes. No se toca Classroom, Comunidad, Calendario, Miembros ni Sesiones.

Todo está integrado en la rama `claude/kit-v2` (PR final hacia `main`).

## Herramientas

| Herramienta | Qué hace | SQL | Función de Supabase |
|---|---|---|---|
| Guion IA estable | Sin análisis colgados, errores claros, «Reintentar», cupo justo | 15 | `analizar-video` (actualizar) |
| Estudio de creativos | Ángulos, prompts de imagen y video, textos; el alumno produce gratis en Google | 16 | `crear-creativos` |
| Kit guiado | Camino de 4 pasos con avance real y saldo de puntos; agentes conectados | — | — |
| Utilidad real | Ganancia real con cancelaciones, devoluciones y CPA real (% o número de pedidos) | — | — |
| Productos ganadores | Vitrina semanal curada por el mentor con estrategia IA y botones de 1 clic | 17 | `estrategia-producto` |
| Centro de pedidos + Radar | Reporte de Dropi → utilidad, ciudades, transportadoras, novedades por WhatsApp; radar anónimo de la comunidad | 18 | — |
| Respuestas que venden | 3 respuestas con IA a comentarios y mensajes; biblioteca gratis de objeciones | 19 | `responder-objeciones` |
| Analizador de campañas | CPA máximo real con cancelaciones, ROAS real y ganancia real | — | — |

## Cómo publicar (en orden)
1. Supabase → SQL Editor: ejecutar `upgrade-15`, `16`, `17`, `18` y `19` (en ese orden).
2. Desplegar funciones: `analizar-video`, `crear-creativos`, `estrategia-producto`, `responder-objeciones` (todas usan el secreto `GEMINI_API_KEY` que ya existe).
3. Hacer merge del PR `claude/kit-v2` → `main` para que el hosting publique la web.
4. Ajustes → Puntos de IA: revisar los costos de «Paquete de creativos» (20) y «Respuestas que venden» (3).

## Pendientes y notas
- Probar el Centro de pedidos con un reporte real de Dropi (los nombres de columnas se adivinaron; hay un revisor de columnas para corregir).
- Ajustar los campos de Productos ganadores con una captura real de DropKiller. Publicar análisis propio, no copiar la base de DropKiller (revisar sus términos).
- Avisar en los términos que los pedidos se usan de forma anónima y agregada para el Radar de la comunidad.
- Actualizar Next.js y fflate (npm audit marca vulnerabilidades moderadas).
- Nada se probó contra Supabase ni Gemini reales: probar cada herramienta con una cuenta de prueba antes de anunciarla.
- Siguiente: Coach IA con el método del mentor; conexión con Meta Ads (requiere revisión de app de Meta).

### Calculadora "Combos 1·2·3" (nueva pestaña en Calculadoras)
- Compara vender 1, 2 o 3 unidades por pedido: utilidad por entregado y por pedido generado (con cancelados, entregas, devoluciones y CPA).
- Calcula el **precio mínimo** de cada combo para no ganar menos que con 1 unidad y sugiere precios comerciales (terminados en 900).
- Con la mezcla de clientes (60/30/10 por defecto) muestra ticket promedio y cuánto extra deja cada 100 pedidos sin gastar más en anuncios.
- Gratis (sin IA). Se guarda en el navegador como las demás calculadoras.

### Calculadora "Presupuesto de testeo" (nueva pestaña)
- Con precio, costos, cancelados y entregas calcula el CPA máximo por pedido generado y el CPA objetivo.
- Dice cuánto dinero necesita el estudiante para una semana de prueba con N creativos y el gasto diario.
- Da las reglas para apagar o escalar en cifras reales (apagar al gastar 1,5 CPA máximos sin ventas, etc.) y un plan día por día.
- Si el producto no da ni con anuncios gratis, lo avisa antes de gastar.

### Verificación de la base de datos (PostgreSQL 16 local, con auth/storage simulados)
- Los upgrades 15→19 aplican sin errores y se pueden re-ejecutar (idempotentes).
- Puntos: `spend_points` acepta `creativos` y `respuestas`; el saldo baja bien.
- Estudio de creativos: el alumno solo ve lo suyo y solo puede cambiar `done`; la limpieza marca los atascados y devuelve los puntos.
- Radar de la comunidad: solo muestra ciudades/productos con 3+ alumnos distintos; sin Kit activo devuelve listas vacías.
- Productos ganadores: el alumno solo ve tandas publicadas y no puede editar; el staff ve todo.
- Corregido: re-ejecutar el upgrade 16 después del 19 fallaba por la lista de acciones de puntos.

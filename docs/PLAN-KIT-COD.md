# Plan de mejoras del Kit COD (agentes para estudiantes)

Alcance: solo las herramientas del Kit COD que reciben los estudiantes. No se toca Classroom, Comunidad, Calendario, Miembros ni Sesiones.

## Estado

| # | Mejora | Rama / PR | Estado |
|---|--------|-----------|--------|
| 1 | Guion IA estable: sin análisis colgados, errores claros, «Reintentar», cupo justo | `claude/guion-ia-estable` (PR #2) | Listo para revisar |
| 2 | Estudio de creativos: la IA escribe ángulos, prompts de imagen y video y textos; el alumno produce gratis con su cuenta de Google | `claude/estudio-creativos` (PR #3) | Listo para revisar |
| 3 | Conectar agentes: evaluador → landing / creativos, landing → creativos, creativos → campañas | `claude/kit-guiado` | Listo para revisar |
| 4 | Kit COD guiado y más premium: camino de 4 pasos con avance real y saldo de puntos | `claude/kit-guiado` | Listo para revisar |
| 6 | Siguiente: pulir el diseño de Calculadoras, Campañas y WhatsApp; Analizador de campañas que lea los creativos | — | Pendiente |
| 5 | Radar de productos (tipo DropKiller) | — | Solo con una fuente de datos real |

## Cómo publicar cada PR
1. Ejecutar en Supabase (SQL Editor) el archivo `supabase/upgrade-XX-*.sql` del PR.
2. Desplegar la función que cambió: `supabase functions deploy <nombre>`.
3. Hacer merge para que Netlify publique la web.

## Pendientes y notas
- Actualizar Next.js y fflate (npm audit marca vulnerabilidades moderadas en las versiones actuales).
- Falta el mensaje de error real de los guiones «Corrector de postura» que fallaron.
- Costos en puntos configurables en Ajustes → Puntos de IA (landing, landing de texto, rehacer foto y paquete de creativos).

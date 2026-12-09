-- =====================================================================
-- Upgrade 19 · Respuestas que venden
--   El alumno pega un comentario o mensaje de un cliente y la IA le da
--   3 respuestas listas para enviar. Solo texto: cuesta muy pocos puntos.
--   Requiere upgrade-11 (puntos) y upgrade-16 (acción «creativos»).
-- =====================================================================

alter table public.settings
  add column if not exists points_respuestas int not null default 3 check (points_respuestas between 0 and 100000);

alter table public.ai_points_usage drop constraint if exists ai_points_usage_action_check;
alter table public.ai_points_usage add constraint ai_points_usage_action_check
  check (action in ('landing', 'rehacer_foto', 'guion', 'creativos', 'respuestas'));

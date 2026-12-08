-- =====================================================================
-- Upgrade 15 · Guion IA estable
--   1. Ningún guion se queda «Analizando…» para siempre: si pasan 8 minutos
--      sin respuesta, queda en error con un mensaje claro y se puede reintentar.
--   2. Los videos que se guardan para «Reintentar» se liberan a las 24 horas.
--   La página del Guion IA llama a esta función cada vez que el alumno entra.
--   Requiere upgrade-03-video-ia.sql.
-- =====================================================================

create or replace function public.ai_scripts_housekeeping()
returns setof text
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return;
  end if;

  -- 1. Análisis colgados → error reintentable (el video se conserva).
  update public.ai_scripts
     set status = 'error',
         error = 'La IA no respondió a tiempo y cancelamos el análisis. Pulsa «Reintentar» o prueba con un video más corto (15 a 60 s).',
         result = jsonb_build_object(
           '_attempts', coalesce((result->>'_attempts')::int, 1),
           '_retry', video_path is not null and coalesce((result->>'_attempts')::int, 1) < 3
         ),
         finished_at = now()
   where user_id = v_user
     and status = 'procesando'
     and created_at < now() - interval '8 minutes';

  -- 2. Videos guardados para reintentar con más de 24 horas: se liberan.
  --    Devuelve las rutas para que la app las borre del bucket.
  return query
    with expired as (
      select id, video_path as old_path
        from public.ai_scripts
       where user_id = v_user
         and status = 'error'
         and video_path is not null
         and created_at < now() - interval '24 hours'
       for update
    )
    update public.ai_scripts s
       set video_path = null,
           result = coalesce(s.result, '{}'::jsonb) || '{"_retry": false}'::jsonb
      from expired e
     where s.id = e.id
    returning e.old_path;
end;
$$;

revoke execute on function public.ai_scripts_housekeeping() from public, anon;
grant execute on function public.ai_scripts_housekeeping() to authenticated;

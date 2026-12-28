-- =====================================================================
-- Upgrade 32 · Creador de videos de producto
--   El alumno escribe su producto; la IA busca en la Biblioteca de anuncios qué está funcionando,
--   escribe un guion de 5 escenas con prompts para Google Flow (gratis) y genera la voz en off.
--   El video se arma en el navegador del alumno (sin marca de agua y sin subir sus clips).
--   Solo añade cosas nuevas. Requiere upgrade-16, 17, 21 y 30.
-- =====================================================================

alter table public.settings
  add column if not exists points_video int not null default 30 check (points_video between 0 and 100000);

alter table public.ai_points_usage drop constraint if exists ai_points_usage_action_check;
alter table public.ai_points_usage add constraint ai_points_usage_action_check
  check (action in ('landing', 'rehacer_foto', 'guion', 'creativos', 'respuestas', 'video_producto'));

create table if not exists public.ai_video_packs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  product      text not null check (char_length(product) between 2 and 120),
  description  text not null check (char_length(description) between 10 and 2000),
  country      text not null default 'Colombia' check (char_length(country) <= 40),
  offer        text check (char_length(offer) <= 200),
  status       text not null default 'procesando' check (status in ('procesando', 'listo', 'error')),
  result       jsonb,
  -- Voz en off: { voz, archivos: [ruta por escena] }. voice_count limita cuántas veces se genera.
  voice        jsonb,
  voice_count  int not null default 0,
  error        text check (char_length(error) <= 1000),
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);
create index if not exists ai_video_packs_user_idx on public.ai_video_packs (user_id, created_at desc);

alter table public.ai_video_packs enable row level security;
drop policy if exists "videos: ver propios o staff" on public.ai_video_packs;
create policy "videos: ver propios o staff" on public.ai_video_packs
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists "videos: crear propio" on public.ai_video_packs;
create policy "videos: crear propio" on public.ai_video_packs
  for insert to authenticated with check (
    user_id = (select auth.uid()) and public.has_kit() and status = 'procesando'
    and result is null and voice is null and voice_count = 0
  );
drop policy if exists "videos: borrar propio" on public.ai_video_packs;
create policy "videos: borrar propio" on public.ai_video_packs
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_staff());

revoke all on public.ai_video_packs from anon, authenticated;
grant select, insert, delete on public.ai_video_packs to authenticated;
grant all on public.ai_video_packs to service_role;

-- Paquetes colgados (más de 6 minutos) → error y se devuelven los puntos.
create or replace function public.ai_video_packs_housekeeping()
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return;
  end if;
  with stale as (
    update public.ai_video_packs
       set status = 'error',
           result = null,
           error = 'La IA no respondió a tiempo. Vuelve a intentarlo (tus puntos se devolvieron).',
           finished_at = now()
     where user_id = v_user and status = 'procesando' and created_at < now() - interval '6 minutes'
    returning id
  )
  delete from public.ai_points_usage u using stale s where u.ref_id = s.id and u.action = 'video_producto';
end;
$$;
revoke execute on function public.ai_video_packs_housekeeping() from public, anon;
grant execute on function public.ai_video_packs_housekeeping() to authenticated;

-- Productos parecidos (con sus anuncios) en las tandas publicadas. Solo la usa el servidor.
create or replace function public.buscar_anuncios_ganadores(p_query text, p_country text)
returns table (name text, country text, units_sold bigint, winning_ads jsonb)
language sql stable security definer set search_path = public as $$
  -- Tiene que coincidir al menos la mitad de las palabras: «luz navideña solar» no debe traer un ventilador con luz.
  with palabras as (
    select tsvector_to_array(to_tsvector('spanish', translate(lower(p_query), 'áéíóúü', 'aeiouu'))) as q
  ), m as (
    select w.name, w.country, w.units_sold, w.winning_ads, cardinality(p.q) as total,
           (select count(*) from unnest(p.q) x
             where x = any (tsvector_to_array(to_tsvector('spanish', translate(lower(w.name), 'áéíóúü', 'aeiouu'))))) as iguales
      from public.winning_products w
      join public.winning_drops d on d.id = w.drop_id and d.published
      cross join palabras p
     where jsonb_array_length(w.winning_ads) > 0
  )
  select m.name, m.country, m.units_sold, m.winning_ads
    from m
   where m.iguales > 0 and m.iguales * 2 >= m.total
   order by m.iguales desc, (m.country = p_country) desc, m.units_sold desc nulls last
   limit 6
$$;
revoke execute on function public.buscar_anuncios_ganadores(text, text) from public, anon, authenticated;
grant execute on function public.buscar_anuncios_ganadores(text, text) to service_role;

-- Voz en off generada (privada, una carpeta por alumno; la escribe el servidor).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-voces', 'ai-voces', false, 5242880, array['audio/wav'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "ai-voces: ver las suyas" on storage.objects;
create policy "ai-voces: ver las suyas" on storage.objects
  for select to authenticated using (bucket_id = 'ai-voces' and split_part(name, '/', 1) = (select auth.uid())::text);
drop policy if exists "ai-voces: borrar las suyas" on storage.objects;
create policy "ai-voces: borrar las suyas" on storage.objects
  for delete to authenticated using (bucket_id = 'ai-voces' and split_part(name, '/', 1) = (select auth.uid())::text);

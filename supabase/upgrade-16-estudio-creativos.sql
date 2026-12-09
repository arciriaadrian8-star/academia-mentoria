-- =====================================================================
-- Upgrade 16 · Estudio de creativos
--   La IA escribe un paquete de creativos (ángulos, ganchos, prompts de imagen
--   y de video, textos del anuncio). Es solo texto: cuesta pocos puntos.
--   El alumno genera las imágenes y videos con SUS créditos gratis de Google
--   (Gemini / Flow) copiando cada prompt. Marca lo que ya hizo para ver su avance.
--   Requiere upgrade-10 (landings) y upgrade-11 (puntos de IA).
-- =====================================================================

-- Costo en puntos de un paquete de creativos (se cambia en Ajustes).
alter table public.settings
  add column if not exists points_creativos int not null default 20 check (points_creativos between 0 and 100000);

-- Nueva acción en el historial de puntos.
alter table public.ai_points_usage drop constraint if exists ai_points_usage_action_check;
alter table public.ai_points_usage add constraint ai_points_usage_action_check
  check (action in ('landing', 'rehacer_foto', 'guion', 'creativos', 'respuestas')); -- incluye 'respuestas' (upgrade-19) para poder re-ejecutar este archivo

create table if not exists public.ai_creatives (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  landing_id   uuid references public.ai_landings(id) on delete set null,
  product      text not null check (char_length(product) between 2 and 120),
  description  text not null check (char_length(description) between 10 and 2000),
  country      text not null default 'Colombia' check (char_length(country) <= 40),
  price        text check (char_length(price) <= 40),
  offer        text check (char_length(offer) <= 200),
  audience     text check (char_length(audience) <= 60),
  focus        text not null default 'auto' check (char_length(focus) <= 40),
  status       text not null default 'procesando' check (status in ('procesando', 'listo', 'error')),
  result       jsonb,
  done         jsonb not null default '{}'::jsonb,
  error        text check (char_length(error) <= 1000),
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);
create index if not exists ai_creatives_user_idx on public.ai_creatives (user_id, created_at desc);

alter table public.ai_creatives enable row level security;

drop policy if exists "creativos: ver propios o staff" on public.ai_creatives;
create policy "creativos: ver propios o staff" on public.ai_creatives
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists "creativos: crear propio" on public.ai_creatives;
create policy "creativos: crear propio" on public.ai_creatives
  for insert to authenticated with check (
    user_id = (select auth.uid()) and public.has_kit() and status = 'procesando' and result is null
  );
-- El alumno solo puede marcar su avance (columna done); el resto lo escribe el servidor.
drop policy if exists "creativos: marcar avance propio" on public.ai_creatives;
create policy "creativos: marcar avance propio" on public.ai_creatives
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "creativos: borrar propio" on public.ai_creatives;
create policy "creativos: borrar propio" on public.ai_creatives
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_staff());

revoke all on public.ai_creatives from anon, authenticated;
grant select, insert, delete on public.ai_creatives to authenticated;
grant update (done) on public.ai_creatives to authenticated;
grant all on public.ai_creatives to service_role;

-- Paquetes colgados (más de 6 minutos sin respuesta) → error y se devuelven los puntos.
-- La página del Estudio de creativos la llama cada vez que el alumno entra.
create or replace function public.ai_creatives_housekeeping()
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    return;
  end if;
  with stale as (
    update public.ai_creatives
       set status = 'error',
           result = null,
           error = 'La IA no respondió a tiempo. Vuelve a intentarlo (tus puntos se devolvieron).',
           finished_at = now()
     where user_id = v_user and status = 'procesando' and created_at < now() - interval '6 minutes'
    returning id
  )
  delete from public.ai_points_usage u using stale s where u.ref_id = s.id and u.action = 'creativos';
end;
$$;
revoke execute on function public.ai_creatives_housekeeping() from public, anon;
grant execute on function public.ai_creatives_housekeeping() to authenticated;

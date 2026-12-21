-- =====================================================================
-- Upgrade 25 · Mentoría 1 a 1 Pro: recursos, skills y progreso
--   - mentoring_resources: recursos y skills de Claude (para todos los
--     alumnos 1 a 1 o para uno solo).
--   - mentoring_progress: ruta por etapas, meta y moneda de cada alumno.
--   - mentoring_checkins: reporte semanal (pedidos, facturación, ads...).
-- =====================================================================

create table if not exists public.mentoring_resources (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'recurso' check (kind in ('recurso', 'skill')),
  title       text not null,
  description text,
  category    text,
  url         text,
  content     text,
  student_id  uuid references public.profiles(id) on delete cascade,
  position    int not null default 0,
  created_at  timestamptz not null default now()
);
alter table public.mentoring_resources enable row level security;
drop policy if exists "recursos: ver" on public.mentoring_resources;
create policy "recursos: ver" on public.mentoring_resources for select to authenticated
  using (public.is_staff() or (public.is_active() and (student_id is null or student_id = (select auth.uid()))));
drop policy if exists "recursos: staff" on public.mentoring_resources;
create policy "recursos: staff" on public.mentoring_resources for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

create table if not exists public.mentoring_progress (
  student_id  uuid primary key references public.profiles(id) on delete cascade,
  milestones  jsonb not null default '{}'::jsonb,
  goal        text,
  currency    text not null default 'COP',
  mentor_note text,
  updated_at  timestamptz not null default now()
);
alter table public.mentoring_progress enable row level security;
drop policy if exists "progreso: propio o staff" on public.mentoring_progress;
create policy "progreso: propio o staff" on public.mentoring_progress for all to authenticated
  using (student_id = (select auth.uid()) or public.is_staff())
  with check (student_id = (select auth.uid()) or public.is_staff());

create table if not exists public.mentoring_checkins (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles(id) on delete cascade,
  week_start  date not null,
  orders      int not null default 0,
  revenue     numeric not null default 0,
  ad_spend    numeric not null default 0,
  profit      numeric,
  wins        text,
  blockers    text,
  mentor_note text,
  created_at  timestamptz not null default now(),
  unique (student_id, week_start)
);
alter table public.mentoring_checkins enable row level security;
drop policy if exists "checkins: propio o staff" on public.mentoring_checkins;
create policy "checkins: propio o staff" on public.mentoring_checkins for all to authenticated
  using (student_id = (select auth.uid()) or public.is_staff())
  with check (student_id = (select auth.uid()) or public.is_staff());

-- La nota del mentor solo la escribe el staff.
create or replace function public.protect_mentor_note() returns trigger
language plpgsql set search_path = public as $$
begin
  if not public.is_staff() then
    new.mentor_note := case when tg_op = 'UPDATE' then old.mentor_note else null end;
  end if;
  return new;
end;
$$;
drop trigger if exists checkins_mentor_note on public.mentoring_checkins;
create trigger checkins_mentor_note before insert or update on public.mentoring_checkins
  for each row execute function public.protect_mentor_note();
drop trigger if exists progress_mentor_note on public.mentoring_progress;
create trigger progress_mentor_note before insert or update on public.mentoring_progress
  for each row execute function public.protect_mentor_note();

grant select, insert, update, delete on public.mentoring_resources, public.mentoring_progress, public.mentoring_checkins to authenticated;
grant all on public.mentoring_resources, public.mentoring_progress, public.mentoring_checkins to service_role;

-- =====================================================================
-- Upgrade 24 · Mentoría 1 a 1
--   - settings.mentoria_booking_url: página de reservas de Google Calendar
--     (Agenda de citas) donde los alumnos 1 a 1 agendan su llamada.
--   - mentoring_calls: cada llamada 1 a 1 con su grabación, resumen y tareas.
--     El alumno ve solo las suyas; admin y coaches ven y editan todas.
--   Alumno 1 a 1 = rol 'member' (las cuentas 'kit' son la academia MakeDrop).
-- =====================================================================

alter table public.settings add column if not exists mentoria_booking_url text;
alter table public.settings add column if not exists mentoria_welcome text;

create table if not exists public.mentoring_calls (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.profiles(id) on delete cascade,
  starts_at     timestamptz not null,
  title         text not null default 'Llamada 1 a 1',
  meet_url      text,
  recording_url text,
  summary       text,
  tasks         jsonb not null default '[]'::jsonb,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists mentoring_calls_student_idx on public.mentoring_calls (student_id, starts_at desc);

alter table public.mentoring_calls enable row level security;

drop policy if exists "mentoria: ver" on public.mentoring_calls;
create policy "mentoria: ver" on public.mentoring_calls
  for select to authenticated using (student_id = (select auth.uid()) or public.is_staff());

drop policy if exists "mentoria: staff escribe" on public.mentoring_calls;
create policy "mentoria: staff escribe" on public.mentoring_calls
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

grant select, insert, update, delete on public.mentoring_calls to authenticated;
grant all on public.mentoring_calls to service_role;

-- El alumno marca sus tareas como hechas (solo cambia el campo "done" de una tarea suya).
create or replace function public.toggle_mentoring_task(p_call uuid, p_index int)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.mentoring_calls
     set tasks = jsonb_set(tasks, array[p_index::text, 'done'],
                           to_jsonb(not coalesce((tasks -> p_index ->> 'done')::boolean, false))),
         updated_at = now()
   where id = p_call
     and (student_id = auth.uid() or public.is_staff())
     and p_index >= 0 and p_index < jsonb_array_length(tasks);
end;
$$;
revoke execute on function public.toggle_mentoring_task(uuid, int) from public, anon;
grant execute on function public.toggle_mentoring_task(uuid, int) to authenticated;

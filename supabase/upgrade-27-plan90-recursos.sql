-- Upgrade 27 · Plan de 90 días y Recursos para todos los alumnos del Kit (también cuentas «Solo Kit»)
drop policy if exists "ruta: marcar propia" on public.roadmap_progress;
create policy "ruta: marcar propia" on public.roadmap_progress
  for insert to authenticated with check (user_id = (select auth.uid()) and public.has_kit());

alter table public.mentoring_resources drop constraint if exists mentoring_resources_kind_check;
alter table public.mentoring_resources add constraint mentoring_resources_kind_check check (kind in ('recurso', 'skill', 'kit'));
drop policy if exists "recursos: ver" on public.mentoring_resources;
create policy "recursos: ver" on public.mentoring_resources for select to authenticated
  using (
    public.is_staff()
    or (kind = 'kit' and public.has_kit())
    or (kind <> 'kit' and public.is_active() and (student_id is null or student_id = (select auth.uid())))
  );

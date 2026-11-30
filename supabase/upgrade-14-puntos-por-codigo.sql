-- =====================================================================
-- Upgrade 14 · Puntos de IA según el código KIT
--   Cada código puede traer sus puntos mensuales (access_codes.monthly_points).
--   Al canjearlo (used_by pasa de vacío a un usuario), se guardan en member_billing.
--   Los códigos sin usar con nota «Skool $X/mes» reciben: $19 → 1000, $17 → 900, $14 → 750, $12 → 650.
--   Requiere haber aplicado antes upgrade-13-registro-makedrop.sql.
-- =====================================================================

alter table public.access_codes add column if not exists monthly_points integer;
create or replace function public.apply_access_code_points() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  if new.used_by is not null and old.used_by is null and new.monthly_points is not null then
    insert into public.member_billing (user_id, monthly_points, updated_at)
    values (new.used_by, new.monthly_points, now())
    on conflict (user_id) do update set monthly_points = excluded.monthly_points, updated_at = now();
  end if;
  return new;
end; $$;
revoke execute on function public.apply_access_code_points() from public, anon, authenticated;
drop trigger if exists trg_access_code_points on public.access_codes;
create trigger trg_access_code_points after update of used_by on public.access_codes
for each row execute function public.apply_access_code_points();
update public.access_codes set monthly_points = case
  when note like '%$19/mes%' then 1000 when note like '%$17/mes%' then 900
  when note like '%$14/mes%' then 750 when note like '%$12/mes%' then 650 end
where used_by is null and note like '%Skool $%/mes%';

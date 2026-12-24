-- 1) «Renovar puntos» con un clic: desde esa fecha el alumno vuelve a tener su bolsa completa.
--    Los puntos usados se cuentan desde el inicio del mes O desde la última renovación (lo más reciente).
alter table public.member_billing add column if not exists points_reset_at timestamptz;

create or replace function public.points_balance(p_user uuid)
returns table(allowance integer, used integer, balance integer)
language plpgsql stable security definer set search_path = public as $$
declare
  v_role text;
  v_allowance int;
  v_used int;
  v_since timestamptz;
begin
  if p_user <> coalesce(auth.uid(), p_user) and not public.is_staff() then
    raise exception 'sin_permiso';
  end if;
  select role into v_role from public.profiles where id = p_user;
  select coalesce(
           (select b.monthly_points from public.member_billing b where b.user_id = p_user),
           case when v_role = 'kit' then s.points_monthly_kit else s.points_monthly_member end
         )
    into v_allowance
    from public.settings s where s.id = 1;
  select greatest(public.points_month_start(), coalesce(b.points_reset_at, '-infinity'::timestamptz))
    into v_since from public.member_billing b where b.user_id = p_user;
  v_since := coalesce(v_since, public.points_month_start());
  select coalesce(sum(u.points), 0)::int into v_used
    from public.ai_points_usage u where u.user_id = p_user and u.created_at >= v_since;
  if v_role in ('admin', 'coach') then
    return query select null::int, v_used, null::int;
  else
    return query select v_allowance, v_used, greatest(v_allowance - v_used, 0);
  end if;
end;
$$;

-- 2) Registro de la revisión diaria de pagos (Skool + Whop) que alimenta el Control de membresías.
create table if not exists public.academy_sync_runs (
  id       bigint generated always as identity primary key,
  ran_at   timestamptz not null default now(),
  source   text not null default 'diaria',
  summary  text
);
alter table public.academy_sync_runs enable row level security;
drop policy if exists "academy_sync_runs admin" on public.academy_sync_runs;
create policy "academy_sync_runs admin" on public.academy_sync_runs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

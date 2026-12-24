-- Recargas de puntos: los puntos recargados no vencen. Se gastan primero los del mes y después los recargados.
alter table public.member_billing add column if not exists extra_points integer not null default 0 check (extra_points >= 0);
alter table public.ai_points_usage add column if not exists from_extra integer not null default 0;
alter table public.settings add column if not exists topup_packs jsonb not null default '[
  {"id":"p6","usd":6,"points":1500,"bonus":500,"checkout_url":null,"whop_plan_id":null},
  {"id":"p9","usd":9,"points":2500,"bonus":1000,"checkout_url":null,"whop_plan_id":null,"popular":true}
]'::jsonb;

create table if not exists public.points_topups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  points integer not null check (points > 0),
  bonus integer not null default 0,
  usd numeric,
  provider text not null default 'whop',
  external_id text unique,
  note text,
  created_at timestamptz not null default now()
);
alter table public.points_topups enable row level security;
drop policy if exists "recargas: ver propias o staff" on public.points_topups;
create policy "recargas: ver propias o staff" on public.points_topups for select using (user_id = (select auth.uid()) or public.is_staff());

-- Suma una recarga (idempotente por external_id). Solo la usan el webhook (service role) y el staff.
create or replace function public.credit_topup(p_user uuid, p_points int, p_bonus int, p_usd numeric, p_provider text, p_external text, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_staff() then raise exception 'sin_permiso'; end if;
  insert into public.points_topups (user_id, points, bonus, usd, provider, external_id, note)
  values (p_user, p_points, coalesce(p_bonus, 0), p_usd, p_provider, p_external, p_note)
  on conflict (external_id) do nothing;
  if not found then return false; end if;
  insert into public.member_billing (user_id, extra_points, updated_at) values (p_user, p_points + coalesce(p_bonus, 0), now())
  on conflict (user_id) do update set extra_points = public.member_billing.extra_points + excluded.extra_points, updated_at = now();
  return true;
end $$;
revoke execute on function public.credit_topup(uuid, int, int, numeric, text, text, text) from public, anon;
grant execute on function public.credit_topup(uuid, int, int, numeric, text, text, text) to authenticated, service_role;

create or replace function public.points_balance(p_user uuid)
returns table(allowance integer, used integer, balance integer) language plpgsql stable security definer set search_path = public as $$
declare
  v_role text; v_allowance int; v_used int; v_since timestamptz; v_extra int;
begin
  if p_user <> coalesce(auth.uid(), p_user) and not public.is_staff() then raise exception 'sin_permiso'; end if;
  select role into v_role from public.profiles where id = p_user;
  select coalesce((select b.monthly_points from public.member_billing b where b.user_id = p_user),
                  case when v_role = 'kit' then s.points_monthly_kit else s.points_monthly_member end)
    into v_allowance from public.settings s where s.id = 1;
  select greatest(public.points_month_start(), coalesce(b.points_reset_at, '-infinity'::timestamptz)), b.extra_points
    into v_since, v_extra from public.member_billing b where b.user_id = p_user;
  v_since := coalesce(v_since, public.points_month_start());
  v_extra := coalesce(v_extra, 0);
  select coalesce(sum(u.points - u.from_extra), 0)::int into v_used
    from public.ai_points_usage u where u.user_id = p_user and u.created_at >= v_since;
  if v_role in ('admin', 'coach') then
    return query select null::int, v_used, null::int;
  else
    return query select v_allowance + v_extra, least(v_used, v_allowance), greatest(v_allowance - v_used, 0) + v_extra;
  end if;
end $$;

create or replace function public.spend_points(p_user uuid, p_action text, p_points integer, p_ref uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_allowance int; v_used int; v_since timestamptz; v_extra int; v_role text; v_month_left int; v_from_extra int := 0; v_id bigint;
begin
  perform 1 from public.profiles where id = p_user for update;
  select role into v_role from public.profiles where id = p_user;
  if v_role not in ('admin', 'coach') then
    select coalesce((select b.monthly_points from public.member_billing b where b.user_id = p_user),
                    case when v_role = 'kit' then s.points_monthly_kit else s.points_monthly_member end)
      into v_allowance from public.settings s where s.id = 1;
    select greatest(public.points_month_start(), coalesce(b.points_reset_at, '-infinity'::timestamptz)), b.extra_points
      into v_since, v_extra from public.member_billing b where b.user_id = p_user;
    v_since := coalesce(v_since, public.points_month_start());
    v_extra := coalesce(v_extra, 0);
    select coalesce(sum(u.points - u.from_extra), 0)::int into v_used from public.ai_points_usage u where u.user_id = p_user and u.created_at >= v_since;
    v_month_left := greatest(v_allowance - v_used, 0);
    if v_month_left + v_extra < p_points then raise exception 'sin_puntos'; end if;
    v_from_extra := greatest(p_points - v_month_left, 0);
    if v_from_extra > 0 then
      update public.member_billing set extra_points = extra_points - v_from_extra, updated_at = now() where user_id = p_user;
    end if;
  end if;
  insert into public.ai_points_usage (user_id, action, points, ref_id, from_extra) values (p_user, p_action, p_points, p_ref, v_from_extra) returning id into v_id;
  return v_id;
end $$;

-- Si una generación falla y se borra su consumo, los puntos recargados vuelven.
create or replace function public.refund_extra_points() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.from_extra > 0 then
    update public.member_billing set extra_points = extra_points + old.from_extra, updated_at = now() where user_id = old.user_id;
  end if;
  return old;
end $$;
drop trigger if exists ai_points_usage_refund on public.ai_points_usage;
create trigger ai_points_usage_refund after delete on public.ai_points_usage for each row execute function public.refund_extra_points();

-- Pagos de Whop cuyo correo no coincide con ninguna cuenta: el staff los asigna a mano.
create table if not exists public.topup_unmatched (external_id text primary key, email text, plan_id text, usd numeric, raw jsonb, created_at timestamptz not null default now(), resolved boolean not null default false);
alter table public.topup_unmatched enable row level security;
drop policy if exists "staff" on public.topup_unmatched;
create policy "staff" on public.topup_unmatched for all using (public.is_staff());

-- Control de membresías: todos los alumnos de la academia (Skool, Whop, Nequi, Wompi, Nubank…)
-- con su precio, fecha de entrada y hasta cuándo tienen pagado. Reemplaza el Excel de membresías.
-- Al renovar desde el panel se mueve "pagado hasta" y, si el alumno tiene cuenta del Kit COD,
-- su acceso queda hasta esa fecha + 3 días de gracia (misma regla que kit_until_from_date).

create table if not exists public.academy_members (
  id            uuid primary key default gen_random_uuid(),
  full_name     text not null,
  email         text,
  whatsapp      text,
  skool_name    text,
  channel       text not null default 'skool'
                check (channel in ('skool', 'whop', 'nequi', 'wompi', 'nubank', 'transferencia', 'gratis', 'otro')),
  price         numeric(12, 2) not null default 0,
  currency      text not null default 'USD' check (currency in ('USD', 'COP')),
  interval_days integer not null default 30 check (interval_days > 0),
  joined_on     date,
  paid_until    date,
  status        text not null default 'activo' check (status in ('activo', 'cancelado')),
  profile_id    uuid references public.profiles(id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists academy_members_paid_until_idx on public.academy_members (paid_until);
create index if not exists academy_members_profile_idx on public.academy_members (profile_id);

create table if not exists public.academy_member_payments (
  id          uuid primary key default gen_random_uuid(),
  member_id   uuid not null references public.academy_members(id) on delete cascade,
  paid_on     date not null default (now() at time zone 'America/Bogota')::date,
  amount      numeric(12, 2) not null default 0,
  currency    text not null default 'USD' check (currency in ('USD', 'COP')),
  channel     text,
  from_date   date,
  to_date     date,
  note        text,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists academy_member_payments_member_idx on public.academy_member_payments (member_id, created_at desc);

alter table public.academy_members enable row level security;
alter table public.academy_member_payments enable row level security;

drop policy if exists "academy_members admin" on public.academy_members;
create policy "academy_members admin" on public.academy_members
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "academy_member_payments admin" on public.academy_member_payments;
create policy "academy_member_payments admin" on public.academy_member_payments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

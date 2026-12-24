-- Contabilidad del admin: ingresos y gastos separados por academia, mentoría 1 a 1, negocio general y personal.
-- Solo el admin ve y edita. Los cobros de la academia salen solos del Control de membresías;
-- aquí se anota todo lo demás (mentorías, otros ingresos, gastos de Claude, anuncios, comida…).

create table if not exists public.admin_finance_entries (
  id           uuid primary key default gen_random_uuid(),
  entry_date   date not null default (now() at time zone 'America/Bogota')::date,
  kind         text not null check (kind in ('ingreso', 'gasto')),
  area         text not null check (area in ('academia', 'mentoria', 'general', 'personal')),
  category     text not null default 'Otro',
  description  text,
  amount       numeric(14, 2) not null check (amount >= 0),
  currency     text not null default 'USD' check (currency in ('USD', 'COP')),
  fee          numeric(14, 2) not null default 0 check (fee >= 0), -- comisión que se llevó la plataforma (ingresos)
  channel      text,                                               -- Nequi, Whop, Hotmart, tarjeta…
  recurring    boolean not null default false,                     -- se repite cada mes desde entry_date
  ends_on      date,                                               -- si es mensual y se canceló
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists admin_finance_entries_date_idx on public.admin_finance_entries (entry_date);

alter table public.admin_finance_entries enable row level security;

drop policy if exists "admin_finance_entries admin" on public.admin_finance_entries;
create policy "admin_finance_entries admin" on public.admin_finance_entries
  for all using (public.is_admin()) with check (public.is_admin());

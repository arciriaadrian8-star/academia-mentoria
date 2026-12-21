-- Contador de ingresos de la academia: comisiones por medio de pago, gastos fijos y supuestos de proyección.
create table if not exists public.academy_finance_settings (
  id          int primary key default 1 check (id = 1),
  -- Comisión por pago, por medio: {"skool": {"pct": 10, "fixed_usd": 0.30}, ...}
  fees        jsonb not null default '{
    "skool": {"pct": 10, "fixed_usd": 0.30},
    "whop": {"pct": 6.48, "fixed_usd": 0},
    "wompi": {"pct": 2.65, "fixed_usd": 0.20},
    "nequi": {"pct": 0, "fixed_usd": 0},
    "nubank": {"pct": 0, "fixed_usd": 0},
    "transferencia": {"pct": 0, "fixed_usd": 0},
    "gratis": {"pct": 0, "fixed_usd": 0},
    "otro": {"pct": 0, "fixed_usd": 0}
  }'::jsonb,
  -- Gastos fijos al mes: [{"name": "Plan Skool", "usd": 9}, ...]
  fixed_costs jsonb not null default '[{"name": "Plan Skool (Hobby)", "usd": 9}]'::jsonb,
  growth_pct  numeric(6, 2) not null default 15,
  churn_pct   numeric(6, 2) not null default 10,
  updated_at  timestamptz not null default now()
);
insert into public.academy_finance_settings (id) values (1) on conflict (id) do nothing;

alter table public.academy_finance_settings enable row level security;
drop policy if exists "academy_finance_settings admin" on public.academy_finance_settings;
create policy "academy_finance_settings admin" on public.academy_finance_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

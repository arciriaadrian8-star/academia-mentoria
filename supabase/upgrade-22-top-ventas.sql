-- Top ventas semanal estilo DropKiller: facturación, historial diario y fecha de lanzamiento.
alter table public.winning_products
  add column if not exists billing_30d numeric,
  add column if not exists total_sold bigint,
  add column if not exists first_seen date,
  add column if not exists sales_history jsonb not null default '[]'::jsonb;

comment on column public.winning_products.revenue is 'Facturación de los últimos 7 días (todos los vendedores en Dropi).';
comment on column public.winning_products.billing_30d is 'Facturación de los últimos 30 días.';
comment on column public.winning_products.sales_history is 'Ventas por día: [{"d":"2026-12-01","u":120}, ...].';

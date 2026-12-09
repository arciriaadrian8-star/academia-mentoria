-- =====================================================================
-- Upgrade 20 · Datos de mercado en los productos ganadores
--   Ventas, facturación y stock que el mentor importa desde DropKiller,
--   Dropi o una hoja de cálculo, y de dónde vienen los datos.
--   Requiere upgrade-17.
-- =====================================================================

alter table public.winning_products
  add column if not exists units_sold bigint check (units_sold between 0 and 100000000),
  add column if not exists revenue    numeric(16,2) check (revenue >= 0),
  add column if not exists stock      bigint check (stock between 0 and 100000000),
  add column if not exists source     text not null default 'manual' check (source in ('manual', 'dropkiller', 'dropi', 'hoja'));

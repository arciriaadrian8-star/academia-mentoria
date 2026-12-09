-- =====================================================================
-- Upgrade 18 · Centro de pedidos + Radar de la comunidad
--   El alumno sube el reporte de pedidos de Dropi (CSV o Excel). El navegador
--   lo lee y aquí solo se guardan datos SIN información personal: nada de
--   nombres, teléfonos ni direcciones (esos se quedan en el navegador para los
--   botones de WhatsApp).
--   Con esos datos se calcula la utilidad real, la efectividad por ciudad y
--   transportadora, y el Radar de la comunidad (datos agregados y anónimos,
--   solo cuando hay 3 o más alumnos detrás de cada dato).
--   Requiere schema.sql (funciones is_staff y has_kit).
-- =====================================================================

create table if not exists public.cod_orders (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  external_id   text not null check (char_length(external_id) between 1 and 120),
  country       text not null default 'Colombia' check (char_length(country) <= 40),
  order_date    date,
  status_group  text not null check (status_group in ('entregado', 'devuelto', 'cancelado', 'en_camino', 'novedad')),
  status_raw    text check (char_length(status_raw) <= 120),
  department    text check (char_length(department) <= 80),
  city          text check (char_length(city) <= 80),
  carrier       text check (char_length(carrier) <= 80),
  product       text check (char_length(product) <= 200),
  quantity      int check (quantity between 0 and 100000),
  total         numeric(14, 2) check (total >= 0),
  product_cost  numeric(14, 2) check (product_cost >= 0),
  ship_cost     numeric(14, 2) check (ship_cost >= 0),
  return_cost   numeric(14, 2) check (return_cost >= 0),
  has_novelty   boolean not null default false,
  imported_at   timestamptz not null default now(),
  unique (user_id, external_id)
);
create index if not exists cod_orders_user_date_idx on public.cod_orders (user_id, order_date desc);
create index if not exists cod_orders_radar_idx on public.cod_orders (order_date, country);

alter table public.cod_orders enable row level security;

drop policy if exists "pedidos: ver propios o staff" on public.cod_orders;
create policy "pedidos: ver propios o staff" on public.cod_orders
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists "pedidos: crear propios" on public.cod_orders;
create policy "pedidos: crear propios" on public.cod_orders
  for insert to authenticated with check (user_id = (select auth.uid()) and public.has_kit());
drop policy if exists "pedidos: actualizar propios" on public.cod_orders;
create policy "pedidos: actualizar propios" on public.cod_orders
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.has_kit());
drop policy if exists "pedidos: borrar propios" on public.cod_orders;
create policy "pedidos: borrar propios" on public.cod_orders
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.cod_orders from anon;
grant select, insert, update, delete on public.cod_orders to authenticated;
grant all on public.cod_orders to service_role;

-- Gasto en publicidad por día (si el alumno registra un rango, se reparte por igual entre los días).
create table if not exists public.cod_ad_spend (
  user_id  uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  day      date not null,
  amount   numeric(14, 2) not null check (amount >= 0),
  primary key (user_id, day)
);
alter table public.cod_ad_spend enable row level security;

drop policy if exists "gasto: ver propio o staff" on public.cod_ad_spend;
create policy "gasto: ver propio o staff" on public.cod_ad_spend
  for select to authenticated using (user_id = (select auth.uid()) or public.is_staff());
drop policy if exists "gasto: crear propio" on public.cod_ad_spend;
create policy "gasto: crear propio" on public.cod_ad_spend
  for insert to authenticated with check (user_id = (select auth.uid()) and public.has_kit());
drop policy if exists "gasto: actualizar propio" on public.cod_ad_spend;
create policy "gasto: actualizar propio" on public.cod_ad_spend
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "gasto: borrar propio" on public.cod_ad_spend;
create policy "gasto: borrar propio" on public.cod_ad_spend
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.cod_ad_spend from anon;
grant select, insert, update, delete on public.cod_ad_spend to authenticated;
grant all on public.cod_ad_spend to service_role;

-- Radar de la comunidad: datos agregados y anónimos.
-- Cada fila solo aparece si detrás hay 3 o más alumnos distintos. Nunca devuelve ids ni datos personales.
create or replace function public.community_radar(p_country text default null, p_days int default 30)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
  v_result jsonb;
begin
  if auth.uid() is null or not public.has_kit() then
    return jsonb_build_object('ciudades', '[]'::jsonb, 'transportadoras', '[]'::jsonb, 'productos', '[]'::jsonb);
  end if;

  with base as (
    select user_id,
           nullif(lower(trim(city)), '') as city,
           nullif(lower(trim(carrier)), '') as carrier,
           nullif(lower(trim(product)), '') as product,
           status_group
      from public.cod_orders
     where order_date >= current_date - v_days
       and (p_country is null or country = p_country)
  ),
  ciudades as (
    select city as nombre,
           count(*) as pedidos,
           count(distinct user_id) as alumnos,
           round(100.0 * count(*) filter (where status_group = 'entregado')
                 / nullif(count(*) filter (where status_group in ('entregado', 'devuelto')), 0), 1) as efectividad
      from base where city is not null
     group by city having count(distinct user_id) >= 3
     order by count(*) desc limit 40
  ),
  transportadoras as (
    select carrier as nombre,
           count(*) as pedidos,
           count(distinct user_id) as alumnos,
           round(100.0 * count(*) filter (where status_group = 'entregado')
                 / nullif(count(*) filter (where status_group in ('entregado', 'devuelto')), 0), 1) as efectividad
      from base where carrier is not null
     group by carrier having count(distinct user_id) >= 3
     order by count(*) desc limit 20
  ),
  productos as (
    select product as nombre,
           count(*) as pedidos,
           count(distinct user_id) as alumnos,
           round(100.0 * count(*) filter (where status_group = 'entregado')
                 / nullif(count(*) filter (where status_group in ('entregado', 'devuelto')), 0), 1) as efectividad
      from base where product is not null
     group by product having count(distinct user_id) >= 3
     order by count(*) desc limit 30
  )
  select jsonb_build_object(
           'ciudades', coalesce((select jsonb_agg(to_jsonb(c) order by c.pedidos desc) from ciudades c), '[]'::jsonb),
           'transportadoras', coalesce((select jsonb_agg(to_jsonb(t) order by t.pedidos desc) from transportadoras t), '[]'::jsonb),
           'productos', coalesce((select jsonb_agg(to_jsonb(p) order by p.pedidos desc) from productos p), '[]'::jsonb)
         )
    into v_result;
  return v_result;
end;
$$;
revoke execute on function public.community_radar(text, int) from public, anon;
grant execute on function public.community_radar(text, int) to authenticated;

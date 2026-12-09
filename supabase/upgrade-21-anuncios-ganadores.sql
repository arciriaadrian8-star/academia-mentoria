-- Productos ganadores al estilo DropKiller: ventas 7d/30d, proveedor Dropi y anuncios que están vendiendo.
alter table public.winning_products
  add column if not exists sold_30d bigint,
  add column if not exists dropi_id text,
  add column if not exists provider_name text,
  add column if not exists provider_verified boolean not null default false,
  add column if not exists winning_ads jsonb not null default '[]'::jsonb;

comment on column public.winning_products.units_sold is 'Ventas de los últimos 7 días';
comment on column public.winning_products.sold_30d is 'Ventas de los últimos 30 días';
comment on column public.winning_products.winning_ads is 'Anuncios activos [{source,external_id,image,video,days,advertiser,title}]';

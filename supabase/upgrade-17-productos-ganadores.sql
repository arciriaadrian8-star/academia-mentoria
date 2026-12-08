-- =====================================================================
-- Upgrade 17 · Productos ganadores de la semana
--   El mentor (admin o coach) arma cada semana una «tanda» con sus productos
--   ganadores (su propia selección y análisis), la IA escribe la estrategia de
--   cada uno y, al publicarla, los alumnos del Kit la ven en una vitrina con
--   accesos de 1 clic a la landing, los creativos y la calculadora.
--   Requiere schema.sql (is_staff) y upgrade-04 (has_kit).
-- =====================================================================

create table if not exists public.winning_drops (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 2 and 120),
  country      text not null default 'Colombia' check (char_length(country) <= 40),
  notes        text check (char_length(notes) <= 2000),
  published    boolean not null default false,
  published_at timestamptz,
  created_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);
create index if not exists winning_drops_published_idx on public.winning_drops (published, published_at desc);

create table if not exists public.winning_products (
  id              uuid primary key default gen_random_uuid(),
  drop_id         uuid not null references public.winning_drops(id) on delete cascade,
  position        int not null default 0 check (position between 0 and 999),
  name            text not null check (char_length(name) between 2 and 120),
  image_path      text check (char_length(image_path) <= 300),
  image_url       text check (char_length(image_url) <= 600),
  category        text check (char_length(category) <= 60),
  country         text check (char_length(country) <= 40),
  supplier_cost   numeric(14,2) check (supplier_cost >= 0),
  suggested_price numeric(14,2) check (suggested_price >= 0),
  compare_price   numeric(14,2) check (compare_price >= 0),
  est_sales       text check (char_length(est_sales) <= 80),
  active_ads      int check (active_ads between 0 and 1000000),
  days_running    int check (days_running between 0 and 10000),
  trend           text check (trend in ('subiendo', 'estable', 'bajando')),
  supplier_url    text check (char_length(supplier_url) <= 600),
  reference_url   text check (char_length(reference_url) <= 600),
  mentor_notes    text check (char_length(mentor_notes) <= 3000),
  strategy        jsonb,
  strategy_status text not null default 'none' check (strategy_status in ('none', 'procesando', 'listo', 'error')),
  strategy_error  text check (char_length(strategy_error) <= 1000),
  strategy_started_at timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists winning_products_drop_idx on public.winning_products (drop_id, position);

alter table public.winning_drops enable row level security;
alter table public.winning_products enable row level security;

-- Staff: todo. Alumnos con Kit: solo leer tandas publicadas.
drop policy if exists "ganadores: staff gestiona tandas" on public.winning_drops;
create policy "ganadores: staff gestiona tandas" on public.winning_drops
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "ganadores: alumnos ven tandas publicadas" on public.winning_drops;
create policy "ganadores: alumnos ven tandas publicadas" on public.winning_drops
  for select to authenticated using (published and public.has_kit());

drop policy if exists "ganadores: staff gestiona productos" on public.winning_products;
create policy "ganadores: staff gestiona productos" on public.winning_products
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists "ganadores: alumnos ven productos publicados" on public.winning_products;
create policy "ganadores: alumnos ven productos publicados" on public.winning_products
  for select to authenticated using (
    public.has_kit() and exists (select 1 from public.winning_drops d where d.id = drop_id and d.published)
  );

revoke all on public.winning_drops, public.winning_products from anon;
grant select, insert, update, delete on public.winning_drops, public.winning_products to authenticated;
grant all on public.winning_drops, public.winning_products to service_role;

-- Fotos de los productos: lectura pública, solo el staff sube o borra.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('winning-products', 'winning-products', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "winning-products: staff sube" on storage.objects;
create policy "winning-products: staff sube" on storage.objects
  for insert to authenticated with check (bucket_id = 'winning-products' and public.is_staff());
drop policy if exists "winning-products: staff edita" on storage.objects;
create policy "winning-products: staff edita" on storage.objects
  for update to authenticated using (bucket_id = 'winning-products' and public.is_staff());
drop policy if exists "winning-products: staff borra" on storage.objects;
create policy "winning-products: staff borra" on storage.objects
  for delete to authenticated using (bucket_id = 'winning-products' and public.is_staff());

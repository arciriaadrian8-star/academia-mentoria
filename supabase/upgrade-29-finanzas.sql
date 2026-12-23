-- Dashboard financiero: pauta por plataforma, gastos operativos y conexión con Meta Ads.
alter table public.cod_ad_spend add column if not exists platform text not null default 'manual';
alter table public.cod_ad_spend drop constraint if exists cod_ad_spend_platform_check;
alter table public.cod_ad_spend add constraint cod_ad_spend_platform_check check (platform in ('manual','meta','tiktok','otros'));
alter table public.cod_ad_spend drop constraint if exists cod_ad_spend_pkey;
alter table public.cod_ad_spend add primary key (user_id, day, platform);

create table if not exists public.cod_expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null,
  concept text not null,
  amount numeric not null check (amount >= 0),
  created_at timestamptz not null default now()
);
create index if not exists cod_expenses_user_day on public.cod_expenses(user_id, day);
alter table public.cod_expenses enable row level security;
drop policy if exists "gastos op: propios" on public.cod_expenses;
create policy "gastos op: propios" on public.cod_expenses for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.has_kit());

-- La llave de Meta nunca se envía al navegador: la página solo lee columnas públicas.
create table if not exists public.cod_meta_link (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  access_token text not null,
  ad_account_id text not null,
  account_name text,
  account_currency text,
  fx_rate numeric not null default 1 check (fx_rate > 0),
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.cod_meta_link enable row level security;
drop policy if exists "meta: propio" on public.cod_meta_link;
create policy "meta: propio" on public.cod_meta_link for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.has_kit());

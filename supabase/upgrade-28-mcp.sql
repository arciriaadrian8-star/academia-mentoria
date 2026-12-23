-- Llaves personales para el conector MCP de MakeDrop (se guarda solo el hash).
create table if not exists public.mcp_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null default 'Mi IA',
  token_hash text not null unique,
  hint text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.mcp_tokens enable row level security;
drop policy if exists "mcp_tokens own" on public.mcp_tokens;
create policy "mcp_tokens own" on public.mcp_tokens for all
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_kit());

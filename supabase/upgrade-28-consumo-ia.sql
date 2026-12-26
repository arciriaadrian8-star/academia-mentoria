-- Consumo de IA por alumno: cada llamada a Gemini (landing, guion de video, creativos, estrategia,
-- respuestas, resumen de mentoría) queda aquí con sus tokens y su costo real en USD.
-- Lo escriben las Edge Functions con la service role; solo el admin lo puede leer.

create table if not exists public.ai_usage_log (
  id              bigint generated always as identity primary key,
  user_id         uuid references public.profiles(id) on delete set null,
  tool            text not null,
  model           text,
  ref_id          uuid,
  prompt_tokens   integer not null default 0,
  output_tokens   integer not null default 0,
  thoughts_tokens integer not null default 0,
  usd             numeric(12, 6) not null default 0,
  created_at      timestamptz not null default now()
);

create index if not exists ai_usage_log_user_idx on public.ai_usage_log (user_id, created_at desc);
create index if not exists ai_usage_log_created_idx on public.ai_usage_log (created_at desc);

alter table public.ai_usage_log enable row level security;

drop policy if exists "ai_usage_log admin" on public.ai_usage_log;
create policy "ai_usage_log admin" on public.ai_usage_log
  for select to authenticated using (public.is_admin());

-- Upgrade 26 · Mentoría 1 a 1: transcripción de cada llamada (para el resumen con IA).
alter table public.mentoring_calls add column if not exists transcript text;

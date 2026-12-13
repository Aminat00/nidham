-- Safety net (2026-12-08): dated copies of everything the app saves for a user.
-- The app writes one a day when it opens, plus one whenever "Back up now" is tapped.
-- Run once in the Supabase SQL editor. Safe to re-run.

create table if not exists public.backups (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  data        jsonb not null
);

create index if not exists backups_user_created_idx on public.backups (user_id, created_at desc);

alter table public.backups enable row level security;

drop policy if exists "backups are self-owned" on public.backups;
create policy "backups are self-owned" on public.backups
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

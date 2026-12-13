-- Nidham — cloud backup of the day state (2026-11-15).
-- One row per user holding every daily tick (prayers, tesbihat, Ibadah ticks) and the
-- Ibadah tracker's bookmarks and reading log. Until this runs, that history lives only
-- on the phone and an uninstall loses it. Safe to run more than once.
-- Run in the Supabase SQL editor.

create table if not exists public.user_state (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,   -- { completions, ibadahCursors, readingLog }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.user_state enable row level security;

drop policy if exists "user_state is self-owned" on public.user_state;
create policy "user_state is self-owned" on public.user_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop trigger if exists user_state_touch on public.user_state;
create trigger user_state_touch before update on public.user_state
  for each row execute function public.touch_updated_at();

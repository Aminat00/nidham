-- Phase A: per-item time estimate (minutes) + who set it.
alter table public.items add column if not exists estimate_min integer;
alter table public.items add column if not exists estimate_source text
  check (estimate_source in ('agent','user'));

-- Add the two Item fields that existed in the app but never in Postgres, so they were
-- silently destroyed on every cloud round-trip: `time` (a pinned exact clock time) and
-- `timeContext` (the quiet spoken context from capture). Idempotent — safe to re-run.
--
-- Run once in the Supabase SQL editor against an existing project. Fresh installs get
-- these from schema.sql directly.

alter table public.items add column if not exists "time" text;
alter table public.items add column if not exists time_context text;

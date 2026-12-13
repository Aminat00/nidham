-- Migration — Ideas (2026-12-12)
-- Allows category 'idea': thoughts kept for later, listed on the Goals tab. Widens the
-- check only; no row changes. Idempotent (safe to re-run).
alter table public.items drop constraint if exists items_category_check;
alter table public.items add constraint items_category_check
  check (category in ('prayer','tesbihat','wird','task','project','milestone','step','errand','idea'));

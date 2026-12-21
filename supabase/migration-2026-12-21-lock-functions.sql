-- Nidham — lock down the two SECURITY DEFINER functions before more testers sign up (2026-12-21).
-- Both run with the owner's rights. Supabase exposes every public function at /rest/v1/rpc/<name>,
-- so today anyone, signed in or not, can call them directly. They are only meant to fire as
-- triggers: handle_new_user on auth.users insert (creates the profile row), rls_auto_enable on
-- CREATE TABLE (turns RLS on). Trigger firing does not check EXECUTE, so revoking it keeps both
-- triggers working and closes the RPC door. Safe to run more than once.
-- Run in the Supabase SQL editor.

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Advisor warning "search_path mutable": pin it like the others.
alter function public.touch_updated_at() set search_path = public;

-- Profiles for anyone who signed up before the trigger existed (none today: 2 users, 2 profiles).
insert into public.profiles (id, display_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'display_name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

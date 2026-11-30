-- This Supabase project doesn't grant table access to signed-in users by default,
-- so sync and profiles failed with "permission denied". Row-level security still
-- limits every user to their own rows.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.records to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.feedback to authenticated;

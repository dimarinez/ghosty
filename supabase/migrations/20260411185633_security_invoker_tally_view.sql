-- Fix Supabase linter warning: dj_vote_tallies was created without
-- security_invoker, so it executes with the view-owner's privileges and
-- bypasses RLS on the underlying tables (default Postgres behavior).
--
-- security_invoker = true makes the view evaluate RLS as the *caller*,
-- which is what we want now and is required for any future RLS tightening
-- on the votes / djs tables to take effect through this view.

alter view public.dj_vote_tallies set (security_invoker = true);

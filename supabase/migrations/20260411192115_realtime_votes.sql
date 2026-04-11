-- Enable Supabase Realtime on public.votes so the leaderboard can subscribe
-- to live vote inserts and refresh tallies without polling.
--
-- The supabase_realtime publication exists by default in Supabase projects;
-- adding a table to it tells Realtime to broadcast WAL changes for that
-- table to subscribed clients.

alter publication supabase_realtime add table public.votes;

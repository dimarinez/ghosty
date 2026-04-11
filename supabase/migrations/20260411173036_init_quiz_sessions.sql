-- Initial quiz_sessions table.
--
-- Identity model: each browser stores a random UUID in a cookie (ghosty_player_id)
-- and sends it as `player_id` when creating/updating a session. The `unique`
-- constraint on player_id enforces "one quiz per browser, ever".
--
-- Security note: this is cookie-based identity, not real auth. The RLS policies
-- below are intentionally permissive because the server has no way to verify
-- that a given player_id actually belongs to the caller. If you need real
-- per-player enforcement later, switch to Supabase Auth (e.g. signInAnonymously)
-- and tighten these policies to `auth.uid() = player_id::uuid`.

create table if not exists public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id text not null unique,
  email text,
  deck jsonb not null,
  current_index int not null default 0 check (current_index >= 0),
  correct int not null default 0 check (correct >= 0),
  wrong int not null default 0 check (wrong >= 0),
  total int not null check (total > 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists quiz_sessions_leaderboard_idx
  on public.quiz_sessions (correct desc, completed_at asc)
  where completed_at is not null;

alter table public.quiz_sessions enable row level security;

-- Anyone can read sessions (needed for leaderboard + resume).
drop policy if exists "sessions are readable by everyone" on public.quiz_sessions;
create policy "sessions are readable by everyone"
  on public.quiz_sessions for select
  using (true);

-- Anyone can start a session. The unique(player_id) constraint prevents replays.
drop policy if exists "anyone can start a session" on public.quiz_sessions;
create policy "anyone can start a session"
  on public.quiz_sessions for insert
  with check (true);

-- Anyone can update a session (needed to record swipes + completion).
drop policy if exists "anyone can update a session" on public.quiz_sessions;
create policy "anyone can update a session"
  on public.quiz_sessions for update
  using (true)
  with check (true);

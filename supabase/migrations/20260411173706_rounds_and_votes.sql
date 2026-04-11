-- Refactor: drop the lifetime quiz_sessions model and replace it with
-- weekly rounds + per-DJ crowdsourced votes.
--
-- Model:
--   quiz_rounds   - one row per weekly drop
--   djs           - 10 djs per round (no "correct answer", purely crowdsourced)
--   quiz_sessions - one per (player, round); enforces "one quiz per round"
--   votes         - one per (session, dj); the actual real/ghost vote
--   dj_vote_tallies (view) - rollup of real/ghost vote counts per dj
--
-- The round-based model means players can take a NEW quiz each week, but
-- only one attempt per round. The cookie (player_id) is still the identity.

-- Drop the old lifetime-quiz_sessions table. No data preserved (test only).
drop table if exists public.quiz_sessions cascade;

-- ---------------------------------------------------------------------------
-- quiz_rounds: weekly drops
-- ---------------------------------------------------------------------------
create table public.quiz_rounds (
  id uuid primary key default gen_random_uuid(),
  round_number int not null unique,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.quiz_rounds enable row level security;

create policy "rounds are readable by everyone"
  on public.quiz_rounds for select
  using (true);

-- ---------------------------------------------------------------------------
-- djs: the candidates being voted on
-- ---------------------------------------------------------------------------
create table public.djs (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.quiz_rounds(id) on delete cascade,
  name text not null,
  image text not null,
  genre text not null,
  display_order int,
  created_at timestamptz not null default now()
);

create index djs_round_id_idx on public.djs (round_id);

alter table public.djs enable row level security;

create policy "djs are readable by everyone"
  on public.djs for select
  using (true);

-- ---------------------------------------------------------------------------
-- quiz_sessions: one per (player_id, round_id)
-- ---------------------------------------------------------------------------
create table public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  player_id text not null,
  email text not null,
  round_id uuid not null references public.quiz_rounds(id) on delete cascade,
  deck uuid[] not null,
  current_index int not null default 0 check (current_index >= 0),
  total int not null check (total > 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (player_id, round_id)
);

create index quiz_sessions_round_idx on public.quiz_sessions (round_id);

alter table public.quiz_sessions enable row level security;

create policy "sessions are readable by everyone"
  on public.quiz_sessions for select
  using (true);

create policy "anyone can start a session"
  on public.quiz_sessions for insert
  with check (true);

create policy "anyone can update a session"
  on public.quiz_sessions for update
  using (true)
  with check (true);

-- ---------------------------------------------------------------------------
-- votes: real/ghost calls; one per (session, dj)
-- ---------------------------------------------------------------------------
create table public.votes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions(id) on delete cascade,
  dj_id uuid not null references public.djs(id) on delete cascade,
  vote text not null check (vote in ('real', 'ghost')),
  created_at timestamptz not null default now(),
  unique (session_id, dj_id)
);

create index votes_dj_id_idx on public.votes (dj_id);

alter table public.votes enable row level security;

create policy "votes are readable by everyone"
  on public.votes for select
  using (true);

create policy "anyone can cast a vote"
  on public.votes for insert
  with check (true);

-- ---------------------------------------------------------------------------
-- dj_vote_tallies: rolled-up vote counts per DJ. Backs the leaderboard.
-- security_invoker = true so the view honors the caller's RLS rather than
-- the view owner's (avoids Supabase's "Security Definer View" lint).
-- ---------------------------------------------------------------------------
create or replace view public.dj_vote_tallies
with (security_invoker = true)
as
select
  d.id            as dj_id,
  d.round_id,
  d.name,
  d.image,
  d.genre,
  d.display_order,
  count(v.id) filter (where v.vote = 'real')  as real_votes,
  count(v.id) filter (where v.vote = 'ghost') as ghost_votes,
  count(v.id)                                 as total_votes
from public.djs d
left join public.votes v on v.dj_id = d.id
group by d.id;

-- ---------------------------------------------------------------------------
-- Seed: round 1 djs. Photos sourced from Deezer's public API.
-- ---------------------------------------------------------------------------
with new_round as (
  insert into public.quiz_rounds (round_number, starts_at)
  values (1, now())
  returning id
)
insert into public.djs (round_id, name, image, genre, display_order)
select new_round.id, dj.name, dj.image, dj.genre, dj.ord
from new_round,
(values
  (1, 'zuezeu',        'https://uekochzwjpiowvtjrygs.supabase.co/storage/v1/object/public/images/8d907390-d748-11ee-954e-0ecc81f4ee58-1-972x597.jpg', 'Brazilian House'),
  (2, 'Mochakk',       'https://cdn-images.dzcdn.net/images/artist/180249db2aaf6dbe0c92cd2c3ffa49dc/1000x1000-000000-80-0-0.jpg', 'Brazilian House'),
  (3, 'Beltran',       'https://cdn-images.dzcdn.net/images/artist/166ddc265f2fec42937de826b3a67381/1000x1000-000000-80-0-0.jpg', 'Tech House'),
  (4, 'Odd Mob',       'https://cdn-images.dzcdn.net/images/artist/b9bdb7c3383ea24491da664a65168f77/1000x1000-000000-80-0-0.jpg', 'House'),
  (5, 'Chris Lorenzo', 'https://cdn-images.dzcdn.net/images/artist/f62b3a8a859c94fae223006f475d1d81/1000x1000-000000-80-0-0.jpg', 'Bassline / UK Garage'),
  (6, 'Fisher',        'https://cdn-images.dzcdn.net/images/artist/86e22d6af3b1dbef69c9134a701a1e28/1000x1000-000000-80-0-0.jpg', 'Tech House'),
  (7, 'Chris Lake',    'https://cdn-images.dzcdn.net/images/artist/d7eb70e435507e4a1ea9398330bdbc65/1000x1000-000000-80-0-0.jpg', 'Tech House'),
  (8, 'Prospa',        'https://cdn-images.dzcdn.net/images/artist/b53c414019fa4abe85227ccdf33c8a13/1000x1000-000000-80-0-0.jpg', 'Dance'),
  (9, 'ANOTR',         'https://cdn-images.dzcdn.net/images/artist/326902f0c80ecd1420ed87acba462516/1000x1000-000000-80-0-0.jpg', 'Tech House'),
  (10, 'VNSSA',        'https://cdn-images.dzcdn.net/images/artist/ac058e1483657c0fac5e538de34e4031/1000x1000-000000-80-0-0.jpg', 'Tech House')
) as dj(ord, name, image, genre);

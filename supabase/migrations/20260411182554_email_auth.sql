-- Switch from cookie-based identity to real Supabase Auth (email OTP).
--
-- - public.users mirrors auth.users via a trigger so the app can reference
--   users in the public schema and attach RLS policies to it.
-- - quiz_sessions is rebuilt around user_id (uuid) instead of player_id (text)
--   and the embedded email column. Same "one quiz per (user, round)" rule.
-- - votes is rebuilt with tightened RLS so callers can only insert votes for
--   sessions they own (auth.uid() = session.user_id).

-- ---------------------------------------------------------------------------
-- public.users: app-layer mirror of auth.users
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.users enable row level security;

drop policy if exists "users can read their own row" on public.users;
create policy "users can read their own row"
  on public.users for select
  using (auth.uid() = id);

-- Trigger: when a row is inserted in auth.users, mirror it into public.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill any users that already exist in auth.users (e.g. created during
-- testing before this migration ran).
insert into public.users (id, email)
select id, email from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Drop and recreate quiz_sessions and votes around user_id
-- ---------------------------------------------------------------------------
drop table if exists public.votes cascade;
drop table if exists public.quiz_sessions cascade;

create table public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  round_id uuid not null references public.quiz_rounds(id) on delete cascade,
  deck uuid[] not null,
  current_index int not null default 0 check (current_index >= 0),
  total int not null check (total > 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (user_id, round_id)
);

create index quiz_sessions_round_idx on public.quiz_sessions (round_id);
create index quiz_sessions_user_idx on public.quiz_sessions (user_id);

alter table public.quiz_sessions enable row level security;

create policy "users can read their own sessions"
  on public.quiz_sessions for select
  using (auth.uid() = user_id);

create policy "users can start their own session"
  on public.quiz_sessions for insert
  with check (auth.uid() = user_id);

create policy "users can update their own session"
  on public.quiz_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- votes: only the owner of the session can insert; everyone can read
-- (the dj_vote_tallies view depends on read access to compute totals).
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
create index votes_session_id_idx on public.votes (session_id);

alter table public.votes enable row level security;

create policy "votes are readable by everyone"
  on public.votes for select
  using (true);

create policy "users can vote in their own sessions"
  on public.votes for insert
  with check (
    exists (
      select 1
      from public.quiz_sessions s
      where s.id = session_id
        and s.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- Recreate the tally view (it was dropped via cascade when votes was dropped).
-- security_invoker = true makes the view evaluate RLS as the caller, not
-- the view owner -- otherwise Supabase's linter flags it as SECURITY DEFINER.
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

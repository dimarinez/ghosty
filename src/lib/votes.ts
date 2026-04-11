import { supabase } from './supabase';
import type { DjVoteTally, VoteChoice } from './types';

interface DjVoteTallyRow {
  dj_id: string;
  round_id: string;
  name: string;
  image: string;
  genre: string;
  display_order: number | null;
  real_votes: number;
  ghost_votes: number;
  total_votes: number;
}

function mapTally(row: DjVoteTallyRow): DjVoteTally {
  return {
    djId: row.dj_id,
    roundId: row.round_id,
    name: row.name,
    image: row.image,
    genre: row.genre,
    displayOrder: row.display_order,
    realVotes: Number(row.real_votes),
    ghostVotes: Number(row.ghost_votes),
    totalVotes: Number(row.total_votes),
  };
}

export async function castVote(params: {
  sessionId: string;
  djId: string;
  vote: VoteChoice;
}): Promise<void> {
  const { error } = await supabase.from('votes').insert({
    session_id: params.sessionId,
    dj_id: params.djId,
    vote: params.vote,
  });

  if (error) throw error;
}

export async function getDjTally(djId: string): Promise<DjVoteTally | null> {
  const { data, error } = await supabase
    .from('dj_vote_tallies')
    .select('*')
    .eq('dj_id', djId)
    .maybeSingle();

  if (error) throw error;
  return data ? mapTally(data as DjVoteTallyRow) : null;
}

export async function getRoundTallies(
  roundId: string
): Promise<DjVoteTally[]> {
  const { data, error } = await supabase
    .from('dj_vote_tallies')
    .select('*')
    .eq('round_id', roundId);

  if (error) throw error;
  return ((data ?? []) as DjVoteTallyRow[]).map(mapTally);
}

/**
 * Subscribe to live vote inserts via Supabase Realtime. The callback fires
 * whenever a new vote row is inserted (any DJ, any round). Returns an
 * unsubscribe function to tear down the channel.
 *
 * Realtime must be enabled on public.votes (see migration realtime_votes).
 */
export function subscribeToVoteInserts(onInsert: () => void): () => void {
  const channel = supabase
    .channel('vote-inserts')
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'votes' },
      () => onInsert()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

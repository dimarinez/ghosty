import { supabase } from './supabase';
import type { DJ, QuizRound } from './types';

interface QuizRoundRow {
  id: string;
  round_number: number;
  starts_at: string;
  ends_at: string | null;
}

interface DjRow {
  id: string;
  round_id: string;
  name: string;
  image: string;
  genre: string;
  display_order: number | null;
}

function mapRound(row: QuizRoundRow): QuizRound {
  return {
    id: row.id,
    roundNumber: row.round_number,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
  };
}

function mapDj(row: DjRow): DJ {
  return {
    id: row.id,
    roundId: row.round_id,
    name: row.name,
    image: row.image,
    genre: row.genre,
    displayOrder: row.display_order,
  };
}

/**
 * Returns the active round: the most recently started round whose window
 * (if any) still contains now(). Returns null if there's nothing live.
 */
export async function getCurrentRound(): Promise<QuizRound | null> {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from('quiz_rounds')
    .select('*')
    .lte('starts_at', nowIso)
    .or(`ends_at.is.null,ends_at.gt.${nowIso}`)
    .order('starts_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ? mapRound(data as QuizRoundRow) : null;
}

export async function getDjsForRound(roundId: string): Promise<DJ[]> {
  const { data, error } = await supabase
    .from('djs')
    .select('*')
    .eq('round_id', roundId)
    .order('display_order', { ascending: true });

  if (error) throw error;
  return ((data ?? []) as DjRow[]).map(mapDj);
}

import { supabase } from './supabase';
import type { QuizSession } from './types';

interface QuizSessionRow {
  id: string;
  user_id: string;
  round_id: string;
  deck: string[];
  current_index: number;
  total: number;
  started_at: string;
  completed_at: string | null;
}

function mapSession(row: QuizSessionRow): QuizSession {
  return {
    id: row.id,
    userId: row.user_id,
    roundId: row.round_id,
    deck: row.deck,
    currentIndex: row.current_index,
    total: row.total,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

export async function getSessionForUserRound(
  userId: string,
  roundId: string
): Promise<QuizSession | null> {
  const { data, error } = await supabase
    .from('quiz_sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('round_id', roundId)
    .maybeSingle();

  if (error) throw error;
  return data ? mapSession(data as QuizSessionRow) : null;
}

export async function startSession(params: {
  userId: string;
  roundId: string;
  deck: string[];
}): Promise<QuizSession> {
  const { data, error } = await supabase
    .from('quiz_sessions')
    .insert({
      user_id: params.userId,
      round_id: params.roundId,
      deck: params.deck,
      total: params.deck.length,
    })
    .select()
    .single();

  if (error) throw error;
  return mapSession(data as QuizSessionRow);
}

export async function advanceSession(
  sessionId: string,
  nextIndex: number
): Promise<void> {
  const { error } = await supabase
    .from('quiz_sessions')
    .update({ current_index: nextIndex })
    .eq('id', sessionId);

  if (error) throw error;
}

export async function completeSession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('quiz_sessions')
    .update({ completed_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) throw error;
}

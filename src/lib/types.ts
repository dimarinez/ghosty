// Shared domain types. Lib functions map snake_case DB rows into these
// camelCase shapes so the rest of the app stays consistent.

export interface DJ {
  id: string;
  roundId: string;
  name: string;
  image: string;
  genre: string;
  displayOrder: number | null;
}

export interface QuizRound {
  id: string;
  roundNumber: number;
  startsAt: string;
  endsAt: string | null;
}

export interface QuizSession {
  id: string;
  userId: string;
  roundId: string;
  deck: string[];
  currentIndex: number;
  total: number;
  startedAt: string;
  completedAt: string | null;
}

export interface DjVoteTally {
  djId: string;
  roundId: string;
  name: string;
  image: string;
  genre: string;
  displayOrder: number | null;
  realVotes: number;
  ghostVotes: number;
  totalVotes: number;
}

export type VoteChoice = 'real' | 'ghost';

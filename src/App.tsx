import { useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SwipeCard } from './components/SwipeCard';
import { ResultModal } from './components/ResultModal';
import { GameOver } from './components/GameOver';
import { LoginScreen } from './components/LoginScreen';
import { getCurrentSession, onAuthChange, signOut } from './lib/auth';
import { getCurrentRound, getDjsForRound } from './lib/rounds';
import {
  getSessionForUserRound,
  startSession,
  advanceSession,
  completeSession,
} from './lib/quizSession';
import {
  castVote,
  getDjTally,
  getRoundTallies,
  subscribeToVoteInserts,
} from './lib/votes';
import type {
  DJ,
  DjVoteTally,
  QuizRound,
  QuizSession,
  VoteChoice,
} from './lib/types';
import './App.css';

type AppState =
  | { status: 'loading' }
  | { status: 'unauthenticated' }
  | { status: 'error'; message: string }
  | { status: 'no_round' }
  | { status: 'idle'; round: QuizRound; djs: DJ[] }
  | {
      status: 'playing';
      round: QuizRound;
      session: QuizSession;
      deck: DJ[];
    }
  | {
      status: 'completed';
      round: QuizRound;
      tallies: DjVoteTally[];
    };

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function hydrateDeck(deckIds: string[], djs: DJ[]): DJ[] {
  const byId = new Map(djs.map((d) => [d.id, d]));
  return deckIds
    .map((id) => byId.get(id))
    .filter((d): d is DJ => Boolean(d));
}

async function bootstrapForUser(userId: string): Promise<AppState> {
  const round = await getCurrentRound();
  if (!round) return { status: 'no_round' };

  const djs = await getDjsForRound(round.id);
  const existing = await getSessionForUserRound(userId, round.id);

  if (!existing) {
    return { status: 'idle', round, djs };
  }

  if (existing.completedAt) {
    const tallies = await getRoundTallies(round.id);
    return { status: 'completed', round, tallies };
  }

  return {
    status: 'playing',
    round,
    session: existing,
    deck: hydrateDeck(existing.deck, djs),
  };
}

function App() {
  const [state, setState] = useState<AppState>({ status: 'loading' });
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  const [showResult, setShowResult] = useState(false);
  const [lastVote, setLastVote] = useState<{
    dj: DJ;
    vote: VoteChoice;
  } | null>(null);
  const [tally, setTally] = useState<DjVoteTally | null>(null);
  const [tallyLoading, setTallyLoading] = useState(false);

  // Bootstrap on auth changes (initial load + sign in/out).
  useEffect(() => {
    let cancelled = false;

    const handleSession = async (
      nextUserId: string | null,
      nextEmail: string | null
    ) => {
      setUserId(nextUserId);
      setUserEmail(nextEmail);

      if (!nextUserId) {
        if (!cancelled) setState({ status: 'unauthenticated' });
        return;
      }

      try {
        const next = await bootstrapForUser(nextUserId);
        if (!cancelled) setState(next);
      } catch (err) {
        if (!cancelled) {
          setState({ status: 'error', message: (err as Error).message });
        }
      }
    };

    // Initial check.
    (async () => {
      try {
        const session = await getCurrentSession();
        await handleSession(
          session?.user.id ?? null,
          session?.user.email ?? null
        );
      } catch (err) {
        if (!cancelled) {
          setState({ status: 'error', message: (err as Error).message });
        }
      }
    })();

    // Subscribe to future changes (sign in via OTP, sign out, etc).
    const unsubscribe = onAuthChange((session) => {
      handleSession(
        session?.user.id ?? null,
        session?.user.email ?? null
      );
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const handleStartGame = async () => {
    if (state.status !== 'idle' || !userId) return;
    try {
      const shuffled = shuffleArray(state.djs);
      const deckIds = shuffled.map((d) => d.id);
      const session = await startSession({
        userId,
        roundId: state.round.id,
        deck: deckIds,
      });
      setState({
        status: 'playing',
        round: state.round,
        session,
        deck: shuffled,
      });
    } catch (err) {
      setState({ status: 'error', message: (err as Error).message });
    }
  };

  const handleSwipe = useCallback(
    async (vote: VoteChoice) => {
      if (state.status !== 'playing') return;
      const { session, deck } = state;
      const currentDJ = deck[session.currentIndex];
      if (!currentDJ) return;

      setLastVote({ dj: currentDJ, vote });
      setTally(null);
      setTallyLoading(true);
      setShowResult(true);

      try {
        await castVote({
          sessionId: session.id,
          djId: currentDJ.id,
          vote,
        });
        const fresh = await getDjTally(currentDJ.id);
        setTally(fresh);
      } catch (err) {
        console.error('Failed to cast vote:', err);
      } finally {
        setTallyLoading(false);
      }
    },
    [state]
  );

  const handleContinue = async () => {
    setShowResult(false);

    if (state.status !== 'playing') return;
    const { session, deck, round } = state;
    const nextIndex = session.currentIndex + 1;

    if (nextIndex >= deck.length) {
      try {
        await completeSession(session.id);
        const tallies = await getRoundTallies(round.id);
        setState({ status: 'completed', round, tallies });
      } catch (err) {
        setState({ status: 'error', message: (err as Error).message });
      }
      return;
    }

    const updatedSession: QuizSession = {
      ...session,
      currentIndex: nextIndex,
    };
    setState({ status: 'playing', round, session: updatedSession, deck });

    try {
      await advanceSession(session.id, nextIndex);
    } catch (err) {
      console.error('Failed to advance session:', err);
    }
  };

  // Live leaderboard: subscribe to vote inserts while on the completed screen.
  // We re-fetch tallies on every insert, debounced so a vote burst doesn't
  // hammer the API.
  const completedRoundId =
    state.status === 'completed' ? state.round.id : null;

  useEffect(() => {
    if (!completedRoundId) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const refetch = async () => {
      try {
        const tallies = await getRoundTallies(completedRoundId);
        setState((prev) =>
          prev.status === 'completed' && prev.round.id === completedRoundId
            ? { ...prev, tallies }
            : prev
        );
      } catch (err) {
        console.error('Live tally refresh failed:', err);
      }
    };

    const scheduleRefetch = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(refetch, 500);
    };

    const unsubscribe = subscribeToVoteInserts(scheduleRefetch);

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      unsubscribe();
    };
  }, [completedRoundId]);

  const handleSignOut = async () => {
    try {
      await signOut();
      // onAuthChange listener will reset state to 'unauthenticated'.
    } catch (err) {
      setState({ status: 'error', message: (err as Error).message });
    }
  };

  if (state.status === 'loading') {
    return (
      <div className="app">
        <div className="start-screen">
          <div className="logo">
            <img src="/ghosty-logo.png" alt="Ghosty" />
          </div>
          <p className="subtitle">Loading…</p>
        </div>
      </div>
    );
  }

  if (state.status === 'unauthenticated') {
    return (
      <div className="app">
        <LoginScreen />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="app">
        <div className="start-screen">
          <div className="logo">⚠️</div>
          <h1 className="title">Something went wrong</h1>
          <p className="subtitle">{state.message}</p>
          {userEmail && (
            <button className="link-btn" onClick={handleSignOut}>
              Sign out
            </button>
          )}
        </div>
      </div>
    );
  }

  if (state.status === 'no_round') {
    return (
      <div className="app">
        <div className="start-screen">
          <div className="logo">
            <img src="/ghosty-logo.png" alt="Ghosty" />
          </div>
          <h1 className="title">GHOSTY</h1>
          <p className="subtitle">No active round. Check back soon.</p>
          <button className="link-btn" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (state.status === 'completed') {
    return (
      <div className="app">
        <GameOver
          roundNumber={state.round.roundNumber}
          tallies={state.tallies}
        />
        <div className="auth-footer">
          <span className="auth-email">{userEmail}</span>
          <button className="link-btn" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  if (state.status === 'idle') {
    return (
      <div className="app">
        <motion.div
          className="start-screen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <motion.div
            className="logo"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', delay: 0.2 }}
          >
            <img src="/ghosty-logo.png" alt="Ghosty" />
          </motion.div>

          <motion.h1
            className="title"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.4 }}
          >
            GHOSTY
          </motion.h1>

          <motion.p
            className="subtitle"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Round {state.round.roundNumber} · {state.djs.length} djs this week
          </motion.p>

          <motion.p
            className="tagline"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.55 }}
          >
            Who makes their own music? Who uses ghost producers?
          </motion.p>

          <motion.div
            className="instructions"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            <div className="instruction">
              <span className="instruction-icon">👈</span>
              <span>Swipe left if you think they produce their own music</span>
            </div>
            <div className="instruction">
              <span className="instruction-icon">👉</span>
              <span>Swipe right if you think they use ghost producers</span>
            </div>
          </motion.div>

          <motion.button
            className="start-btn"
            onClick={handleStartGame}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.7 }}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            Start Round {state.round.roundNumber}
          </motion.button>

          <div className="auth-footer">
            <span className="auth-email">{userEmail}</span>
            <button className="link-btn" onClick={handleSignOut}>
              Sign out
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  // state.status === 'playing'
  const { session, deck, round } = state;
  const currentDJ = deck[session.currentIndex];
  const nextDJ = deck[session.currentIndex + 1];

  return (
    <div className="app">
      <header className="header">
        <div className="header-logo">👻 GHOSTY</div>
        <div className="score-display">
          <motion.span
            key={session.currentIndex}
            className="score"
            initial={{ scale: 1.2 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 15 }}
          >
            {Math.min(session.currentIndex + 1, deck.length)} / {deck.length}
          </motion.span>
          <span className="score">Round {round.roundNumber}</span>
        </div>
      </header>

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${(session.currentIndex / deck.length) * 100}%` }}
        />
      </div>

      <main className="card-container">
        <AnimatePresence>
          {nextDJ && (
            <SwipeCard
              key={nextDJ.id}
              dj={nextDJ}
              onSwipe={() => {}}
              isTop={false}
            />
          )}
          {currentDJ && (
            <SwipeCard
              key={currentDJ.id}
              dj={currentDJ}
              onSwipe={(isGhost) => handleSwipe(isGhost ? 'ghost' : 'real')}
              isTop={true}
            />
          )}
        </AnimatePresence>
      </main>

      <div className="button-controls">
        <motion.button
          className="control-btn real-btn"
          onClick={() => handleSwipe('real')}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.9, boxShadow: '0 0 20px rgba(16, 185, 129, 0.5)' }}
          transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        >
          <span className="btn-icon">🎹</span>
          <span className="btn-text">Real</span>
        </motion.button>

        <motion.button
          className="control-btn ghost-btn"
          onClick={() => handleSwipe('ghost')}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.9, boxShadow: '0 0 20px rgba(139, 92, 246, 0.5)' }}
          transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        >
          <span className="btn-icon">👻</span>
          <span className="btn-text">Ghost</span>
        </motion.button>
      </div>

      <ResultModal
        show={showResult}
        dj={lastVote?.dj ?? null}
        vote={lastVote?.vote ?? null}
        tally={tally}
        loading={tallyLoading}
        onContinue={handleContinue}
      />
    </div>
  );
}

export default App;

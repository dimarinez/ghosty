import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { DjVoteTally } from '../lib/types';

type LeaderboardMode = 'ghost' | 'real';

interface GameOverProps {
  roundNumber: number;
  tallies: DjVoteTally[];
  onRefresh: () => Promise<void>;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function GameOver({ roundNumber, tallies, onRefresh }: GameOverProps) {
  const [mode, setMode] = useState<LeaderboardMode>('ghost');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const sorted = useMemo(() => {
    const copy = [...tallies];
    copy.sort((a, b) => {
      if (mode === 'ghost') {
        const aPct = pct(a.ghostVotes, a.totalVotes);
        const bPct = pct(b.ghostVotes, b.totalVotes);
        if (bPct !== aPct) return bPct - aPct;
        return b.ghostVotes - a.ghostVotes;
      }
      const aPct = pct(a.realVotes, a.totalVotes);
      const bPct = pct(b.realVotes, b.totalVotes);
      if (bPct !== aPct) return bPct - aPct;
      return b.realVotes - a.realVotes;
    });
    return copy;
  }, [tallies, mode]);

  return (
    <motion.div
      className="game-over"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="game-over-emoji">🏁</div>
      <h1 className="game-over-title">Round {roundNumber} Complete</h1>
      <p className="game-over-message">Here's what everyone thinks.</p>

      <button
        type="button"
        className="refresh-btn"
        onClick={handleRefresh}
        disabled={refreshing}
        aria-label="Refresh tallies"
      >
        <span className={`refresh-icon ${refreshing ? 'spinning' : ''}`}>↻</span>
        {refreshing ? 'Refreshing…' : 'Refresh'}
      </button>

      <div className="leaderboard-toggle" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'ghost'}
          className={`toggle-btn ${mode === 'ghost' ? 'active' : ''}`}
          onClick={() => setMode('ghost')}
        >
          👻 Most Ghost
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'real'}
          className={`toggle-btn ${mode === 'real' ? 'active' : ''}`}
          onClick={() => setMode('real')}
        >
          🎹 Most Real
        </button>
      </div>

      <ul className="leaderboard">
        {sorted.map((dj, idx) => {
          const realPct = pct(dj.realVotes, dj.totalVotes);
          const ghostPct = pct(dj.ghostVotes, dj.totalVotes);
          const headlinePct = mode === 'ghost' ? ghostPct : realPct;
          return (
            <li key={dj.djId} className="leaderboard-row">
              <div className="leaderboard-rank">{idx + 1}</div>
              <img
                className="leaderboard-image"
                src={dj.image}
                alt={dj.name}
              />
              <div className="leaderboard-body">
                <div className="leaderboard-name">{dj.name}</div>
                <div className="leaderboard-genre">{dj.genre}</div>
                <div className="vote-bar">
                  <div
                    className="vote-bar-real"
                    style={{ width: `${realPct}%` }}
                  />
                  <div
                    className="vote-bar-ghost"
                    style={{ width: `${ghostPct}%` }}
                  />
                </div>
                <div className="vote-bar-legend">
                  <span>
                    🎹 {dj.realVotes} ({realPct}%)
                  </span>
                  <span>
                    👻 {dj.ghostVotes} ({ghostPct}%)
                  </span>
                </div>
              </div>
              <div className="leaderboard-headline">
                <div className="leaderboard-headline-pct">{headlinePct}%</div>
                <div className="leaderboard-headline-label">
                  {mode === 'ghost' ? 'ghost' : 'real'}
                </div>
                <div className="leaderboard-headline-total">
                  {dj.totalVotes} {dj.totalVotes === 1 ? 'vote' : 'votes'}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <p className="game-over-footnote">
        Come back next week for a new round of djs.
      </p>
    </motion.div>
  );
}

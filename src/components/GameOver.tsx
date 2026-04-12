import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { DjVoteTally } from '../lib/types';

type LeaderboardMode = 'ghost' | 'real';

interface GameOverProps {
  roundNumber: number;
  tallies: DjVoteTally[];
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function GameOver({ roundNumber, tallies }: GameOverProps) {
  const [mode, setMode] = useState<LeaderboardMode>('ghost');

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
      <div className="logo">
        <img src="/ghosty-logo.png" alt="Ghosty" />
      </div>
      <h1 className="game-over-title">Round {roundNumber} Complete</h1>
      <p className="game-over-message">Here's what fans voted.</p>

      <div className="leaderboard-toggle" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'ghost'}
          className={`toggle-btn ${mode === 'ghost' ? 'active' : ''}`}
          onClick={() => setMode('ghost')}
        >
          👻 Voted Ghost
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'real'}
          className={`toggle-btn ${mode === 'real' ? 'active' : ''}`}
          onClick={() => setMode('real')}
        >
          🎹 Voted Real
        </button>
      </div>

      <ul className="leaderboard">
        {sorted.map((dj, idx) => {
          const realPct = pct(dj.realVotes, dj.totalVotes);
          const ghostPct = pct(dj.ghostVotes, dj.totalVotes);
          const headlinePct = mode === 'ghost' ? ghostPct : realPct;
          return (
            <motion.li
              key={dj.djId}
              className="leaderboard-row"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.3 }}
            >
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
            </motion.li>
          );
        })}
      </ul>

      <p className="game-over-footnote">
        Come back next week for a new round of djs.
      </p>
    </motion.div>
  );
}

import { motion, AnimatePresence } from 'framer-motion';
import type { DJ, DjVoteTally, VoteChoice } from '../lib/types';

interface ResultModalProps {
  show: boolean;
  dj: DJ | null;
  vote: VoteChoice | null;
  tally: DjVoteTally | null;
  loading: boolean;
  onContinue: () => void;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

export function ResultModal({
  show,
  dj,
  vote,
  tally,
  loading,
  onContinue,
}: ResultModalProps) {
  if (!dj || !vote) return null;

  // Tallies returned from the view include the vote we just cast.
  const totalVotes = tally?.totalVotes ?? 0;
  const realVotes = tally?.realVotes ?? 0;
  const ghostVotes = tally?.ghostVotes ?? 0;
  const realPct = pct(realVotes, totalVotes);
  const ghostPct = pct(ghostVotes, totalVotes);
  const myVoteShare = vote === 'ghost' ? ghostPct : realPct;
  const isLoneVoter = totalVotes <= 1;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onContinue}
        >
          <motion.div
            className="result-modal"
            initial={{ scale: 0.8, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 50 }}
            onClick={(e) => e.stopPropagation()}
          >
            <motion.div
              className="result-emoji"
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 400, damping: 12, delay: 0.15 }}
            >
              {vote === 'ghost' ? '👻' : '🎹'}
            </motion.div>

            <motion.h2
              className="result-title"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              You voted {vote === 'ghost' ? 'Ghost' : 'Real'}
            </motion.h2>

            <div className="result-answer">
              <span className="dj-name">{dj.name}</span>
            </div>

            {loading ? (
              <p className="vote-summary">Tallying votes…</p>
            ) : isLoneVoter ? (
              <p className="vote-summary">
                You're the first person to vote on {dj.name}.
              </p>
            ) : (
              <>
                <p className="vote-summary">
                  <strong>{myVoteShare}%</strong> agree with you
                </p>

                <div className="vote-bar">
                  <div
                    className="vote-bar-real"
                    style={{ width: `${realPct}%` }}
                    aria-label={`${realPct}% real`}
                  />
                  <div
                    className="vote-bar-ghost"
                    style={{ width: `${ghostPct}%` }}
                    aria-label={`${ghostPct}% ghost`}
                  />
                </div>

                <div className="vote-bar-legend">
                  <span>
                    🎹 Real {realVotes} ({realPct}%)
                  </span>
                  <span>
                    👻 Ghost {ghostVotes} ({ghostPct}%)
                  </span>
                </div>

                <p className="vote-total">
                  {totalVotes} total {totalVotes === 1 ? 'vote' : 'votes'}
                </p>
              </>
            )}

            <motion.button
              className="continue-btn"
              onClick={onContinue}
              whileTap={{ scale: 0.95 }}
            >
              Continue
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

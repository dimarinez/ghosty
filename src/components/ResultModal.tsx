import { motion, AnimatePresence } from 'framer-motion';
import type { DJ } from '../data/djs';

interface ResultModalProps {
  show: boolean;
  isCorrect: boolean;
  dj: DJ | null;
  onContinue: () => void;
}

export function ResultModal({ show, isCorrect, dj, onContinue }: ResultModalProps) {
  if (!dj) return null;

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
            className={`result-modal ${isCorrect ? 'correct' : 'incorrect'}`}
            initial={{ scale: 0.8, opacity: 0, y: 50 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.8, opacity: 0, y: 50 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="result-emoji">
              {isCorrect ? '🎯' : '❌'}
            </div>

            <h2 className="result-title">
              {isCorrect ? 'Correct!' : 'Wrong!'}
            </h2>

            <div className="result-answer">
              <span className="dj-name">{dj.name}</span>
              <span className="answer-label">
                {dj.isGhostProduced ? 'Uses Ghost Producers' : 'Real Producer'}
              </span>
            </div>

            <p className="fun-fact">{dj.funFact}</p>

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

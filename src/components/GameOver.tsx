import { motion } from 'framer-motion';

interface GameOverProps {
  correct: number;
  wrong: number;
  total: number;
  onPlayAgain: () => void;
}

export function GameOver({ correct, wrong, total, onPlayAgain }: GameOverProps) {
  const percentage = Math.round((correct / total) * 100);

  const getMessage = () => {
    if (percentage >= 80) return { emoji: '🏆', text: 'Ghost Hunter Expert!' };
    if (percentage >= 60) return { emoji: '🎧', text: 'Pretty Good Ear!' };
    if (percentage >= 40) return { emoji: '🤔', text: 'Keep Practicing!' };
    return { emoji: '👻', text: 'The Ghosts Got You!' };
  };

  const { emoji, text } = getMessage();

  return (
    <motion.div
      className="game-over"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="game-over-emoji">{emoji}</div>

      <h1 className="game-over-title">Game Over!</h1>
      <p className="game-over-message">{text}</p>

      <div className="stats-container">
        <div className="stat correct-stat">
          <span className="stat-number">{correct}</span>
          <span className="stat-label">Correct</span>
        </div>

        <div className="stat percentage-stat">
          <span className="stat-number">{percentage}%</span>
          <span className="stat-label">Score</span>
        </div>

        <div className="stat wrong-stat">
          <span className="stat-number">{wrong}</span>
          <span className="stat-label">Wrong</span>
        </div>
      </div>

      <motion.button
        className="play-again-btn"
        onClick={onPlayAgain}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
      >
        Play Again
      </motion.button>
    </motion.div>
  );
}

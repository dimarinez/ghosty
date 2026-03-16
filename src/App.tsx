import { useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { SwipeCard } from './components/SwipeCard';
import { ResultModal } from './components/ResultModal';
import { GameOver } from './components/GameOver';
import { djs } from './data/djs';
import type { DJ } from './data/djs';
import './App.css';

function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

function App() {
  const [deck, setDeck] = useState<DJ[]>(() => shuffleArray(djs));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [showResult, setShowResult] = useState(false);
  const [lastResult, setLastResult] = useState<{ isCorrect: boolean; dj: DJ } | null>(null);
  const [gameStarted, setGameStarted] = useState(false);

  const currentDJ = deck[currentIndex];
  const nextDJ = deck[currentIndex + 1];
  const isGameOver = currentIndex >= deck.length;

  const handleSwipe = useCallback((guessedGhost: boolean) => {
    if (!currentDJ) return;

    const isCorrect = guessedGhost === currentDJ.isGhostProduced;

    if (isCorrect) {
      setCorrect((c) => c + 1);
    } else {
      setWrong((w) => w + 1);
    }

    setLastResult({ isCorrect, dj: currentDJ });
    setShowResult(true);
  }, [currentDJ]);

  const handleContinue = () => {
    setShowResult(false);
    setCurrentIndex((i) => i + 1);
  };

  const handlePlayAgain = () => {
    setDeck(shuffleArray(djs));
    setCurrentIndex(0);
    setCorrect(0);
    setWrong(0);
    setShowResult(false);
    setLastResult(null);
  };

  const handleStartGame = () => {
    setGameStarted(true);
  };

  const handleButtonSwipe = (isGhost: boolean) => {
    handleSwipe(isGhost);
  };

  if (!gameStarted) {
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
            👻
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
            Can you spot the ghost producers?
          </motion.p>

          <motion.div
            className="instructions"
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6 }}
          >
            <div className="instruction">
              <span className="instruction-icon">👈</span>
              <span>Swipe left if they produce their own music</span>
            </div>
            <div className="instruction">
              <span className="instruction-icon">👉</span>
              <span>Swipe right if they use ghost producers</span>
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
            Start Game
          </motion.button>
        </motion.div>
      </div>
    );
  }

  if (isGameOver) {
    return (
      <div className="app">
        <GameOver
          correct={correct}
          wrong={wrong}
          total={deck.length}
          onPlayAgain={handlePlayAgain}
        />
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <div className="header-logo">👻 GHOSTY</div>
        <div className="score-display">
          <span className="score correct-score">✓ {correct}</span>
          <span className="score wrong-score">✗ {wrong}</span>
        </div>
      </header>

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${((currentIndex) / deck.length) * 100}%` }}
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
              onSwipe={handleSwipe}
              isTop={true}
            />
          )}
        </AnimatePresence>
      </main>

      <div className="button-controls">
        <motion.button
          className="control-btn real-btn"
          onClick={() => handleButtonSwipe(false)}
          whileTap={{ scale: 0.9 }}
        >
          <span className="btn-icon">🎹</span>
          <span className="btn-text">Real</span>
        </motion.button>

        <motion.button
          className="control-btn ghost-btn"
          onClick={() => handleButtonSwipe(true)}
          whileTap={{ scale: 0.9 }}
        >
          <span className="btn-icon">👻</span>
          <span className="btn-text">Ghost</span>
        </motion.button>
      </div>

      <ResultModal
        show={showResult}
        isCorrect={lastResult?.isCorrect ?? false}
        dj={lastResult?.dj ?? null}
        onContinue={handleContinue}
      />
    </div>
  );
}

export default App;

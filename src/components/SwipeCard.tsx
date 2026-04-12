import { motion, useMotionValue, useTransform } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import type { DJ } from '../lib/types';

interface SwipeCardProps {
  dj: DJ;
  onSwipe: (isGhost: boolean) => void;
  isTop: boolean;
}

export function SwipeCard({ dj, onSwipe, isTop }: SwipeCardProps) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-25, 25]);
  const opacity = useTransform(x, [-200, -100, 0, 100, 200], [0.5, 1, 1, 1, 0.5]);

  const ghostIndicatorOpacity = useTransform(x, [0, 100], [0, 1]);
  const realIndicatorOpacity = useTransform(x, [-100, 0], [1, 0]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = 100;
    if (info.offset.x > threshold) {
      onSwipe(true); // Swiped right = Ghost Producer
    } else if (info.offset.x < -threshold) {
      onSwipe(false); // Swiped left = Real Producer
    }
  };

  if (!isTop) {
    return (
      <div className="swipe-card card-stack">
        <div className="card-image-container">
          <img src={dj.image} alt={dj.name} className="card-image" />
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className="swipe-card"
      style={{ x, rotate, opacity }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={handleDragEnd}
      whileTap={{ cursor: 'grabbing' }}
      initial={{ scale: 0.9, opacity: 0, y: 30 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      exit={{ scale: 0.8, opacity: 0, transition: { duration: 0.2 } }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
    >
      <motion.div
        className="swipe-indicator ghost-indicator"
        style={{ opacity: ghostIndicatorOpacity }}
      >
        GHOST
      </motion.div>
      <motion.div
        className="swipe-indicator real-indicator"
        style={{ opacity: realIndicatorOpacity }}
      >
        REAL
      </motion.div>

      <div className="card-image-container">
        <img src={dj.image} alt={dj.name} className="card-image" />
        <div className="card-gradient" />
      </div>

      <div className="card-info">
        <h2 className="card-name">{dj.name}</h2>
        <p className="card-genre">{dj.genre}</p>
      </div>

      <div className="swipe-hint">
        <span className="hint-left">← REAL</span>
        <span className="hint-right">GHOST →</span>
      </div>
    </motion.div>
  );
}

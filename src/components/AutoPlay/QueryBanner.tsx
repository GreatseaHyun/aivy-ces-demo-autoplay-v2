import { AnimatePresence, motion } from 'framer-motion';
import { QUESTIONS } from '../../data/questions';
import './querybanner.css';

/**
 * Fullscreen auto-play banner. The sidebar (and thus the question text) is
 * hidden in fullscreen mode, so during attract-mode playback this banner
 * shows viewers which query is currently being routed.
 */
export function QueryBanner({ index }: { index: number | null }) {
  const question = index !== null ? QUESTIONS[index] : null;
  return (
    <AnimatePresence mode="wait">
      {question && (
        <motion.div
          key={question.id}
          className="query-banner"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          <span className="query-banner__chip">
            <span className="query-banner__chip-dot" />
            AUTO DEMO
          </span>
          <span className="query-banner__qnum">Q{index! + 1}</span>
          <span className="query-banner__text">{question.text}</span>
          <span className={`query-banner__badge query-banner__badge--${question.complexity}`}>
            {question.complexity === 'simple' ? 'ON-DEVICE' : 'CLOUD'}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

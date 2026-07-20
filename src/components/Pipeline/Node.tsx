import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import type { NodeDef } from '../../types';
import type { NodeColor } from '../../hooks/useAnimationSequence';

interface Props {
  def: NodeDef;
  /** undefined = idle; otherwise the path color the node glows with */
  activeColor?: NodeColor;
}

const PATH = {
  amber: { color: 'var(--amber)', glow: 'rgba(231, 163, 62, 0.50)' },
  teal: { color: 'var(--teal)', glow: 'rgba(95, 168, 162, 0.50)' },
  // Dual border glows with a blend; border itself is a CSS gradient
  dual: { color: 'transparent', glow: 'rgba(163, 166, 112, 0.45)' },
} as const;

export function Node({ def, activeColor }: Props) {
  const isActive = activeColor !== undefined;
  const path = isActive ? PATH[activeColor] : null;
  // Ripple: re-fires on every activation
  const [rippleKey, setRippleKey] = useState(0);
  const wasActive = useRef(false);

  useEffect(() => {
    if (isActive && !wasActive.current) setRippleKey((k) => k + 1);
    wasActive.current = isActive;
  }, [isActive]);

  const rippleColor = activeColor === 'teal' ? 'var(--teal)' : 'var(--amber)';
  const indicatorColor = activeColor === 'teal' ? 'var(--teal)' : activeColor === 'dual' ? 'var(--teal)' : 'var(--amber)';

  return (
    <div className="node-wrap">
      <AnimatePresence>
        {isActive && (
          <motion.div
            key={rippleKey}
            className="node-ripple"
            style={{ borderColor: rippleColor }}
            initial={{ scale: 1, opacity: 0.6 }}
            animate={{ scale: 2.5, opacity: 0, transition: { duration: 0.6, ease: 'easeOut' } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
          />
        )}
      </AnimatePresence>

      <motion.div
        className={`node ${activeColor === 'dual' ? 'node--dual' : ''}`}
        data-node-id={def.id}
        initial={false}
        animate={
          isActive
            ? {
                borderColor: activeColor === 'dual' ? 'rgba(0,0,0,0)' : path!.color,
                boxShadow: `0 0 20px ${path!.glow}, 0 0 40px ${path!.glow}`,
                scale: 1.03,
                backgroundColor: 'var(--bg-node-active)',
                transition: { duration: 0.3, ease: 'easeOut' },
              }
            : {
                borderColor: 'var(--line)',
                boxShadow: '0 0 0px rgba(0,0,0,0)',
                scale: 1.0,
                backgroundColor: 'var(--bg-node)',
                transition: { duration: 0.8, ease: 'easeInOut' },
              }
        }
      >
        <div className="node__row">
          <span
            className={`node__indicator ${isActive ? 'node__indicator--active' : ''}`}
            style={isActive ? { background: indicatorColor, color: indicatorColor } : undefined}
          />
          <span className={`node__label ${isActive ? 'node__label--active' : ''}`}>{def.label}</span>
        </div>
        <div className={`node__sublabel ${isActive ? 'node__sublabel--active' : ''}`}>{def.sublabel}</div>
      </motion.div>
    </div>
  );
}

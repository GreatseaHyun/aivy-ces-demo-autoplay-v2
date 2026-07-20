import { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTIONS } from '../data/questions';
import { COOLDOWN_MS, DWELL_MS, IDLE_THRESHOLD_MS, TOGGLE_KEY } from '../data/autoplayConfig';
import { sequenceDuration } from './useAnimationSequence';

/**
 * Attract-mode auto-play orchestrator.
 *
 * State machine (fullscreen only):
 *
 *   [manual] --30s idle--> AUTO: SELECT -> (dwell) -> RUN -> (duration+cooldown) -> SELECT(next) ...
 *
 *  - Arms only while fullscreen; exiting fullscreen stops auto-play immediately.
 *  - Any user input (pointer, key, wheel, touch) while auto-playing stops it
 *    and re-arms the 30s idle timer. The currently running animation is left
 *    to finish naturally; only future auto-advances are cancelled.
 *  - TOGGLE_KEY ('a') manually starts/stops auto-play without waiting for idle.
 *  - Cycle order is Q1 -> Q7, looping. Each (re)start begins at Q1.
 *
 * The hook drives the app through two callbacks so that auto-play is
 * indistinguishable from manual use to the rest of the system:
 *   onSelect(i) — equivalent to clicking question card i
 *   onRun(i)    — equivalent to pressing SUBMIT QUERY
 */
export function useAutoPlay({
  isFullscreen,
  onSelect,
  onRun,
}: {
  isFullscreen: boolean;
  onSelect: (index: number) => void;
  onRun: (index: number) => void;
}) {
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoIndex, setAutoIndex] = useState<number | null>(null);

  const cycleTimersRef = useRef<number[]>([]);
  const idleTimerRef = useRef<number | null>(null);
  // Refs mirror state/props so the (stable) window listeners never go stale.
  const playingRef = useRef(false);
  const fullscreenRef = useRef(isFullscreen);
  fullscreenRef.current = isFullscreen;

  const clearCycleTimers = useCallback(() => {
    for (const t of cycleTimersRef.current) window.clearTimeout(t);
    cycleTimersRef.current = [];
  }, []);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearCycleTimers();
    playingRef.current = false;
    setIsAutoPlaying(false);
    setAutoIndex(null);
  }, [clearCycleTimers]);

  /** Schedule one SELECT -> RUN -> next-cycle round for question `i`. */
  const runCycle = useCallback(
    (i: number) => {
      setAutoIndex(i);
      onSelect(i); // highlight the card (visible if user exits fullscreen)
      cycleTimersRef.current.push(
        window.setTimeout(() => {
          onRun(i);
          const total = sequenceDuration(QUESTIONS[i]) + COOLDOWN_MS;
          cycleTimersRef.current.push(
            window.setTimeout(() => runCycle((i + 1) % QUESTIONS.length), total),
          );
        }, DWELL_MS),
      );
    },
    [onRun, onSelect],
  );

  const start = useCallback(() => {
    clearIdleTimer();
    clearCycleTimers();
    playingRef.current = true;
    setIsAutoPlaying(true);
    runCycle(0);
  }, [clearCycleTimers, clearIdleTimer, runCycle]);

  const startRef = useRef(start);
  startRef.current = start;
  const stopRef = useRef(stop);
  stopRef.current = stop;

  const armIdleTimer = useCallback(() => {
    clearIdleTimer();
    if (!fullscreenRef.current || playingRef.current) return;
    idleTimerRef.current = window.setTimeout(() => startRef.current(), IDLE_THRESHOLD_MS);
  }, [clearIdleTimer]);

  // Arm/disarm on fullscreen transitions; kill auto-play when leaving fullscreen.
  useEffect(() => {
    if (isFullscreen) {
      armIdleTimer();
    } else {
      stop();
      clearIdleTimer();
    }
  }, [isFullscreen, armIdleTimer, stop, clearIdleTimer]);

  // Global activity listeners (stable — installed once).
  useEffect(() => {
    const onActivity = () => {
      if (playingRef.current) {
        stopRef.current(); // visitor touched something → hand control back
      }
      armIdleTimer();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === TOGGLE_KEY) {
        // Manual toggle — not treated as generic activity.
        if (playingRef.current) {
          stopRef.current();
          armIdleTimer();
        } else if (fullscreenRef.current) {
          startRef.current();
        }
        return;
      }
      onActivity();
    };

    window.addEventListener('pointermove', onActivity);
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('wheel', onActivity);
    window.addEventListener('touchstart', onActivity);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointermove', onActivity);
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('wheel', onActivity);
      window.removeEventListener('touchstart', onActivity);
      window.removeEventListener('keydown', onKeyDown);
      clearCycleTimers();
      clearIdleTimer();
    };
  }, [armIdleTimer, clearCycleTimers, clearIdleTimer]);

  return { isAutoPlaying, autoIndex };
}

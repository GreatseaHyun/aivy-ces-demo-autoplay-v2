import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveConnection, ConsoleLine, Question } from '../types';
import { connectionId, hopColor, nodeLayer } from '../data/questions';

/**
 * Timing model (resolved against the ANIMATION_SPEC §2 table + DATA_SPEC §3,
 * which agree with each other; the §2 closed-form formula is off by one
 * step_delay and is not used):
 *
 *   t=0        reset complete, timeline starts
 *   t=100      node[0] activates, console line 1
 *   hop i:     hop_start(i)     = 600 + i*900   (connection i activates, particles spawn)
 *              node_activate(i) = 1000 + i*900  (target node of connection i activates)
 *   line 2 at t=600, line 3 at t=1100
 *   line 4 (PROC) at last_node_activate + 200
 *   line 5 (OK, typed) at last_node_activate + 700
 *
 * Node glow persists 2000ms after activation, then fades (Framer handles the
 * 800ms fade on removal). A connection deactivates when its target node does.
 */
const FIRST_NODE_AT = 100;
const FIRST_HOP_AT = 450;
const HOP_PERIOD = 600;
const PARTICLE_TRAVEL = 300;
const GLOW_HOLD = 2000;
const RESET_FADE = 200;
const RESET_PAUSE = 100;
const TYPE_SPEED = 13; // ms per character

/** Per-node glow color; 'dual' = amber-in / teal-out gradient border (DATA_SPEC §3) */
export type NodeColor = 'amber' | 'teal' | 'dual';

export interface SequenceState {
  activeNodes: Map<string, NodeColor>;
  activeConnections: ActiveConnection[];
  consoleLines: ConsoleLine[];
  isRunning: boolean;
}

function nowStamp(): string {
  const d = new Date();
  const p = (n: number, l = 2) => String(n).padStart(l, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
}

function truncate(text: string, max = 50): string {
  return text.length <= max ? text : `${text.slice(0, max)}...`;
}

/** Color a node glows with when activated as part of a route. */
function nodeColorInRoute(route: string[], index: number): NodeColor {
  const id = route[index];
  const next = route[index + 1];
  // Companion node handing off to Cloud → dual border (amber in, teal out)
  if (next && nodeLayer(id) === 2 && nodeLayer(next) === 3) return 'dual';
  if (index === 0) return 'amber'; // entry edge node
  return hopColor(route[index - 1], id);
}

/**
 * Total wall-clock duration of a sequence started via startSequence(), from
 * the moment of the call until the last visual settles. Used by auto-play to
 * schedule the next question without polling.
 *
 * Two tails can finish last, take the max of both:
 *  - last node's glow hold + 800ms Framer fade-out
 *  - OK console line's typing completion (+300ms margin, matches isRunning)
 */
export function sequenceDuration(question: Question): number {
  const t0 = RESET_FADE + RESET_PAUSE;
  const hops = question.route.length - 1;
  const lastNodeActivate = FIRST_HOP_AT + (hops - 1) * HOP_PERIOD + PARTICLE_TRAVEL;
  const glowTail = lastNodeActivate + GLOW_HOLD + 800;
  const typingTail = lastNodeActivate + 700 + question.consoleAnswer.length * TYPE_SPEED + 300;
  return t0 + Math.max(glowTail, typingTail);
}

export function useAnimationSequence() {
  const [activeNodes, setActiveNodes] = useState<Map<string, NodeColor>>(new Map());
  const [activeConnections, setActiveConnections] = useState<ActiveConnection[]>([]);
  const [consoleLines, setConsoleLines] = useState<ConsoleLine[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const timersRef = useRef<number[]>([]);
  const lineIdRef = useRef(0);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, delay: number) => {
    timersRef.current.push(window.setTimeout(fn, delay));
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const pushLine = useCallback((line: Omit<ConsoleLine, 'id' | 'timestamp'>) => {
    setConsoleLines((prev) => [
      ...prev,
      { ...line, id: ++lineIdRef.current, timestamp: nowStamp() },
    ]);
  }, []);

  const startSequence = useCallback(
    (question: Question) => {
      // ── Reset protocol (ANIMATION_SPEC §7) ─────────────────────────────
      clearTimers();
      setIsRunning(true);
      // 1. Immediate: fade-out begins (removing actives triggers exit animations)
      setActiveNodes(new Map());
      setActiveConnections([]);
      // 2. After fade: clear console
      schedule(() => setConsoleLines([]), RESET_FADE);
      // 3. Brief blank pause, then start the new timeline
      const t0 = RESET_FADE + RESET_PAUSE;

      const { route, complexity } = question;
      const hops = route.length - 1;
      const answerAccent: 'amber' | 'teal' = complexity === 'complex' ? 'teal' : 'amber';

      // ── Node activations ───────────────────────────────────────────────
      route.forEach((nodeId, i) => {
        const activateAt = i === 0 ? FIRST_NODE_AT : FIRST_HOP_AT + (i - 1) * HOP_PERIOD + PARTICLE_TRAVEL;
        const color = nodeColorInRoute(route, i);
        schedule(() => {
          setActiveNodes((prev) => new Map(prev).set(nodeId, color));
        }, t0 + activateAt);
        // Post-active: glow holds 2s, then Framer fades it out on removal
        schedule(() => {
          setActiveNodes((prev) => {
            const next = new Map(prev);
            next.delete(nodeId);
            return next;
          });
        }, t0 + activateAt + GLOW_HOLD);
      });

      // ── Connection activations ─────────────────────────────────────────
      for (let i = 0; i < hops; i++) {
        const id = connectionId(route[i], route[i + 1]);
        const color = hopColor(route[i], route[i + 1]);
        const startAt = FIRST_HOP_AT + i * HOP_PERIOD;
        schedule(() => {
          setActiveConnections((prev) => [
            ...prev.filter((c) => c.id !== id),
            { id, color, activatedAt: performance.now() },
          ]);
        }, t0 + startAt);
        // Deactivate together with the target node's post-active fade
        schedule(() => {
          setActiveConnections((prev) => prev.filter((c) => c.id !== id));
        }, t0 + startAt + PARTICLE_TRAVEL + GLOW_HOLD);
      }

      // ── Console lines (DATA_SPEC §5 template) ──────────────────────────
      schedule(() => pushLine({ level: 'INFO', text: `Query received: "${truncate(question.text)}"` }), t0 + FIRST_NODE_AT);
      schedule(() => pushLine({ level: 'INFO', text: `Router → SLM intent: ${question.intent}` }), t0 + FIRST_HOP_AT);
      schedule(() => pushLine({ level: 'INFO', text: `Route: ${route.join(' → ')}` }), t0 + FIRST_HOP_AT + 500);

      const lastNodeActivate = FIRST_HOP_AT + (hops - 1) * HOP_PERIOD + PARTICLE_TRAVEL;
      schedule(
        () =>
          pushLine({
            level: 'PROC',
            text: `Processing (${complexity === 'complex' ? 'cloud inference' : 'on-device'})`,
          }),
        t0 + lastNodeActivate + 200,
      );
      schedule(
        () =>
          pushLine({
            level: 'OK',
            text: question.consoleAnswer,
            typingDelay: TYPE_SPEED,
            accent: answerAccent,
          }),
        t0 + lastNodeActivate + 700,
      );

      // Sequence considered finished once typing completes (+ small margin)
      const typingDuration = question.consoleAnswer.length * TYPE_SPEED;
      schedule(() => setIsRunning(false), t0 + lastNodeActivate + 700 + typingDuration + 300);
    },
    [clearTimers, pushLine, schedule],
  );

  return { activeNodes, activeConnections, consoleLines, isRunning, startSequence };
}

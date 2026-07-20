import { useEffect, useRef } from 'react';
import type { ActiveConnection, ConnectionGeometry } from '../../types';
import { CONNECTIONS } from '../../data/questions';
import { computeGeometry, readNodeRects, tracePath } from './geometry';
import { ParticleEngine } from './ParticleEngine';

interface Props {
  /** The pipeline container whose [data-node-id] children define node positions */
  containerRef: React.RefObject<HTMLDivElement>;
  activeConnections: ActiveConnection[];
}

const COLORS = {
  idle: '#575043', // keep in sync with --line-circuit (canvas cannot read CSS vars)
  amber: '#f2b458',
  amberGlow: 'rgba(231, 163, 62, 0.70)',
  amberParticle: 'rgba(242, 180, 88, 1.0)',
  teal: '#74c4bd',
  tealGlow: 'rgba(95, 168, 162, 0.70)',
  tealParticle: 'rgba(116, 196, 189, 1.0)',
};

const DASH_SWEEP_MS = 300; // marching-ants runs for the particle travel time
const FADE_MS = 800; // line fade-out matches node post-active fade

interface FadingConnection {
  id: string;
  color: 'amber' | 'teal';
  deactivatedAt: number;
}

export function ConnectionCanvas({ containerRef, activeConnections }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const geometriesRef = useRef<Map<string, ConnectionGeometry>>(new Map());
  const engineRef = useRef<ParticleEngine>();
  const activeRef = useRef<ActiveConnection[]>([]);
  const fadingRef = useRef<FadingConnection[]>([]);
  const prevActiveIdsRef = useRef<Set<string>>(new Set());
  const reducedMotionRef = useRef(false);

  if (!engineRef.current) engineRef.current = new ParticleEngine();

  // ── Track active connections; spawn particles on newly activated ones ──
  useEffect(() => {
    const prevIds = prevActiveIdsRef.current;
    const nextIds = new Set(activeConnections.map((c) => c.id));

    for (const conn of activeConnections) {
      if (!prevIds.has(conn.id)) {
        const color = conn.color === 'teal' ? COLORS.tealParticle : COLORS.amberParticle;
        const glow = conn.color === 'teal' ? COLORS.tealGlow : COLORS.amberGlow;
        engineRef.current!.spawn(conn.id, color, glow, reducedMotionRef.current);
      }
    }
    // Newly deactivated → move to fading list
    for (const prev of activeRef.current) {
      if (!nextIds.has(prev.id)) {
        fadingRef.current.push({ id: prev.id, color: prev.color, deactivatedAt: performance.now() });
      }
    }

    activeRef.current = activeConnections;
    prevActiveIdsRef.current = nextIds;
  }, [activeConnections]);

  // ── Canvas lifecycle: sizing, geometry, single rAF render loop ─────────
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mql.matches;
    const onMql = (e: MediaQueryListEvent) => (reducedMotionRef.current = e.matches);
    mql.addEventListener('change', onMql);

    let width = 0;
    let height = 0;

    const recompute = () => {
      const rect = container.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      geometriesRef.current = computeGeometry(CONNECTIONS, readNodeRects(container));
      engineRef.current!.setGeometries(geometriesRef.current);
    };

    const ro = new ResizeObserver(recompute);
    ro.observe(container);
    // Fonts loading can shift layout after mount — recompute once settled
    document.fonts?.ready.then(recompute).catch(() => undefined);
    recompute();

    let raf = 0;
    const render = () => {
      const now = performance.now();
      ctx.clearRect(0, 0, width, height);

      const geometries = geometriesRef.current;
      const activeIds = new Set(activeRef.current.map((c) => c.id));

      // 1. Idle layer — all 11 connections, always drawn
      ctx.save();
      ctx.strokeStyle = COLORS.idle;
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      for (const geo of geometries.values()) {
        if (activeIds.has(geo.id)) continue; // active ones drawn on top layer
        tracePath(ctx, geo);
        ctx.stroke();
      }
      ctx.restore();

      // 2. Fading layer — recently deactivated lines, alpha decays over 800ms
      fadingRef.current = fadingRef.current.filter((f) => now - f.deactivatedAt < FADE_MS && !activeIds.has(f.id));
      for (const f of fadingRef.current) {
        const geo = geometries.get(f.id);
        if (!geo) continue;
        const alpha = 1 - (now - f.deactivatedAt) / FADE_MS;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = f.color === 'teal' ? COLORS.teal : COLORS.amber;
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = 8 * alpha;
        ctx.shadowColor = f.color === 'teal' ? COLORS.tealGlow : COLORS.amberGlow;
        tracePath(ctx, geo);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Active layer — glow + marching-ants dash for the first 400ms
      for (const conn of activeRef.current) {
        const geo = geometries.get(conn.id);
        if (!geo) continue;
        const elapsed = now - conn.activatedAt;
        const inDashPhase = !reducedMotionRef.current && elapsed < DASH_SWEEP_MS;
        ctx.save();
        ctx.strokeStyle = conn.color === 'teal' ? COLORS.teal : COLORS.amber;
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = 8;
        ctx.shadowColor = conn.color === 'teal' ? COLORS.tealGlow : COLORS.amberGlow;
        if (inDashPhase) {
          ctx.setLineDash([8, 12]);
          ctx.lineDashOffset = -(elapsed * 0.12); // decrements each frame → data-flow sweep
        } else {
          ctx.setLineDash([]);
        }
        tracePath(ctx, geo);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Particles
      engineRef.current!.update(now);
      engineRef.current!.render(ctx);

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      mql.removeEventListener('change', onMql);
      engineRef.current!.clear();
    };
  }, [containerRef]);

  return <canvas ref={canvasRef} className="connection-canvas" aria-hidden="true" />;
}

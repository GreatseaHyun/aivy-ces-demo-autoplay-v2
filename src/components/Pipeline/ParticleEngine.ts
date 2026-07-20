import type { ConnectionGeometry, Particle } from '../../types';
import { pointAtProgress } from './geometry';

const POOL_SIZE = 50;
const PARTICLES_PER_SPAWN = 5;
const SPAWN_STAGGER_MS = 60;
const TRAVEL_MS = 300;
const TRAIL_LENGTH = 8;
const PARTICLE_W = 12;
const PARTICLE_H = 3;

interface PooledParticle extends Particle {
  startTime: number; // performance.now() when this particle begins moving
}

/**
 * ANIMATION_SPEC §5 — data-packet particles.
 * Pre-allocated pool of plain objects (no per-animation allocation → no GC
 * pressure). Time-based progress so frame drops don't slow packets down.
 */
export class ParticleEngine {
  private pool: PooledParticle[];
  private geometries: Map<string, ConnectionGeometry> = new Map();

  constructor() {
    this.pool = Array.from({ length: POOL_SIZE }, () => ({
      x: 0,
      y: 0,
      progress: 0,
      speed: 1 / TRAVEL_MS,
      color: '',
      glowColor: '',
      width: PARTICLE_W,
      height: PARTICLE_H,
      opacity: 1,
      trail: [],
      active: false,
      connectionId: null,
      startTime: 0,
    }));
  }

  setGeometries(geometries: Map<string, ConnectionGeometry>): void {
    this.geometries = geometries;
  }

  spawn(connectionId: string, color: string, glowColor: string, instant = false): void {
    const now = performance.now();
    let spawned = 0;
    for (const p of this.pool) {
      if (spawned >= PARTICLES_PER_SPAWN) break;
      if (p.active) continue;
      p.active = true;
      p.connectionId = connectionId;
      p.color = color;
      p.glowColor = glowColor;
      p.progress = instant ? 1 : 0;
      p.opacity = 1;
      p.trail.length = 0;
      p.startTime = now + spawned * SPAWN_STAGGER_MS;
      spawned++;
    }
  }

  clear(): void {
    for (const p of this.pool) {
      p.active = false;
      p.connectionId = null;
      p.trail.length = 0;
    }
  }

  /** Advance all active particles. Returns true if any particle is alive. */
  update(now: number): boolean {
    let anyAlive = false;
    for (const p of this.pool) {
      if (!p.active) continue;
      if (now < p.startTime) {
        anyAlive = true;
        continue; // waiting for its stagger slot
      }
      const geo = p.connectionId ? this.geometries.get(p.connectionId) : undefined;
      if (!geo) {
        p.active = false;
        continue;
      }
      p.progress = Math.min((now - p.startTime) / TRAVEL_MS, 1);
      const pos = pointAtProgress(geo, p.progress);
      p.x = pos.x;
      p.y = pos.y;
      p.trail.push({ x: pos.x, y: pos.y });
      if (p.trail.length > TRAIL_LENGTH) p.trail.shift();

      if (p.progress >= 1) {
        p.active = false; // removed cleanly after reaching the target
        p.trail.length = 0;
      } else {
        anyAlive = true;
      }
    }
    return anyAlive;
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      const now = performance.now();
      if (now < p.startTime) continue;
      const geo = p.connectionId ? this.geometries.get(p.connectionId) : undefined;
      if (!geo) continue;

      const head = pointAtProgress(geo, p.progress);

      ctx.save();
      ctx.shadowBlur = 6;
      ctx.shadowColor = p.glowColor;
      ctx.fillStyle = p.color;

      // Trail: older points smaller and more transparent
      const n = p.trail.length;
      for (let i = 0; i < n; i++) {
        const t = p.trail[i];
        const frac = (i + 1) / n; // 0..1, newest = 1
        ctx.globalAlpha = frac * p.opacity * 0.5;
        const w = p.width * (0.4 + 0.4 * frac);
        const h = p.height * (0.5 + 0.3 * frac);
        ctx.fillRect(t.x - w / 2, t.y - h / 2, w, h);
      }

      // Head: rotated to align with path direction
      ctx.globalAlpha = p.opacity;
      ctx.translate(head.x, head.y);
      ctx.rotate(head.angle);
      ctx.fillRect(-p.width / 2, -p.height / 2, p.width, p.height);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

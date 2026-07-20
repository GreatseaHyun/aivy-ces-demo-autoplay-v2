import type { ConnectionDef, ConnectionGeometry, Point } from '../../types';

interface NodeRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  centerY: number;
}

/**
 * ANIMATION_SPEC §4 — Line Routing (Orthogonal / Circuit Board).
 * Cross-column: exit source right-center → horizontal to the midpoint between
 * columns → vertical → horizontal → enter target left-center.
 *
 * Same-column connections (comp-router→comp-rag/vlm, cloud-search→cloud-llm,
 * cloud-llm→cloud-summary) are not covered by the spec's left-to-right
 * routing. Resolution: exit source right-center, stub out a fixed distance,
 * travel vertically, and re-enter the target's RIGHT edge — a right-side
 * loop that keeps the circuit-trace look without crossing node bodies.
 */
const SAME_COLUMN_STUB = 28; // px beyond the node's right edge
const OBSTACLE_MARGIN = 12; // clearance around node boxes for the vertical run
const OBSTACLE_SHIFT = 24; // how far right of a blocking box to re-route

/**
 * The hub layout (layer 2 sub-columns) means some cross-column verticals —
 * e.g. router→cloud-search (Q6) — would slice through the VLM/RAG boxes at
 * the naive midpoint. Shift the vertical run right of any box it intersects.
 */
function avoidObstacles(
  midX: number,
  s: NodeRect,
  t: NodeRect,
  conn: ConnectionDef,
  rects: Map<string, NodeRect>,
): number {
  const yMin = Math.min(s.centerY, t.centerY);
  const yMax = Math.max(s.centerY, t.centerY);
  for (let pass = 0; pass < 3; pass++) {
    let shifted = false;
    for (const [id, r] of rects) {
      if (id === conn.source || id === conn.target) continue;
      const hitsX = midX > r.left - OBSTACLE_MARGIN && midX < r.right + OBSTACLE_MARGIN;
      const hitsY = yMax > r.top - OBSTACLE_MARGIN && yMin < r.bottom + OBSTACLE_MARGIN;
      if (hitsX && hitsY && r.right + OBSTACLE_SHIFT < t.left) {
        midX = r.right + OBSTACLE_SHIFT;
        shifted = true;
      }
    }
    if (!shifted) break;
  }
  return midX;
}

export function computeGeometry(
  connections: ConnectionDef[],
  rects: Map<string, NodeRect>,
): Map<string, ConnectionGeometry> {
  const out = new Map<string, ConnectionGeometry>();

  for (const conn of connections) {
    const s = rects.get(conn.source);
    const t = rects.get(conn.target);
    if (!s || !t) continue;

    let points: Point[];
    const sameColumn = Math.abs(s.left - t.left) < 4;

    if (sameColumn) {
      const stubX = Math.max(s.right, t.right) + SAME_COLUMN_STUB;
      points = [
        { x: s.right, y: s.centerY },
        { x: stubX, y: s.centerY },
        { x: stubX, y: t.centerY },
        { x: t.right, y: t.centerY },
      ];
    } else {
      const midX = avoidObstacles((s.right + t.left) / 2, s, t, conn, rects);
      points =
        Math.abs(s.centerY - t.centerY) < 0.5
          ? [
              { x: s.right, y: s.centerY },
              { x: t.left, y: t.centerY },
            ]
          : [
              { x: s.right, y: s.centerY },
              { x: midX, y: s.centerY },
              { x: midX, y: t.centerY },
              { x: t.left, y: t.centerY },
            ];
    }

    const segmentLengths: number[] = [];
    let totalLength = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const len = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      segmentLengths.push(len);
      totalLength += len;
    }

    out.set(conn.id, { id: conn.id, points, totalLength, segmentLengths });
  }

  return out;
}

/** Position + direction angle along the polyline at progress ∈ [0, 1]. */
export function pointAtProgress(
  geo: ConnectionGeometry,
  progress: number,
): { x: number; y: number; angle: number } {
  const target = Math.min(Math.max(progress, 0), 1) * geo.totalLength;
  let acc = 0;
  for (let i = 0; i < geo.segmentLengths.length; i++) {
    const len = geo.segmentLengths[i];
    if (acc + len >= target || i === geo.segmentLengths.length - 1) {
      const a = geo.points[i];
      const b = geo.points[i + 1];
      const f = len === 0 ? 0 : (target - acc) / len;
      return {
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    acc += len;
  }
  const last = geo.points[geo.points.length - 1];
  return { x: last.x, y: last.y, angle: 0 };
}

/** Trace the path onto a canvas context with 4px rounded corners (arcTo). */
export function tracePath(ctx: CanvasRenderingContext2D, geo: ConnectionGeometry, radius = 4): void {
  const pts = geo.points;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length - 1; i++) {
    ctx.arcTo(pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, radius);
  }
  ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
}

export function readNodeRects(container: HTMLElement): Map<string, NodeRect> {
  const containerRect = container.getBoundingClientRect();
  const rects = new Map<string, NodeRect>();
  container.querySelectorAll<HTMLElement>('[data-node-id]').forEach((el) => {
    const r = el.getBoundingClientRect();
    rects.set(el.dataset.nodeId as string, {
      left: r.left - containerRect.left,
      right: r.right - containerRect.left,
      top: r.top - containerRect.top,
      bottom: r.bottom - containerRect.top,
      centerY: r.top - containerRect.top + r.height / 2,
    });
  });
  return rects;
}

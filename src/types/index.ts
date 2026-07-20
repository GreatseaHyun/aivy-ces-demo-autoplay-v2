export type Complexity = 'simple' | 'complex';

export interface Question {
  id: string;
  text: string;
  intent: string;
  complexity: Complexity;
  route: string[];
  consoleAnswer: string;
}

export type ConsoleLevel = 'INFO' | 'OK' | 'WARN' | 'PROC';

export interface ConsoleLine {
  id: number;
  timestamp: string; // "HH:MM:SS.mmm"
  level: ConsoleLevel;
  text: string;
  typingDelay?: number; // ms per character (final answer line only)
  /** Answer color follows the final processing layer (amber = on-device, teal = cloud) */
  accent?: 'amber' | 'teal';
}

export type TelemetryType = 'gauge' | 'chart' | 'numeric' | 'log';

export interface TelemetryConfig {
  label: string;
  unit: string;
  min: number;
  max: number;
  precision: number;
  updateIntervalMs: number;
  type: TelemetryType;
}

export interface Particle {
  x: number;
  y: number;
  progress: number; // 0.0 → 1.0 along the connection path
  speed: number; // progress increment per frame
  color: string; // amber-particle or teal-particle
  width: number; // 12px
  height: number; // 3px
  opacity: number;
  trail: { x: number; y: number }[]; // last 8 positions
  /** pooling / runtime fields */
  active: boolean;
  connectionId: string | null;
  glowColor: string;
}

export interface NodeDef {
  id: string;
  label: string;
  sublabel: string;
  layer: 1 | 2 | 3;
}

export interface ConnectionDef {
  id: string; // "source→target"
  source: string;
  target: string;
}

export interface Point {
  x: number;
  y: number;
}

/** Precomputed connection geometry: polyline waypoints + cumulative lengths */
export interface ConnectionGeometry {
  id: string;
  points: Point[]; // orthogonal waypoints (corners), source exit → target entry
  totalLength: number;
  segmentLengths: number[];
}

export interface ActiveConnection {
  id: string;
  color: 'amber' | 'teal';
  activatedAt: number; // performance.now() timestamp — drives 400ms dash sweep
}

import type { TelemetryConfig } from '../types';

/** DATA_SPEC §6 — Telemetry Widgets */
export const TELEMETRY: TelemetryConfig[] = [
  { label: 'Line Temperature', unit: '°C', min: 62, max: 74, precision: 1, updateIntervalMs: 2000, type: 'gauge' },
  { label: 'Motor RPM', unit: 'rpm', min: 1420, max: 1580, precision: 0, updateIntervalMs: 1500, type: 'gauge' },
  { label: 'Vibration', unit: 'mm/s', min: 0.8, max: 3.2, precision: 2, updateIntervalMs: 1000, type: 'chart' },
  { label: 'System Load', unit: '%', min: 18, max: 58, precision: 0, updateIntervalMs: 2000, type: 'chart' },
  { label: 'Net Latency', unit: 'ms', min: 12, max: 48, precision: 0, updateIntervalMs: 2500, type: 'numeric' },
  { label: 'NPU Utilization', unit: '%', min: 22, max: 78, precision: 0, updateIntervalMs: 1500, type: 'gauge' },
  { label: 'Inference', unit: 'tok/s', min: 16, max: 26, precision: 1, updateIntervalMs: 1800, type: 'numeric' },
];

/** Compact device-status row (aivy echo link) — rendered separately from TELEMETRY. */
export const DEVICE_STATS: TelemetryConfig[] = [
  { label: 'Echo Battery', unit: '%', min: 84, max: 88, precision: 0, updateIntervalMs: 5000, type: 'numeric' },
  { label: 'BLE RSSI', unit: 'dBm', min: -62, max: -48, precision: 0, updateIntervalMs: 3000, type: 'numeric' },
];

/** Random-walk step: newValue = clamp(prev + (rand - 0.5) * stepSize, min, max), stepSize = range * 0.08 */
export function randomWalkStep(prev: number, cfg: TelemetryConfig): number {
  const stepSize = (cfg.max - cfg.min) * 0.08;
  const next = prev + (Math.random() - 0.5) * stepSize;
  return Math.min(cfg.max, Math.max(cfg.min, next));
}

export function initialValue(cfg: TelemetryConfig): number {
  return cfg.min + (cfg.max - cfg.min) * (0.4 + Math.random() * 0.2);
}

export function formatValue(value: number, cfg: TelemetryConfig): string {
  return value.toFixed(cfg.precision);
}

/* ===== Event log templates (~20, randomized values) ===== */

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.round(rand(min, max));
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

const EVENT_TEMPLATES: (() => string)[] = [
  () => `Sensor S-${randInt(1, 24)} read: ${rand(62, 74).toFixed(1)}°C`,
  () => `Conveyor ${pick(['A', 'B', 'C'])} speed: ${rand(0.8, 1.6).toFixed(1)} m/s — nominal`,
  () => `Shift handover checklist: ${randInt(10, 18)}/18 complete`,
  () => `Motor M-${String(randInt(1, 12)).padStart(2, '0')} current: ${rand(10, 14).toFixed(1)}A`,
  () => `Pressure valve PV-${randInt(1, 9)}: ${randInt(205, 215)} bar — OK`,
  () => `Worker proximity: Zone ${pick(['A', 'B', 'C', 'D'])} clear`,
  () => `Press Unit ${randInt(1, 4)} cycle count: ${randInt(1100, 1400)}`,
  () => `Hydraulic reservoir level: ${randInt(72, 96)}%`,
  () => `Vibration probe VB-${randInt(1, 8)}: ${rand(0.8, 3.0).toFixed(2)} mm/s`,
  () => `Ambient humidity: ${randInt(38, 55)}% RH`,
  () => `Edge node aivy-echo-${String(randInt(1, 16)).padStart(2, '0')}: heartbeat OK`,
  () => `Compressor C-${randInt(1, 3)} duty cycle: ${randInt(40, 70)}%`,
  () => `Battery pack BP-${randInt(1, 6)}: ${randInt(64, 98)}% — charging`,
  () => `Line ${randInt(1, 5)} throughput: ${randInt(180, 240)} u/h`,
  () => `Coolant flow rate: ${rand(11, 15).toFixed(1)} L/min`,
  () => `Safety curtain SC-${randInt(1, 4)}: armed`,
  () => `Torque wrench TW-${randInt(1, 9)} sync: ${randInt(12, 48)}ms`,
  () => `Quality gate QG-2: pass rate ${rand(97.2, 99.8).toFixed(1)}%`,
  () => `Spindle temp SP-${randInt(1, 6)}: ${rand(48, 62).toFixed(1)}°C`,
  () => `WiFi P2P link: RSSI −${randInt(42, 61)} dBm — stable`,
  () => `Forklift F-${randInt(1, 3)} position: Bay ${pick(['1', '2', '3', '4'])}`,
];

export function randomFactoryEvent(): string {
  return pick(EVENT_TEMPLATES)();
}

/** Interval for the next event log entry: 3–5 seconds */
export function nextEventDelay(): number {
  return 3000 + Math.random() * 2000;
}

export function eventTimestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

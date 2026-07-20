import { useEffect, useRef, useState } from 'react';
import type { TelemetryConfig } from '../../types';
import {
  DEVICE_STATS,
  TELEMETRY,
  eventTimestamp,
  formatValue,
  initialValue,
  nextEventDelay,
  randomFactoryEvent,
  randomWalkStep,
} from '../../data/telemetry';
import './telemetry.css';

/** Random-walk value on a timer; cleans up on unmount. */
function useTelemetryValue(cfg: TelemetryConfig): number {
  const [value, setValue] = useState(() => initialValue(cfg));
  useEffect(() => {
    const id = window.setInterval(() => setValue((v) => randomWalkStep(v, cfg)), cfg.updateIntervalMs);
    return () => window.clearInterval(id);
  }, [cfg]);
  return value;
}

/* ── Circular gauge (SVG arc, 270° sweep) ── */
function GaugeWidget({ cfg }: { cfg: TelemetryConfig }) {
  const value = useTelemetryValue(cfg);
  const frac = (value - cfg.min) / (cfg.max - cfg.min);

  const r = 34;
  const cx = 44;
  const cy = 44;
  const circumference = 2 * Math.PI * r;
  const sweep = 0.75; // 270°
  const trackLen = circumference * sweep;
  const fillLen = trackLen * frac;

  return (
    <div className="telemetry__widget">
      <div className="telemetry__label">{cfg.label}</div>
      <div className="gauge">
        <svg width="88" height="76" viewBox="0 0 88 76">
          <g transform={`rotate(135 ${cx} ${cy})`}>
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="var(--line)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${trackLen} ${circumference}`}
            />
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="var(--amber)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${fillLen} ${circumference}`}
              style={{ transition: `stroke-dasharray ${cfg.updateIntervalMs * 0.6}ms ease` }}
            />
          </g>
        </svg>
        <div className="gauge__value">
          {formatValue(value, cfg)}
          <span className="gauge__unit">{cfg.unit}</span>
        </div>
      </div>
    </div>
  );
}

/* ── Sparkline mini chart, last 20 points shifting in from the right ── */
function MiniChart({ cfg }: { cfg: TelemetryConfig }) {
  const value = useTelemetryValue(cfg);
  const [points, setPoints] = useState<number[]>(() => [value]);

  useEffect(() => {
    setPoints((prev) => [...prev, value].slice(-20));
  }, [value]);

  const w = 200;
  const h = 42;
  const n = Math.max(points.length, 2);
  const path = points
    .map((v, i) => {
      const x = (i / (n - 1)) * w;
      const y = h - ((v - cfg.min) / (cfg.max - cfg.min)) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="telemetry__widget">
      <div className="telemetry__label">
        {cfg.label}
        <span className="telemetry__inline-value">
          {formatValue(value, cfg)} {cfg.unit}
        </span>
      </div>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="minichart">
        <polyline points={path} fill="none" stroke="var(--teal)" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

/* ── Numeric readout ── */
function NumericWidget({ cfg }: { cfg: TelemetryConfig }) {
  const value = useTelemetryValue(cfg);
  return (
    <div className="telemetry__widget">
      <div className="telemetry__label">{cfg.label}</div>
      <div className="telemetry__numeric">
        {formatValue(value, cfg)}
        <span className="telemetry__numeric-unit">{cfg.unit}</span>
      </div>
    </div>
  );
}

/* ── Scrolling event log, new entries every 3–5s ── */
function LogScroller() {
  const [events, setEvents] = useState<{ id: number; ts: string; text: string }[]>([]);
  const idRef = useRef(0);

  useEffect(() => {
    let timer: number;
    const append = () => {
      setEvents((prev) =>
        [...prev, { id: ++idRef.current, ts: eventTimestamp(), text: randomFactoryEvent() }].slice(-12),
      );
      timer = window.setTimeout(append, nextEventDelay());
    };
    append();
    return () => window.clearTimeout(timer);
  }, []);

  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [events]);

  return (
    <div className="telemetry__widget telemetry__widget--log">
      <div className="telemetry__label">Event Log</div>
      <div className="telemetry__log" ref={bodyRef}>
        {events.map((e) => (
          <div key={e.id} className="telemetry__log-entry">
            <span className="telemetry__log-ts">[{e.ts}]</span> {e.text}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Static on-device model card ── */
function ModelCard() {
  return (
    <div className="telemetry__widget model-card">
      <div className="telemetry__label">On-Device AI</div>
      <div className="model-card__name">Edge SLM & Memory Engine</div>
      <div className="model-card__sub">GPU/NPU accelerated inference</div>
      <div className="model-card__sub">Hybrid RAG · On-device embedding</div>
    </div>
  );
}

/* ── Compact device link row (battery / BLE) ── */
function DeviceRow() {
  const battery = useTelemetryValue(DEVICE_STATS[0]);
  const rssi = useTelemetryValue(DEVICE_STATS[1]);
  return (
    <div className="telemetry__widget device-row">
      <span className="device-row__chip">
        <span className="device-row__dot" />
        aivy echo
      </span>
      <span className="device-row__stat">
        BAT {formatValue(battery, DEVICE_STATS[0])}
        <span className="device-row__unit">%</span>
      </span>
      <span className="device-row__stat">
        BLE {formatValue(rssi, DEVICE_STATS[1])}
        <span className="device-row__unit">dBm</span>
      </span>
    </div>
  );
}

export function TelemetryPanel() {
  const small = TELEMETRY.filter((c) => c.type === 'gauge' || c.type === 'numeric');
  const charts = TELEMETRY.filter((c) => c.type === 'chart');
  return (
    <aside className="telemetry">
      <ModelCard />
      <div className="telemetry__grid">
        {small.map((cfg) =>
          cfg.type === 'gauge' ? <GaugeWidget key={cfg.label} cfg={cfg} /> : <NumericWidget key={cfg.label} cfg={cfg} />,
        )}
      </div>
      {charts.map((cfg) => (
        <MiniChart key={cfg.label} cfg={cfg} />
      ))}
      <DeviceRow />
      <LogScroller />
    </aside>
  );
}

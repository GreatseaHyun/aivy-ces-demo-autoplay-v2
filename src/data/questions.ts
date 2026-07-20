import type { Question, NodeDef, ConnectionDef } from '../types';

/** DATA_SPEC §2 — Question Registry (7 questions, verbatim) */
export const QUESTIONS: Question[] = [
  {
    id: 'q1',
    text: "What's the current temperature on Line 3?",
    intent: 'SENSOR_QUERY',
    complexity: 'simple',
    route: ['edge-imu', 'comp-router', 'comp-rag'],
    consoleAnswer:
      'LINE 3 TEMP: 68.2°C — within nominal range (60–75°C). No action required. Last calibration: 2027-01-04 08:00 UTC.',
  },
  {
    id: 'q2',
    text: 'Why did Conveyor B stop without triggering an alarm?',
    intent: 'ROOT_CAUSE_ANALYSIS',
    complexity: 'complex',
    route: ['edge-audio', 'comp-router', 'comp-rag', 'cloud-llm'],
    consoleAnswer:
      'Cross-referencing motor current logs and vibration history for Conveyor B:\n• Intermittent torque spike detected at 14:02:17 (482 N·m, threshold: 500 N·m)\n• Silent safety interlock tripped before alarm threshold was reached\n• Root cause: belt tension drift over 72h operating cycle\nRecommendation: Inspect belt tension on Conveyor B. Reset interlock per SOP-221.',
  },
  {
    id: 'q3',
    text: 'Predict maintenance needs for Press Unit 2 this week.',
    intent: 'PREDICTIVE_MAINTENANCE',
    complexity: 'complex',
    route: ['edge-imu', 'comp-router', 'comp-rag', 'cloud-llm', 'cloud-summary'],
    consoleAnswer:
      'PRESS UNIT 2 — 7-day maintenance forecast:\n• Bearing vibration trend: +12% over 7 days (threshold: +20%)\n• Projected failure window: 4–6 operating days at current load\n• Hydraulic pressure stable (210 bar, nominal)\nAction: Schedule bearing inspection within 3 operating days. Estimated downtime: 2.5h. Parts on hand: confirmed.',
  },
  {
    id: 'q4',
    text: "Show today's shift safety checklist status.",
    intent: 'STATUS_QUERY',
    complexity: 'simple',
    route: ['edge-audio', 'comp-router', 'comp-rag'],
    consoleAnswer:
      'SHIFT SAFETY CHECKLIST — 2027-01-07 (Day Shift A)\nCompleted: 18/18 items ✓\nLast signed off by: Park J.W. at 07:58 KST\nNo outstanding flags. Next review: 20:00 KST (Night Shift B).',
  },
  {
    id: 'q5',
    text: 'Scan the equipment tag and check its service history.',
    intent: 'VISUAL_LOOKUP',
    complexity: 'complex',
    route: ['edge-camera', 'comp-router', 'comp-vlm', 'cloud-search', 'cloud-llm'],
    consoleAnswer:
      'TAG RECOGNIZED: EQ-4417 (Hydraulic Press Unit 4)\nService history (last 90 days):\n• 2026-12-18: Scheduled PM — seals replaced\n• 2026-11-30: Unplanned — pressure valve recalibrated\n• 2026-11-02: Scheduled PM — full inspection passed\nNext scheduled PM: 2027-01-15. Status: OPERATIONAL.',
  },
  {
    id: 'q6',
    text: 'Compare output quality across all three shifts this week.',
    intent: 'ANALYTICS_QUERY',
    complexity: 'complex',
    route: ['edge-audio', 'comp-router', 'cloud-search', 'cloud-llm', 'cloud-summary'],
    consoleAnswer:
      'WEEKLY SHIFT COMPARISON (W01 2027):\n             Shift A    Shift B    Shift C\nOutput:      1,247 u    1,189 u    1,302 u\nDefect Rate: 1.2%       1.8%       0.9%\nDowntime:    12 min     34 min     8 min\n\nNote: Shift B downtime elevated due to Conveyor B incident (see incident #INC-0042). Shift C outperforming on all metrics.',
  },
  {
    id: 'q7',
    text: 'Read the warning label on this container.',
    intent: 'OCR_READ',
    complexity: 'simple',
    route: ['edge-camera', 'comp-router', 'comp-vlm'],
    consoleAnswer:
      'LABEL DETECTED — Chemical Container #HC-2291\nContents: Isopropyl Alcohol (IPA), 99%\nHazard Class: Flammable Liquid, Category 2\nGHS Pictograms: Flame, Exclamation Mark\nHandling: Use in ventilated area. Avoid ignition sources. Wear nitrile gloves.\nSDS Reference: SDS-IPA-2291-R4',
  },
];

/** DESIGN_SPEC §5 — Node Registry */
export const NODES: NodeDef[] = [
  { id: 'edge-audio', label: 'AUDIO', sublabel: 'Mic Array · PCM 16kHz', layer: 1 },
  { id: 'edge-camera', label: 'CAMERA', sublabel: 'On-demand · JPEG', layer: 1 },
  { id: 'edge-imu', label: 'IMU / SENSORS', sublabel: 'Accel · Gyro · Temp', layer: 1 },
  { id: 'comp-router', label: 'ROUTER', sublabel: 'SLM · Intent Classify', layer: 2 },
  { id: 'comp-vlm', label: 'VLM', sublabel: 'Vision · OCR', layer: 2 },
  { id: 'comp-rag', label: 'RAG / MEMORY', sublabel: 'Hybrid Search · FTS5', layer: 2 },
  { id: 'cloud-llm', label: 'LLM', sublabel: 'Deep Reasoning', layer: 3 },
  { id: 'cloud-search', label: 'SEARCH', sublabel: 'Web · Knowledge Base', layer: 3 },
  { id: 'cloud-summary', label: 'SUMMARIZATION', sublabel: 'Report Generation', layer: 3 },
];

export const LAYERS = [
  { layer: 1 as const, number: 'LAYER 01', name: 'EDGE DEVICES', widthPercent: 26 },
  { layer: 2 as const, number: 'LAYER 02', name: 'COMPANION DEVICE', widthPercent: 42 },
  { layer: 3 as const, number: 'LAYER 03', name: 'SERVER & LLM', widthPercent: 32 },
];

export const connectionId = (source: string, target: string): string => `${source}→${target}`;

/**
 * DATA_SPEC §4 — Derived Connection Set (11 connections; authoritative over
 * the DESIGN_SPEC §7 registry, which omits comp-vlm→cloud-search used by Q5).
 * comp-vlm→cloud-llm is unused by any current question but explicitly retained.
 */
export const CONNECTIONS: ConnectionDef[] = [
  { source: 'edge-imu', target: 'comp-router' },
  { source: 'edge-audio', target: 'comp-router' },
  { source: 'edge-camera', target: 'comp-router' },
  { source: 'comp-router', target: 'comp-rag' },
  { source: 'comp-router', target: 'comp-vlm' },
  { source: 'comp-router', target: 'cloud-search' },
  { source: 'comp-rag', target: 'cloud-llm' },
  { source: 'comp-vlm', target: 'cloud-search' },
  { source: 'comp-vlm', target: 'cloud-llm' },
  { source: 'cloud-search', target: 'cloud-llm' },
  { source: 'cloud-llm', target: 'cloud-summary' },
].map((c) => ({ ...c, id: connectionId(c.source, c.target) }));

const NODE_LAYER = new Map(NODES.map((n) => [n.id, n.layer]));

/**
 * DATA_SPEC §3 — Color Transitions at Layer Boundaries.
 * A hop is teal iff its target is in the Cloud layer; otherwise amber.
 */
export function hopColor(_source: string, target: string): 'amber' | 'teal' {
  return NODE_LAYER.get(target) === 3 ? 'teal' : 'amber';
}

export function nodeLayer(nodeId: string): 1 | 2 | 3 {
  return NODE_LAYER.get(nodeId) ?? 1;
}

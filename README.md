# AIVY CES 2027 — Factory OS Demo

Browser-based demo visualizing the AIVY three-layer AI architecture (Edge Devices → Companion Device → Cloud) for CES 2027 exhibition filming. All data flow is scripted/deterministic; no real inference, sensors, or network calls.

## Run

```bash
npm install
npm run dev          # development, localhost:5173

npm run build        # production build → dist/
npx serve dist       # or: python3 -m http.server 8000 --directory dist
```

A pre-built `dist/` is included — for filming, serve it directly with any static file server. Fully offline once loaded (fonts self-hosted in `public/fonts/`, zero external requests).

## Controls

| Input | Action |
|---|---|
| Click a question card → **SUBMIT QUERY** | Runs the routing animation. Re-submitting mid-animation resets cleanly. |
| **F** | Toggle fullscreen mode (sidebar hidden, telemetry panel shown). CSS-level toggle only — combine with the browser's own F11 for filming. |

Target resolution: 1920×1080. A warning overlay appears below 1200px width.

## Spec Resolutions

The six spec documents contained three cross-document conflicts and one gap. Resolutions applied:

1. **Timeline formula vs. table (ANIMATION_SPEC §2).** The closed-form formula `hop_start(i) = 100 + i*900` contradicts the event table and DATA_SPEC's `step_delay = 500ms` by one step_delay. The **table** was implemented: `hop_start(i) = 600 + i*900`, `node_activate(i) = 1000 + i*900`. (See `src/hooks/useAnimationSequence.ts`.)
2. **Connection registry (DESIGN_SPEC §7 vs. DATA_SPEC §4).** DESIGN_SPEC omits `comp-vlm → cloud-search`, which Q5 actually uses. The DATA_SPEC derived set of **11 connections** (route-derived, incl. the intentionally retained unused `comp-vlm → cloud-llm`) was implemented.
3. **Post-active fade (DESIGN_SPEC "1s" vs. ANIMATION_SPEC "800ms").** ANIMATION_SPEC's **800ms** was used.
4. **Same-column routing (spec gap).** The orthogonal routing algorithm assumes left-to-right cross-column paths, but four connections are intra-column (`comp-router→comp-rag/vlm`, `cloud-search→cloud-llm`, `cloud-llm→cloud-summary`). These are routed as a right-side loop: exit source right edge → 28px stub → vertical → re-enter target **right** edge. (See `src/components/Pipeline/geometry.ts`.)

Additionally: on reset, previous nodes fade via the standard 800ms idle transition rather than the spec's 200ms fast fade — the new sequence's first activation occurs 400ms after reset, producing a soft crossfade with no positional artifacts. Adjust `RESET_FADE` in `useAnimationSequence.ts` if a harder cut is preferred on camera.

## Verification (headless Chromium, 1920×1080, production build)

- 9 nodes, 7 question cards, 11 idle connections render correctly; submit disabled until selection.
- Q3 (5-node route) and Q1 (3-node route) run end-to-end; console shows the 5-line log sequence with typed answer; re-run clears prior state.
- Fullscreen toggle: sidebar hides, telemetry panel (2 gauges, 2 sparklines, latency readout, event log) appears; toggles back.
- **50 consecutive submissions** (rotating all 7 questions, 2/3 interrupted mid-animation): heap +2.6MB total, no runaway growth, zero console errors.
- Frame intervals during animation: p50 = p95 = 16.7ms (**locked 60fps**).
- Zero external network requests at runtime.

## Architecture Notes

- Single `requestAnimationFrame` loop in `ConnectionCanvas` renders idle lines, fading lines, active lines (marching-ants dash for 400ms, then solid), and the particle layer.
- Node positions are read from the DOM (`[data-node-id]` + `getBoundingClientRect`) via `ResizeObserver`; geometry is recomputed on resize and after `document.fonts.ready`.
- Particle pool: 50 pre-allocated plain objects; 5 particles per connection activation, 60ms stagger, time-based 400ms travel, 8-point trails.
- Timeline: `setTimeout` chain stored in a ref, fully cancelled on reset/unmount.
- No state library; `App.tsx` holds state, props flow down. Only runtime dependency: `framer-motion`.
- All colors in `src/styles/tokens.css` — re-skin here when brand assets arrive.
- `prefers-reduced-motion`: Framer transitions collapse (`MotionConfig reducedMotion="user"`), typing/particles become instant, dash sweep skipped.

## Out of Scope (v1.0, per PROJECT_BRIEF §6)

Auto-play query cycling and idle ambient effects — planned post-CES additions.

---

## Auto-play / Attract Mode (this variant only)

This folder is the auto-play variant of the base demo. All base features are unchanged; the following are added:

- **Attract mode**: while in fullscreen (F), 30 s without any input (mouse / keyboard / wheel / touch) automatically starts auto-play. It does **not** arm in normal (sidebar) mode.
- **Cycle**: Q1 → Q7 in order, looping indefinitely. Each question: select (banner appears) → 2 s dwell → submit → sequence runs to completion → 2.5 s cooldown → next.
- **A key**: manually toggles auto-play (fullscreen only), no need to wait for idle.
- **Any user input** during auto-play stops it immediately and hands control back; the in-flight animation finishes naturally. The 30 s idle timer then re-arms.
- **Query banner**: shown above the pipeline during auto-play (fullscreen hides the sidebar, so viewers would otherwise not see the question text). AUTO DEMO chip + Q number + question + ON-DEVICE/CLOUD badge.
- Exiting fullscreen (F) stops auto-play.

**Tuning** — all timing constants live in `src/data/autoplayConfig.ts`:
`IDLE_THRESHOLD_MS` (30000), `DWELL_MS` (2000), `COOLDOWN_MS` (2500), `TOGGLE_KEY` ('a').

**Verified (headless Chromium, production build):** A-key start, banner rendering, dwell→run timing, full Q1→Q7→Q1 wraparound loop (~85 s, 0 page errors, heap 5.5 MB), input interruption, 30 s idle attract trigger, fullscreen-exit stop.


---

## v2 exhibition-feedback revision (2026-07-08)

Applied on top of the auto-play variant. Baked-in values (all previously discussed):

- Brightness set: tokens.css lines/text raised, canvas colors/line widths raised (ConnectionCanvas COLORS must stay in sync with --line-circuit manually)
- Speed preset: HOP_PERIOD 600 / PARTICLE_TRAVEL & TRAVEL_MS & DASH_SWEEP_MS 300 / FIRST_HOP_AT 450 / TYPE_SPEED 13
- Console: height 280px, typing-follow auto-scroll in TypedText
- Nodes 180x100, labels 16px/12px, layer headers 16px/20px
- Header: navy wordmark (#5b82c4), centered "Aivy Echo Platform" chip
- LAYERS: 26/42/32, layer 3 renamed SERVER & LLM
- Layer 2 hub layout: ROUTER left sub-column, VLM/RAG right sub-column with a 56px corridor; router→cloud lines (Q6) pass through the corridor. geometry.ts adds obstacle-avoiding vertical routing (midX shifts right of any intersecting node box).
- Layer header icons: public/icons/ (layer1-echo.png from product render, background removed; layer2-phone.svg, layer3-server.svg tone-matched)
- Telemetry: 340px; adds ON-DEVICE MODEL card (Gemma 4 E2B), NPU Utilization gauge, Inference tok/s, aivy echo battery/BLE row; small widgets in a 2-column grid. All values random-walk.

Verified: all 7 routes end-to-end on the new geometry (0 page errors), frame p50/p95 = 16.7/16.8 ms, corridor crossing visually confirmed for Q6/Q7.

/**
 * Auto-play / attract-mode tuning constants.
 *
 * All timing adjustments requested by the video team should be made HERE —
 * no other file needs to change.
 */

/** Fullscreen idle time (no mouse/keyboard/touch input) before attract mode
 *  starts automatically. Attract mode only arms while in fullscreen (F key). */
export const IDLE_THRESHOLD_MS = 30_000;

/** Pause after a question card is highlighted, before the query is submitted.
 *  Gives viewers time to read the question in the banner. */
export const DWELL_MS = 1_000;

/** Pause after a sequence fully finishes (last glow faded, answer typed)
 *  before advancing to the next question. */
export const COOLDOWN_MS = 1_500;

/** Keyboard key that manually toggles auto-play (fullscreen only). */
export const TOGGLE_KEY = 'a';

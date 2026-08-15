/* core/math.js — scalar helpers.
 *
 * LAYER: core. No imports. No THREE. See ARCHITECTURE.md L.1-L.3.
 *
 * The four source files each carried their own clamp01 and their own
 * smoothstep, and one carried two different smoothsteps. These are those,
 * deduplicated. Every helper is a pure scalar function so a port can drop them
 * for the target language's own library without reading any call site.
 */

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v) => clamp(v, 0, 1);

export const lerp = (a, b, t) => a + (b - a) * t;

/* Inverse lerp, clamped: where does v sit between a and b, as 0..1. */
export const unlerp = (a, b, v) => (b === a ? 0 : clamp01((v - a) / (b - a)));

/* Remap with clamping at both ends. */
export const remap = (v, a0, b0, a1, b1) => lerp(a1, b1, unlerp(a0, b0, v));

/* smoothstep — cubic, clamped. Zero first derivative at both ends. */
export const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/* smootherstep — quintic, clamped. Zero first AND second derivative at both
 * ends. Use this where a mechanism starts and stops against a hard stop and the
 * cubic's velocity discontinuity in acceleration reads as a tick. */
export const smoother = (t) => {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/* A ramp with a flat hold at each end: 0 before a, 1 after b, smooth between.
 * This is the shape almost every mechanism channel actually wants. */
export const ramp = (t, a, b) => smooth(unlerp(a, b, t));

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

/* Signed shortest angular difference, b - a, wrapped to (-PI, PI]. */
export const dAng = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
};

/* Angle from the origin to (x, y), measured clockwise from straight up (+y).
 * Straight up is 0, starboard is positive. This is the convention the gun arcs
 * use — NOT atan2's — because the wedges are described as bearings off the
 * vertical and reading them off atan2 directly inverted the sense twice. */
export const angFromUp = (x, y) => Math.atan2(x, y);

export const hypot = (x, y) => Math.hypot(x, y);

/* Frame-rate-independent exponential decay toward zero.
 * Replaces the `v *= 0.94` per-frame idiom in both source prototypes, which was
 * frame-rate dependent: the same particle drifted further on a fast machine.
 * `halfLife` is in seconds. */
export const decay = (v, halfLife, dt) => v * Math.pow(0.5, dt / halfLife);

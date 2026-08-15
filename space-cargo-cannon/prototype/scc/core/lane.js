/* core/lane.js — the transit timeline.
 *
 * LAYER: core. Imports only core/math.js. See ARCHITECTURE.md L.1-L.3.
 *
 * RECONCILIATION R.4. Two prototypes described the same run in two ways that
 * could not both be right:
 *   - the soundstage carried a four-phase lane (BOOST / COAST / FIELDS /
 *     ARRESTOR) as fractions of a 660 s Class-2 transit, and every one of its
 *     eight ambient layers indexes its level array by phase;
 *   - the game carried a single 180 s intensity ramp and no phases at all.
 * Neither can be dropped: without phases the ambient bed has nothing to index,
 * and without an intensity curve the field has no shape.
 *
 * Both live here. The phases are the structure, and intensity is DERIVED from
 * position within them rather than being a second independent clock. That is
 * the actual reconciliation: there is now one timeline, and the two prototypes'
 * views of it are two readings of the same number.
 *
 * The transit is the level. `secs` is the whole run.
 */

import { clamp01, unlerp, smooth } from './math.js';

/* Phase boundaries as fractions of the transit. These fractions are the
 * soundstage's and are kept exactly — its bed levels were tuned against them.
 * `note` is what the phase is for, not decoration: it is why the boundary sits
 * where it does. */
export const PHASES = [
  { id: 'BOOST',    a: 0.00, b: 0.02, note: 'ten-plus g, hands unusable' },
  { id: 'COAST',    a: 0.02, b: 0.20, note: 'charge, seat clips, set the arcs' },
  { id: 'FIELDS',   a: 0.20, b: 0.92, note: 'debris, and every budget is spent here' },
  { id: 'ARRESTOR', a: 0.92, b: 1.00, note: 'structural load, bad patches say so now' },
];

export const PHASE_IDS = PHASES.map((p) => p.id);
export const PHASE_INDEX = Object.fromEntries(PHASES.map((p, i) => [p.id, i]));

/* The transit, in seconds. The source game ramped over 180 s and had no end;
 * the run now has a length, which is what makes ARRESTOR reachable and what
 * lets the berth settle a bill. */
export const TRANSIT_S = 180;

/* Where a transit starts. BOOST at full length is 3.6 s of shaking with the
 * controls unusable, which is a poor way to begin; the run opens a little way
 * into COAST, ballistic and quiet. Set to 0 to play the boost. */
export const T_START = 0.035 * TRANSIT_S;

/* ── Queries ───────────────────────────────────────────────────────────────── */

/* Progress through the whole transit, 0..1. */
export const progress = (t) => clamp01(t / TRANSIT_S);

/* The phase index at time t. Returns 0..3; clamps at both ends rather than
 * returning undefined past the end, because the run can overrun while the
 * berth summary is up. */
export function phaseAt(t) {
  const f = progress(t);
  for (let i = 0; i < PHASES.length; i++) if (f < PHASES[i].b) return i;
  return PHASES.length - 1;
}

/* How far through its own phase t is, 0..1. This is what a mechanism or a bed
 * layer wants when it needs to ease across a phase rather than snap. */
export function phaseFraction(t) {
  const p = PHASES[phaseAt(t)];
  return unlerp(p.a, p.b, progress(t));
}

/* INTENSITY, 0..1 — the single number the field reads to decide how often and
 * how large to spawn.
 *
 * Derived from the phase rather than from a bare ramp on t:
 *   BOOST / COAST  0        nothing outside; the pod is still climbing out
 *   FIELDS         0 -> 1   eased, so the run has a shape rather than a slope
 *   ARRESTOR       1 -> 0   the field thins as the arrestor takes the load
 *
 * The ease matters. A linear ramp made the first third of FIELDS feel empty and
 * the last third feel like a different game; smoothing puts the change where
 * the player is already busy.
 */
export function intensity(t) {
  const i = phaseAt(t);
  if (i < PHASE_INDEX.FIELDS) return 0;
  if (i === PHASE_INDEX.FIELDS) return smooth(phaseFraction(t));
  return 1 - smooth(phaseFraction(t));
}

/* True while the player's hands are pinned by acceleration rather than by a
 * servicing action. The console is unusable and the sim should not accept
 * input; the room still moves. */
export const handsPinned = (t) => phaseAt(t) === PHASE_INDEX.BOOST;

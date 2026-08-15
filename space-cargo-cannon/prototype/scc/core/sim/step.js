/* core/sim/step.js — ARCHITECTURE.md C.1. The single ordered entry point.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * step(S, dt, bus) mutates S and returns nothing. `dt` is ALWAYS the fixed step
 * (C.4); nothing in here is written to survive a variable one, and the two
 * places the source was frame-rate coupled — particle drag and the shot cycle
 * quantising to frame boundaries — were fixed by the fixed step rather than by
 * being made robust to a variable one (RECONCILIATION R.7).
 *
 * PURE IN (S, dt). Same state and same step produce the same next state and the
 * same event sequence. All randomness draws from S.rng; there is no clock in
 * here and no view. That property is the one everything else rests on, and it is
 * the only thing the smoke test actually asserts.
 *
 * ═══ THE ORDER, and why it is this order ══════════════════════════════════════
 *
 *  1  TIME          `t` advances first so every event emitted this step carries
 *                   the time it happened at rather than the time it started.
 *  2  LANE EDGE     read once, immediately after the clock moves, so intensity
 *                   is consistent for every consumer within the step.
 *  3  SPAWN         before integration, so a rock spawned this step is still a
 *                   full step above the field when anything looks at it. Source
 *                   order; reversing it lets a rock spawn already inside a wedge.
 *  4  SERVICING     before the guns, so a clip that seats this step is available
 *                   to fire this step. Source order, and it is the difference
 *                   between a 2.4 s exchange and a 2.4 s + one step exchange.
 *  5  COOLDOWNS     before targeting, for the same reason: a cycle that comes
 *                   ready this step fires this step.
 *  6  INTEGRATION   rocks move, AND the pod collision resolves, BEFORE the guns
 *                   pick targets. So a PD always fires at where the rock is now,
 *                   never at where it was — which is what makes the five-shots-
 *                   per-traversal invariant come out at five and not four.
 *  7  SHOTS         targeting, firing, deflection, kills.
 *  8  COSMETICS     last, so a tracer pushed in 7 starts at t=0 and is drawn
 *                   once before it ages.
 *  9  RUN EDGE      after the world has settled, so run.end reports the final
 *                   ledger and not a ledger one step short.
 *
 * The jolt decay rides at the head of 6. Nothing between 1 and 6 reads it, so it
 * is unobservable that it is not in 1 where the source put it.
 */

import { TRANSIT_S, phaseAt } from '../lane.js';
import { EVENTS } from '../events.js';
import { tickSpawn, integrate, ageCosmetics, seedField } from './field.js';
import { tickCooldowns, resolveShots } from './guns.js';
import { tickAction, tickTrickle } from './servicing.js';

export function step(S, dt, bus) {
  /* 0 — FIRST STEP. The opening field is seeded here rather than in
   * createState() so that state.js stays data-only (it has no game rules in it
   * and should not acquire any) and so a state can be built, inspected and
   * cloned before any `sim` draw has been spent. */
  if (!S.started) {
    S.started = true;
    bus.emit(EVENTS.RUN_START, { seed: S.rng.seed, t: S.t });
    seedField(S);
  }

  /* 1 — TIME */
  S.t += dt;

  /* 2 — LANE EDGE. The bed levels index the phase, so the crossing has to be
   * announced; polling `phaseAt` in the audio layer would work but would put a
   * second copy of the timeline outside core/. */
  const ph = phaseAt(S.t);
  if (ph !== S.phase) {
    bus.emit(EVENTS.LANE_PHASE, { from: S.phase, to: ph, t: S.t });
    S.phase = ph;
  }

  /* 3 — SPAWN */
  tickSpawn(S, dt);

  /* 4 — SERVICING. Both routes: the hands-locking action, then the column that
   * does not lock them. The column runs whether or not an action is in progress
   * — that is the entire point of it. */
  tickAction(S, dt, bus);
  tickTrickle(S, dt, bus);

  /* 5 — COOLDOWNS */
  tickCooldowns(S, dt);

  /* 6 — INTEGRATION and the pod collision */
  integrate(S, dt, bus);

  /* 7 — SHOTS */
  resolveShots(S, bus);

  /* 8 — COSMETICS */
  ageCosmetics(S, dt);

  /* 9 — RUN EDGE. The sim does not stop; the field thins to nothing through
   * ARRESTOR and the berth summary goes up over a still-running room. Emitting
   * once and continuing is what lets the summary sit there without freezing. */
  if (!S.ended && S.t >= TRANSIT_S) {
    S.ended = true;
    bus.emit(EVENTS.RUN_END, { credits: S.credits, platesLost: S.platesLost, t: S.t });
  }
}

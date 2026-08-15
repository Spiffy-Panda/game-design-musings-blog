/* core/sim/guns.js — arcs, priority, targeting, firing, deflection.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * Angles are RADIANS FROM STRAIGHT UP, +ve to starboard (screen right). Not
 * atan2's convention — see math.js angFromUp for why reading the bearings off
 * atan2 directly inverted the sense twice.
 *
 * TWO-AXIS TARGETING, and the split is the design:
 *   `a`   the arc CENTRELINE — where the PD can shoot. Half-width HW, fixed.
 *   `pri` the PRIORITY POINT as an offset from `a`, clamped to +-HW — where
 *         inside the arc it concentrates.
 * Storing priority as an offset rather than an absolute bearing means it is
 * inside its own arc by construction and swinging the arc carries it along.
 * There is no second clamp to keep in sync, because there is no second value.
 */

import {
  SHIP, REACH, HW, A_INNER, A_OUTER, CYCLE, DV0, V_MAX, FALL_V,
} from '../tuning.js';
import { clamp, clamp01, dAng, angFromUp, hypot } from '../math.js';
import { EVENTS } from '../events.js';
import { massOf, burst } from './field.js';
import { award } from './economy.js';
import { sourceFor } from './servicing.js';

/* Muzzle flash dwell. Cosmetic; the renderer reads S.pds[i].flash directly.
 * DELIBERATELY NOT IN tuning.js: it decides how long a lamp stays lit and
 * nothing else — no rock, round or credit moves if it changes — so it lives
 * next to the fire() that sets it. tuning.js is for numbers that decide
 * outcomes. The source wrote this straight into a renderer lamp record from
 * inside the step function; that line is gone. */
const FLASH_S = 0.15;

/* ── Arc limits and the mirrored knobs ─────────────────────────────────────────
 * PD-1 lives on negative angles and PD-2 on positive ones, so driving both from
 * the raw angle gave the two consoles OPPOSITE senses: up swung PD-1 inward and
 * PD-2 outward, and the index marks read backwards from each other. Both knobs
 * are therefore driven by a SPREAD in 0..1 — 0 the inner stop, 1 the outer — and
 * the sign is applied on the way out. Turning both knobs up spreads the battery.
 * Same for priority, where +1 is always "toward the outside of my own arc".
 */
export const SIDE = (i) => (i === 0 ? -1 : 1);
export const pdLimits = (i) => (i === 0 ? [-A_OUTER, -A_INNER] : [A_INNER, A_OUTER]);

export const spreadOf = (S, i) => (Math.abs(S.pds[i].a) - A_INNER) / (A_OUTER - A_INNER);
export const setSpread = (S, i, s) => {
  S.pds[i].a = SIDE(i) * (A_INNER + clamp01(s) * (A_OUTER - A_INNER));
};
export const priOf = (S, i) => (SIDE(i) * S.pds[i].pri) / HW;   // -1..+1, + is outward
export const setPri = (S, i, v) => { S.pds[i].pri = SIDE(i) * clamp(v, -1, 1) * HW; };

/* The signed bearing from the pod to a point in design units. Screen y runs
 * DOWN, so the "up" component is SHIP.y - y. */
export const angTo = (x, y) => angFromUp(x - SHIP.x, SHIP.y - y);

/* Point PD i as near a design-unit position as its own limits allow. Used by
 * assist code and by the deflection bench; the player drives the knobs. */
export function aimPD(S, i, x, y) {
  const [lo, hi] = pdLimits(i);
  S.pds[i].a = clamp(angTo(x, y), lo, hi);
}

/* ── Per-step ──────────────────────────────────────────────────────────────── */

export function tickCooldowns(S, dt) {
  for (const pd of S.pds) {
    pd.cool = Math.max(0, pd.cool - dt);
    pd.flash = Math.max(0, pd.flash - dt);
  }
}

/* Among rocks inside the ARC, the one nearest the PRIORITY POINT; ties to the
 * closer. With pri at 0 this is the old centreline rule.
 *
 * The 1e-6 epsilon is doing real work: without it, two rocks at exactly equal
 * bearing resolve by array order, and array order changes when an unrelated rock
 * despawns. That made the same seed pick different targets. */
function acquire(S, pd) {
  const aim = pd.a + pd.pri;
  let target = null, ba = 1e9, bd = 1e9;
  for (const rk of S.rocks) {
    const dx = rk.x - SHIP.x, dy = rk.y - SHIP.y;
    const dist = hypot(dx, dy);
    if (dist > REACH + rk.r) continue;
    const ang = angFromUp(dx, -dy);
    if (Math.abs(dAng(pd.a, ang)) > HW) continue;      // inside the ARC
    const off = Math.abs(dAng(aim, ang));              // near the POINT
    if (off < ba - 1e-6 || (off < ba + 1e-6 && dist < bd)) { ba = off; bd = dist; target = rk; }
  }
  return target;
}

/* THE SHOT — discrete, on a cycle. A PD with a rock in its wedge fires when its
 * cycle is ready: the rock loses 1 HP and takes an impulse, the cycle resets.
 *
 * ── WHERE THE ROUND COMES FROM (_AM.3) ──────────────────────────────────────
 * THIS FILE NO LONGER DECIDES. It asks core/sim/servicing.js `sourceFor(S, k)`,
 * which answers 'tube' | 'mag' | null from the gun's own PER-GUN FEED POLICY
 * (_R.2): each source is off / low priority / high priority, high is tried
 * before low, and TUBE breaks a tie with MAG.
 *
 *   TUBE  this gun's trickle leg, `S.trickle.legs[i].resident`. Not a buffer
 *         waiting to be transferred anywhere — it IS ready ammunition, and
 *         firing shortens the column you can see through the chute wall.
 *   MAG   the gun's internal magazine, `pd.mag`. Drain-only: nothing refills it
 *         except a standing exchange.
 *   null  neither enabled source has a round -> `gun.dry`.
 *
 * ~~"The order is the design and not an optimisation. A gun with a well-fed
 * chute never touches its magazine; a gun whose chute is starved eats the
 * reserve quietly. Reversing the order would drain the reserve first and make
 * the chute a top-up again, which is the model this replaced."~~
 *
 * SUPERSEDED by _R.2, and kept struck because the paragraph is still true about
 * the DEFAULT and would otherwise read as a rule the code has broken. Tube-then-
 * magazine is what `createState` starts every gun on; it is now a position the
 * player can change rather than a law of the world. The consequence the struck
 * text warns about — the reserve draining unnoticed — is the reason the choice
 * deserves a visible control instead of being buried here.
 *
 * WHY THE DRY CHECK MOVED. The source skipped the whole PD when `rounds <= 0`,
 * before it had looked for a target, so an empty gun was silent in a way
 * indistinguishable from an idle one. Here the target is acquired first and an
 * empty gun still turns its cycle — it clicks instead of firing. That gives
 * `gun.dry` a source that fires only when the gun HAD something to shoot at,
 * and CYCLE rate-limits it for free rather than needing a new number. At 120 Hz
 * an unrate-limited dry emit would be 120 events a second.
 */
export function resolveShots(S, bus) {
  for (let i = 0; i < S.pds.length; i++) {
    const pd = S.pds[i];
    if (pd.cool > 0) continue;
    /* the clip is out of THIS gun — the other one keeps firing */
    if (S.act && S.act.kind === 'clip' && S.act.k === i) continue;

    const target = acquire(S, pd);
    if (!target) continue;

    /* ONE QUESTION, ASKED ONCE, ANSWERED BY THE POLICY. There is no fall-through
     * left in this file to get out of step with servicing.js's. */
    const src = sourceFor(S, i);
    if (!src) {
      pd.cool = CYCLE;
      bus.emit(EVENTS.GUN_DRY, { pd: i, t: S.t });
      continue;
    }
    fire(S, i, pd, target, src, bus);
  }
}

function fire(S, i, pd, target, src, bus) {
  const fromTube = src === 'tube';
  pd.cool = CYCLE;
  pd.flash = FLASH_S;
  /* ONE pool is decremented per shot, never both. The leg index IS the gun
   * index — `S.trickle.legs[i]` belongs to `S.pds[i]` — so there is nothing to
   * look up and nothing to get backwards. */
  if (fromTube) S.trickle.legs[i].resident--; else pd.mag--;
  target.hp -= 1;
  target.lit = 1;

  /* THE IMPULSE — along the ship->rock vector, inversely with mass. One rule,
   * both kinds, no special case.
   *
   * What it does is brake more than bend: a rock on a collision course is nearly
   * straight overhead, so the impulse is nearly straight up. Sustained fire
   * stalls a big rock and walks it back out of the top. That also means a rock
   * being pushed stays in the wedge longer and earns more hits — positive
   * feedback, and the reason early engagement is worth so much more than late. */
  const ux = target.x - SHIP.x, uy = target.y - SHIP.y;
  const d = hypot(ux, uy) || 1;
  const dv = DV0 / massOf(target.r);
  target.vx += (ux / d) * dv;
  target.vy += (uy / d) * dv;
  const sp = hypot(target.vx, target.vy);
  if (sp > V_MAX) { target.vx *= V_MAX / sp; target.vy *= V_MAX / sp; }

  S.shots.push({ x: target.x, y: target.y, t: 0 });
  bus.emit(EVENTS.GUN_FIRE, {
    pd: i,
    /* `rounds` IS DELIBERATELY UNCHANGED IN NAME AND IN KIND: it is still "how
     * many are left after this shot", now read off whichever of the two pools
     * actually fed the shot. `src` is the new field that says which one, and it
     * is the field to branch on — a consumer that wants the magazine reserve
     * must read `rounds` only when `src === 'mag'`. It is ALSO pool-relative in
     * its RANGE — 0..TRICKLE_CAPACITY for 'tube', 0..CLIP for 'mag' — so it
     * cannot be compared across sources without reading `src` first.
     *
     * RESOLVED at integration: audio/cues.js used to read this as an impact
     * count capped at three, and played that many reports per shot. It no
     * longer reads it at all — one fired round is one report. */
    rounds: fromTube ? S.trickle.legs[i].resident : pd.mag,  // remaining AFTER this shot
    src,                                      // which pool it came out of
    bearing: angTo(target.x, target.y),       // where it actually pointed
    t: S.t,
  });

  if (target.hp <= 0) kill(S, target, bus);
}

function kill(S, rk, bus) {
  award(S, rk.val);
  S.cleared++;
  burst(S, rk.x, rk.y, rk.r, 7 + rk.k * 9);
  S.floats.push({ x: rk.x, y: rk.y, t: 0, txt: `+$${rk.val}` });
  const at = S.rocks.indexOf(rk);
  if (at >= 0) S.rocks.splice(at, 1);
  bus.emit(EVENTS.ROCK_KILLED, { kind: rk.kind, value: rk.val, x: rk.x, y: rk.y, t: S.t });
}

/* THE TUNING INVARIANT, derived rather than restated so it cannot go stale.
 * A rock crosses the wedge in REACH / FALL_V seconds; floor(that / CYCLE) shots
 * are guaranteed, one more if the cycle happens to be ready on entry. At 0.40 /
 * 0.16 / 0.42 that is five, and SMALL's 3 HP leaves a whole cycle in hand in the
 * worst case the game can actually produce — the rock GRAZING the hull, which
 * leaves the wedge 0.069 du short of the pod and is guaranteed only four.
 * Measured, not reasoned; see the source prototype's __pd.tune. */
export const traversalS = () => REACH / FALL_V;
export const guaranteedShots = () => Math.floor(traversalS() / CYCLE);

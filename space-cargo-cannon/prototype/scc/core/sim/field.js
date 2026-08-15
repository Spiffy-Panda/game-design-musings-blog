/* core/sim/field.js — the rocks: spawn, integrate, despawn.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * DESIGN UNITS, not metres, and screen y runs DOWNWARD from the top of the
 * drawn frame. That is the opposite of the panel kit's y-up convention on
 * purpose — rocks fall, and a falling thing wants +y down. The one conversion
 * lives in the renderer; nothing in core/ flips it.
 *
 * Three outcomes leave the field here, and the third is the interesting one:
 * `diverted` exists only because deflection gave a rock a way out of the top.
 * Killing is guns.js's business; this file owns everything else that removes a
 * rock from the array.
 */

import {
  VW, VH, SHIP, KIND, FALL_V, FALL_JIT, SPAWN, MASS_EXP,
  POD_HALF, PLATES_PER_HIT, OUT, JOLT,
} from '../tuning.js';
import { intensity } from '../lane.js';
import { lerp, decay, TAU } from '../math.js';
import { EVENTS } from '../events.js';
import { strike } from './hull.js';

/* ── COSMETIC CONSTANTS, and why these are the ones that stayed ───────────────
 * This file used to declare its own POD_HALF, PLATES_PER_HIT, OUT and JOLT
 * under a header saying they were tuning that had not made it into
 * core/tuning.js yet. They are in tuning.js now and are imported above; the
 * copies are gone. The same went for the opening field's SEED_ROCKS /
 * SEED_Y_SPAN, which are SPAWN.seedRocks / SPAWN.seedYSpan.
 *
 * What is left below is NOT balance. Every one of these decides how something
 * looks or how long it lingers on screen, and none of them can move a rock, a
 * round or a credit. That is the line: a number the simulation reads to decide
 * an outcome belongs in tuning.js; a number that only ages a cosmetic belongs
 * next to the loop that ages it.
 */

/* Hit flash on the rock itself, seconds^-1 of linear fade. Cosmetic. */
const LIT_FADE = 4;

/* Particle drag. The source multiplied velocity by 0.94 EVERY FRAME, which made
 * the same burst spread further on a fast machine (RECONCILIATION R.7). 0.94
 * per frame at the ~60 Hz it was authored on is a half-life of
 * ln(0.5) / (60 * ln(0.94)) = 0.187 s, so the look is preserved and the
 * frame-rate coupling is not. */
const PART_DRAG_HL = 0.187;

/* The three below are EXPORTED, and only because render/panels/draw-bv.js has
 * its own copies of the first two (`SHOT_FADE_S` 0.10, `FLOAT_LIFE_S` 1.4) and
 * fades each cosmetic out against them. A fade that outlives the thing it is
 * fading looks like a simulation bug and gets debugged in the wrong file, so
 * the drawing side should read the ageing side's numbers rather than mirror
 * them. Exported here for that; draw-bv still has to be pointed at them.
 * (draw-bv's third constant, FLOAT_FADE_S 0.8, has no counterpart here — it is
 * the length of the fade WITHIN the float's life and is purely a draw concern.)
 */
export const SHOT_LIFE = 0.10;   // tracer dwell, seconds
export const FLOAT_LIFE = 1.4;   // "+$n" dwell
export const FLOAT_RISE = 0.055; // design units per second, upward
const STAR_DRIFT = 0.010;        // per unit of parallax depth, per second

/* ── Spawning ──────────────────────────────────────────────────────────────── */

/* Mass goes as r-squared, areal — these are flat polygons on a screen. See the
 * DEFLECTION note in tuning.js for why the exponent is the only free parameter
 * and why sweeping it settled on 2. */
export const massOf = (r) => Math.pow(r / KIND[0].r, MASS_EXP);

/* spawnRock(S, atY) — one rock. `atY` is only passed when seeding the opening
 * field; otherwise the rock enters just above the top edge.
 *
 * STREAM SPLIT, and it is load-bearing (RECONCILIATION R.6). Kind, position and
 * both velocity components come from `sim` — they change what happens. The
 * silhouette, the chew order, the spin and the starting rotation come from
 * `look` — they change only what it looks like. Adding a silhouette vertex
 * therefore cannot move the rock sequence, which is what makes a visual change
 * safe to review.
 */
export function spawnRock(S, atY) {
  const inten = intensity(S.t);
  const k = S.rng.sim.chance(lerp(SPAWN.bigChanceBase, SPAWN.bigChanceAtFull, inten)) ? 1 : 0;
  const kd = KIND[k];

  const x = S.rng.sim.range(SPAWN.margin, VW - SPAWN.margin);
  /* driftV is the full spread; sym() takes a half-width. */
  const vx = S.rng.sim.sym(SPAWN.driftV / 2);
  const vy = FALL_V + S.rng.sim.sym(FALL_JIT);

  /* Silhouette: n radii around the rock, plus a permutation saying the order in
   * which they get chewed away as it takes damage. `look` only. */
  const n = 7 + S.rng.look.int(3);
  const pts = [];
  const ord = [];
  for (let i = 0; i < n; i++) { pts.push(S.rng.look.range(0.80, 1.14)); ord.push(i); }
  S.rng.look.shuffle(ord);
  const bite = [];
  for (let i = 0; i < n; i++) bite[ord[i]] = i / n;

  S.rocks.push({
    x,
    y: atY != null ? atY : -kd.r - 0.02,
    vx,
    vy,
    r: kd.r, hp: kd.hp, max: kd.hp, val: kd.value, k, kind: kd.id,
    pts, bite,
    rot: S.rng.look.range(0, TAU),
    spin: S.rng.look.sym(0.25),
    lit: 0,
  });
}

/* The opening field, so the first frame is not empty. Called once, from step()'s
 * first-step block. SPAWN.seedRocks over the top SPAWN.seedYSpan of the screen:
 * enough to read as a field, few enough that none of them is already
 * unavoidable. */
export function seedField(S) {
  for (let i = 0; i < SPAWN.seedRocks; i++) {
    spawnRock(S, S.rng.sim.next() * VH * SPAWN.seedYSpan);
  }
}

/* The spawn timer — the only difficulty curve there is. Interval eases from
 * SPAWN.intervalBase to SPAWN.intervalAtFull with lane intensity, then takes a
 * multiplicative jitter so the feed never falls into a rhythm the player can
 * count. One `sim` draw per interval, same as the source. */
export function tickSpawn(S, dt) {
  S.spawnT -= dt;
  if (S.spawnT > 0) return;
  spawnRock(S);
  const base = lerp(SPAWN.intervalBase, SPAWN.intervalAtFull, intensity(S.t));
  S.spawnT = base * (1 + S.rng.sim.sym(SPAWN.intervalJitter));
}

/* ── Integration and the three exits ───────────────────────────────────────── */

/* Moves every rock, then removes the ones that have left or arrived.
 *
 * BACKWARD ITERATION is not a style choice: rocks are spliced out of the array
 * inside the loop, and walking forward would skip the element that slid into the
 * vacated slot. The source got this right and it is easy to undo by accident.
 */
export function integrate(S, dt, bus) {
  S.jolt = Math.max(0, S.jolt - dt * JOLT.fade);

  for (let i = S.rocks.length - 1; i >= 0; i--) {
    const rk = S.rocks[i];
    rk.x += rk.vx * dt;
    rk.y += rk.vy * dt;
    rk.rot += rk.spin * dt;
    rk.lit = Math.max(0, rk.lit - dt * LIT_FADE);

    /* off the bottom — missed, and it costs nothing but the money it was worth */
    if (rk.y - rk.r > VH + OUT.bottom) {
      S.rocks.splice(i, 1); S.passed++;
      bus.emit(EVENTS.ROCK_PASSED, { kind: rk.kind, t: S.t });
      continue;
    }
    /* shoved back out of the top. The `vy < 0` test is what makes this an
     * ACHIEVEMENT rather than an accident: a rock only crosses the top edge
     * moving upward if sustained fire stalled it and walked it back. */
    if (rk.y + rk.r < -OUT.top && rk.vy < 0) {
      S.rocks.splice(i, 1); S.diverted++;
      bus.emit(EVENTS.ROCK_DIVERTED, { kind: rk.kind, t: S.t });
      continue;
    }
    /* off a side — the lateral half of the deflection, same ledger line */
    if (rk.x + rk.r < -OUT.side || rk.x - rk.r > VW + OUT.side) {
      S.rocks.splice(i, 1); S.diverted++;
      bus.emit(EVENTS.ROCK_DIVERTED, { kind: rk.kind, t: S.t });
      continue;
    }
    /* the pod's own position — most rocks simply miss it */
    const hx = rk.r + POD_HALF.x;
    const hy = rk.r + POD_HALF.y;
    if (Math.abs(rk.y - SHIP.y) < hy && Math.abs(rk.x - SHIP.x) < hx) {
      const plates = PLATES_PER_HIT[rk.k];
      strike(S, rk.x - SHIP.x, hx, plates, rk.k === 1, bus);
      S.jolt = rk.k ? JOLT.big : JOLT.small;
      burst(S, rk.x, rk.y, rk.r, 10 + rk.k * 8);
      S.rocks.splice(i, 1);
      continue;
    }
  }
}

/* ── Cosmetics ─────────────────────────────────────────────────────────────── */

/* A particle burst. `look` only — the count, the direction, the speed and the
 * life of every particle. Nothing here can reach the simulation. */
export function burst(S, x, y, r, n) {
  for (let i = 0; i < n; i++) {
    const a = S.rng.look.range(0, TAU);
    const s = S.rng.look.range(0.045, 0.185);
    S.parts.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: S.rng.look.range(0.45, 0.85), t: 0,
      r: S.rng.look.range(0.0012, 0.0012 + r * 0.13),
    });
  }
}

/* Ageing, run LAST in the step so that anything pushed this step starts at t=0
 * and is drawn once before it is aged. */
export function ageCosmetics(S, dt) {
  for (let i = S.shots.length - 1; i >= 0; i--) {
    S.shots[i].t += dt;
    if (S.shots[i].t > SHOT_LIFE) S.shots.splice(i, 1);
  }
  for (let i = S.parts.length - 1; i >= 0; i--) {
    const p = S.parts[i];
    p.t += dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx = decay(p.vx, PART_DRAG_HL, dt);
    p.vy = decay(p.vy, PART_DRAG_HL, dt);
    if (p.t > p.life) S.parts.splice(i, 1);
  }
  for (let i = S.floats.length - 1; i >= 0; i--) {
    const f = S.floats[i];
    f.t += dt; f.y -= FLOAT_RISE * dt;
    if (f.t > FLOAT_LIFE) S.floats.splice(i, 1);
  }
  /* Stars wrap rather than respawn, so the field is infinite for free. The new
   * x is a `look` draw — a star has never decided anything. */
  for (const s of S.stars) {
    s.y += STAR_DRIFT * s.z * dt;
    if (s.y > VH) { s.y -= VH; s.x = S.rng.look.range(0, VW); }
  }
}

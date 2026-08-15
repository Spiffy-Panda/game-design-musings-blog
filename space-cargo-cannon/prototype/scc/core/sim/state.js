/* core/sim/state.js — the state factory. Data only, no behaviour.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * Everything the simulation reads or writes is reachable from the object this
 * returns. Nothing else holds sim state — the source prototype kept one module
 * global `G` and that property is worth keeping, because it is what makes a
 * snapshot a shallow copy rather than an archaeology exercise.
 *
 * The one rule here: NO FUNCTIONS ON THE STATE. A state object with methods
 * cannot be serialised, cannot be cloned for a rewind, and cannot be handed to a
 * port without dragging its class along. Queries live in the sim modules and
 * take `S` as their first argument.
 *
 * ARRAYS ARE MUTATED IN PLACE, never reassigned, so a renderer may hold a
 * reference to `S.rocks` across steps. Recycling a rock object between steps is
 * NOT safe to hold, which is why events carry numbers rather than references
 * (core/events.js).
 */

import { createRng } from '../rng.js';
import { CLIP, SPARES, PATCHES, PD_COUNT, A_INNER, VW, VH, SPAWN } from '../tuning.js';
import { FACET_IDS } from '../units.js';
import { T_START, phaseAt } from '../lane.js';
import { SIDE } from './guns.js';

/* Starfield density. Cosmetic only — drawn from the `look` stream, so changing
 * it cannot move the rock sequence. NOT tuning; there is no balance number here. */
const STARS = 70;
const STAR_Z = { lo: 0.25, hi: 1.10 };      // parallax depth, 0..1-ish
const STAR_R = { lo: 0.0006, hi: 0.0017 };  // drawn radius, design units

/* createState({ seed }) -> S
 *
 * `seed` is supplied by the caller (app/boot.js), never generated here — L.3
 * forbids a clock in core/, and a visible seed is what makes a run repeatable.
 */
export function createState({ seed = 1 } = {}) {
  const rng = createRng(seed);

  const S = {
    /* ── clock ─────────────────────────────────────────────────────────────
     * `t` is sim seconds since the transit began, and it starts partway into
     * COAST rather than at zero (core/lane.js T_START). Every event's `t` is
     * this clock, read AFTER the step's advance. */
    t: T_START,
    started: false,   // step() emits run.start on the first step, not here
    ended: false,     // ...and run.end once, when t crosses TRANSIT_S
    phase: phaseAt(T_START),   // last observed lane phase; step watches the edge

    rng,

    /* ── ledger ────────────────────────────────────────────────────────────
     * Four outcome counters, and they are four rather than three because
     * deflection gave a rock a way to leave that is neither killed nor missed. */
    credits: 0,
    cleared: 0,     // destroyed
    passed: 0,      // fell off the bottom
    diverted: 0,    // shoved back out of the top, or off a side

    /* ── hull ──────────────────────────────────────────────────────────────
     * `platesLost` is cumulative and uncapped: the station bills for every
     * plate, including ones lost after the twelve are gone. It is now the SUM
     * of the per-facet counters below and is kept as a field rather than
     * recomputed because the bill and three panels read it every frame.
     * RECONCILIATION R.2 — the facets are what let a strike be located. */
    platesLost: 0,
    hull: {
      facets: FACET_IDS.map((id) => ({ id, lost: 0 })),
    },
    patches: PATCHES,

    /* ── the one pair of hands ─────────────────────────────────────────────
     * `act` is the single manual action in progress. Non-null means every
     * console control is out of reach, because it is the same hands. The
     * trickle column below is deliberately NOT in here — that is its whole
     * point. */
    act: null,   // { kind:'clip'|'patch', k, facet, t, total }

    /* ── the guns ──────────────────────────────────────────────────────────
     * `a` is the arc centreline in radians from straight up, +ve to starboard.
     * `pri` is the priority point as an OFFSET from `a`, clamped to +-HW, so it
     * is inside its own arc by construction and swinging the arc carries it
     * along. Both PDs open at their inner stop, arcs crossed ahead. */
    pds: [],

    /* ── the seated feed route, AND ONE OF THE TWO AMMUNITION POOLS ────────
     * See servicing.js. Off at the start: the chute is empty and filling it is
     * the player's decision, not a freebie.
     *
     * `resident` is NOT a buffer waiting to be transferred into the gun — it is
     * the ready ammunition for PD `pd`, and core/sim/guns.js decrements it
     * directly when that gun fires. The gun's own `mag` is the other pool and
     * the two never mix. */
    trickle: {
      on: false,
      pd: 0,
      resident: 0,       // rounds standing in the chute = ready ammo for `pd`
      loose: 0,          // rounds broken out of a clip, queued at the chute head
      feedT: 0,          // seconds to the next advance
      delivered: 0,      // lifetime rounds the chute has SUPPLIED into the tube
                         // (not "fired"; see servicing.js advance())
    },

    /* The magazine drum. One station per clip; indexing it is what presents the
     * next clip to either route. `station` is 0..CAROUSEL_STATIONS-1. */
    drum: { station: 0, clipsDrawn: 0 },

    /* ── the field ─────────────────────────────────────────────────────────
     * The first rock is SPAWN.t0 in, not at t=0: the run opens with the field
     * already seeded (see step.js) and a beat of quiet before the feed starts,
     * so the player's first action is looking rather than reacting. This was a
     * local `SPAWN_T0` here until tuning.js took it. */
    rocks: [],
    spawnT: SPAWN.t0,

    /* ── cosmetic, aged by the step but read by nothing that decides ───────
     * These live in state because the source aged them in the step function and
     * the renderer interpolates them. Every value in them is drawn from the
     * `look` stream, so none of it can perturb the simulation. */
    shots: [],
    parts: [],
    floats: [],
    stars: [],
    jolt: 0,
  };

  for (let i = 0; i < PD_COUNT; i++) {
    S.pds.push({
      id: `PD-${i + 1}`,
      a: SIDE(i) * A_INNER,
      pri: 0,
      cool: 0,
      flash: 0,
      /* THE INTERNAL MAGAZINE, and it was `rounds` until the two-pool change.
       * Renamed on purpose: `rounds` had become a lie the moment a second pool
       * existed, and a field whose name says "the ammunition" while a sibling
       * pool is the one actually being fired is exactly the drift
       * check-contracts.mjs was written for. Drain-only — only a standing
       * exchange refills it (core/sim/servicing.js tickAction). */
      mag: CLIP,
      spares: SPARES,
    });
  }

  for (let i = 0; i < STARS; i++) {
    S.stars.push({
      x: rng.look.range(0, VW),
      y: rng.look.range(0, VH),
      z: rng.look.range(STAR_Z.lo, STAR_Z.hi),
      r: rng.look.range(STAR_R.lo, STAR_R.hi),
    });
  }

  return S;
}

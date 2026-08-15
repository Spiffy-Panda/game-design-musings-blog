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
import {
  CLIP, RACK_SIZE, PATCHES, PD_COUNT, A_INNER, VW, VH, SPAWN,
  CAROUSEL_STATIONS,
} from '../tuning.js';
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
    act: null,   // { kind:'clip'|'patch', k, clip, facet, t, total }
                 // `clip` is the rack index a 'clip' action is swapping, chosen
                 // at START so the action cannot change its mind halfway.

    /* ── the guns ──────────────────────────────────────────────────────────
     * `a` is the arc centreline in radians from straight up, +ve to starboard.
     * `pri` is the priority point as an OFFSET from `a`, clamped to +-HW, so it
     * is inside its own arc by construction and swinging the arc carries it
     * along. Both PDs open at their inner stop, arcs crossed ahead. */
    pds: [],

    /* ── the seated feed route: ONE TRUNK, TWO LEGS ────────────────────────
     * See servicing.js. Off at the start: the chute is empty and filling it is
     * the player's decision, not a freebie.
     *
     * ══ SUPERSEDED, 2026-08-15 — kept struck because a reader who finds the old
     * rationale beside contradicting code concludes the code is broken:
     *
     *   ~~trickle: { on, pd, resident, loose, feedT, delivered }
     *   "ONE CHUTE, ONE GUN. `pd` is which gun the chute is pointed at and
     *   `resident` is THAT gun's ready ammunition. Switching the feed to the
     *   other gun is the decision with a memory."~~
     *
     * Panda's direction: THERE ARE NOT TWO TRICKLES BUT ONE WITH TWO OUTPUTS.
     * So `pd` is gone — there is no "the gun the chute is on" any more — and the
     * single `resident` has become one per LEG. What survives the reversal is
     * that a leg's `resident` is READY AMMUNITION, not a buffer waiting to be
     * transferred: core/sim/guns.js decrements `legs[k].resident` directly when
     * gun k fires out of the tube.
     *
     *   on         master switch for the whole seated route: trunk and both legs.
     *              There is no per-leg on/off HERE — whether a gun will EAT from
     *              its leg is `pds[k].feed.tube` below, which is a different
     *              question from whether the fork will FILL it.
     *   feedT      seconds until the TRUNK's next advance. One clock for the
     *              whole mechanism, because there is one trunk. Parked at
     *              exactly 0 while stalled (servicing.js tickTrickle).
     *   clip       index into `rack.clips` of the clip broken into the trunk
     *              head, or -1 when none is. The rounds still in THAT clip are
     *              the trunk's loose supply — there is no separate `loose`
     *              counter any more, because two counters for one quantity is
     *              how they drift.
     *   sinceDraw  seconds since `clip` was drawn into the trunk. This EXISTS
     *              BECAUSE app/mech-driver.js asked for it in writing: it was
     *              reconstructing the same quantity from (CLIP - loose) *
     *              TRICKLE_S - feedT and flagged that the reconstruction would
     *              silently stop firing the moment `loose` stopped being
     *              clip-quantised. It has. The sim carries the number now.
     *              Meaningless while `clip` is -1; parked, not cleared.
     *   cursor     THE FORK. Index of the leg the fork will TRY FIRST on the
     *              next advance, 0..legs.length-1. It lives in state so the
     *              round-robin is deterministic and survives a step boundary —
     *              a cursor rebuilt per step would restart at leg 0 every time
     *              and the fork would stop alternating.
     *   delivered  lifetime rounds the trunk has pushed into ANY leg. A SUPPLY
     *              total, not a fired total (see servicing.js advance()).
     *   legs       ONE PER PD, and `legs[k]` belongs to `pds[k]` — the index IS
     *              the gun index, so there is nothing to look up and nothing to
     *              get backwards.
     *     resident  rounds standing in that leg, 0..TRICKLE_CAPACITY. This is
     *               gun k's tube ammunition.
     *     delivered lifetime rounds this leg received. Sums to `delivered`. */
    trickle: {
      on: false,
      feedT: 0,
      clip: -1,
      sinceDraw: 0,
      cursor: 0,
      delivered: 0,
      legs: [],
    },

    /* ── THE CLIP RACK — one shared pile of individually-counted clips ──────
     * WAS `drum: { station, clipsDrawn }` plus a bare integer `pds[k].spares`.
     * Both halves of that had to go and for the same reason: a SINGLE shared
     * trunk cannot draw from a PER-GUN spare count, and "prefer a partially-used
     * clip" cannot be asked of an integer. So the rack is an ARRAY OF CLIPS with
     * individual round counts, and BOTH routes — the standing exchange and the
     * seated trunk — draw from it. That was already the stated intent
     * (servicing.js: "Both routes draw from it"); only the data was per-gun.
     *
     *   clips[]     RACK_SIZE of them, and A CLIP NEVER LEAVES ITS SLOT. The
     *               index is the clip's identity for the whole run; what changes
     *               is `rounds`. An emptied clip STAYS in the rack at 0 — that
     *               is core/mech/carousel.js's MODEL A ("the drum holds spent
     *               clips"), and it is what gives _R.6's popped tab something to
     *               be attached to.
     *     station   which of CAROUSEL_STATIONS this clip sits at, 0-based and
     *               FIXED at build. Two clips share a station because the rack
     *               holds RACK_SIZE = 12 against CAROUSEL_STATIONS = 6; that is
     *               the pre-existing fiction (the old drawClip already cycled
     *               `station` modulo 6 across far more than 6 draws), made
     *               explicit rather than introduced. It is HANDOFF.md §7.3's
     *               open question and this does not answer it.
     *     rounds    0..CLIP. 0 = spent, and `rounds === 0` IS "this clip is
     *               empty" — there is no separate flag to fall out of step.
     *   station     which station is presented at the port RIGHT NOW. Set from
     *               the drawn clip's own `station`, so it is a fact about a clip
     *               rather than a free-running counter.
     *   clipsDrawn  lifetime clips taken out of the rack by either route. */
    rack: {
      clips: [],
      station: 0,
      clipsDrawn: 0,
    },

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

      /* ── PER-GUN FEED POLICY (_R.2) ───────────────────────────────────────
       * Each of this gun's two ammunition sources gets a mode:
       *
       *   'off'   never used. A gun with both sources off always fires dry.
       *   'low'   used only when no HIGH source has a round.
       *   'high'  used first.
       *
       * `tube` is this gun's TRICKLE LEG (`S.trickle.legs[k].resident`);
       * `mag` is the gun's INTERNAL MAGAZINE (`mag` above). Naming: MAG is the
       * magazine INSIDE the gun; a CLIP is one magazine sitting in the rack.
       * They are not the same object and the two words are not interchangeable.
       *
       * THE DEFAULT IS THE OLD LAW. `{tube:'high', mag:'low'}` reproduces
       * exactly the tube-then-magazine fall-through core/sim/guns.js used to
       * hard-code. That fall-through is now A POLICY, not a rule of the world —
       * it is what the run starts with, and the player may change it.
       *
       * TIE-BREAK, and it is fixed rather than emergent: when both sources sit
       * at the SAME level, TUBE is tried before MAG. See servicing.js
       * sourceFor(), where the candidate list is a literal in that order so the
       * answer cannot depend on object key iteration. */
      feed: { tube: 'high', mag: 'low' },
    });
  }

  /* The rack, built full. RACK_SIZE = PD_COUNT * SPARES, so the ammunition
   * aboard at t=0 is unchanged from the per-gun-spares model it replaces:
   * PD_COUNT seated magazines of CLIP, plus RACK_SIZE clips of CLIP. */
  for (let i = 0; i < RACK_SIZE; i++) {
    S.rack.clips.push({ station: i % CAROUSEL_STATIONS, rounds: CLIP });
  }

  /* One leg per gun, index-matched to S.pds. Built here rather than as a
   * literal above so PD_COUNT stays the only place the gun count is written. */
  for (let i = 0; i < PD_COUNT; i++) {
    S.trickle.legs.push({ resident: 0, delivered: 0 });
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

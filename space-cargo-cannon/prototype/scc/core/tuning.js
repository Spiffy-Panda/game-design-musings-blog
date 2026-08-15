/* core/tuning.js — every balance number, in one place.
 *
 * LAYER: core. Imports only core/math.js. See ARCHITECTURE.md L.1-L.3.
 *
 * Values are carried across from the source prototype unchanged. Where a number
 * was measured rather than chosen, the note says what was measured; where it is
 * derived from another number, it is COMPUTED here rather than restated, so
 * changing the parent drags the children with it. That was already true of the
 * arc limits in the source and it is the pattern to follow when adding.
 *
 * Nothing outside core/ should contain a balance number. If a panel needs to
 * print one, it reads it from here — three silkscreen strings in the source
 * hard-coded values that would have started lying the moment they were tuned.
 */

import { DEG } from './math.js';

/* ══ THE PLAY SPACE ══════════════════════════════════════════════════════════
 * DESIGN UNITS, not metres. The field is authored in a fixed 0.45 x 0.80 space
 * and the renderer scales it onto whatever the viewport's physical size happens
 * to be. That is deliberate: resizing the screen changes no number in this file.
 */
export const VW = 0.45, VH = 0.80;         // the design space, 9:16
export const SHIP = { x: VW / 2, y: 0.575 };  // bottom third; the pod never moves

/* ══ THE GUNS ════════════════════════════════════════════════════════════════ */
export const PD_COUNT = 2;
export const REACH = 0.40;                 // wedge reach, design units
export const HW = 30 * DEG;                // wedge HALF-width — the arc never changes

/* Arc limits, all derived from HW. Only where an arc may SIT is limited; how
 * wide it is never moves.
 *   OVERLAP  the frontal wedge both PDs can reach
 *   INNER    innermost centreline: the two arcs cross by exactly OVERLAP ahead
 *   OUTER    outermost centreline: each arc stops one overlap short of the beam
 * At HW 30 deg this is OVERLAP 10, INNER +-25, OUTER +-80 — leaving a 140 deg
 * rear gap with no overlap aft at all. PD-1 owns port, PD-2 starboard, neither
 * can cross over. */
export const OVERLAP = HW / 3;
export const A_INNER = HW - OVERLAP / 2;
export const A_OUTER = Math.PI / 2 - OVERLAP;

export const CYCLE = 0.42;                 // shot cycle, seconds

/* ══ ROCKS ═══════════════════════════════════════════════════════════════════
 * SMALL dies during one pass. BIG can NEVER be destroyed — only shoved off
 * course. 30 HP is not a round number: a perfectly-tracked big rock takes up to
 * 24 hits before it clears, so 30 keeps a 25% margin over the worst case. At
 * the earlier 18 it was being destroyed, which the design forbids.
 */
export const KIND = [
  { id: 'small', r: 0.017, hp: 3,  value: 4,  big: false },
  { id: 'big',   r: 0.033, hp: 30, value: 30, big: true  },
];
export const FALL_V = 0.16, FALL_JIT = 0.010;

/* Spawning. The source buried these in the step function as bare literals; they
 * are tuning and they belong here. `intensity` is 0..1 from core/lane.js. */
export const SPAWN = {
  intervalBase: 0.95,        // seconds between rocks at intensity 0
  intervalAtFull: 0.36,      // ...and at intensity 1
  intervalJitter: 0.15,      // +- fraction of the interval
  bigChanceBase: 0.12,       // P(big) at intensity 0
  bigChanceAtFull: 0.57,     // ...and at intensity 1
  margin: 0.045,             // keep spawns this far off each side wall
  driftV: 0.024,             // lateral velocity spread at spawn, FULL width:
                             // a rock draws uniformly from -driftV/2..+driftV/2
  t0: 0.8,                   // seconds before the first rock of a run
  seedRocks: 7,              // rocks already falling when a run opens, so the
                             // field does not have to be waited for
  seedYSpan: 0.7,            // ...spread over this fraction of the screen
};

/* ══ COLLISION AND DAMAGE ════════════════════════════════════════════════════
 * The pod's collision box, in design units. It is SMALL — 0.032 x 0.028 against
 * a 0.45-wide field — because the pod is a silhouette in the bottom third and
 * anything larger made near-misses read as hits.
 *
 * It is now doubly load-bearing: core/sim/hull.js decides WHICH facet a strike
 * lands on by normalising the rock's offset against this half-width, so
 * changing it changes the spread of damage across the hull as well as how often
 * damage happens. Change it deliberately.
 */
export const POD_HALF = { x: 0.016, y: 0.014 };

/* Plates lost per strike, indexed by KIND. A big rock costs three, which is the
 * figure PLATE_PRICE's break-even was measured against — eating one big rock
 * (3 plates = 36 cr) costs about five times what diverting it does. */
export const PLATES_PER_HIT = [1, 3];

/* Despawn margins, in design units beyond the field edge. Asymmetric on
 * purpose: a rock leaving the TOP has been deflected back out and should be
 * fully clear before it stops counting, whereas one leaving the bottom has
 * already passed and can go sooner. */
export const OUT = { bottom: 0.03, top: 0.06, side: 0.10 };

/* Camera shake on a hull strike. `fade` is a decay rate, not a duration. */
export const JOLT = { small: 0.005, big: 0.010, fade: 3.2 };

/* ══ DEFLECTION ══════════════════════════════════════════════════════════════
 * Every shot imparts an impulse ALONG THE SHIP->ROCK VECTOR, scaled inversely
 * with mass. One rule, both kinds, no special case.
 *
 * MASS GOES AS r-SQUARED, areal — these are flat polygons on a screen. The
 * exponent is the only free parameter separating the two failure modes: at r^3
 * the big rock is 7.32x heavier, and the impulse needed to move it at all
 * flings SMALL rocks back out of the wedge before they can take their three
 * hits. At r^2 the ratio is 3.77 and both hold. Chosen by sweeping it.
 *
 * WHAT IT ACTUALLY DOES is brake more than bend. A rock on a collision course
 * is nearly straight overhead, so the impulse is nearly straight up: sustained
 * fire visibly stalls a big rock and walks it back out of the top. The lateral
 * drift is real but it is the junior half of the effect.
 */
export const DV0 = 0.065;        // a SMALL rock's delta-v per hit, du/s
export const MASS_EXP = 2;
export const V_MAX = 0.70;       // speed clamp, so nothing tunnels

/* ══ HULL ════════════════════════════════════════════════════════════════════
 * No auto-repair. Damage stays. `platesLost` is cumulative and keeps counting
 * past the twelve the hull has, because the station bills for all of it — that
 * is what keeps "no fail state" true while still making damage cost something.
 */
export const HULL_PLATES = 12;
export const PATCH_S = 4.0, PATCHES = 4;

/* ══ AMMUNITION — TWO POOLS ══════════════════════════════════════════════════
 * One round per discharge, drawn from the TUBE if the chute is on this gun and
 * has anything in it, otherwise from the gun's INTERNAL MAGAZINE. The order is
 * core/sim/guns.js resolveShots and the model is core/sim/servicing.js's header.
 *
 * CLIP is the internal magazine's size and also the number of rounds a spare
 * clip carries — one number because they are the same object, a clip, either
 * seated in the gun or broken into the chute. Exchanging is a manual action:
 * EXCHANGE_S seconds during which that PD is down AND both consoles are out of
 * reach, because it is the same pair of hands. IT IS THE ONLY THING THAT REFILLS
 * THE MAGAZINE — nothing tops it up during a fight.
 *
 * MEASURED: a PD fires ~383 rounds over a 180 s transit. 60 rounds is ~6.4
 * exchanges per PD per transit. 7 clips = 420 rounds against ~383 fired, so a
 * hard transit very nearly empties the locker without guaranteeing it. That
 * figure is for a gun with NO chute; the fed gun spends far less of the locker
 * on exchanges and more of it through the chute, and the two guns' demands are
 * now deliberately different.
 */
export const CLIP = 60, EXCHANGE_S = 2.4, SPARES = 6;

/* ── THE RACK IS SHARED, so SPARES stopped being a per-gun number ─────────────
 * `SPARES` used to be the size of a PER-GUN spare pile (`S.pds[k].spares`), and
 * there were two of them. There is now ONE rack that both routes draw from
 * (core/sim/servicing.js), because a single shared trunk cannot draw from a
 * per-gun count. RACK_SIZE is therefore DERIVED from the two numbers that were
 * already here — 2 guns x 6 spares = 12 clips — so the total ammunition aboard
 * is EXACTLY what it was before the rack existed. Nothing is tuned by this.
 *
 * SPARES is kept, not deleted: it is still the number this is derived from, and
 * a reader who finds RACK_SIZE alone cannot tell whether 12 was chosen or fell
 * out of something. Its MEANING has changed from "spares per gun" to "the
 * per-gun share the rack was sized from", and that is the only thing to know. */
export const RACK_SIZE = PD_COUNT * SPARES;

/* The seated feed route, from the servicing bench. Feeds one round every
 * TRICKLE_S against the gun's CYCLE of 0.42 — slower than firing, which is the
 * trade: you stay on the knobs but you never quite keep up.
 *
 * TRICKLE_CAPACITY is now the depth of the READY AMMUNITION the chute holds,
 * not a delay line to be primed: it is how long the fed gun can fire before it
 * starts eating its magazine — 44 rounds is 44 x CYCLE = 18.5 s of continuous
 * fire, or (44 / (1/CYCLE - 1/TRICKLE_S)) = 65.0 s of sustained fire once the
 * chute's own 1.43 rounds/s is netted off. */
export const TRICKLE_S = 0.70;

/* ⚠ TRICKLE_CAPACITY IS NOW PER LEG, AND THE NUMBER WAS DELIBERATELY NOT
 * RETUNED. The chute became ONE TRUNK WITH TWO LEGS (core/sim/servicing.js), so
 * where there was one 44-round column there are now two — the tube ammunition
 * standing in the ship at any moment has doubled, 44 -> 88, WITHOUT ANYONE
 * CHOOSING THAT. Halving it to 22 would preserve the old total; that is a
 * balance decision and it is Panda's, not this file's, so 44 stands untouched
 * and the consequence is written down instead of quietly absorbed.
 * TRICKLE_S did not change, so the trunk still delivers one round every 0.70 s
 * TOTAL, split between the two legs — the legs are deeper, not faster. */
export const TRICKLE_CAPACITY = 44;   // rounds standing in ONE LEG when full

/* ══ ECONOMY ═════════════════════════════════════════════════════════════════
 * PLATE_PRICE is measured, not chosen to look right.
 *   BREAK-EVEN is 4.21 cr/plate — (credits given up by diverting) / (plates
 *   saved by diverting) over paired 180 s runs. Above it, diverting is the
 *   better play; 12 clears it by ~2.9x.
 *   The CEILING is ~15.4, above which even a careful run cannot pay its own
 *   repair bill and the currency stops meaning anything.
 * At 12: farming nets -180 a transit, diverting nets +116.
 */
export const PLATE_PRICE = 12;

/* ══ SERVICING GEOMETRY, as the simulation sees it ═══════════════════════════
 * The bench models these as mechanisms; the sim needs only their durations.
 * Keeping them here rather than in core/mech/ means a balance change does not
 * require touching kinematics.
 */
export const CAROUSEL_STATIONS = 6;
export const CAROUSEL_INDEX_S = 4 / 3;   // one 60-degree index
export const WELD_S = PATCH_S;           // welding a crack IS the patch action

/* ══ THE FIXED STEP ══════════════════════════════════════════════════════════
 * 120 Hz. The simulation is stepped at exactly this rate regardless of frame
 * rate (ARCHITECTURE.md C.4). Chosen over 60 because the shot cycle quantises
 * to it: at 60 Hz a 0.42 s cycle picked up ~4% jitter, which moved the
 * five-shots-per-traversal invariant around between machines.
 * MAX_FRAME_DT bounds catch-up work after a tab stall.
 */
export const FIXED_DT = 1 / 120;
export const MAX_FRAME_DT = 0.25;

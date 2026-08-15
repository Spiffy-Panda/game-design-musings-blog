/* core/mech/breech.js — the two overhead PD breech heads: latch, lever, kicker.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 * C.3 core half. Geometry is render/mech/breech.js; nothing here knows THREE.
 *
 * Ported from prototype/servicing/mech-breech.js, which modelled spec-02-breech
 * (sketches-servicing Figs 2.1-2.4). Every dimension below is that spec's; where
 * the spec marks a thing AMBIGUOUS or INVENTED the AMB number is kept, and where
 * two plates disagree the losing plate is still named.
 *
 * ── THE THREE THINGS TO KNOW BEFORE READING THE NUMBERS ─────────────────────
 *
 * 1. SECTION PLANE (AMB-2, invented). Figs 2.2/2.3/2.4 never say whether their
 *    horizontal is x or z. The head is a body of revolution, so this only
 *    decides which way the NON-axisymmetric parts face. Taken from the plates'
 *    own ergonomic argument — `A PULL TOWARD THE CHEST`, operator standing at
 *    z +0.550, AFT of the head at z +0.300 — the section is read as y-z:
 *      eject lever + ball + detent + aft pawl  ->  +z  (AFT, toward the hand)
 *      cover hinge, interlock bar, label recess ->  -z  (FORWARD)
 *      pump-down port + valve                   ->  ±x  (OUTBOARD, invented:
 *                                                   forward is already taken)
 *    Both levers therefore point aft, which is what makes ONE STANDING SPOT
 *    SERVES BOTH GUNS work.
 *
 * 2. FIG 2.4 GOVERNS THE LEVER. Arm 0.085, travel 37.97°, ball chord 0.055 —
 *    internally exact to four decimals. Figs 2.2 (0.0662 / 22.1°) and 2.3
 *    (0.055 / 30.9°) are overridden. The PIVOT, however, is Fig 2.2's r 0.065
 *    (AMB-7); Fig 2.4 has no reliable radial datum. Consequence, found by
 *    closing the linkage rather than assumed: anchored at r 0.065 the crank ->
 *    pawl link cannot be Fig 2.4's 0.0502, it has to be 0.02953 to reach.
 *
 * 3. THE RIB CLASH IS MODELLED, NOT HIDDEN (AMB-3), and units.js's open question
 *    about it now has an answer. The bench drew this rib 0.050 deep in z; the
 *    room draws 0.022 (core/units.js RIB_D, and see the ⚠ block there). At the
 *    room's number the rib spans z 0.329…0.351 and the head's Ø0.130 spans
 *    0.235…0.365, so the rib's ENTIRE web is still inside the head's footprint.
 *    The clash is real and survives the correction; only its z extent shrinks,
 *    from 0.050 to 0.022. It is the one genuine fault on this bench.
 */

import { clamp01, smooth as smoothstep, DEG } from '../math.js';
import {
  H, BREECH_FACE_Y, BREECH_AXIS_X, BREECH_AXIS_Z, RIB_Z, RIB_W, RIB_D,
} from '../units.js';
import { DIMS as CLIP } from './clip.js';

/* seg(u,a,b): a smoothstep window, 0 before a and 1 after b. Every keyframe in
 * the eject timeline is one of these; nothing here integrates. */
const ramp = (u, a, b) => clamp01((u - a) / (b - a));
const seg = (u, a, b) => smoothstep(ramp(u, a, b));

/* ════════════════════════════════════════════════════════════════════════════
   DIMENSIONS — metres, room frame, from spec-02-breech.md §5 unless marked.
   Values units.js carries are imported, never restated (R.8).
   ═══════════════════════════════════════════════════════════════════════════ */

const FACE = BREECH_FACE_Y;      // 1.800, underside of both heads
const CEIL = H;                  // 2.000
const CLIP_B0 = 1.81222;         // clip home, GRAB face (Fig 2.2 wins over Fig
const CLIP_T0 = CLIP_B0 + CLIP.LEN;   //  2.3 — spec conflict #11)
const KICK_SEAT = CLIP_T0 + 0.022;    // 1.99422 — see KICK_* below
const BAIL_TUBE = 0.0035;
const BAIL_DROP = 0.220 - 0.05667;    // 0.16333 of added leg — see BAIL_DROP

export const DIMS = {
  /* ── where the heads are. units.js, not restated. ───────────────────────── */
  AX_X: BREECH_AXIS_X,           // 0.440, mirrored about x = 0
  AX_Z: BREECH_AXIS_Z,           // 0.300
  FACE, CEIL,

  /* ── the housing ────────────────────────────────────────────────────────── */
  R_OD: 0.065,                   // Ø0.130 OD
  R_BORE: 0.046,                 // Ø0.092 bore
  R_REB: 0.0645,                 // the 0.0133-deep bottom rebate the cover sits
                                 // in. Fig 2.2 draws it at the full OD; opened
                                 // 0.5 mm so the lip is not coincident.
  Y_HTOP: 2.0678,
  Y_REB: 1.81333,

  /* ── the clip in the bore ───────────────────────────────────────────────── */
  CLIP_B0, CLIP_T0,

  /* ── retaining pawls ⑤, sliding radially in the wall ─────────────────────
   * PAWL_Y is the number the whole eject linkage is anchored on, and it is what
   * decides where the clip's retention groove has to be — see the RECONCILIATION
   * 1 block in core/mech/clip.js. Only the AFT pawl is linked to the crank; the
   * forward one is assumed yoked to it (AMB-8). */
  PAWL_Y: 1.89670,
  PAWL_H: 0.0178,
  PAWL_D: 0.01278,
  PAWL_W: 0.030,                 // circumferential width — INVENTED (AMB-8)

  /* ── eject lever ⑫, Fig 2.4 ─────────────────────────────────────────────── */
  PIV_Y: 1.86778,
  PIV_Z: 0.065,                  // = R_OD (Fig 2.2's radial datum, AMB-7)
  A_REST: 30 * DEG,              // below horizontal
  A_PULL: 68 * DEG,              // travel 37.97°, exact on Fig 2.4
  ARM: 0.085,
  CRANK: 0.0301,
  LINK: 0.02953,                 // DERIVED, not transcribed — see note 2 above
  BALL_R: 0.031428 / 2,
  PIV_BOSS_R: 0.01145,           // the pivot boss — the lever's highest point,
                                 // and the datum the trickle's collar clearance
                                 // is measured to (core/mech/trickle.js DERIVED)
  PIV_PIN_R: 0.005,
  ARM_W: 0.0206,
  ARM_D: 0.016,                  // depth INVENTED (AMB-8)
  DETENT_Y: 1.8250,
  DETENT_Z: 0.0700,

  /* ── hinged latch cover ⑪ ───────────────────────────────────────────────── */
  HINGE_Y: 1.80667,
  HINGE_Z: -0.05667,
  COVER_T: 0.01333,
  COVER_MAX: 86 * DEG,           // drawn extreme; the spec suggests 90
  CAM_Z: 0.12247,                // the cam latch on the cover's aft edge

  /* ── kicker ⑥ ─────────────────────────────────────────────────────────────
   * Fig 2.2 draws it 0.0756 long with the clip fully home; the label says 0.022
   * compressed. Conflict #1 — the LABEL and Fig 2.3 win, which forces the
   * spring's fixed seat to be an annular ledge at clip-top + 0.022 rather than
   * the chamber roof at 2.0511. INVENTED: the ledge. Its consequence is that the
   * spring bears on the clip's top-face annulus outboard of the nose field, so
   * its pitch circle opens from Ø0.0756 to Ø0.0840 to clear the noses. */
  KICK_SEAT,
  KICK_R: 0.0420,
  KICK_MIN: 0.022,
  KICK_MAX: 0.052,
  KICK_N: 8,                     // struts on the pitch circle

  /* ── catch stirrup ⑬ ──────────────────────────────────────────────────────
   * Chord 0.1467 at the face, hanging 0.05667 below it. Those two numbers define
   * one circular arc: R 0.07581, centre y 1.81914, span 150.7°. Plan form is
   * undetermined (AMB-8) — read as a wire bail in the y-z plane.
   *
   * BAIL_DROP is a departure from the plate, and it was Panda's call. As
   * dimensioned the crown sits 0.05667 below the face, which arrests the clip
   * after 0.065 of travel with 0.107 still up the bore — nothing like Fig 2.3's
   * drawn 0.210 clear. It is a fumble catcher, not an eject catch, exactly as
   * its own caption admits. Ruling: hang it below. Every drawn dimension
   * survives (R 0.07581, chord 0.1467, span 150.7°); what is added is a pair of
   * «INVENTED» drop legs carrying the same bail to 0.220 below the face. */
  BAIL_R: 0.07581,
  BAIL_TUBE,
  BAIL_ARC: 2.6306,
  BAIL_CY: 1.81914,
  BAIL_MZ: -0.07336,
  BAIL_STOW: -2.20,              // folded up forward under thrust
  BAIL_DROP,
  /* Where a falling clip stops in micro-g. The bail catches the GRAB RING, not
   * the body's grab face, so the unified clip's 0.06002 of projecting ring is
   * added — the source's clip had a recessed ring and did not need this. */
  CATCH_B: 1.74333 - BAIL_DROP + BAIL_TUBE + CLIP.TIP,

  /* ── the machine side ⑦⑧⑨ ──────────────────────────────────────────────── */
  SHUTTER_W: 0.100, SHUTTER_T: 0.01444, SHUTTER_Y: 2.0606,
  SHUTTER_SLIDE: 0.105,          // retract direction undetermined (AMB-8): read
                                 // as a plate sliding OUTBOARD
  INTERLOCK_Y: 1.9422, INTERLOCK_H: 0.2222, INTERLOCK_T: 0.0078,
  INTERLOCK_Z: -0.0728,
  INTERLOCK_DROP: 0.020,
  PORT_Y: 1.9722,
  VALVE_X: 0.1111,

  /* ── the frame rib, from units.js. See note 3 in the header. ─────────────── */
  RIB_Z: RIB_Z[2],               // +0.340 — the one the head fouls
  RIB_W, RIB_D,
  RIB_STUB_X: 0.340,             // how much of the rib is drawn, for context
  CLASH_X: 0.110,                // the caged interference volume's x extent

  /* the drop a released clip takes under thrust, and where it stops. The ring
   * lands on the deck, so the grab face stops CLIP.TIP above it. */
  DECK_DROP: CLIP_B0 - CLIP.TIP,
  G_THRUST: CLIP.G_THRUST,       // 9.81 — one place, see core/mech/clip.js

  /* channel durations, so pose() can turn phase into seconds without a clock */
  EJ_DUR: 1.4,
  OP_DUR: 1.2,
};

/* Lathe profiles, as [r, y] pairs in ROOM y (the head group offsets x and z
 * only). PORTING.md P.3: these are PURE DATA and survive a port intact; only
 * the sweep is engine work. render/mech/breech.js hands them to A.lathe(). */
export const PROFILES = {
  /* ① overhead plating, with the Ø0.130 hole the housing passes through */
  plating: [[DIMS.R_OD, CEIL], [0.105, CEIL], [0.105, CEIL + 0.012], [DIMS.R_OD, CEIL + 0.012]],
  /* ② breech housing — 0.200 below the ceiling, 0.0678 above it, with the
   *    0.0133 bottom rebate the cover seats into */
  housing: [
    [DIMS.R_REB, FACE], [DIMS.R_REB, DIMS.Y_REB], [DIMS.R_BORE, DIMS.Y_REB],
    [DIMS.R_BORE, DIMS.Y_HTOP], [DIMS.R_OD, DIMS.Y_HTOP], [DIMS.R_OD, FACE],
  ],
  /* ⑩ feed throat — Ø0.092 chamber reduced to Ø0.05111, on up to the gun */
  throat: [
    [0.02556, 2.0878], [0.02556, 2.170], [0.0378, 2.170],
    [0.0378, 2.0878], [DIMS.R_OD, DIMS.Y_HTOP], [DIMS.R_BORE, DIMS.Y_HTOP],
  ],
  /* the kicker's fixed seat ledge — the part conflict #1 forces us to invent */
  kickSeat: [
    [0.0395, KICK_SEAT], [DIMS.R_BORE, KICK_SEAT],
    [DIMS.R_BORE, KICK_SEAT + 0.005], [0.0395, KICK_SEAT + 0.005],
  ],
};

/* The two heads. AMB-1: +x is starboard, so PD-1 is at x -0.440. Flip both signs
 * if the project ever settles the other way — nothing else depends on it. */
export const HEADS = [
  { id: 'pd1', sign: -1, side: 'PORT' },
  { id: 'pd2', sign: +1, side: 'STBD' },
];

/* ════════════════════════════════════════════════════════════════════════════
   C.3 SURFACE
   ═══════════════════════════════════════════════════════════════════════════ */

export const CHANNELS = [
  /* the machine's handover: shutter bolts, interlock drops, pump valve turns.
   * Nothing moves BY HAND until this has run — ⑧'s whole job. */
  { name: 'open', dur: DIMS.OP_DUR, loop: false },
  /* Fig 2.3's three steps. Branches on gravity once the clip is free. */
  { name: 'eject', dur: DIMS.EJ_DUR, loop: true },
];

/* Part ids are `<head>.<part>`. Only the parts pose() WRITES appear here —
 * housing, plating, throat, hinge pin, torsion springs, the rib stub and the
 * clash cage are static geometry with no id, because a part that never moves
 * cannot hold a stale pose. */
const HEAD_PARTS = [
  'lever',        // rigid body on the pivot: arm + ball + crank
  'pawlA', 'pawlF',
  'link',         // the rigid 0.0295 bar; both ends known, so it is PLACED
  'cover',
  'kickSprings',  // all KICK_N struts in one group — see the note in pose()
  'kickRing',
  'clipSpent', 'clipFresh',
  'shutter', 'interlock', 'valve',
  'bail',
];
export const PARTS = HEADS.flatMap((h) => HEAD_PARTS.map((p) => `${h.id}.${p}`));

/* ── the eject timeline ──────────────────────────────────────────────────────
 * Fig 2.3's three steps, and the ORDER is load-bearing: `PAWLS RETRACT, THE
 * COVER SWINGS ON ITS PIN, AND THE KICKER SHOVES THE CLIP`.
 *
 *   0.00-0.10  LATCHED — the only state the gun can fire in
 *   0.10-0.28  lever 30° -> 68°  (the pawls come with it, through the linkage)
 *   0.20-0.40  cover swings to 86°
 *   0.36-0.46  kicker's powered 0.030
 *   0.46-      the clip is free — THIS is where gravity branches
 *   0.80-0.94  fresh clip pushed up
 *   0.84-0.96  lever returns; the pawls click shut behind the fresh clip
 */
const leverAngle = (u, armed) =>
  DIMS.A_REST + (DIMS.A_PULL - DIMS.A_REST) * armed * (seg(u, 0.10, 0.28) - seg(u, 0.84, 0.96));

const coverAngle = (u, armed) =>
  DIMS.COVER_MAX * armed * (seg(u, 0.20, 0.40) - seg(u, 0.80, 0.92));

/* The pawl is NOT scripted: it is where the rigid link puts it. Retraction, and
 * its ordering ahead of the cover, fall out of the crank geometry for free. */
function pawlFaceZ(a) {
  const cy = DIMS.PIV_Y + DIMS.CRANK * Math.sin(a);
  const cz = DIMS.PIV_Z - DIMS.CRANK * Math.cos(a);
  const dy = DIMS.PAWL_Y - cy;
  const h2 = DIMS.LINK * DIMS.LINK - dy * dy;
  return { cy, cz, z: cz + Math.sqrt(h2 > 0 ? h2 : 0) };
}

/* How far the SPENT clip has dropped below home. Powered for 0.030, then free:
 *   thrust   weight takes it at G_THRUST all the way to the deck
 *   micro-g  it coasts at the kicker's exit speed until the stirrup stops it */
function spentDrop(u, micro, armed) {
  const powered = smoothstep(ramp(u, 0.36, 0.46)) * 0.030;
  if (u <= 0.46) return powered * armed;
  const tau = (u - 0.46) * DIMS.EJ_DUR;
  const d = micro
    ? Math.min(0.030 + 0.30 * tau, DIMS.CLIP_B0 - DIMS.CATCH_B)
    : Math.min(0.030 + 0.5 * DIMS.G_THRUST * tau * tau, DIMS.DECK_DROP);
  return d * armed;
}

/**
 * C.3 pose. Pure in `phase`; returns a FRESH record every call.
 *
 * Both heads get identical values except the shutter, which slides outboard and
 * therefore takes the head's sign. Everything else is mirrored at BUILD time, so
 * one set of numbers drives both.
 */
export function pose(phase = {}, opts = {}) {
  const u = clamp01(phase.eject || 0);
  const armed = smoothstep(clamp01(phase.open || 0));   // and `op` — the same
  const op = armed;                                     // number, two meanings
  const micro = opts.gravity === 'micro-g';

  const a = leverAngle(u, armed);
  const cv = coverAngle(u, armed);
  const pw = pawlFaceZ(a);

  /* clip positions — spent, then fresh */
  let sDrop = spentDrop(u, micro, armed);
  let sZ = 0;
  if (micro) {                       // cradled, then taken by a hand
    const take = seg(u, 0.70, 0.84);
    sDrop += take * 0.26;
    sZ = take * 0.24;
  }
  const fDrop = (1 - seg(u, 0.80, 0.94)) * 0.42;
  const warm = armed < 0.05;         // still inside the machine's handover
  const sVis = warm || u < (micro ? 0.86 : 0.96);
  const fVis = !warm && u >= 0.80;

  /* the kicker follows whichever clip is in the bore */
  const active = fVis ? fDrop : sDrop;
  const kLen = Math.min(DIMS.KICK_MAX,
    Math.max(DIMS.KICK_MIN, DIMS.KICK_SEAT - (DIMS.CLIP_T0 - active)));

  /* the link bar is rigid and both ends are known, so it is placed between them
   * rather than animated on a curve of its own */
  const dy = DIMS.PAWL_Y - pw.cy;
  const dz = pw.z - pw.cz;

  const out = {};
  for (const h of HEADS) {
    const k = (part) => `${h.id}.${part}`;

    /* +a, not -a: Rx(θ)·ẑ = (0, -sinθ, cosθ), so a POSITIVE rotation carries the
     * arm down and aft. Checked against Fig 2.4's own ball heights — 1.8253 at
     * rest, 1.7890 pulled. */
    out[k('lever')] = { rot: [a, 0, 0] };

    out[k('pawlA')] = { pos: [0, DIMS.PAWL_Y, pw.z - DIMS.PAWL_D / 2] };
    out[k('pawlF')] = { pos: [0, DIMS.PAWL_Y, -(pw.z - DIMS.PAWL_D / 2)] };
    out[k('link')] = {
      pos: [0, (pw.cy + DIMS.PAWL_Y) / 2, (pw.cz + pw.z) / 2],
      rot: [Math.atan2(-dy, dz), 0, 0],
    };

    out[k('cover')] = { rot: [cv, 0, 0] };

    /* ONE part for all eight kicker struts. Each strut is built 1 m tall at
     * y = 0 on the pitch circle and parented to this group, so scaling the group
     * in y scales every strut's LENGTH and leaves the pitch circle alone — the
     * struts sit at y = 0, which scaling does not move. That turns eight
     * per-frame writes into one and removes eight chances to forget one. */
    out[k('kickSprings')] = {
      pos: [0, DIMS.KICK_SEAT - kLen / 2, 0],
      scale: [1, kLen, 1],
    };
    out[k('kickRing')] = { pos: [0, DIMS.KICK_SEAT - kLen, 0] };

    /* ④ TWO clip instances, not one. A loop that has to put a clip back where it
     * started cannot do it by teleporting the spent one home. Which of the two is
     * visible is a pure function of phase, and BOTH are positioned on every call
     * whether or not they are visible. */
    out[k('clipSpent')] = { pos: [0, DIMS.CLIP_B0 - sDrop, sZ], visible: sVis };
    out[k('clipFresh')] = { pos: [0, DIMS.CLIP_B0 - fDrop, 0], visible: fVis };

    /* ⑦⑧⑨ the machine side. `op` clamps at 1 and that end state is the SERVICING
     * state, which is the state this mechanism exists to be looked at in. */
    out[k('shutter')] = { pos: [h.sign * DIMS.SHUTTER_SLIDE * (1 - op), DIMS.SHUTTER_Y, 0] };
    out[k('interlock')] = {
      pos: [0, DIMS.INTERLOCK_Y - DIMS.INTERLOCK_DROP * op, DIMS.INTERLOCK_Z],
    };
    out[k('valve')] = { rot: [op * Math.PI / 2, 0, 0] };

    /* ⑬ deployed in micro-g, where it is the only thing that stops the clip;
     * stowed under thrust, where weight does the work and hands do the catch */
    out[k('bail')] = { rot: [micro ? 0 : DIMS.BAIL_STOW, 0, 0] };
  }
  return out;
}

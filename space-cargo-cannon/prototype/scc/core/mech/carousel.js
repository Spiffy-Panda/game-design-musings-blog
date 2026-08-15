/* core/mech/carousel.js — the six-station clip carousel: drum, shroud, port.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 * C.3 core half. Geometry is render/mech/carousel.js.
 *
 * Ported from prototype/servicing/mech-carousel.js, which modelled
 * spec-03-carousel (Figs 3.1-3.4). Where the spec marks something INVENTED or
 * AMBIGUOUS the reading taken is still flagged «INVENTED» / «CONFLICT» on the
 * spot. The calls that file made, kept verbatim because they are the reasoning:
 *
 * · HANDEDNESS: UN-MIRRORED (spec §0). SVG +x -> room +x, SVG +y -> room -y, so
 *   the presentation port sits at θ 30° on the +x side of the drum and the
 *   withdrawal is toward the room centreline — agreeing with Fig 3.4's arrow to
 *   5.6 mm. COST: Fig 3.1's printed "AFT BULKHEAD, LOOKING AFT" is then WRONG;
 *   the plate is drawn as if looking forward, from outside the pod. Honouring
 *   the caption instead swings the port to x ≈ -0.844, outboard of the flat
 *   deck, pointing the clip into the port hull and contradicting Fig 3.4.
 * · INDEX SENSE from P13: θ DECREASES 60° per step, i.e. drum.rot.z += 60°,
 *   which reads CLOCKWISE to someone in the room facing aft. Confirmed
 *   independently by Fig 3.1's own state: the two spent stations are at 270° and
 *   330°, the two that have most recently passed the port at 30°.
 * · ASSEMBLY DEPTH 0.170 (Fig 3.4, stated twice) beats Fig 3.2's drawn 0.181 /
 *   0.201. The 19.11 mm comes out of the AXLE BOSS (drawn 0.0789, modelled
 *   0.0598); every other axial dimension is exactly as drawn, shifted aft with
 *   it. The shroud's front face lands on z +1.38000 to the millimetre.
 * · Ø0.600 HOUSING IS BROKEN BY THE PLATES THEMSELVES: the grab ring sweeps to
 *   r 0.340, so the real envelope is Ø0.712. The printed Ø0.600 survives as the
 *   back can's OD and nothing else.
 * · SHROUD from Fig 3.1 (face plate, r 0.10323…0.30000, 308° of wrap, wedge cut
 *   4°->56°). NOTE THE COST: a face plate forward of a radially-sliding clip
 *   blocks nothing, so the printed "WHILE A CLIP IS UNDER THE SHROUD IT CANNOT
 *   COME OUT AT ALL" needs the peripheral skirt Fig 3.2 ghosts — and at the
 *   radius Fig 3.2 draws it, that skirt saws through the grab ring of every
 *   stowed clip. Neither plate can have both. The bench caged it and modelled
 *   nothing; there is no cage facility in this build's adapter, so it is
 *   recorded here and left unbuilt. SKIRT_* below carries its dimensions.
 * · PALETTE. Fig 3.1 flags spent stations RED. `warn` is FAULTS ONLY in this
 *   build and a spent clip is not a fault, so spent reads felt/tape.
 *
 * ── TWO THINGS THE C.3 PORT CHANGED, AND WHY ────────────────────────────────
 *
 * 1. NO WALL CLOCK. The bench's update() took a raw `t` and derived the drum
 *    angle as 60°·((floor(t/DUR) mod 6) + ease(phase)) — an accumulating index
 *    count. C.3 gives pose() a phase and nothing else. It does not need one:
 *    the drum is SIX-FOLD SYMMETRIC and every station's role is defined
 *    relative to the port, so 60°·((k mod 6) + detent) and 60°·detent put every
 *    piece of geometry in the same place for every k. Worked through: station j
 *    sits at -(30 + 60j)° in the drum frame, the station at the port is
 *    j = k mod 6, and its world angle is -30° - 60k + 60(k mod 6) + 60·detent,
 *    in which -60k + 60(k mod 6) is a multiple of 360°. The accumulator was free
 *    to drop. This is the same symmetry argument the trickle uses for its
 *    sprocket, and it is what makes a scrub seamless at the wrap.
 *
 * 2. `empties` IS AN OPTION, NOT A CLOCK. Fig 3.3 refuses to choose between two
 *    answers for where spent clips go, and Fig 3.1 silently assumes A. The bench
 *    alternated them every three indexes on the wall clock. A wall clock is not
 *    a phase, so it becomes opts.empties: 'A' | 'B', defaulting to 'A' — Fig
 *    3.1's own assumption. This is a SECOND key on opts beyond C.3's stated
 *    { gravity }; it is declared here rather than smuggled, and a caller that
 *    passes only gravity gets the plate's assumption.
 *      A · one in, one out. The port will not index until a spent clip fills the
 *          vacated station. The drum holds spent clips; "2 SPENT" is meaningful.
 *      B · one-way. Empties go elsewhere — into a bin under thrust, drifting in
 *          micro-g. The drum only dispenses and the vacated station is EMPTY.
 */

import { clamp01, smoother, DEG } from '../math.js';
import { DIMS as CLIP } from './clip.js';

/* ── the z stack, local to the carousel group (0 = bulkhead, - = forward) ─────
 * zv() takes a Fig 3.2 SVG v (900 px = 1.000 m, v 81 = the bulkhead inner face)
 * straight to the local axis, applying the 19.11 mm compression that buys the
 * stated 0.170 back off the drawn 0.18111. */
const ZS = 0.01911;
const zv = (v) => -(v - 81) / 900 + ZS;

const SHR_T = 0.008;                // «INVENTED» sheet face plate (spec §6 C)
const Z_CLIP_F = zv(244);           // -0.16200

export const DIMS = {
  /* ── where it sits (Fig 3.4 §4.2). The drum axis, room frame. ───────────── */
  AX: -0.550, AY: 1.050, AZ: 1.550,

  /* ── the z stack ────────────────────────────────────────────────────────── */
  Z_BOSS_F: zv(152),                // -0.05978  axle boss, forward end
  Z_PLATE_A: zv(150),               // -0.05756  drum plate, aft face
  Z_PLATE_F: zv(163),               // -0.07200  drum plate, forward face
  Z_STAR_F: zv(186),                // -0.09756  detent star, forward face
  Z_CLIP_A: zv(163),                // -0.07200  clip band, aft
  Z_CLIP_F,                         // -0.16200  clip band, forward
  Z_CLIP_C: zv(203.5),              // -0.11700  clip axial centreline
  SHR_T,
  Z_SHR_A: Z_CLIP_F,                // -0.16200
  Z_SHR_F: Z_CLIP_F - SHR_T,        // -0.17000  <- exactly 0.170 proud

  /* ── radii (Figs 3.1 / 3.2) ─────────────────────────────────────────────── */
  R_DRUM: 0.28000,
  R_HUB: 0.08710,
  R_SPRH: 0.05484,                  // spring housing disc
  R_TOOTH: 0.01452,                 // detent star tooth
  R_BOSS: 0.02667,
  R_BEAR: 0.01222,
  ARBOR: 0.02258,                   // winding square, side
  BS_IN: 0.10222, BS_OUT: 0.12000,  // backstop wall
  ST_IN: 0.12000,                   // station inner datum: the clip's NOSE face
  ST_OUT: 0.28000,                  // station outer: the clip's GRAB face.
                                    // ST_IN + CLIP.LEN lands on it exactly —
                                    // see RECONCILIATION 3 in core/mech/clip.js
  SHR_IN: 0.10323, SHR_OUT: 0.30000,
  LUG_R: 0.31452,                   // bolt circle
  CAN_R: 0.30000,                   // the printed Ø0.600 HOUSING
  POST_R: 0.35000,                  // «INVENTED» shroud carriers, clear of TIP_R
  TIP_R: 0.34002,                   // ST_OUT + CLIP.TIP. Presented clip's tip
                                    // lands at y = 1.050 - 0.340·sin30° =
                                    // 0.88000, the printed hand height, exactly.

  /* the retaining pawl's nose reaches the clip's groove. Fig 3.1's rim-groove
   * line is at r 0.25484; the unified clip puts the groove at mid-length, so the
   * nose reaches to r 0.200 instead. That nose is «NOT DRAWN» on any plate —
   * see RECONCILIATION 1 in core/mech/clip.js for why this end moved. */
  NOSE_R: 0.28000 - (CLIP.GROOVE_Y0 + CLIP.GROOVE_Y1) / 2,   // 0.200

  /* ── angles ─────────────────────────────────────────────────────────────── */
  WEDGE_A: 4.0, WEDGE_B: 56.0,      // the shroud cut, spec-θ degrees (52° wide)
  PORT_TH: 30.0,                    // the presented station
  STEP: 60 * DEG,
  STATIONS: 6,
  WITHDRAW: 0.160,                  // "WITHDRAWN 0.160 — CLEAR OF THE SHROUD"

  /* ── the cycle, in phase units of one index channel ──────────────────────
   * pull -> hand-off -> return -> index -> settle. Option A's "THE PORT WILL NOT
   * INDEX UNTIL A SPENT CLIP FILLS THE VACATED STATION" is why the step waits. */
  DUR: 4 / 3,
  P_OUT0: 0.00, P_OUT1: 0.28,       // the clip slides out 0.160
  P_BACK0: 0.40, P_BACK1: 0.62,     // Option A: the spent one goes back in
  P_IDX0: 0.64, P_IDX1: 0.94,       // the drum steps 60°
  PAWL_SWING: 30 * DEG,             // «INVENTED»: what a 0.025 lever needs to
                                    // lift a 0.006-deep bite clear of the land
  HUB_PAWL_SWING: 8 * DEG,

  G_THRUST: CLIP.G_THRUST,          // 9.81 — one place, see core/mech/clip.js.
                                    // The bench used 3.0 here, marked «INVENTED
                                    // — a readable fall». Both fall paths below
                                    // clamp at their destination, so they simply
                                    // arrive sooner at the shared number.

  /* ── the pocket rails, the cradle the clip lies in ───────────────────────── */
  RAIL_OUT: 0.245,                  // stopped short so they clear the pawl
  RAIL_HALF_Y: 0.048,
  PAWL_Y: 0.0505,                   // the lever rides clear of the Ø0.090 body

  /* ── OPTION B · the canvas bin (Fig 3.3) ─────────────────────────────────
   * Fig 3.3 has NO SCALE and NO ROOM PLACEMENT (spec §6 J), and the bin is on no
   * deck plan. Only the PROPORTIONS are the plate's — 2.09 : 1.64 : 1, mouth :
   * base : height. The rest is «INVENTED»: 0.376 mouth, 0.180 tall, on the deck
   * directly under the port so a clip dropped under thrust lands in it. */
  BIN_MOUTH: 0.376, BIN_BASE: 0.295, BIN_H: 0.180, BIN_Z: 1.350,
  BIN_CATCH_Y: 0.230,               // where the falling clip's middle stops

  /* ── the thing this model will not pretend to know ───────────────────────
   * The peripheral skirt Fig 3.2 ghosts, at r 0.32222…0.34889 over 0.110 of z.
   * Without something like it the printed "CANNOT COME OUT AT ALL" is untrue of
   * a face plate. At the radius drawn it saws through the grab ring of every
   * stowed clip (rings sweep to 0.34002). Dimensions kept, geometry not built. */
  SKIRT_IN: 0.32222, SKIRT_OUT: 0.34889, SKIRT_D: 0.110, SKIRT_Z: -0.108,

  /* clock spring, r 0.01290 -> 0.05161 in the hub cavity. WHICH SIDE of the
   * plate is «INVENTED» (spec §6 B): put aft, because the star already owns the
   * forward face at overlapping radii. */
  SPIRAL_R0: 0.01290, SPIRAL_R1: 0.05161, SPIRAL_TURNS: 3.5, SPIRAL_SEGS: 96,
};

/* ── outlines, as data (PORTING.md P.3) ──────────────────────────────────────
 * These are drawn polygons off the plates. They survive a port intact; only the
 * extrusion is engine work.
 *
 * RETAIN_PAWL: Fig 3.2's quad `M318 176 L338 168 L346 178 L330 190 Z` exactly as
 * drawn in (r, z), moved 0.045 tangentially so it lies ALONGSIDE the clip rather
 * than through its centreline — the radial section superimposes the two, and
 * drawn on the centreline the pawl is simply inside the clip. Fig 3.2 draws one
 * at the port and then says the other five have one too ("the pawl could fail
 * and nothing would happen"), so it rides the DRUM, not the bulkhead. */
export const OUTLINES = {
  retainPawlPivot: { r: 0.28000, z: zv(172) },     // Q10: r 0.280, z +1.44889
  retainPawlQuad: [
    [0.25333, zv(176)], [0.27556, zv(168)],
    [0.28444, zv(178)], [0.26667, zv(190)],
  ],
  /* leaf spring Q11, r 0.28889…0.30000 — a machine part, so phosphor, not the
   * plate's amber (amber is reserved for human surfaces in this build) */
  retainPawlLeaf: [[0.28889, zv(169)], [0.30000, zv(175)],
                   [0.28889, zv(181)], [0.30000, zv(187)]],

  /* the STATIC hub detent pawl (Fig 3.1 P5). Pivot at drum-frame
   * (-0.19677, -0.14839) = r 0.24645 at θ 217.0°, pin axis parallel to z, so it
   * swings in the face plane. It must NOT ride the drum. Depth 0.010 «INVENTED».
   * The drawn polygon's tip stops 0.0158 short of the star's tooth envelope —
   * drawing slack — so the two tip vertices are pulled 0.018 inward here to make
   * the engagement read as an engagement. */
  hubPawlPivot: [-0.19677, -0.14839],
  hubPawlPoly: [[-0.20323, -0.15484], [-0.18387, -0.13226],
                [-0.09355, -0.07097], [-0.08065, -0.09355]],
  hubPawlTipPull: 0.018,
  /* leaf spring `M-136 82 L-124 74 L-132 64 L-120 56`, 620 px = 1.000 m */
  hubPawlLeaf: [[-136, 82], [-124, 74], [-132, 64], [-120, 56]].map(
    ([u, v]) => [u / 620, -v / 620]),
};

/* spec-θ (SVG polar: from +x, rotating toward -y) -> a maths angle, and the
 * point at (r, θ). Exported because render/ places every static fitting with
 * them and re-deriving the sign convention at the call site is how a mirror
 * error gets in. */
export const ma = (th) => -th * DEG;
export const px = (r, th) => r * Math.cos(th * DEG);
export const py = (r, th) => -r * Math.sin(th * DEG);

/* a window that opens over [a,b] and shuts over [c,d] */
const bump = (p, a, b, c, d) =>
  smoother((p - a) / (b - a)) * (1 - smoother((p - c) / (d - c)));

/* THE DETENT EASE. A clock spring drives the step from rest, the pawl catches
 * the next tooth and stops it dead, and the drum rocks once in the detent.
 * smootherstep is the rest-to-rest drive; the sine term is the catch. Exactly 0
 * at u = 0 and exactly 1 at u = 1, so nothing drifts across cycles — which is
 * what lets the accumulator go (see note 1 in the header). */
export function detent(u) {
  const x = clamp01(u);
  return smoother(x) + Math.sin(x * Math.PI * 3) * x * x * x * (1 - x) * 0.35;
}

/* ════════════════════════════════════════════════════════════════════════════
   C.3 SURFACE
   ═══════════════════════════════════════════════════════════════════════════ */

export const CHANNELS = [
  { name: 'index', dur: DIMS.DUR, loop: true },   // one station of six, 60° exactly
  { name: 'load', dur: DIMS.DUR, loop: true },    // the withdrawal, in step with it
];

/* FULL and SPENT are two clip INSTANCES per station, not one clip whose material
 * is swapped. C.3 transforms carry visibility and nothing else — a material
 * pointer is not a transform — and the breech already sets the precedent with
 * its spent/fresh pair. The cost is fourteen clip meshes instead of seven; the
 * gain is that "which clip is showing" stays a pure function of phase with no
 * side channel, and the render half needs no per-frame material logic at all. */
const stationParts = (j) => [`st${j}.clip`, `st${j}.clipFull`, `st${j}.clipSpent`, `st${j}.pawl`];
export const PARTS = [
  'drum', 'hubPawl', 'bin',
  ...Array.from({ length: DIMS.STATIONS }, (_, j) => stationParts(j)).flat(),
  'looseHolder', 'looseFull', 'looseSpent',
];

/**
 * C.3 pose. Pure in `phase`; returns a FRESH record every call.
 *
 * opts: { gravity: 'thrust' | 'micro-g', empties: 'A' | 'B' }
 */
export function pose(phase = {}, opts = {}) {
  const p = clamp01(phase.index || 0);
  const pl = clamp01(phase.load || 0);
  const micro = opts.gravity === 'micro-g';
  const optA = (opts.empties || 'A') !== 'B';
  const D = DIMS;

  const out = {};

  /* ── the drum. Exactly 60° per cycle and back to 0, seamless because six
   *    stations are six-fold symmetric — see note 1 in the header. ────────── */
  out.drum = { rot: [0, 0, D.STEP * detent((p - D.P_IDX0) / (D.P_IDX1 - D.P_IDX0))] };

  /* ── the hub pawl: out of the star for the step, back in at the detent ──── */
  out.hubPawl = {
    rot: [0, 0, -D.HUB_PAWL_SWING *
      bump(p, D.P_IDX0 - 0.04, D.P_IDX0, D.P_IDX1 - 0.02, D.P_IDX1 + 0.02)],
  };

  out.bin = { visible: !optA };

  /* ── the port ───────────────────────────────────────────────────────────── */
  const outSlide = smoother((pl - D.P_OUT0) / (D.P_OUT1 - D.P_OUT0));
  const back = smoother((pl - D.P_BACK0) / (D.P_BACK1 - D.P_BACK0));
  const free = pl >= D.P_OUT1 && (optA ? pl < D.P_BACK1 : true);

  for (let j = 0; j < D.STATIONS; j++) {
    /* station j is built at spec-θ (PORT_TH + 60j), so j is also its distance
     * from the port in index steps: 0 = at the port, 5 = just left it. */
    const isPort = j === 0;

    /* Fig 3.1's drawn state — 4 FULL · 2 SPENT at θ 270 and 330 — presumes
     * Option A and is meaningless without it (spec §3.4 / §6 L). Under B the
     * drum never holds a spent clip; the station that has just passed the port is
     * simply EMPTY. Both are steady-state fictions: this loops, a real drum runs
     * down (Fig 3.1's own figcaption: six is "not enough"). */
    let spent = optA && (j === 4 || j === 5);
    let shown = optA || j !== 5;
    if (isPort) {
      shown = !free && (optA || pl < D.P_OUT1);
      spent = optA && pl >= D.P_BACK0;
    }

    out[`st${j}.clip`] = {
      pos: [D.ST_OUT + (isPort ? D.WITHDRAW * outSlide : 0), 0, D.Z_CLIP_C],
    };
    out[`st${j}.clipFull`] = { visible: shown && !spent };
    out[`st${j}.clipSpent`] = { visible: shown && spent };

    /* the retaining pawl lifts out of the groove for the pull and stays open
     * until the station is filled again */
    out[`st${j}.pawl`] = {
      rot: [0, isPort
        ? D.PAWL_SWING * bump(pl, D.P_OUT0 + 0.14, D.P_OUT1 - 0.02, D.P_BACK1, D.P_BACK1 + 0.06)
        : 0, 0],
    };
  }

  /* ── the loose clip: withdrawn, then A puts it back or B lets it go ────────
   * PURITY, AND THIS IS ONE OF THE TWO BUGS THAT SHIPPED. The holder's transform
   * is written on EVERY call, not only while it is visible. Assigning it inside
   * `if (free)` alone left a stale pose behind whenever the clip was hidden, so
   * the same phase gave different positions depending on which phase ran before
   * it — invisible on screen, but the contract is "pure in phase", not "pure in
   * phase wherever anyone happens to be looking". Caught by a forward-vs-
   * backward sweep: 11 transforms diverging by up to 0.597 m, all on this one
   * hidden group. Returning a fresh record makes the shape of that mistake
   * impossible to write, which is why C.3 returns a record. */
  const cx = D.WITHDRAW * Math.cos(D.PORT_TH * DEG);     // the release point,
  const cy = -D.WITHDRAW * Math.sin(D.PORT_TH * DEG);    // carousel-local
  let x = cx, y = cy, z = 0;
  let looseSpent = true;

  if (free) {
    if (optA) {
      /* A · one in, one out. Free for a moment, then the spent one goes back in
       * along the same ray — the port cannot index until it does. The return path
       * is drawn NOWHERE (spec §6 K); this is the only motion the plate's own
       * gating allows. In micro-g it does not fall: the detent and the pawl are
       * what hold a withdrawn clip, not weight. */
      const tau = Math.max(0, pl - D.P_OUT1) * D.DUR;
      const tau0 = (D.P_BACK0 - D.P_OUT1) * D.DUR;
      const fall = (s) => (micro ? 0 : 0.5 * D.G_THRUST * s * s);
      y = cy - fall(tau);
      if (pl >= D.P_BACK0) {
        x = cx * (1 - back);
        y = (cy - fall(tau0)) * (1 - back);
      }
      looseSpent = pl >= D.P_BACK0;
    } else {
      /* B · one-way. Under thrust it falls into the bin; in micro-g nothing makes
       * it go anywhere, so it is a THROWN clip drifting at whatever the hand gave
       * it. "EMPTIES BECOME FLOOR" is the printed minus on this option. */
      const w = clamp01((pl - D.P_OUT1) / (1 - D.P_OUT1));
      /* aim the clip's MIDDLE at the bin's mouth, not its origin: the clip hangs
       * out along the 30° ray, so the origin has to stop short of and above the
       * bin or half the clip ends up in the deck plating. */
      const MID = (D.ST_IN + D.TIP_R) / 2;
      const bx = px(D.TIP_R, D.PORT_TH) - MID * Math.cos(D.PORT_TH * DEG);
      const by = D.BIN_CATCH_Y - D.AY + MID * Math.sin(D.PORT_TH * DEG);
      const bz = D.BIN_Z - D.AZ - D.Z_CLIP_C;
      if (micro) {
        const e = smoother(w);
        x = cx + (bx - cx) * e; y = cy + (by - cy) * e; z = bz * e;
      } else {
        const tau = w * (1 - D.P_OUT1) * D.DUR;
        y = Math.max(by, cy - 0.5 * D.G_THRUST * tau * tau);
        x = cx + (bx - cx) * clamp01(tau * 0.7);
        z = bz * clamp01(tau * 0.7);
      }
      looseSpent = true;
    }
  }

  out.looseHolder = { pos: [x, y, D.Z_CLIP_C + z] };
  out.looseFull = { visible: free && !looseSpent };
  out.looseSpent = { visible: free && looseSpent };

  return out;
}

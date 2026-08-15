/* core/mech/trickle.js — the SEATED reload route: feed port, chute, metering head.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 * C.3 core half. Geometry is render/mech/trickle.js.
 *
 * NOT ON ANY PLATE — this one was invented for the servicing pass, against
 * design-B-trickle.md. In one line:
 *
 *     Standing gives you a magazine. Seated gives you a drip.
 *
 * A clip pushed into a feed port at the seated console trickles rounds up a
 * chute to the breech at 0.70 s a round against the gun's native 0.42 s cycle.
 * The gun is never dead and never full-rate — to get back to full rate you
 * stand. Positively driven, so it reads the same under thrust and micro-g, and
 * that is why pose() below is the ONE of the four that does not branch on
 * gravity. Keeping it that way is the design, not an omission.
 *
 * ── HOW THE ANIMATION STAYS PURE ────────────────────────────────────────────
 * A column of rounds crawling up a pipe is the classic thing that gets written
 * as `pos += speed*dt` and dies the first time a scrub runs backwards. Two
 * symmetry tricks do all the work instead:
 *
 *   ROUNDS.   Round i sits at arc length d_i = (i + 2·ease(p))·PITCH from the
 *             throat. Over one feed cycle the column advances exactly 2·PITCH,
 *             so at p->1 round i lands on the slot round i+2 held at p=0. Same
 *             parity, same branch, identical picture — the wrap is invisible and
 *             every pose is a closed form in p alone.
 *   SPROCKET. The wheel has TEETH-fold rotational symmetry, so spinning through
 *             exactly 2π/TEETH and snapping back to 0 is not a snap: the two
 *             poses are the same object. angle = (2π/TEETH)·ease(p).
 *
 * `ease` dwells for the back 38 % of the cycle, which is what makes a positively
 * indexed feed look indexed rather than poured.
 *
 * ══ THE CURVE TRAP — PORTING.md P.3, AND IT IS THE SHARP EDGE HERE ══════════
 * Every published number about this mechanism — the 2.06 m trunk, the feed
 * latency, where the run crosses each frame rib — is measured off the chute's
 * ARC LENGTH. The chute is drawn as a centripetal Catmull-Rom through the
 * waypoints below, and Godot's Curve3D is cubic Bézier with baked sampling.
 * Handing a parameter to an engine curve object and trusting it reparameterises
 * the run and moves every round in it.
 *
 * So this file evaluates the spline ITSELF, samples it to a polyline, and
 * measures arc length along that polyline. The evaluator is deliberately the
 * same construction three.js uses (nonuniform Catmull-Rom, centripetal knots
 * dt = |Δp|^0.5) so the rounds sit on the tube the adapter sweeps from the same
 * waypoints — but the arithmetic is CORE'S, it is thirty lines of add and
 * multiply, and it transliterates. The engine curve is for the visible pipe
 * only. Do not start measuring off it.
 */

import { clamp01, clamp, TAU } from '../math.js';
import { RIB_Z, SHOULDER_SEATED, MAN_H, EYE } from '../units.js';
import { DIMS as CLIP } from './clip.js';
import { DIMS as BREECH } from './breech.js';

/* ── the route, in room coordinates ──────────────────────────────────────────
 * Brief waypoints, and what was done to them:
 *
 *   1  (0.960, 0.920, -1.180)  port throat           — SUPERSEDED, see PORT_Z:
 *                                                      moved down 0.140 and aft
 *                                                      0.300 at Panda's
 *                                                      direction 2026-08-15
 *   2  (1.140, 1.400, -1.050)  rise up the stbd wall — SUPERSEDED with it; the
 *                                                      climb moved aft to
 *                                                      z -0.868 so the run does
 *                                                      not double back
 *   3  (0.990, 1.790, -0.700)  onto the F4 chamfer   — see OFFSET
 *   4  (0.990, 1.790, +0.300)  run aft, manifold     — see OFFSET
 *   5  branch to (+0.440, 1.800, +0.300) and a crossing at y 1.930 to
 *      (-0.440, 1.800, +0.300)                       — see CROSSING
 *
 * OFFSET. Waypoints 3 and 4 sit exactly on the F4 chamfer plane (x + y = 2.78).
 * A hose whose CENTRELINE is on the plating is a hose buried in the plating, so
 * they are read as the contact line and the centreline is stood off 0.038 m
 * along the facet's inward normal (-1,-1)/√2 -> (0.9631, 1.7631). Rib OD is
 * 0.060, so the ribs clear the plating by 0.008: clipped to the wall, not sunk.
 *
 * CROSSING. The crossing keeps the briefed height y 1.930. Its z DOES move. Run
 * at z +0.300 as the waypoint list implies, it would pass straight through the
 * starboard breech housing (Ø0.130 about the axis at x +0.440, z +0.300,
 * y 1.800…2.000) — the crossing has to get past the head it is not feeding. It
 * is routed forward at z ≈ +0.120 instead and swings aft again at x -0.440.
 */
const CHAM_OFF_X = 0.9631, CHAM_OFF_Y = 1.7631;   // chamfer run, stood off 0.038

/* RE-ROUTED 2026-08-15 with the port move (see PORT_Z). The old route ran
 * FORWARD to z -1.050 to climb the wall; from a port now at z -0.880 that is a
 * backtrack — the hose going forward only to come aft again. These waypoints are
 * monotonic in z instead: leave the block, go outboard, climb the starboard wall
 * in place, and only then run aft along the chamfer.
 * NOTE: this is NOT shorter than the route it replaces — see the cold-start
 * retraction on PORT_Z. Re-routed for shape, not for length. */
export const TRUNK = [
  [0.960, 0.855, -0.880],             // leaves the PD-1 port block
  [1.070, 0.950, -0.868],             // outboard past the PD-2 block
  [1.145, 1.220, -0.868],             // climbs the starboard wall
  [1.145, 1.520, -0.830],             // still on the wall, turning onto F4
  [CHAM_OFF_X, CHAM_OFF_Y, -0.700],   // onto F4, stood off 0.038
  [CHAM_OFF_X, CHAM_OFF_Y, -0.200],
  [CHAM_OFF_X, CHAM_OFF_Y, 0.280],    // the manifold (0.020 forward of the
];                                    //   brief's z, to stay off the +0.340 rib)

/* branch S — the short one, to the STARBOARD head at x +0.440 */
export const BRANCH_S = [
  [CHAM_OFF_X, CHAM_OFF_Y, 0.280],
  [0.880, 1.845, 0.295],              // climbing off the chamfer
  [0.760, 1.925, 0.300],              // onto the flat overhead
  [0.640, 1.932, 0.300],
  [0.540, 1.932, 0.300],              // lands on the collar, r 0.100 from the axis
];

/* branch P — the overhead crossing, y 1.930, to the PORT head at x -0.440 */
export const BRANCH_P = [
  [CHAM_OFF_X, CHAM_OFF_Y, 0.280],
  [0.880, 1.840, 0.230],
  [0.760, 1.922, 0.170],
  [0.300, 1.930, 0.120],              // the crossing proper, forward of both heads
  [-0.200, 1.930, 0.100],
  [-0.400, 1.930, 0.090],
  [-0.440, 1.931, 0.150],
  [-0.440, 1.932, 0.200],             // lands on the collar, r 0.100 from the axis
];

/* ── the port assembly's anchor ──────────────────────────────────────────────
 * MOVED 2026-08-15 at Panda's direction: DOWN 0.140 and AFT 0.300, judged by eye
 * in the bench rather than derived. Everything in the assembly hangs off PORT_X
 * / PORT_Z / PORTS[].y, so the move is these five numbers and the chute follows.
 *
 * What it actually buys, measured rather than assumed:
 *   · REACH — REAL, and the main gain. Aft is toward the shoulder, so the port
 *     gets NEARER; see DERIVED.reachPort1/2 below, both comfortably inside the
 *     1.321 m PD-1 CLIP latch bound that justifies the placement at all.
 *   · POSTURE — real. At y 0.780 the lower port is near armrest height, so the
 *     clip goes in on a push along the wing rather than a reach up and over it.
 *   · COLD START — **NO SAVING. THIS WAS CLAIMED HERE AND IT WAS WRONG.**
 *     The intuition was that moving aft shortens the run to the manifold. It
 *     does, but moving DOWN lengthens the climb by slightly more and the two
 *     nearly cancel: stbd 2.520 -> 2.544 m (12.6 -> 12.72 s), port 3.600 ->
 *     3.634 m (18.0 -> 18.17 s). The move COSTS ~0.1 s of latency; it does not
 *     buy any back. Left as-is because the reach gain is worth 0.1 s, but do not
 *     repeat the claim. Re-derive from DERIVED.LT/LS/LP rather than trusting it.
 */
const PORT_X = 0.960;
const PORT_Z = -0.880;                             // was -1.180
export const PORTS = [                             // stacked, matching panel C
  { y: 0.780, tag: 'PD-1' },                       // was 0.920
  { y: 0.925, tag: 'PD-2' },                       // was 1.065
];

export const DIMS = {
  PORT_X, PORT_Z,
  THROAT_MOUTH: PORT_Z + 0.082,
  THROAT_BACK: PORT_Z - 0.082,
  THROAT_R: 0.052, THROAT_LEN: 0.164,

  /* ── the conduit ────────────────────────────────────────────────────────── */
  HOSE_R: 0.0225,            // core bore — "~0.045 across"
  RIB_R: 0.0300,             // segment rib OD/2 — armoured hose, not garden hose
  RIB_PITCH: 0.130,

  /* ── the column ─────────────────────────────────────────────────────────── */
  PITCH: 0.070,              // lug pitch: one round per lug, two lugs per cycle
  TEETH: 12,
  ROUND_R_TIP: 0.0085, ROUND_R_ROOT: 0.011, ROUND_LEN: 0.030,
  FEED_S: 0.70,              // one round per cycle; the column moves 2·PITCH
  DWELL: 0.62,               // ease moves for 62 % of the cycle, then dwells

  /* ── transfer collar + metering sprocket ─────────────────────────────────
   * The collar is a 120° SADDLE, not a ring. A ring at this height would sit
   * straight through the interlock bar (spec-02 ⑧: r 0.0689…0.0767,
   * y 1.8311…2.0533, on the wall opposite the lever). The saddle is clocked onto
   * the arriving chute and leaves the lever/interlock diameter open. */
  COLLAR_Y: 1.932,           // transfer-collar band centre
  COLLAR_H: 0.060,           // band 1.902 … 1.962
  COLLAR_R: 0.092,
  NIPPLE_R: 0.020, NIPPLE_LEN: 0.052, NIPPLE_OFF: 0.082,
  SPROCKET_R: 0.026, SPROCKET_H: 0.020, TOOTH_R: 0.031,

  /* ── the manifold ───────────────────────────────────────────────────────── */
  MANIFOLD: 0.098, MANIFOLD_D: 0.110, MANIFOLD_Z: 0.280,
  CHAM_OFF_X, CHAM_OFF_Y,

  /* ── console wing, ports, rack ──────────────────────────────────────────── */
  WING_W: 0.130, WING_H: 0.430, WING_D: 0.250, WING_Y: 0.820,
  BLOCK_W: 0.150, BLOCK_H: 0.130, BLOCK_D: 0.190,
  GATE_W: 0.112, GATE_T: 0.010, GATE_LIFT: 0.058, GATE_SWING: 1.05,
  RACK_ROWS: [0.660, 0.540],
  RACK_DX: 0.052,
  CLIP_MID: CLIP.LEN / 2,    // rack + fly-clip positions are the source's CLIP
                             // CENTRES; the clip's own origin is its grab face

  /* the crossing's own clearance check, against a standing head */
  CROSS_Y: 1.930,
  MAN_TOP: MAN_H,            // standing manikin height, from core/units.js —
                             // the bench restated it as a local 1.750

  /* FRAME RIBS. spec-02 flags AMB-3, that the breech head's Ø0.130 already
   * overlaps the +0.340 rib. Nothing of this mechanism is allowed to make that
   * worse than it has to be: the manifold stops at z +0.335, branch S is held at
   * z <= +0.300, and the starboard sprocket hangs FORWARD of its branch instead
   * of aft. What remains is reported, not hidden — the collar saddle inherits
   * AMB-3 because it shares the head's footprint. */
  RIBS_Z: RIB_Z,
};

/* ── channel durations ──────────────────────────────────────────────────────*/
export const CHANNELS = [
  { name: 'insert', dur: 1.4, loop: false },        // a clip going into the port
  { name: 'feed', dur: DIMS.FEED_S, loop: true },   // ONE round up the chute
  { name: 'meter', dur: DIMS.FEED_S, loop: true },  // the sprocket tooth at the head
];

/* ════════════════════════════════════════════════════════════════════════════
   THE SPLINE, EVALUATED IN CORE — PORTING.md P.3
   Nonuniform Catmull-Rom with centripetal knot spacing, endpoints extrapolated
   as 2·p0 - p1. This is the same construction three.js builds, written out so
   the arc length below is core's own number and ports as arithmetic.
   ═══════════════════════════════════════════════════════════════════════════ */

const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/* one axis of one span: Hermite coefficients from four knots and three knot
 * spacings. `dt1` scales both tangents, which is what makes the spacing
 * nonuniform rather than a plain Catmull-Rom. */
function coeffs(x0, x1, x2, x3, dt0, dt1, dt2) {
  let t1 = (x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1;
  let t2 = (x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2;
  t1 *= dt1; t2 *= dt1;
  return [x1, t1, -3 * x1 + 3 * x2 - 2 * t1 - t2, 2 * x1 - 2 * x2 + t1 + t2];
}
const cubic = (c, t) => c[0] + c[1] * t + c[2] * t * t + c[3] * t * t * t;

/* The curve at parameter t in 0..1. NOT arc length — that is what sample()
 * below exists to convert. */
function splinePoint(P, t) {
  const l = P.length;
  const p = (l - 1) * t;
  let i = Math.floor(p);
  let w = p - i;
  if (w === 0 && i === l - 1) { i = l - 2; w = 1; }
  const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1], 2 * a[2] - b[2]];
  const p1 = P[i], p2 = P[i + 1];
  const p0 = i > 0 ? P[i - 1] : ext(P[0], P[1]);
  const p3 = i + 2 < l ? P[i + 2] : ext(P[l - 1], P[l - 2]);

  /* centripetal: dt = |Δp|^0.5, i.e. (|Δp|²)^0.25 */
  let dt1 = Math.pow(d2(p1, p2), 0.25);
  let dt0 = Math.pow(d2(p0, p1), 0.25);
  let dt2 = Math.pow(d2(p2, p3), 0.25);
  if (dt1 < 1e-4) dt1 = 1.0;
  if (dt0 < 1e-4) dt0 = dt1;
  if (dt2 < 1e-4) dt2 = dt1;

  return [
    cubic(coeffs(p0[0], p1[0], p2[0], p3[0], dt0, dt1, dt2), w),
    cubic(coeffs(p0[1], p1[1], p2[1], p3[1], dt0, dt1, dt2), w),
    cubic(coeffs(p0[2], p1[2], p2[2], p3[2], dt0, dt1, dt2), w),
  ];
}

/* 48 samples per span. The polyline's length converges from below; at 48 the
 * trunk's 2.06 m is stable to well under a millimetre, which is two orders
 * finer than anything measured off it. */
const SUB = 48;

function sample(P) {
  const n = (P.length - 1) * SUB;
  const pts = [splinePoint(P, 0)];
  const cum = [0];
  for (let i = 1; i <= n; i++) {
    const q = splinePoint(P, i / n);
    pts.push(q);
    cum.push(cum[i - 1] + Math.sqrt(d2(pts[i - 1], q)));
  }
  return { pts, cum, len: cum[n] };
}

/** Position and unit tangent at ARC LENGTH s along a sampled polyline. This is
 *  the function every published trickle number is measured with. */
export function atArc(poly, s) {
  const d = clamp(s, 0, poly.len);
  let lo = 0, hi = poly.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (poly.cum[mid] <= d) lo = mid; else hi = mid;
  }
  const span = poly.cum[hi] - poly.cum[lo];
  const f = span > 1e-12 ? (d - poly.cum[lo]) / span : 0;
  const a = poly.pts[lo], b = poly.pts[hi];
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const m = Math.hypot(dx, dy, dz) || 1;
  return {
    pos: [a[0] + dx * f, a[1] + dy * f, a[2] + dz * f],
    tan: [dx / m, dy / m, dz / m],
  };
}

export const ROUTE = {
  trunk: sample(TRUNK),
  brS: sample(BRANCH_S),
  brP: sample(BRANCH_P),
};
ROUTE.LT = ROUTE.trunk.len;
ROUTE.LS = ROUTE.brS.len;
ROUTE.LP = ROUTE.brP.len;
/* how many rounds it takes to fill the longest path, plus two for the wrap */
ROUTE.N = Math.ceil((ROUTE.LT + Math.max(ROUTE.LS, ROUTE.LP)) / DIMS.PITCH) + 2;

/* ════════════════════════════════════════════════════════════════════════════
   THE NUMBERS THIS MODEL EXISTS TO PRODUCE
   Derived at load, never transcribed. The bench printed these to the console at
   build time; core/ does not print, so they are exported and a caller displays
   them. Every one of them is measured off ROUTE's arc length.
   ═══════════════════════════════════════════════════════════════════════════ */

/* THE SEATED SHOULDER. The bench trickle used y 1.010 here and the bench manikin
 * used 0.954 — a 56 mm disagreement that made every seated-reach figure this
 * mechanism printed optimistic. core/units.js adjudicated it: 0.954, because it
 * is the one derived from a body (hip 0.450 + torso 0.504). The reach figures
 * below are therefore ~10 mm longer than the ones the bench printed, and still
 * inside the bound. */
const SHOULDER = { x: 0, y: SHOULDER_SEATED, z: EYE.z };
const reach = (x, y, z) => Math.hypot(x - SHOULDER.x, y - SHOULDER.y, z - SHOULDER.z);

/* the eject lever's swept envelope, from core/mech/breech.js rather than a
 * second copy of Fig 2.4's numbers — the bench file restated all seven of them
 * and drifted two (pivot y 1.868 vs 1.86778, ball r 0.015715 vs 0.015714). */
const ballR = (a) => BREECH.PIV_Z + BREECH.ARM * Math.cos(a);
const ballY = (a) => BREECH.PIV_Y - BREECH.ARM * Math.sin(a);

export const DERIVED = (() => {
  const { LT, LS, LP } = ROUTE;
  const perRound = DIMS.FEED_S / 2;          // the column advances 2·PITCH/cycle
  const collarBottom = DIMS.COLLAR_Y - DIMS.COLLAR_H / 2;
  const levTop = BREECH.PIV_Y + BREECH.PIV_BOSS_R;
  const ballTop = Math.max(ballY(BREECH.A_REST), ballY(BREECH.A_PULL)) + BREECH.BALL_R;

  /* which frame ribs the trunk actually crosses, walked on the polyline */
  const ribCrossings = DIMS.RIBS_Z.filter((z) =>
    ROUTE.trunk.pts.some((p) => Math.abs(p[2] - z) < DIMS.RIB_R));

  return {
    LT, LS, LP,
    roundsResident: (LT + (LS + LP) / 2) / DIMS.PITCH,
    latencyS: ((LT + LS) / DIMS.PITCH) * perRound,
    latencyP: ((LT + LP) / DIMS.PITCH) * perRound,

    /* Fig 2.4's own internal check: the ball chord should come out 0.055 */
    leverChord: Math.hypot(ballR(BREECH.A_REST) - ballR(BREECH.A_PULL),
                           ballY(BREECH.A_REST) - ballY(BREECH.A_PULL)),
    collarBottom, levTop, ballTop,
    clearToBoss: collarBottom - levTop,
    clearToBall: collarBottom - ballTop,

    /* the overhead crossing vs a standing head */
    crossUnder: DIMS.CROSS_Y - DIMS.RIB_R,
    crossClear: DIMS.CROSS_Y - DIMS.RIB_R - DIMS.MAN_TOP,

    ribCrossings,
    /* the stbd collar saddle spans ±60° about +x, so it reaches this far aft —
     * against the +0.340 rib, and against the head's own OD at 0.365. AMB-3
     * inherited, not created. */
    saddleMaxZ: 0.300 + DIMS.COLLAR_R * Math.sin(Math.PI / 3),
    headMaxZ: BREECH.AX_Z + BREECH.R_OD,

    /* seated reach, all against the 1.321 m PD-1 CLIP latch already worked
     * seated — that bound is what sites every one of these */
    reachPort1: reach(PORT_X, PORTS[0].y, PORT_Z),
    reachPort2: reach(PORT_X, PORTS[1].y, PORT_Z),
    reachRack: DIMS.RACK_ROWS.map((y) => reach(PORT_X, y, PORT_Z)),
    reachBound: 1.321,
  };
})();

/* ════════════════════════════════════════════════════════════════════════════
   C.3 SURFACE
   ═══════════════════════════════════════════════════════════════════════════ */

/* Each round is TWO nested single-axis nodes: an outer `round.<i>` carrying the
 * position and the YAW about +y, and an inner `round.<i>.tilt` carrying the
 * PITCH about +x. Aligning a round with an arbitrary chute tangent needs two
 * angles, and PORTING.md P.2 is explicit that a two-component Euler triple is
 * the one thing that silently breaks between engines. Nested single-axis nodes
 * cannot: Ry(ψ)·Rx(θ)·ŷ = (sinψ sinθ, cosθ, cosψ sinθ), which is order-proof
 * because each node has exactly one non-zero component. */
export const PARTS = [
  ...Array.from({ length: ROUTE.N }, (_, i) => [`round.${i}`, `round.${i}.tilt`]).flat(),
  'sprocketS', 'sprocketP',
  'flyClip', 'gate.0', 'gate.1',
];

/* move for DWELL of the cycle, then hold */
const ease = (p) => {
  const q = clamp01(p / DIMS.DWELL);
  return q * q * (3 - 2 * q);
};

/* the two angles that swing local +y onto a unit direction */
const swingOf = (t) => Math.atan2(t[0], t[2]);
const tiltOf = (t) => Math.acos(clamp(t[1], -1, 1));

/**
 * C.3 pose. Pure in `phase` AND in `opts`; returns a FRESH record every call.
 *
 * `opts.gravity` is accepted and IGNORED. The whole argument for this mechanism
 * is that a positively driven chute reads the same under thrust and micro-g —
 * it is sprocket-driven end to end and the ready rack is strapped, not shelved.
 * The one part that would have needed the answer is that strap, and it is
 * static geometry. Three of the four bench mechanisms branch on gravity; this
 * one deliberately does not, and adding a branch here would be undoing the
 * design.
 *
 * ══ opts.trickle — HOW MANY ROUNDS ARE ACTUALLY IN THE PIPE ═════════════════
 * `{ pd, resident, capacity }`, and it is here rather than in `phase` because
 * C.3 fixes every `phase` value at 0..1: A COUNT CANNOT CROSS AS A PHASE. C.3
 * names `opts` as the pass-through and already carries `gravity` through it, so
 * extending it is the contract-respecting route; ARCHITECTURE.md C.3 records
 * this addition.
 *
 *   pd        which PD the chute is serving. 0 -> the PORT branch (x -0.440),
 *             1 -> the STARBOARD branch (x +0.440). ONE CHUTE, ONE GUN: the
 *             column runs down ONE branch, and the old even/odd interleave that
 *             fed both is gone with it. That interleave existed on the bench,
 *             where there was no sim to say which gun was being fed; it also
 *             left the branches at 2·PITCH spacing against the trunk's 1·PITCH,
 *             which was visible as the column thinning at the manifold.
 *   resident  rounds standing in the column.
 *   capacity  what a full column holds (core/tuning.js TRICKLE_CAPACITY).
 *
 * THE COLUMN IS FRONT-ANCHORED. Occupied slots run back from the collar, so the
 * gap opens at the THROAT end — which is the end the player is sitting next to.
 * Firing removes a round from the far end and the boundary walks toward the
 * chair; a chute advance puts one back. That is the depletion, and it is drawn
 * rather than inferred.
 *
 * A ROUND THAT IS GONE IS EXPLICITLY HIDDEN, never skipped: every one of the N
 * slots gets both of its transforms written on every call, as the note below
 * insists, and absence is `visible: false` on a transform that is still fully
 * specified. Skipping is how both of the bench's shipped purity bugs happened.
 */
export function pose(phase = {}, opts = {}) {
  const e = ease(clamp01(phase.feed || 0));
  const { trunk, brS, brP, LT, LS, LP, N } = ROUTE;
  const out = {};

  /* Defaults describe a FULL column on the port branch, so a caller that knows
   * nothing about ammunition (the bench, a smoke test) still gets the picture
   * this file drew before the two-pool change rather than an empty pipe. */
  const tr = opts.trickle || {};
  const cap = tr.capacity > 0 ? tr.capacity : 1;
  const fill = clamp01((tr.resident != null ? tr.resident : cap) / cap);
  const stbd = tr.pd === 1;
  const branch = stbd ? brS : brP;
  const branchLen = stbd ? LS : LP;
  /* arc length of the whole run the rounds occupy, throat -> collar */
  const runLen = LT + branchLen;
  /* the back of the column, measured from the throat. Everything forward of
   * this is a round; everything behind it is empty pipe.
   *
   * The boundary is placed by FRACTION, not by counting slots. A full port run
   * holds (LT+LP)/PITCH slots and a full starboard run (LT+LS)/PITCH — neither
   * is exactly TRICKLE_CAPACITY, which core/tuning.js took from
   * DERIVED.roundsResident, the AVERAGE of the two. So the drawn round count is
   * within a few of the simulated one and the two ends agree exactly at empty
   * and at full. Reading a live count off the geometry would be the wrong
   * direction of dependency; the sim owns the number and this draws it. */
  const tail = (1 - fill) * runLen;

  /* ── rounds: closed form in the phase, no accumulator ─────────────────────
   * PURITY, AND THIS IS THE SECOND OF THE TWO BUGS THAT SHIPPED. Past the end of
   * its branch a round is hidden — but its transform is STILL WRITTEN, parked at
   * the branch end. `continue`-ing without writing left a stale pose from
   * whichever phase ran last, so the same phase gave a different scene depending
   * on scrub direction. Invisible on screen; the contract is "pure in phase",
   * not "pure in phase wherever someone happens to be looking". The bench caught
   * it with a 40-sample forward/reverse/shuffled sweep: 552 transforms diverging
   * by up to 0.104 m. */
  for (let i = 0; i < N; i++) {
    const d = (i + 2 * e) * DIMS.PITCH;
    let poly, s, visible = true;
    if (d <= LT) {
      poly = trunk; s = d;
    } else {
      /* ONE branch now — the one serving `opts.trickle.pd`. A round past the
       * end of it is parked at the end and hidden, transform still written. */
      const rem = d - LT;
      poly = branch;
      if (rem > branchLen) { s = branchLen; visible = false; } else { s = rem; }
    }
    /* ── OCCUPANCY. Behind the tail there is no round in that slot.
     * `d` is a closed form in (i, e) and `tail` is a closed form in the opts, so
     * this stays pure: the same (phase, opts) gives the same visibility in any
     * order, forwards or backwards. It is also seamless across the 2-PITCH wrap
     * — at e->1 round i lands exactly where round i+2 sat at e=0, on the same
     * branch, at the same `d`, so it inherits the same answer. */
    if (d < tail) visible = false;

    const at = atArc(poly, s);
    out[`round.${i}`] = { pos: at.pos, rot: [0, swingOf(at.tan), 0], visible };
    out[`round.${i}.tilt`] = { rot: [tiltOf(at.tan), 0, 0] };
  }

  /* ── sprockets: one tooth per round, TEETH-fold symmetric so it is seamless */
  const a = (TAU / DIMS.TEETH) * ease(clamp01(phase.meter || 0));
  out.sprocketS = { rot: [0, a, 0] };
  out.sprocketP = { rot: [0, a, 0] };

  /* ── the clip going in, on `insert` (loop:false, so it clamps at 1) ─────── */
  const p = clamp01(phase.insert || 0);
  /* 0.00-0.45 lifted off the rack, 0.45-0.80 pushed home, 0.80-1.00 gate shuts */
  const k = clamp01((p - 0.05) / 0.75);
  const s = k * k * (3 - 2 * k);
  const z = (DIMS.PORT_Z + 0.195) + s * (-0.205);
  const y = PORTS[0].y + (1 - s) * (DIMS.RACK_ROWS[0] - PORTS[0].y) * (1 - s * 0.35);
  out.flyClip = { pos: [DIMS.PORT_X, y, z], visible: p > 0.02 };

  /* One hand gate per port. `insert` loads PD-1, so gate 1 never moves on this
   * channel — AND IS WRITTEN ANYWAY, on every call, precisely because a part
   * that is only written inside a branch is how both of the shipped bugs
   * happened. A constant is cheap; a stale pose is not.
   *
   * (Each port also has an INNER machine gate behind a lock volume: the chute's
   * far end opens into the breech lock chamber, which spec-02 ⑨ evacuates before
   * the shutter opens, so this route crosses the pressure boundary and a single
   * sprung flap is not a seal. Those inner gates are static geometry. The brief
   * did not ask for the second gate and it is not free.) */
  const open = clamp01(p < 0.62 ? (p - 0.30) / 0.20 : (0.92 - p) / 0.16);
  out['gate.0'] = { rot: [open * DIMS.GATE_SWING, 0, 0] };
  out['gate.1'] = { rot: [0, 0, 0] };

  return out;
}

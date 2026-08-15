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
 *   ROUNDS.   Slot i sits at TOTAL ARC D_i = (i + i0 - 2 + 2·ease(p))·PITCH from
 *             the THROAT — one lattice shared by the trunk and both legs, so a
 *             round crossing the fork keeps its spacing. Over one feed cycle the
 *             column advances exactly 2·PITCH, so at p->1 slot i lands on the
 *             lattice point slot i+2 held at p=0. Same parity, same run,
 *             identical picture — the wrap is invisible and every pose is a
 *             closed form in p alone. The `- 2` is what makes that true at the
 *             BACK of a run as well as inside it; without it the column sheds
 *             its two rearmost rounds once a cycle.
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

/* ════════════════════════════════════════════════════════════════════════════
   ONE TRUNK, A FORK, TWO LEGS (_R.8) — THE RUN AS THE SIMULATION SEES IT
   ═══════════════════════════════════════════════════════════════════════════
 * Panda: "there are not two trickles but one with two outputs". The waypoints
 * above already said that — TRUNK ends at the manifold and BOTH branches start
 * on the same point — but nothing downstream read them that way. This block is
 * where the geometry is told about it.
 *
 * `LEGS[k]` IS GUN k's LEG, index for index with `S.pds` and `S.trickle.legs`.
 * The order is PORT first because `core/sim/guns.js SIDE(0)` is PD-1 and PD-1 is
 * the port head at x -0.440; the superseded `opts.trickle.pd` used the same
 * mapping ("0 -> the PORT branch, 1 -> the STARBOARD branch"), so nothing about
 * which gun is which changed when the fork arrived.
 *
 * ── EVERYTHING IS MEASURED AS TOTAL ARC FROM THE THROAT ─────────────────────
 * `a0`/`a1` are arc length from the THROAT, not from the run's own start, and
 * that is the whole trick that makes the fork look like one feed rather than
 * three pipes with three columns in them. Rounds sit on ONE lattice of PITCH
 * spacing measured from the throat, so a round crossing the fork keeps its
 * spacing to the round behind it: leg slots continue the trunk's count instead
 * of restarting it. Restarting it is what put a visible gap — or a double round
 * — at the manifold, which is the same class of defect the bench's even/odd
 * interleave had (see the struck note on pose() below).
 *
 * `holds` is how many rounds the run PHYSICALLY takes at the real lug pitch. It
 * is a geometry fact and it is deliberately NOT core/tuning.js TRICKLE_CAPACITY;
 * the relationship between the two is argued at length in pose(). */
const legRun = (pd, side, tag, poly) => ({
  pd, side, tag, poly,
  id: `leg${pd}`,                  // the part-id scope: `round.leg0.7`
  len: poly.len,
  a0: ROUTE.LT,
  a1: ROUTE.LT + poly.len,
  holds: Math.floor(poly.len / DIMS.PITCH),
});

export const LEGS = [
  legRun(0, 'P', 'PD-1', ROUTE.brP),      // the overhead crossing, x -0.440
  legRun(1, 'S', 'PD-2', ROUTE.brS),      // the short branch, x +0.440
];

/* The trunk, in the same shape as a leg, so one helper poses all three runs. */
export const TRUNK_RUN = {
  id: 'trunk', poly: ROUTE.trunk, len: ROUTE.LT,
  a0: 0, a1: ROUTE.LT,
  holds: Math.floor(ROUTE.LT / DIMS.PITCH),
};

/* How many round NODES a run needs. Not the same as `holds`:
 *   +2  the wrap headroom. A slot's arc is (i - 2 + 2e)·PITCH, so at e = 0 the
 *       two lowest slots sit BEHIND the run's start and at e = 1 they have
 *       arrived on it. Without them the column loses its two backmost rounds as
 *       the cycle closes — the original single-branch code had exactly that,
 *       hidden because it was only ever visible on a full column.
 *   +2  slack, so an off-by-one in either direction still has a node to write.
 * `i0` is the lattice index the run starts on, which is what keeps the three
 * runs on ONE lattice. */
const runSlots = (run) => {
  run.i0 = Math.floor(run.a0 / DIMS.PITCH);
  run.slots = Math.ceil(run.a1 / DIMS.PITCH) - run.i0 + 4;
  return run;
};
runSlots(TRUNK_RUN);
LEGS.forEach(runSlots);

/* All three runs, in the order pose() writes them. */
export const RUNS = [TRUNK_RUN, ...LEGS];

/* Rounds the whole conduit physically holds at the lug pitch — trunk plus both
 * legs. THE HONEST TOTAL, and the number to compare TRICKLE_CAPACITY against. */
ROUTE.HOLDS_TOTAL = RUNS.reduce((n, r) => n + r.holds, 0);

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

    /* ⚠ SUPERSEDED, AND IT IS THE SOURCE OF A LIVE MISMATCH — READ THIS BEFORE
     * QUOTING IT. `roundsResident` is the AVERAGE of the two full paths,
     * (LT + (LS+LP)/2) / PITCH = 44.13, and core/tuning.js TRICKLE_CAPACITY = 44
     * was taken from it. That was a coherent number under ONE CHUTE, ONE GUN,
     * where `resident` meant "rounds standing between the throat and the one
     * collar being fed" — a single column that really was trunk + one branch.
     *
     * It describes NOTHING under the fork. A leg is a BRANCH ONLY: the trunk in
     * front of it is shared with the other gun, so 44 is not the depth of any
     * run in this file. The three real depths are `holds*` below. The averaging
     * is also why the old geometry drew ~52 rounds for a full port column and
     * ~36 for a full starboard one against a simulated 44 — right at both ends
     * and wrong by ~15 % in the middle on whichever branch was being drawn.
     *
     * KEPT, NOT DELETED, for two reasons: core/tuning.js names this derivation
     * in prose, so deleting it would leave that comment pointing at nothing; and
     * retuning TRICKLE_CAPACITY is a balance decision and balance work is off
     * the table by standing order. pose() no longer reads it. */
    roundsResident: (LT + (LS + LP) / 2) / DIMS.PITCH,

    /* THE HONEST ANSWERS: what each run physically takes at the lug pitch. */
    holdsTrunk: TRUNK_RUN.holds,
    holdsLeg: LEGS.map((l) => l.holds),
    holdsTotal: ROUTE.HOLDS_TOTAL,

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
/* Round ids are SCOPED BY RUN — `round.trunk.3`, `round.leg0.7`, `round.leg1.2`
 * — because there are three independent columns now and a flat `round.<i>` gave
 * no way to say which run a slot belongs to. `leg<k>` is gun k's leg, so the id
 * carries the same index the simulation uses; there is nothing to look up. */
export const roundIds = (run) =>
  Array.from({ length: run.slots }, (_, i) =>
    [`round.${run.id}.${i}`, `round.${run.id}.${i}.tilt`]).flat();

export const PARTS = [
  ...RUNS.map(roundIds).flat(),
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
 * `{ capacity, legs }`, and it is here rather than in `phase` because C.3 fixes
 * every `phase` value at 0..1: A COUNT CANNOT CROSS AS A PHASE. C.3 names `opts`
 * as the pass-through and already carries `gravity` through it, so extending it
 * is the contract-respecting route; ARCHITECTURE.md C.3 records this addition.
 *
 *   capacity  what a full LEG holds in the SIMULATION (core/tuning.js
 *             TRICKLE_CAPACITY). Read only for the no-opts default; the drawn
 *             column is a COUNT, not a fraction of this. See below.
 *   legs      [{ pd, resident }] — ONE PER GUN, index k is gun k, ALL LIVE AT
 *             ONCE.
 *
 * The `pd` and `resident` compatibility fields this function used to read are
 * GONE from both ends, as app/boot.js said they should be once `legs` was read.
 *
 * ══ WHAT IS DRAWN WHERE — ONE TRUNK, A FORK, TWO LEGS (_R.8) ════════════════
 * The struck note that used to sit here argued ONE CHUTE, ONE GUN and it is
 * deleted rather than struck, because the code that made it readable is gone
 * too; core/sim/servicing.js keeps the reversal in full. One line of it is worth
 * carrying forward, because it is a warning to whoever touches this next:
 *
 *   ~~"the old even/odd interleave that fed both ... left the branches at
 *   2·PITCH spacing against the trunk's 1·PITCH, which was visible as the column
 *   thinning at the manifold."~~
 *
 * That is NOT how two live legs are drawn. What is done instead: every slot in
 * all three runs sits on ONE lattice of PITCH spacing MEASURED FROM THE THROAT
 * (see the LEGS/TRUNK_RUN block above). A leg's slot indices continue the
 * trunk's count rather than restarting it, so nothing thins or doubles: measured
 * over a 121-sample cycle, the spacing WITHIN every run is PITCH to 6e-16 m.
 *
 * ⚠ ONE PLACE WHERE IT CANNOT BE EXACT, MEASURED RATHER THAN ASSERTED AWAY. The
 * runs do not end on lattice points — LT/PITCH is 29.43 and (LT+LP)/PITCH is
 * 51.92 — so a column front-anchored at each collar leaves a sub-pitch remainder
 * at the fork, and for part of each cycle that remainder swallows one lattice
 * point. THE GAP ACROSS THE FORK IS THEREFORE 0.070…0.140 m rather than a flat
 * 0.070. It is not fixable by rearranging the anchors (any arrangement moves the
 * remainder somewhere; the collar end is the end that has to be right, because
 * that is the end the depletion is read off). It is also very largely hidden:
 * the manifold is an opaque 0.098 box centred on the fork. Recorded so the next
 * reader who measures it knows it was found and left, not missed.
 *
 * ══ HOW MANY ROUNDS EACH RUN SHOWS, AND THE MISMATCH IT SETTLES ═════════════
 * THE COUNT IS DRAWN, NOT A FRACTION. Each run is given an integer occupancy and
 * shows EXACTLY that many rounds — the boundary is placed by counting slots off
 * the front, not by scaling a fill fraction onto a run length. The old code
 * scaled `resident/capacity` onto (LT + branch), which is why a full column drew
 * ~52 rounds against a simulated 44 and was ~15 % out through the middle. There
 * is no fraction left to be wrong.
 *
 *   LEG k  shows min(resident_k, LEGS[k].holds) rounds, front-anchored at the
 *          COLLAR. `holds` is what the branch physically takes at the lug pitch:
 *          22 on the port leg, 6 on the starboard one.
 *   TRUNK  shows the BACK-PRESSURE — the rounds that belong to the legs and do
 *          not fit in them, sum_k max(0, resident_k - holds_k), capped at the
 *          trunk's own 29 — front-anchored at the FORK. The trunk is shared, so
 *          a round standing in it has not been forked yet and belongs to no
 *          particular gun, which is exactly what a shared queue backing up is.
 *
 * So drawn total == simulated total EXACTLY, at every value, until the conduit
 * is physically full at DERIVED.holdsTotal = 57 rounds, past which it saturates
 * looking full. THE REMAINING DISAGREEMENT IS REAL AND IS NOT THIS FILE'S TO
 * FIX: core/tuning.js TRICKLE_CAPACITY is 44 PER LEG, so two full legs are 88
 * rounds in a conduit that takes 57. 44 came from DERIVED.roundsResident, which
 * measured trunk + one branch back when there was one column; it describes no
 * run that exists now. Changing it is a balance decision and balance work is off
 * the table by standing order — so the geometry saturates honestly and says so
 * here instead of quietly inventing spacing to make 88 fit.
 *
 * THE COLUMN IS FRONT-ANCHORED, on every run. Occupied slots run back from the
 * far end, so the gap opens at the end nearest the chair. Firing removes a round
 * from the collar and the boundary walks back toward the fork; a chute advance
 * puts one back. That is the depletion, and it is drawn rather than inferred.
 *
 * A ROUND THAT IS GONE IS EXPLICITLY HIDDEN, never skipped: every slot of every
 * run gets both of its transforms written on every call, as the note below
 * insists, and absence is `visible: false` on a transform that is still fully
 * specified. Skipping is how both of the bench's shipped purity bugs happened.
 */
export function pose(phase = {}, opts = {}) {
  const e = ease(clamp01(phase.feed || 0));
  const out = {};

  /* ── the occupancies, one integer per run ─────────────────────────────────
   * With no `opts.trickle` at all — the bench, a smoke test — every run is drawn
   * FULL, so a caller that knows nothing about ammunition gets a loaded chute
   * rather than an empty pipe. That is the same courtesy the old default paid,
   * expressed as counts instead of a fraction. */
  const tr = opts.trickle || {};
  const legsIn = Array.isArray(tr.legs) ? tr.legs : null;

  let overflow = 0;
  const legOcc = LEGS.map((leg, k) => {
    if (!legsIn) return leg.holds;
    const src = legsIn[k];
    const resident = src && Number.isFinite(src.resident) ? Math.max(0, src.resident) : 0;
    overflow += Math.max(0, resident - leg.holds);
    return Math.min(resident, leg.holds);
  });
  const trunkOcc = legsIn ? Math.min(overflow, TRUNK_RUN.holds) : TRUNK_RUN.holds;

  /* ── rounds: closed form in the phase, no accumulator ─────────────────────
   * PURITY, AND THIS IS THE SECOND OF THE TWO BUGS THAT SHIPPED. Off the end of
   * its run a round is hidden — but its transform is STILL WRITTEN, parked at
   * the run's end. `continue`-ing without writing left a stale pose from
   * whichever phase ran last, so the same phase gave a different scene depending
   * on scrub direction. Invisible on screen; the contract is "pure in phase",
   * not "pure in phase wherever someone happens to be looking". The bench caught
   * it with a 40-sample forward/reverse/shuffled sweep: 552 transforms diverging
   * by up to 0.104 m.
   *
   * `D` is TOTAL ARC FROM THE THROAT and `run.i0` is the lattice index the run
   * starts on, so all three columns share one lattice — see the LEGS block. The
   * `- 2` is the wrap headroom: at e -> 1 slot i has landed exactly where slot
   * i+2 sat at e = 0, on the same lattice point, so the picture at e = 1 and the
   * picture at e = 0 are the same set of arc lengths and the wrap is invisible.
   * Without the two extra slots the column silently shed its two backmost rounds
   * once per cycle.
   *
   * Visibility is `back < D <= a1`, and because a1 - back is EXACTLY occ·PITCH
   * the number of lattice points in that half-open interval is exactly `occ` for
   * every e. That is what makes the drawn count equal the simulated count rather
   * than approximate it. */
  const poseRun = (run, occ) => {
    const back = run.a1 - occ * DIMS.PITCH;
    for (let i = 0; i < run.slots; i++) {
      const D = (i + run.i0 - 2 + 2 * e) * DIMS.PITCH;
      const visible = D > back && D <= run.a1;
      const at = atArc(run.poly, clamp(D - run.a0, 0, run.len));
      out[`round.${run.id}.${i}`] = { pos: at.pos, rot: [0, swingOf(at.tan), 0], visible };
      out[`round.${run.id}.${i}.tilt`] = { rot: [tiltOf(at.tan), 0, 0] };
    }
  };
  poseRun(TRUNK_RUN, trunkOcc);
  LEGS.forEach((leg, k) => poseRun(leg, legOcc[k]));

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

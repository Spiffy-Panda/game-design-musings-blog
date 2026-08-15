/* core/mech/welder.js — the seam welder, its wall bracket, and a hull crack.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 * C.3 core half. Geometry is render/mech/welder.js.
 *
 * Ported from prototype/servicing/mech-welder.js, which modelled spec-01-welder
 * (sketches-servicing Figs 1.1-1.5). Every number is metres in the room frame
 * and traceable to a line of that spec. Where the spec marks something INVENTED
 * or AMBIGUOUS the reading taken is flagged «INVENTED» on the spot.
 *
 * ── THREE THINGS THIS FILE COMMITS TO, ALL FROM THE SPEC'S DISAGREEMENT LIST ─
 *
 * · THE BEAD ADVANCES ON THE CHORD, NOT ON THE DEVELOPED PATH.
 *   0.040 m/s x 2.74 s = 0.1094 = the plate's "0.110 OF 0.200 SEALED · 2.8 s
 *   IN", where 0.200 is the end-to-end CHORD. The polyline's developed length is
 *   0.2233 — 11.5 % longer. Advance along the path and every printed time on the
 *   plate goes wrong. So `d` below is a CHORD distance and the bead front is the
 *   point on the polyline whose projection onto the chord axis equals d. The
 *   `bead` channel is 5.00 s, which is 0.2002/0.040 exactly: one full crack per
 *   loop, at the plate's rate, in real time.
 * · PLATE THICKNESS IS 0.004 (D1). The plates draw 0.064 / 0.0145 / 0.004 on
 *   three different figures. Only 4.0 mm makes "PENETRATION 3.0 OF 4.0 — 75 % OF
 *   A PLATE, NOT A PLATE" mean anything, so the crackable skin is 4.0 mm.
 * · THE TOOL PARTITION COMES FROM FIG 1.3, NOT FIG 1.2 (D10).
 *
 * ── WHAT THE PORT CHANGED ───────────────────────────────────────────────────
 *
 * 1. THE RIB IS THE ROOM'S, AND IT MOVED. The bench drew its own frame rib here
 *    0.055 deep in z and 0.024 proud, because the shell it ran in did not draw
 *    ribs. render/fixtures.js draws all four ring frames now, at core/units.js's
 *    RIB_W 0.055 across the section and RIB_D 0.022 in z — so this mechanism
 *    draws NO rib, and the two numbers it had are gone rather than reconciled.
 *    THAT MAKES A NEW CLASH VISIBLE, and it is left visible: the room's rib
 *    stands 0.055 INBOARD of the plating, and the bracket's base plate is 0.021
 *    thick and flush on the wall across z 0.203…0.543 — which contains the rib
 *    at 0.329…0.351. The plate cannot be flush and cross the rib. It wants a
 *    notch or a stand-off, and the plate is not drawn with either.
 * 2. OPACITY. Four of this mechanism's surfaces fade rather than move. A C.3
 *    Transform has no opacity field and inventing a fifth contract is not on, so
 *    the pose records for those parts carry an EXTRA `opacity` key. It is inert
 *    to anything that only knows C.3 — the adapter's applyPose() reads pos/rot/
 *    scale/visible and ignores the rest — and render/mech/welder.js reads it.
 *    THE SOURCE BUG THIS REPLACES: the bench shared ONE halo material between
 *    panels A and B and wrote `.opacity` from both, so A rendered at whatever B
 *    last wrote. Every fading surface here gets its own material.
 */

import { clamp01, smooth, TAU } from '../math.js';
import { W, RIB_Z, RIB_W, RIB_D } from '../units.js';

/* ── the crack, facet-local (a along the run, b across it) ── spec §4.1 ────── */
export const CRACK = [
  [0.0000, 0.0000], [0.0257, 0.0100], [0.0486, -0.0057],
  [0.0743, 0.0043], [0.1000, -0.0114], [0.1257, -0.0014],
  [0.1486, 0.0129], [0.1743, 0.0029], [0.2000, -0.0086],
];

const CHORD = Math.hypot(0.2000, -0.0086);        // 0.20018 — the printed 0.200
const UHAT = [0.2000 / CHORD, -0.0086 / CHORD];
const SEGL = [], CUM = [0];
for (let i = 0; i < CRACK.length - 1; i++) {
  SEGL.push(Math.hypot(CRACK[i + 1][0] - CRACK[i][0], CRACK[i + 1][1] - CRACK[i][1]));
  CUM.push(CUM[i] + SEGL[i]);
}
const DEV = CUM[CUM.length - 1];                  // 0.2233 developed
const DIME_PITCH = 0.006;                         // D4: the PRINTED stacked-dime
const NDIME = Math.floor(DEV / DIME_PITCH);       //     pitch, not the drawn 0.0091

export const DIMS = {
  /* ── the room-frame anchors ─────────────────────────────────────────────── */
  WALL_X: -W,                 // -1.200, F7 port wall, inner (cabin) face
  SKIN: 0.004,                // D1: the pressure skin is 4.0 mm
  RIB_Z: RIB_Z[2],            // +0.340 — "FRAME RIB z +0.340"
  RIB_W, RIB_D,               // the ROOM's rib, for the clash cage only

  AXIS_X: -1.1137,            // stowed tool axis (B-B)
  AXIS_Y: 1.050,              // "1.050 TO DECK" (D11: not 1.032)
  MOUTH_Z: 0.5335,            // mouth-ring outer face, stowed
  ROLL: -0.646,               // ≈ -37° «INVENTED» — §8.2, inferred from
                              // foreshortening (33-40°), never stated

  /* ── the crack and the bead ─────────────────────────────────────────────── */
  CHORD, DEV, DIME_PITCH, NDIME,
  UHAT_A: UHAT[0], UHAT_B: UHAT[1],
  CRACK_Y0: 0.620,            // sits the run inside crack 1's drawn band
                              // (y 0.56…0.98, Fig 1.1)
  BEAD_RATE: 0.040,           // m/s OF CHORD
  DIME_W: 0.003, DIME_H: 0.0037, DIME_L: 0.006,   // 0.012 across, 0.003 proud
                              // (D3: the drawn crown apex is only 1.5, but the
                              // dimension and both plates say 3.0), 0.006 along
  SLIVER: [0.0016, DIME_PITCH * 1.05, 0.0032],    // the open crack, one warn
                              // sliver barely proud so it reads at all
  TRIGGER_PULL: 0.20,         // rad «INVENTED» (§8.10 — only "0.030 GLOVE
                              // CLEARANCE" is given)

  /* ── the three crack windows ────────────────────────────────────────────
   * On F7 forward of the bracket. Fig 1.4's panels are unlabelled and generic
   * (§8.3): putting all three states on one wall is a BENCH convention, not the
   * plate's. A is open, B is welding, C is sealed. */
  PANEL_Z: [-0.20, -0.55, -0.90],
  PANEL_W: 0.260, PANEL_H: 0.251,
  SEAM_OFF: 0.0486,           // 4.8: the riveted seam runs 0.0486 across
  HALO_W: 0.148, HALO_H: 0.246,
  HALO_OPACITY: 0.10,
  PLUME_N: 4,                 // 4 wisps over a full 0.200 of open seam (Fig 1.4
  PLUME_R: 0.0075, PLUME_H: 0.054,   // panel A), ≈1 per 0.05 m — so they go out
                                     // as the bead comes up
  ARC_R: 0.013,
  HEAT_W: 0.074, HEAT_H: 0.229, HEAT_TILT: 0.0262,   // C: rotated 1.5°. Whether
                              // it ever fades is not stated (§8.23); here it is
                              // permanent, like the scar.

  /* ── the bracket, on F7 at z +0.340 (§2) ─────────────────────────────────
   * 2.1 base plate — 0.340 (z) x 0.232 (y) x 0.021 (x), flush on F7. Its centre
   * is z +0.373: 0.033 AFT of the rib, not centred on it. */
  PLATE_T: 0.021, PLATE_Y: 0.2323, PLATE_Z: 0.3403,
  PLATE_CY: 1.005, PLATE_CZ: 0.373,
  /* 2.3 bolts x4 — Ø0.013, heads on the plate face.
   * D2: MODELLED WHERE DRAWN, AND THEY MISS THE RIB. The room's rib spans
   * z +0.329…+0.351; these sit at z +0.5206 / +0.2255, i.e. 0.10-0.17 m away on
   * bare skin — flatly against "BOLTED TO THE FRAME RIB, NOT TO SKIN". Drawing
   * them where the plate draws them is the only way a reader sees the
   * contradiction. (The bench measured 0.15-0.18 against a rib 2.3x too deep;
   * on the room's rib the near bolt is 0.104 clear, which is worse, not better.) */
  BOLT_R: 0.0065, BOLT_LEN: 0.006,
  BOLT_Z: [0.5206, 0.2255], BOLT_Y: [1.0984, 0.9113],

  /* 2.4 spring jaws x2 — 270° C-springs, mouth 0.048 facing inboard (+x),
   * 1.2 mm stock (D15: the drawn 4.0 mm is stroke weight), 0.0226 wide in z. */
  JAW_STOCK: 0.0006, JAW_W: 0.0226, JAW_FLARE: 0.0165, JAW_FLARE_R: 0.0011,
  JAW_REAR_R: 0.0339, JAW_REAR_Z: 0.292,      // bubble 3, the one B-B cuts
  JAW_FWD_R: 0.0645,                          // bubble 2 «INVENTED» — snug on
  JAW_FWD_X: -1.09265, JAW_FWD_Y: 1.02205,    // the barrel+bottle bundle. The
  JAW_FWD_Z: 0.4287,                          // elevation draws 0.158 tall
                                              // (R 0.079), looser than the
                                              // bundle needs; the drawn height
                                              // includes the flare tips.

  /* 2.7 spare bottle + clips. Ø0.052 per D5 (the spare is drawn 0.048 on the
   * same plate as a 0.052 tool bottle — one bottle, one diameter). Its x is
   * never drawn «INVENTED»: resting on the base plate, 0.004 clear of it. */
  SPARE_X: -1.1490, SPARE_Y: 0.929, SPARE_Z: 0.4150,
  BOTTLE_R: 0.026, BOTTLE_BODY: 0.1335,
  CLIP_Z: [0.5239, 0.3061],
  ANCHOR: [-1.1745, 0.930, 0.2255],           // 2.8 tether anchor «INVENTED»
                                              // (§8.13): the 0.9 m lanyard's
                                              // length is given, its anchor is
                                              // never drawn
  EYE: [-1.1251, 1.0651, 0.2135],             // tether eye, in room coordinates

  /* ── the tool, in its own frame (§3) ─────────────────────────────────────
   * +z = u (aft from the mouth face), +y = v (tool "up"), +x = w (out of Fig
   * 1.3's page). The stow transform is a yaw of π — which sends +u to room -z,
   * the nozzle pointing AFT «INVENTED ORIENTATION» (§8.1: derived from "LOOKING
   * OUTBOARD"; if that reading is wrong every z in the bracket mirrors about
   * z +0.340) — then the roll about the tool axis. */
  MOUTH_R: 0.0263, MOUTH_T: 0.0105,
  SHROUD_R0: 0.01685, SHROUD_R1: 0.0242, SHROUD_LEN: 0.0842, SHROUD_CZ: 0.0526,
  PRONG_N: 3, PRONG_R: 0.0016,
  PRONG_IN: 0.0245, PRONG_OUT: 0.0285, PRONG_KNEE: -0.012, PRONG_TIP: -0.0358,
  BARREL_R: 0.017, BARREL_LEN: 0.0927, BARREL_CZ: 0.1411,
  BODY_R: 0.029, BODY_LEN: 0.1242, BODY_CZ: 0.2474,
  FILLET: 0.0147, FILLET_CZ: 0.3095,
  SLUNG_V: -0.070, BOTTLE_CZ: 0.13265,        // Fig 1.3's offset, D13
  REG: [0.030, 0.0432, 0.0274], REG_CZ: 0.2390,
  STRAP_R: 0.0272, STRAP_TUBE: 0.0018, STRAP_Z: [0.0863, 0.1684],
  GRIP: [0.034, 0.1142, 0.0568], GRIP_V: -0.0883, GRIP_CZ: 0.284,
  GRIP_RAKE: -0.1676,         // raked 9.6° aft of -v. The rake check: a
                              // half-length of 0.0571 tipped 9.6° puts the heel
                              // centre at u 0.2935, exactly where the plate
                              // draws it. Depth in w is «INVENTED» (§8.15).
  TRIG_V: -0.040, TRIG_CZ: 0.2335, TRIG_BLADE: [0.016, 0.042, 0.008],
  GAUGE_R: 0.01685, GAUGE_CZ: 0.2779, GAUGE_V: 0.0589, GAUGE_STEM: 0.0405,
  NEEDLE_ANGLE: -0.68,        // the drawn +39° ≈ 71 % of the 180° sweep. THE
                              // NEEDLE IS STATE, NOT MOTION: a needle sweeping
                              // with the bench clock would invent a consumption
                              // model the plates do not give, so it is parked.
  LAMP_R: 0.00525, LAMP_X: -0.0292, LAMP_V: 0.0105, LAMP_CZ: 0.2968,
  TETHER_EYE_R: 0.0063, TETHER_EYE: [0, 0.0189, 0.3200],

  /* the 0.210 stores-rack clash (§2.10 / §8.25) is PROSE ONLY — the rack is
   * never drawn or dimensioned anywhere on the page and which axis the 0.210
   * runs along is unknown. Reserved, not modelled. */
  RACK_CLASH: [0.100, 0.232, 0.210, -W + 0.050, 1.005, 0.6482],
};

/* the lanyard, 0.9 m, so it must hang in a bight. BOTH runs are «INVENTED» in
 * shape; the two exist so gravity has something to say. */
export const LANYARD_THRUST = [
  DIMS.EYE,
  [-1.140, 0.900, 0.222], [-1.152, 0.720, 0.220],
  [-1.160, 0.612, 0.221], [-1.168, 0.740, 0.224], DIMS.ANCHOR,
];
export const LANYARD_MICRO = [
  DIMS.EYE,
  [-1.060, 1.120, 0.190], [-0.962, 1.030, 0.262],
  [-1.005, 0.938, 0.300], [-1.098, 0.918, 0.248], DIMS.ANCHOR,
];

/* the nozzle cradle outline (2.6) — "SCALLOPED, KEEPS THE MOUTH OFF THE PLATE".
 * DEPARTURE FROM THE DRAWING, DELIBERATE. The elevation cuts its V notch into
 * the cradle's FORWARD face (apex z +0.5174, y 1.050, depth 0.0161). A
 * forward-facing V cannot cradle a cylinder that runs along z — and the drawn
 * block, extruded in x, would pass straight through the nozzle. So the same
 * 0.0452 x 0.0710 outline and the same 0.0161 notch depth are kept, with the V
 * turned 90° onto the INBOARD (+x) face where it can actually take the nozzle,
 * and the block clipped at x -1.140 so it stops under the mouth ring. Depth in
 * x is «INVENTED» either way (§8.5). */
export const CRADLE = [
  [-1.1790, 1.0145], [-1.1400, 1.0145],
  [-1.1400, 1.0277], [-1.1561, 1.0500],   // V flank + apex
  [-1.1400, 1.0723], [-1.1400, 1.0855],
  [-1.1790, 1.0855],
];
export const CRADLE_DEPTH = 0.0452, CRADLE_Z = 0.5013;

/* the trigger guard, root u 0.2232 -> the grip at u 0.3011, bow at v -0.114 */
export const GUARD = [
  [0, -0.030, 0.2232], [0, -0.085, 0.2300], [0, -0.114, 0.2520],
  [0, -0.108, 0.2850], [0, -0.085, 0.3011],
];
/* the jumper hose — the tool's ONLY flexible run: there is no umbilical (§3.4) */
export const JUMPER = [
  [0, -0.0480, 0.2527], [0, -0.0380, 0.2740], [0, -0.0260, 0.2620],
  [0, -0.0210, 0.2400], [0, -0.0290, 0.2320],
];

/* ── walking the crack ──────────────────────────────────────────────────────*/

/** Point, tangent and CHORD coordinate at developed arc length s. */
export function walk(s) {
  const t = Math.max(0, Math.min(DEV, s));
  let i = 0;
  while (i < SEGL.length - 1 && t > CUM[i + 1]) i++;
  const f = (t - CUM[i]) / SEGL[i];
  const p = CRACK[i], q = CRACK[i + 1];
  const a = p[0] + f * (q[0] - p[0]);
  const b = p[1] + f * (q[1] - p[1]);
  return {
    a, b,
    ta: (q[0] - p[0]) / SEGL[i], tb: (q[1] - p[1]) / SEGL[i],
    c: a * UHAT[0] + b * UHAT[1],          // <- the chord coordinate
  };
}

/** Developed arc length at which the CHORD coordinate equals d — the inverse of
 *  walk().c. Monotonic (a increases along every segment), so one walk of the
 *  eight segments solves it exactly: no iteration, no state, pure in d. */
export function frontS(d) {
  for (let i = 0; i < SEGL.length; i++) {
    const c0 = CRACK[i][0] * UHAT[0] + CRACK[i][1] * UHAT[1];
    const c1 = CRACK[i + 1][0] * UHAT[0] + CRACK[i + 1][1] * UHAT[1];
    if (d <= c1 || i === SEGL.length - 1) {
      const f = c1 > c0 ? clamp01((d - c0) / (c1 - c0)) : 0;
      return CUM[i] + f * SEGL[i];
    }
  }
  return 0;
}

/** The chord coordinate of dime/sliver n — what decides whether it is buried
 *  yet. Build-time data for render/, and the same walk pose() uses. */
export const dimeAt = (n) => walk((n + 0.5) * DIME_PITCH);
export const wispAt = (n) => walk((n + 0.5) * DEV / DIMS.PLUME_N);

/* ════════════════════════════════════════════════════════════════════════════
   C.3 SURFACE
   ═══════════════════════════════════════════════════════════════════════════ */

export const CHANNELS = [
  { name: 'arc', dur: 0.50, loop: true },    // the arc flicker
  { name: 'bead', dur: 5.00, loop: true },   // 0.2002 m of chord at 0.040 m/s
];

/* Panels A and C are STEADY STATES — d is pinned at 0 and at CHORD — so all of
 * their cracks, dimes, halo and heat tint are built in their final condition and
 * carry no part id at all. A part that cannot change cannot hold a stale pose,
 * and not declaring it is stronger than declaring it and writing it every frame.
 * The exception is A's four plume wisps, which bob on the bead channel. */
export const PARTS = [
  'trigger', 'lanyardThrust', 'lanyardMicro',
  ...Array.from({ length: DIMS.PLUME_N }, (_, i) => `a.wisp.${i}`),
  ...Array.from({ length: NDIME }, (_, i) => `b.crack.${i}`),
  ...Array.from({ length: NDIME }, (_, i) => `b.dime.${i}`),
  ...Array.from({ length: DIMS.PLUME_N }, (_, i) => `b.wisp.${i}`),
  'b.halo', 'b.arc',
];

/**
 * C.3 pose. Pure in `phase`; returns a FRESH record every call.
 *
 * Four parts carry an extra `opacity` key — see note 2 in the header. It is
 * additive to the Transform, not a replacement for any of its fields.
 */
export function pose(phase = {}, opts = {}) {
  const pb = clamp01(phase.bead || 0);
  const pa = clamp01(phase.arc || 0);
  const micro = opts.gravity === 'micro-g';
  const out = {};

  /* the arc flicker — continuous across the channel wrap, pure in pa */
  const flick = 0.55 + 0.45 * Math.abs(Math.sin(pa * TAU * 3 + Math.sin(pa * TAU) * 1.7));

  /* the trigger is held for the run and let go at the end. "LET GO HERE AND IT
   * STAYS HERE" — release freezes d; on this loop the channel restarts it. */
  const pull = smooth(pb / 0.05) * (1 - smooth((pb - 0.94) / 0.06));
  out.trigger = { rot: [-DIMS.TRIGGER_PULL * pull, 0, 0] };

  /* micro-g: the lanyard floats instead of hanging. Read every call. */
  out.lanyardThrust = { visible: !micro };
  out.lanyardMicro = { visible: micro };

  /* condensate curls inboard and up under thrust; straight out in micro-g,
   * where nothing tells it which way is up */
  const wispRot = [0, 0, micro ? -Math.PI / 2 : -Math.PI / 2 + 0.61];
  const wispScale = (n, open) => {
    /* a slow bob on the bead channel — no accumulator, pure in pb */
    const bob = 1 + 0.16 * Math.sin(TAU * (pb + n * 0.25));
    return [1, bob * (0.55 + 0.45 * open), 1];
  };

  /* ── PANEL A · open. d is pinned at 0, so only the wisps move. ─────────── */
  for (let n = 0; n < DIMS.PLUME_N; n++) {
    out[`a.wisp.${n}`] = { visible: true, scale: wispScale(n, 1), rot: wispRot };
  }

  /* ── PANEL B · welding. d is a CHORD distance from the fixed start end —
   * 0.040 m/s of chord, monotonic, never restarted mid-crack ("RESUME FROM THE
   * SAME END"). ────────────────────────────────────────────────────────────── */
  const d = pb * CHORD;
  const open = Math.max(0, 1 - d / CHORD);
  const f = walk(frontS(d));

  for (let n = 0; n < NDIME; n++) {
    const c = dimeAt(n).c;
    out[`b.crack.${n}`] = { visible: c > d };    // still open
    out[`b.dime.${n}`] = { visible: c <= d };    // already laid
  }
  for (let n = 0; n < DIMS.PLUME_N; n++) {
    out[`b.wisp.${n}`] = {
      visible: wispAt(n).c > d,
      scale: wispScale(n, open),
      rot: wispRot,
    };
  }

  /* the halo — the thing that actually makes a crack findable across a dim
   * cabin ("FOUND BY LOOKING, NOT BY A FAULT LINE"). It shrinks onto whatever is
   * still open, and dies with it. */
  out['b.halo'] = {
    visible: open > 0.02,
    pos: [DIMS.WALL_X + 0.010, DIMS.CRACK_Y0 + (f.a + 0.2000) / 2, DIMS.PANEL_Z[1]],
    scale: [1, Math.max(0.04, open), 1],
    opacity: DIMS.HALO_OPACITY * open,
  };

  /* the arc, at the bead front */
  const s = 0.75 + 0.45 * flick;
  out['b.arc'] = {
    visible: pull > 0.05,
    pos: [DIMS.WALL_X + 0.004, DIMS.CRACK_Y0 + f.a, DIMS.PANEL_Z[1] + f.b],
    scale: [s, s, s],
    opacity: 0.35 + 0.45 * flick,
  };

  return out;
}

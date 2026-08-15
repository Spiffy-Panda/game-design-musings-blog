/* ════════════════════════════════════════════════════════════════════════════
   mech-carousel.js  —  the six-station clip carousel: drum, shroud, port

   Loaded by servicing-viewer.html §8. Default-exports a `def` object in the
   shape §7 of that file documents. `build`/`update` are called with `this`
   bound to the mechanism record, so `this.group` is a THREE.Group already
   parented to the room: LOCAL COORDINATES ARE ROOM COORDINATES (y = 0 is the
   deck, −z is forward). Do not re-offset.

   Modelled from spec-03-carousel.md (extracted from sketches-servicing.html
   Figs 3.1–3.4). Every number is metres in the room frame. Where the spec marks
   something INVENTED or AMBIGUOUS, the reading taken is flagged «INVENTED» or
   «CONFLICT» in a comment on the spot.

   THE CALLS THIS FILE MAKES, FROM THE SPEC'S DISAGREEMENT LIST
   ─────────────────────────────────────────────────────────────────────────
   · HANDEDNESS: UN-MIRRORED (spec §0). SVG +x → room +x, SVG +y → room −y, so
     the presentation port sits at θ 30° on the +x side of the drum and the
     withdrawal is toward the room centreline — agreeing with Fig 3.4's arrow
     (drawn tail x −0.250; the presented clip's tip lands at −0.2556) to 5.6 mm.
     COST: Fig 3.1's printed "AFT BULKHEAD, LOOKING AFT" is then WRONG — the
     plate is drawn as if looking forward, from outside the pod. Honouring the
     caption instead swings the port to x ≈ −0.844, outboard of the flat deck,
     pointing the clip into the port hull and contradicting Fig 3.4. Here the
     withdrawal direction and the port agree with each other; the caption lost.
   · INDEX SENSE from P13: θ DECREASES 60° per step (the arrow runs 216.2° →
     151.2°). That is `drum.rotation.z += 60°`, which reads CLOCKWISE to someone
     standing in the room facing aft. Independently confirmed by Fig 3.1's own
     state: the two spent stations are at 270° and 330° — the two that have most
     recently passed the port at 30°.
   · ASSEMBLY DEPTH 0.170 (Fig 3.4, stated twice; 3.100 − 0.170 = 2.930 depends
     on it) beats Fig 3.2's drawn 0.181 / 0.201. The 19.11 mm comes out of the
     AXLE BOSS (drawn 0.0789 deep, modelled 0.0598); every other axial dimension
     is exactly as drawn, shifted aft with it. The shroud's front face lands on
     z +1.38000 to the millimetre.
   · GRAB RING resolves both plates at once. Bore Ø0.055 (printed, and Fig 3.1's
     geometry) with an «INVENTED» 0.0055 tube radius gives a ring whose outer
     edge reaches r 0.34002 when its centre sits at r 0.30160 — 1.6 mm from Fig
     3.2's stated r 0.300, and it makes the presented clip's tip land at
     y = 1.050 − 0.340·sin30° = 0.88000, the printed hand height, exactly.
     Fig 3.1's centre r 0.30968 and Fig 3.2's Ø0.0378 are both dropped.
   · THE ORPHAN "0.060". `STANDS 0.060 PROUD OF THE SHROUD` is drawn nowhere —
     but 0.340 − 0.280 = 0.060 exactly, so it is read as the neck + ring standing
     0.060 proud of THE DRUM, not of the shroud. Only 0.060 on the plate, dead on.
   · Ø0.600 HOUSING IS BROKEN BY THE PLATES THEMSELVES, not by this model: the
     ring sweeps to r 0.340, so the real envelope is Ø0.712. The printed Ø0.600
     survives here as the back can's OD and nothing else.
   · SHROUD from Fig 3.1 (face plate, r 0.10323…0.30000, 308° of wrap, wedge cut
     4°→56°), per the spec's ruling that Fig 3.2's ghost is displaced. NOTE THE
     COST: a face plate forward of a radially-sliding clip blocks nothing, so the
     printed "WHILE A CLIP IS UNDER THE SHROUD IT CANNOT COME OUT AT ALL" needs
     the peripheral skirt Fig 3.2 ghosts. That skirt is left as a labelled
     ctx.envelope cage at the radius Fig 3.2 draws it — where it saws through the
     grab ring of every stowed clip. Neither plate can have both.
   · EMPTIES: BOTH ANSWERS ARE MODELLED. Fig 3.3 refuses to choose and Fig 3.1
     silently assumes A. The bench alternates every three indexes (4.0 s) and
     says which is showing on the label plate, in the readout window, and by
     whether the canvas bin exists at all.
   · PALETTE. Fig 3.1 flags spent stations RED. `warn` is FAULTS ONLY on this
     bench and a spent clip is not a fault, so spent reads `felt`/`tape` — muted
     warm grey. Nothing in this file uses warn.

   PURITY. update() is a pure function of `this.phase.*`, `t` and ctx.gravity.
   The drum angle is 60° × ((floor(t/DUR) mod 6) + ease(phase)) — derived, never
   accumulated — so the scrub lands on the same pose forwards or backwards.
   DUR is 4/3 s because the bench clip is 8.0 s (§9): one loop is then exactly
   six indexes, i.e. ONE FULL REVOLUTION, and the wrap is seamless in both the
   angle and the full/spent pattern. A different CLIP costs a snap at the wrap
   and nothing else.
   ═══════════════════════════════════════════════════════════════════════════ */

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/* ── where it sits ─────────────────────────────────────────── Fig 3.4 §4.2 ── */
const AX = -0.550, AY = 1.050, AZ = 1.550;    // drum axis point, room frame
const PROUD = 0.170;                           // protrusion forward of the bulkhead

/* ── the z stack, local to the carousel group (0 = bulkhead, − = forward) ────
   zv() takes a Fig 3.2 SVG v (900 px = 1.000 m, v 81 = the bulkhead inner face)
   straight to the local axis, applying the 19.11 mm compression that buys the
   stated 0.170 back off the drawn 0.18111. */
const ZS = 0.01911;
const zv = (v) => -(v - 81) / 900 + ZS;

const Z_BOSS_F  = zv(152);          // −0.05978  axle boss, forward end
const Z_PLATE_A = zv(150);          // −0.05756  drum plate, aft face
const Z_PLATE_F = zv(163);          // −0.07200  drum plate, forward face
const Z_STAR_F  = zv(186);          // −0.09756  detent star, forward face
const Z_CLIP_A  = Z_PLATE_F;        // −0.07200  clip band, aft
const Z_CLIP_F  = zv(244);          // −0.16200  clip band, forward
const Z_CLIP_C  = zv(203.5);        // −0.11700  clip axial centreline
const SHR_T     = 0.008;            // «INVENTED» sheet face plate (spec §6 C)
const Z_SHR_A   = Z_CLIP_F;         // −0.16200
const Z_SHR_F   = Z_SHR_A - SHR_T;  // −0.17000  ← exactly PROUD forward

/* ── radii ─────────────────────────────────────────────────── Figs 3.1/3.2 ── */
const R_DRUM   = 0.28000;
const R_HUB    = 0.08710;
const R_SPRH   = 0.05484;           // spring housing disc
const R_TOOTH  = 0.01452;           // detent star tooth
const R_BOSS   = 0.02667;
const R_BEAR   = 0.01222;
const ARBOR    = 0.02258;           // winding square, side
const BS_IN    = 0.10222, BS_OUT = 0.12000;    // backstop wall
const ST_IN    = 0.12000, ST_OUT = 0.28000;    // station / clip envelope
const CLIP_R   = 0.04500;           // Ø0.090
const BODY_OUT = 0.25100;           // body → groove
const GRV_OUT  = 0.25870;           // groove → collar (the plate's r 0.25484 bite)
const COL_OUT  = 0.26667;           // the land outboard of the groove
const COL_R    = CLIP_R;            // «RESOLVED» flush, not proud — see buildClip
const GRV_R    = 0.03900;           // groove root, 6 mm deep
const NECK_OUT = 0.30160;           // = grab-ring centre
const RING_MAJ = 0.03292, RING_MIN = 0.00550;  // bore Ø0.055; tube «INVENTED»
const TIP_R    = NECK_OUT + RING_MAJ + RING_MIN;   // 0.34002 → y 0.88000 ✔
const FLAG_IN  = 0.12258, FLAG_OUT = 0.13710;
const SHR_IN   = 0.10323, SHR_OUT = 0.30000;
const LUG_R    = 0.31452;           // bolt circle
const CAN_R    = 0.30000;           // the printed Ø0.600 HOUSING
const POST_R   = 0.35000;           // «INVENTED» shroud carriers, clear of TIP_R

const WEDGE_A = 4.0, WEDGE_B = 56.0;   // the cut, in spec-θ degrees (52° wide)
const PORT_TH = 30.0;                  // the presented station
const STEP    = 60 * DEG;
const WITHDRAW = 0.160;                // "WITHDRAWN 0.160 — CLEAR OF THE SHROUD"

/* ── the cycle, in phase units of one index channel ──────────────────────────
   pull → hand-off → return → index → settle. Option A's "THE PORT WILL NOT
   INDEX UNTIL A SPENT CLIP FILLS THE VACATED STATION" is why the step waits. */
const DUR    = 4 / 3;
const P_OUT0 = 0.00, P_OUT1  = 0.28;    // the clip slides out 0.160
const P_BACK0 = 0.40, P_BACK1 = 0.62;   // Option A: the spent one goes back in
const P_IDX0 = 0.64, P_IDX1  = 0.94;    // the drum steps 60°
const OPT_PERIOD = DUR * 3;             // A / B swap: 4.0 s, half the bench clip
const G_THRUST = 3.0;                   // m/s² «INVENTED» — a readable fall

/* ── spec-θ (SVG polar: from +x, rotating toward −y) → three's math angle ──── */
const ma = (th) => -th * DEG;
const px = (r, th) =>  r * Math.cos(th * DEG);
const py = (r, th) => -r * Math.sin(th * DEG);

const clamp01  = x => x < 0 ? 0 : (x > 1 ? 1 : x);
const smoother = x => { x = clamp01(x); return x*x*x*(x*(x*6 - 15) + 10); };
/* a window that opens over [a,b] and shuts over [c,d] */
const bump = (p, a, b, c, d) => smoother((p - a)/(b - a)) * (1 - smoother((p - c)/(d - c)));

/* THE DETENT EASE. A clock spring drives the step from rest, the pawl catches
   the next tooth and stops it dead, and the drum rocks once in the detent.
   smootherstep is the rest-to-rest drive; the sine term is the catch. Exactly 0
   at u = 0 and exactly 1 at u = 1, so nothing drifts across cycles. */
function detent(u){
  u = clamp01(u);
  return smoother(u) + Math.sin(u * Math.PI * 3) * u*u*u * (1 - u) * 0.35;
}

/* an annulus, or an annular sector between two spec-θ, extruded +z from z = 0 */
function annulus(T, rIn, rOut, depth, thA, thB, seg = 72){
  const sh = new T.Shape();
  if (thA === undefined){
    sh.absarc(0, 0, rOut, 0, TAU, false);
    const hole = new T.Path(); hole.absarc(0, 0, rIn, 0, TAU, true);
    sh.holes.push(hole);
  } else {
    const a0 = ma(thB), a1 = ma(thA);       // ma() flips the sense: B → A is CCW
    sh.absarc(0, 0, rOut, a0, a1, false);
    sh.absarc(0, 0, rIn,  a1, a0, true);
    sh.closePath();
  }
  return new T.ExtrudeGeometry(sh, { depth, bevelEnabled:false, curveSegments:seg });
}

/* ── ONE CLIP ─────────────────────────────────────────────────────────────────
   Ø0.090 × 0.160 envelope, r 0.120 → 0.340 with the neck and ring. Built along
   +x of its station frame, so a withdrawal is a translation in x. §2.4-5: the
   "0.160" is the envelope; the solid body is 0.1333 and then a neck.
   EVERY clip carries a ring, not just the presented one — the plate insists on
   one clip design ("ONE ORIENTATION") and the five stowed rings are simply the
   thing that puts the true sweep at Ø0.680. */
function buildClip(T, parent, M){
  const g = new T.Group(); parent.add(g);
  const mesh = (geo, mat) => { const m = new T.Mesh(geo, mat); g.add(m); return m; };
  const radial = (m, rMid) => { m.rotation.z = -Math.PI/2; m.position.x = rMid; return m; };

  /* body, groove, land. «INVENTED» (spec §6 G): the rim lug is read as a FULL
     ANNULAR feature, not a single local key — a key would need the clip's roll
     indexed and nothing on any plate indexes it. And it is a GROOVE, not a proud
     collar: Fig 3.1 calls the same feature a `rim-groove line` at r 0.25484, and
     Fig 3.2's "0.01333 proud" collar (Ø0.106) cannot exist — the clip band is
     exactly Ø0.090 deep, so anything proud of the body punches straight through
     the shroud plane at z +1.380. Cutting a 6 mm groove instead gives the pawl
     the same bite and fits inside the depth the plates commit to. */
  const body = radial(mesh(new T.CylinderGeometry(CLIP_R, CLIP_R, BODY_OUT - ST_IN, 16),
                      M.clipF), (ST_IN + BODY_OUT)/2);
  radial(mesh(new T.CylinderGeometry(GRV_R, GRV_R, GRV_OUT - BODY_OUT, 16),
                      M.clipD), (BODY_OUT + GRV_OUT)/2);
  const collar = radial(mesh(new T.CylinderGeometry(COL_R, COL_R, COL_OUT - GRV_OUT, 16),
                      M.clipF), (GRV_OUT + COL_OUT)/2);

  /* flag — Fig 3.1 draws a 0.01452 × 0.07097 tab on the clip's inner end. Read
     as a coloured sleeve on the body (a flat tab would sit inside the Ø0.090).
     Hidden by the shroud at five stations; it shows through the port cut-out. */
  const flag = radial(mesh(new T.CylinderGeometry(CLIP_R + 0.0007, CLIP_R + 0.0007,
                      FLAG_OUT - FLAG_IN, 16), M.flagF), (FLAG_IN + FLAG_OUT)/2);

  /* neck (Q12, 0.01556 × 0.04000) and the grab ring, in the FACE plane: a ring
     you pull radially wants its own plane to contain the pull, and Fig 3.1 draws
     it face-on as a circle, which agrees. */
  const neck = mesh(new T.BoxGeometry(NECK_OUT - COL_OUT, 0.01556, 0.04000), M.ring);
  neck.position.x = (COL_OUT + NECK_OUT)/2;
  mesh(new T.TorusGeometry(RING_MAJ, RING_MIN, 8, 24), M.ring).position.x = NECK_OUT;

  return { g, body, collar, flag };
}

/* ── ONE RETAINING PAWL, per station ───────────────────────────────── M3/Q9 ──
   Fig 3.2 draws one at the port and then says the other five have one too ("the
   pawl could fail and nothing would happen"), so it rides the DRUM, not the
   bulkhead. Quad `M318 176 L338 168 L346 178 L330 190 Z` exactly as drawn in
   (r, z), but moved 0.045 tangentially so it lies ALONGSIDE the clip instead of
   through its centreline — the radial section superimposes the two, and drawn on
   the centreline the pawl is simply inside the clip. Swing is NOT DRAWN: 30°
   «INVENTED», about the tangential pin, which lifts the nose out of the groove. */
const PAWL_PIV  = { r:0.28000, z: zv(172) };                 // Q10: r 0.280, z +1.44889
const PAWL_QUAD = [[0.25333, zv(176)], [0.27556, zv(168)],
                   [0.28444, zv(178)], [0.26667, zv(190)]];
const PAWL_Y    = 0.0505;           // the lever rides clear of the Ø0.090 body
function buildRetainPawl(T, parent, M){
  const piv = new T.Group();
  piv.position.set(PAWL_PIV.r, PAWL_Y, PAWL_PIV.z);
  parent.add(piv);

  const sh = new T.Shape();
  PAWL_QUAD.forEach(([r, z], i) => {
    const x = r - PAWL_PIV.r, y = -(z - PAWL_PIV.z);     // shape +y → local −z
    i ? sh.lineTo(x, y) : sh.moveTo(x, y);
  });
  sh.closePath();
  const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth:0.010, bevelEnabled:false }), M.pawl);
  m.rotation.x = -Math.PI/2;        // shape +y → local −z, extrusion → local +y
  m.position.y = -0.005;
  piv.add(m);

  /* the pin axis is TANGENTIAL, which is this frame's +y — a cylinder's own
     axis, so no rotation at all. */
  piv.add(new T.Mesh(new T.CylinderGeometry(0.00556, 0.00556, 0.018, 8), M.hub));

  /* the nose that actually bites. NOT DRAWN — the section puts the whole lever
     on the station centreline, where every vertex of it is inside the clip. The
     lever therefore sits beside the clip and this tab reaches back in across the
     rim groove; 14° of swing lifts it clear of the land. «INVENTED». */
  const nose = new T.Mesh(new T.BoxGeometry(GRV_OUT - BODY_OUT, 0.012, 0.012), M.pawl);
  nose.position.set((BODY_OUT + GRV_OUT)/2 - PAWL_PIV.r, 0.046 - PAWL_Y, Z_CLIP_C - PAWL_PIV.z);
  piv.add(nose);

  /* leaf spring Q11, r 0.28889…0.30000 — a machine part, so phosphor, not the
     plate's amber (amber is reserved for the human surfaces on this bench). */
  const pts = [[0.28889, 169], [0.30000, 175], [0.28889, 181], [0.30000, 187]]
    .map(([r, v]) => new T.Vector3(r, PAWL_Y, zv(v)));
  parent.add(new T.Mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(pts), 20, 0.0018, 5, false), M.spring));
  return piv;
}

const def = {
  label: 'CAROUSEL',

  anims: [
    { name:'index', dur:DUR, loop:true },   // one station of six, exactly 60°
    { name:'load',  dur:DUR, loop:true },   // the withdrawal, in step with it
  ],

  build(ctx){
    const T = ctx.THREE, G = this.group;
    const keep = m => { this.parts.push(m); return m; };
    const put  = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
    };

    /* one material each, made once. The full/spent swaps below are material
       POINTER swaps — no canvas is ever repainted, no material is ever built
       in update(). */
    const M = this.M = {
      struct : ctx.surf('hull'),      // shroud, back plate
      can    : ctx.surf('panelwall'), // housing can, posts, brackets
      plate  : ctx.surf('panel'),     // drum plate, rails, backstop
      hub    : ctx.surf('hull2'),
      human  : ctx.surf('lamp'),      // grab ring, port lip, winding square
      spring : ctx.surf('phos'),      // clock spring, leaf springs — machine
      pawl   : ctx.surf('ink3'),
      clipF  : ctx.surf('hull2'),     // a FULL clip
      clipS  : ctx.surf('felt'),      // a SPENT one — muted, NOT warn (see head)
      clipD  : ctx.surf('ink3'),      // the groove root
      flagF  : ctx.surf('phos'),      // full flag
      flagS  : ctx.surf('tape'),      // spent flag
      ring   : ctx.surf('lamp'),
      bin    : ctx.surf('canvas'),
    };

    /* everything hangs off ONE group at the drum axis, so spec-θ and the local
       frame are the same thing. Local +x = room +x; local −z = into the room. */
    const car = new T.Group(); car.position.set(AX, AY, AZ); G.add(car);
    const stat = new T.Group(); car.add(stat);      // bulkhead-fixed
    const drum = new T.Group(); car.add(drum);      // rotates
    this.drum = drum;

    /* ══ 1. STATIC · bulkhead furniture ═════════════════════ Fig 3.1 P1/P2 ══ */

    /* back plate + can rim — the printed Ø0.600 HOUSING. Everything about the
       static shell except that diameter and the 0.170 depth is «INVENTED»
       (spec §6 I): no can, back plate or bearing retainer is drawn anywhere. */
    ctx.edged(keep(put(stat, annulus(T, R_BOSS, CAN_R, 0.006), M.can, 0, 0, -0.006)));
    put(stat, annulus(T, 0.294, CAN_R, 0.060), M.can, 0, 0, -0.060);

    /* mounting lugs ×4 on the bolt circle r 0.31452, 0.04516 × 0.03548 in plane.
       Depth 0.020 «INVENTED» (spec §6 B: Fig 3.1 carries no z at all). */
    for (const th of [0, 90, 180, 270]){
      const lug = put(stat, new T.BoxGeometry(0.04516, 0.03548, 0.020), M.hub,
                      px(LUG_R, th), py(LUG_R, th), -0.013);
      lug.rotation.z = ma(th); ctx.edged(keep(lug));
      const bolt = put(stat, new T.CylinderGeometry(0.00645, 0.00645, 0.026, 8), M.hub,
                       px(LUG_R, th), py(LUG_R, th), -0.013);
      bolt.rotation.x = Math.PI/2;
    }

    /* axle boss + bearing (Q2/Q3). The boss is where the 19.11 mm of drawn
       over-depth is taken out: 0.0789 drawn → 0.0598 here. */
    put(stat, new T.CylinderGeometry(R_BOSS, R_BOSS, -Z_BOSS_F, 14), M.hub,
        0, 0, Z_BOSS_F/2).rotation.x = Math.PI/2;
    put(stat, new T.CylinderGeometry(R_BEAR, R_BEAR, 0.012, 10), M.pawl,
        0, 0, -0.030).rotation.x = Math.PI/2;

    /* ══ 2. STATIC · the shroud ═════════════════════════════ Fig 3.1 P6/P7 ══ */

    /* r 0.10323 → 0.30000, 308° of wrap, one 52° wedge removed spanning θ 4°→56°
       and centred on the port at 30°. The chord of that opening at the inner
       radius is 2 × 0.10323 × sin 26° = 0.09050 — exactly one clip diameter. */
    ctx.edged(keep(put(stat, annulus(T, SHR_IN, SHR_OUT, SHR_T, WEDGE_B, WEDGE_A + 360),
                       M.struct, 0, 0, Z_SHR_F)));

    /* port lip — the two amber radials that close the cut. Amber because this is
       the edge a gloved hand finds. Cross-section «INVENTED», kept coplanar with
       the shroud so nothing breaks the 0.170. */
    for (const th of [WEDGE_A, WEDGE_B]){
      const rm = (SHR_IN + SHR_OUT)/2;
      const lip = put(stat, new T.BoxGeometry(SHR_OUT - SHR_IN, 0.010, SHR_T), M.human,
                      px(rm, th), py(rm, th), Z_SHR_F + SHR_T/2);
      lip.rotation.z = ma(th); keep(lip);
    }

    /* how the shroud attaches is drawn NOWHERE (spec §6 I). Three posts at
       r 0.350 — outboard of the grab-ring sweep at 0.34002 — off a flange on the
       can, all clear of the wedge. THIS is what puts the envelope at Ø0.712. */
    for (const th of [120, 200, 280]){
      put(stat, new T.BoxGeometry(0.058, 0.012, 0.010), M.can,
          px(0.327, th), py(0.327, th), -0.030).rotation.z = ma(th);
      put(stat, new T.CylinderGeometry(0.006, 0.006, 0.140, 8), M.can,
          px(POST_R, th), py(POST_R, th), -0.100).rotation.x = Math.PI/2;
      put(stat, new T.BoxGeometry(0.062, 0.012, SHR_T), M.can,
          px(0.325, th), py(0.325, th), Z_SHR_F + SHR_T/2).rotation.z = ma(th);
    }

    /* readout window P11 — 0.18065 × 0.04516 at drum-frame (0, +0.22258), i.e.
       room (−0.550, 1.27258), on the shroud face. Drawn once. One per empties
       answer: "2 SPENT" is only meaningful under A (spec §3.4). */
    const readout = (lines) => {
      const p = ctx.labelPlate(lines, 0.18065, 0.04516, { ppm:1600 });
      p.position.set(0, 0.22258, Z_SHR_F - 0.0004);   // a decal, 0.4 mm proud
      p.rotation.y = Math.PI;                     // face into the room (−z)
      stat.add(p); return p;
    };
    this.roA = readout(['4 FULL · 2 SPENT']);
    this.roB = readout(['5 FULL · 1 EMPTY']);

    /* ══ 3. STATIC · the hub detent pawl ════════════════════════ Fig 3.1 P5 ══ */
    /* Pivot at drum-frame (−0.19677, −0.14839) = r 0.24645 at θ 217.0°, pin axis
       parallel to z, so it swings in the face plane. It must NOT ride the drum.
       Depth 0.010 «INVENTED». The drawn polygon's tip stops 0.0158 short of the
       star's tooth envelope — drawing slack — so the two tip vertices are pulled
       0.018 inward here to make the engagement read as an engagement. */
    {
      const PIV = [-0.19677, -0.14839], EXT = 0.018;
      const V = [[-0.20323,-0.15484], [-0.18387,-0.13226],
                 [-0.09355,-0.07097], [-0.08065,-0.09355]]
        .map(([x, y], i) => {
          if (i < 2) return [x, y];
          const k = (Math.hypot(x, y) - EXT) / Math.hypot(x, y);
          return [x * k, y * k];
        });
      const piv = new T.Group();
      piv.position.set(PIV[0], PIV[1], (Z_PLATE_F + Z_STAR_F)/2);
      stat.add(piv); this.hubPawl = piv;

      const sh = new T.Shape();
      V.forEach(([x, y], i) => (i ? sh.lineTo(x - PIV[0], y - PIV[1])
                                 : sh.moveTo(x - PIV[0], y - PIV[1])));
      sh.closePath();
      keep(put(piv, new T.ExtrudeGeometry(sh, { depth:0.010, bevelEnabled:false }),
               M.pawl, 0, 0, -0.005));
      put(piv, new T.CylinderGeometry(0.01129, 0.01129, 0.014, 10), M.hub)
        .rotation.x = Math.PI/2;

      /* leaf spring `M-136 82 L-124 74 L-132 64 L-120 56`, 620 px = 1.000 m */
      const leaf = [[-136,82], [-124,74], [-132,64], [-120,56]]
        .map(([u, v]) => new T.Vector3(u/620, -v/620, (Z_PLATE_F + Z_STAR_F)/2));
      stat.add(new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(leaf), 20, 0.0022, 5, false), M.spring));
    }

    /* ══ 4. ROTATING · plate, hub, star, spring, backstop ════ Fig 3.1 P3/P4 ══ */

    /* drum plate r 0.280 × 0.01444 thick. «CONFLICT» Fig 3.2's label says
       `DRUM PLATE, 0.013`; its own drawn band measures 0.01444. Taken as drawn. */
    ctx.edged(keep(put(drum, annulus(T, R_BOSS + 0.0015, R_DRUM, Z_PLATE_A - Z_PLATE_F),
                       M.plate, 0, 0, Z_PLATE_F)));
    put(drum, new T.CylinderGeometry(R_HUB, R_HUB, 0.020, 20), M.hub, 0, 0, Z_PLATE_F + 0.003)
      .rotation.x = Math.PI/2;

    /* the 6-tooth detent star — rollers of r 0.01452 on a r 0.08710 circle at
       θ 0/60/…/300 (Fig 3.1), in the 0.02556 band forward of the plate that
       Fig 3.2 gives it. Both plates used, neither adjusted. */
    for (let i = 0; i < 6; i++){
      const th = i * 60;
      put(drum, new T.CylinderGeometry(R_TOOTH, R_TOOTH, Z_PLATE_F - Z_STAR_F, 10), M.hub,
          px(R_HUB, th), py(R_HUB, th), (Z_PLATE_F + Z_STAR_F)/2).rotation.x = Math.PI/2;
    }

    /* clock spring, r 0.01290 → 0.05161 in the hub cavity. WHICH SIDE of the
       plate is «INVENTED» (spec §6 B): put aft, because the star already owns the
       forward face at overlapping radii. The arbor square pokes forward through
       the shroud's open bore — which is the only way a hand could ever reach it,
       and spec §6 N notes no winding access is drawn on any plate. */
    put(drum, new T.CylinderGeometry(R_SPRH, R_SPRH, 0.030, 20), M.hub,
        0, 0, Z_PLATE_A + 0.016).rotation.x = Math.PI/2;
    {
      const pts = [];
      for (let i = 0; i <= 96; i++){
        const f = i/96, a = f * TAU * 3.5, r = 0.01290 + (0.05161 - 0.01290) * f;
        pts.push(new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, Z_PLATE_A + 0.016));
      }
      keep(put(drum, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 160, 0.0016, 5, false),
               M.spring));
    }
    keep(put(drum, new T.BoxGeometry(ARBOR, ARBOR, 0.026), M.human, 0, 0, Z_PLATE_F - 0.009));

    /* backstop Q6 — read as a FULL annular wall, not six separate stops (spec
       §6 H): one ring is the cheaper part and nothing calls for six. Trimmed at
       the shroud's aft face; drawn, it runs 6.7 mm into the shroud. */
    put(drum, annulus(T, BS_IN, BS_OUT, Z_CLIP_A - Z_CLIP_F), M.plate, 0, 0, Z_CLIP_F);

    /* ══ 5. ROTATING · the six stations ═════════════════════════ Fig 3.1 P8 ══ */
    this.st = [];
    for (let j = 0; j < 6; j++){
      const g = new T.Group(); g.rotation.z = ma(PORT_TH + 60 * j); drum.add(g);

      /* pocket rails — the cradle the clip lies in. The rect on Fig 3.1 is the
         clip's envelope, not the pocket walls; the walls are «INVENTED». Stopped
         at r 0.245 so they clear the retaining pawl. */
      for (const s of [-1, 1]){
        put(g, new T.BoxGeometry(0.245 - ST_IN, 0.006, 0.060), M.plate,
            (ST_IN + 0.245)/2, s * 0.048, Z_CLIP_A - 0.030);
      }
      const clip = buildClip(T, g, M);
      clip.g.position.set(0, 0, Z_CLIP_C);
      this.st.push({ j, g, clip, pawl: buildRetainPawl(T, g, M) });
    }

    /* the loose clip — the one in the hand, between the port and wherever it
       goes. Parented to the carousel and not to a station, because a fall is not
       a station-local motion. */
    {
      const holder = new T.Group(); holder.position.z = Z_CLIP_C; car.add(holder);
      const inner  = new T.Group(); inner.rotation.z = ma(PORT_TH); holder.add(inner);
      this.loose = { holder, inner, clip: buildClip(T, inner, M) };
    }

    /* ══ 6. OPTION B · the canvas bin ════════════════════════════ Fig 3.3 ══ */
    /* Fig 3.3 has NO SCALE and NO ROOM PLACEMENT (spec §6 J), and the bin is on
       no deck plan. Only the proportions are the plate's — 2.09 : 1.64 : 1, mouth
       : base : height, a tapered open box with a woven skin. The rest is
       «INVENTED»: 0.376 mouth, 0.180 tall, on the deck directly under the port so
       that a clip dropped under thrust lands in it. */
    {
      const bin = new T.Group(); bin.position.set(px(TIP_R, PORT_TH) + AX, 0, 1.350);
      G.add(bin); this.bin = bin;
      const MO = 0.376/2, BA = 0.295/2, HT = 0.180;
      const P = [[-MO, HT, -MO], [MO, HT, -MO], [MO, HT, MO], [-MO, HT, MO]];
      const Q = [[-BA, 0, -BA], [BA, 0, -BA], [BA, 0, BA], [-BA, 0, BA]];
      for (let i = 0; i < 4; i++){
        const k = (i + 1) % 4;
        ctx.edged(bin.add(ctx.quadMesh(P[i], P[k], Q[k], Q[i], M.bin)).children[i]);
      }
      bin.add(ctx.quadMesh(Q[0], Q[3], Q[2], Q[1], M.bin));
      const p = ctx.labelPlate(['CANVAS BIN', 'OR THE EXISTING AFT CARGO NET',
                                'PLACED HERE — ON NO PLATE'], 0.24, 0.082, { ppm:1300 });
      p.position.set(0, HT + 0.15, 0); p.userData.billboard = true; bin.add(p);
    }

    /* ══ 7. THE ONE THING THIS MODEL WILL NOT PRETEND TO KNOW ═════════════ */
    /* the peripheral skirt. Fig 3.2 ghosts it at r 0.32222…0.34889 over 0.110 of
       z; without something like it, the printed "WHILE A CLIP IS UNDER THE SHROUD
       IT CANNOT COME OUT AT ALL" is untrue of a face plate, which blocks nothing
       radial. At the radius drawn it saws through the grab ring of every stowed
       clip. So: caged, not modelled. */
    ctx.envelope(this, 0.698, 0.698, 0.110, AX, AY, AZ - 0.108,
                 'SHROUD SKIRT · GHOST FOULS THE RINGS', 0.26);

    /* which empties answer is showing */
    const optPlate = (lines) => {
      const p = ctx.labelPlate(lines, 0.30, 0.102, { ppm:1300 });
      p.position.set(AX, 1.660, AZ - 0.10); p.userData.billboard = true; G.add(p);
      return p;
    };
    this.lblA = optPlate(['CAROUSEL · EMPTIES A', 'RETURN TO DRUM — ONE IN, ONE OUT',
                          'INDEX GATED ON THE RETURN']);
    this.lblB = optPlate(['CAROUSEL · EMPTIES B', 'ONE-WAY — EMPTIES GO ELSEWHERE',
                          'THE DRUM ONLY DISPENSES']);
  },

  update(t, ctx){
    const p  = this.phase.index;
    const pl = this.phase.load;
    const k  = Math.floor(t / DUR + 1e-9);          // completed indexes — pure in t
    const optA = Math.floor(t / OPT_PERIOD + 1e-9) % 2 === 0;
    const micro = ctx.gravity === 'micro-g';        // re-read every frame

    /* ── the drum. Exactly 60° per cycle, derived from t, never accumulated.
       (k mod 6) keeps the wrap of an 8.0 s / six-index bench clip seamless. ── */
    this.drum.rotation.z = STEP * ((k % 6) + detent((p - P_IDX0) / (P_IDX1 - P_IDX0)));

    /* ── the hub pawl: out of the star for the step, back in at the detent ── */
    this.hubPawl.rotation.z =
      -8 * DEG * bump(p, P_IDX0 - 0.04, P_IDX0, P_IDX1 - 0.02, P_IDX1 + 0.02);

    /* ── the port ─────────────────────────────────────────────────────────── */
    const out  = smoother((pl - P_OUT0)  / (P_OUT1  - P_OUT0));
    const back = smoother((pl - P_BACK0) / (P_BACK1 - P_BACK0));
    const free = pl >= P_OUT1 && (optA ? pl < P_BACK1 : true);

    for (const s of this.st){
      const m = ((s.j - k) % 6 + 6) % 6;        // 0 = at the port, 5 = just left it
      const isPort = m === 0;
      s.clip.g.position.x = isPort ? WITHDRAW * out : 0;

      /* Fig 3.1's drawn state — 4 FULL · 2 SPENT at θ 270 and 330 — presumes
         Option A and is meaningless without it (spec §3.4 / §6 L). Under B the
         drum never holds a spent clip; the station that has just passed the port
         is simply EMPTY. Both are steady-state fictions: the bench loops, a real
         drum runs down (Fig 3.1's own figcaption: six is "not enough"). */
      let spent = optA && (m === 4 || m === 5);
      let shown = optA || m !== 5;
      if (isPort){
        shown = !free && (optA || pl < P_OUT1);
        spent = optA && pl >= P_BACK0;
      }
      s.clip.g.visible = shown;
      const bm = spent ? this.M.clipS : this.M.clipF;
      s.clip.body.material = bm;
      s.clip.collar.material = bm;
      s.clip.flag.material = spent ? this.M.flagS : this.M.flagF;

      /* the retaining pawl lifts out of the rim groove for the pull and stays
         open until the station is filled again */
      /* 30°, because that is what a 0.025 lever needs to lift a 0.006-deep bite
         clear of the land. The swing is NOT DRAWN on any plate (spec M3). */
      s.pawl.rotation.y = isPort
        ? 30 * DEG * bump(pl, P_OUT0 + 0.14, P_OUT1 - 0.02, P_BACK1, P_BACK1 + 0.06)
        : 0;
    }

    /* ── the loose clip: withdrawn, then A puts it back or B lets it go ──────
       PURITY: the holder's transform is written on EVERY call, not only when it
       is visible. Assigning it inside `if (free)` alone left a stale pose behind
       whenever the clip was hidden, so the same t gave different positions
       depending on which t ran before it — invisible on screen, but the scrub
       contract is "pure in t", not "pure in t wherever anyone happens to be
       looking". Caught by a forward-vs-backward sweep: 11 transforms diverging
       by up to 0.597 m, all on this one hidden group. */
    const L = this.loose;
    const cx = WITHDRAW * Math.cos(PORT_TH * DEG);        // the release point,
    const cy = -WITHDRAW * Math.sin(PORT_TH * DEG);       // carousel-local
    L.holder.visible = free;
    if (!free) L.holder.position.set(cx, cy, Z_CLIP_C);   // canonical rest pose
    if (free){
      let x = cx, y = cy, z = 0;

      if (optA){
        /* A · one in, one out. Free for a moment, then the spent one goes back in
           along the same ray — the port cannot index until it does. The return
           path itself is drawn NOWHERE (spec §6 K); this is the only motion the
           plate's own gating allows. In micro-g it does not fall: the detent and
           the pawl are what hold a withdrawn clip, not weight. */
        const tau  = Math.max(0, pl - P_OUT1) * DUR;
        const tau0 = (P_BACK0 - P_OUT1) * DUR;
        const fall = (s) => micro ? 0 : 0.5 * G_THRUST * s * s;
        y = cy - fall(tau);
        if (pl >= P_BACK0){
          x = cx * (1 - back);
          y = (cy - fall(tau0)) * (1 - back);
        }
      } else {
        /* B · one-way. Under thrust it falls into the bin; in micro-g nothing
           makes it go anywhere, so it is a THROWN clip drifting at whatever the
           hand gave it. "EMPTIES BECOME FLOOR" is the printed − on this option. */
        const w  = clamp01((pl - P_OUT1) / (1 - P_OUT1));
        /* aim the clip's MIDDLE at the bin's mouth, not its origin: the clip
           hangs out along the 30° ray, so the origin has to stop short and high
           of the bin or half the clip ends up in the deck plating. */
        const MID = (ST_IN + TIP_R) / 2;
        const bx = this.bin.position.x - AX - MID * Math.cos(PORT_TH * DEG);
        const by = 0.230 - AY + MID * Math.sin(PORT_TH * DEG);
        const bz = this.bin.position.z - AZ - Z_CLIP_C;
        if (micro){
          const e = smoother(w);
          x = cx + (bx - cx) * e; y = cy + (by - cy) * e; z = bz * e;
        } else {
          const tau = w * (1 - P_OUT1) * DUR;
          y = Math.max(by, cy - 0.5 * G_THRUST * tau * tau);
          x = cx + (bx - cx) * clamp01(tau * 0.7);
          z = bz * clamp01(tau * 0.7);
        }
      }
      L.holder.position.set(x, y, Z_CLIP_C + z);
      const sp = optA ? pl >= P_BACK0 : true;
      L.clip.body.material   = sp ? this.M.clipS : this.M.clipF;
      L.clip.collar.material = sp ? this.M.clipS : this.M.clipF;
      L.clip.flag.material   = sp ? this.M.flagS : this.M.flagF;
    }

    /* ── which answer is on show ──────────────────────────────────────────── */
    this.bin.visible  = !optA;
    this.lblA.visible =  optA; this.roA.visible =  optA;
    this.lblB.visible = !optA; this.roB.visible = !optA;
  },
};

export default def;

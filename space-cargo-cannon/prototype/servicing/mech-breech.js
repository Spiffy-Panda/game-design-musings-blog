/* ════════════════════════════════════════════════════════════════════════════
   mech-breech.js  —  the two overhead PD breech heads, latch, eject lever, clip

   Loaded by servicing-viewer.html §8. Default-exports a `def` object in the
   shape §7 of that file documents. `build`/`update` are called with `this`
   bound to the mechanism record, so `this.group` is a THREE.Group already
   parented to the room: LOCAL COORDINATES ARE ROOM COORDINATES (y = 0 is the
   deck, −z is forward). Do not re-offset.

   Modelled from spec-02-breech.md (extracted from sketches-servicing.html
   Figs 2.1–2.4). Every dimension below is that spec's; where the spec marks a
   thing AMBIGUOUS or INVENTED it is called out inline with its AMB number, and
   where two plates disagree the losing plate is named.

   ── THE THREE THINGS A READER SHOULD KNOW BEFORE READING THE NUMBERS ────────

   1.  SECTION PLANE (AMB-2, invented). Figs 2.2/2.3/2.4 never say whether their
       horizontal is x or z. The head is a body of revolution, so this only
       decides which way the NON-axisymmetric parts face. Taken from the plates'
       own ergonomic argument — `A PULL TOWARD THE CHEST`, operator standing at
       z +0.550, i.e. AFT of the head at z +0.300 — the section is read as y–z:
         · eject lever + its ball, detent, aft pawl   →  +z  (AFT, toward the hand)
         · cover hinge, interlock bar, label recess    →  −z  (FORWARD)
         · cam latch                                   →  +z  (aft edge of the cover)
         · pump-down port + valve                      →  ±x  (OUTBOARD; invented,
           see the note at ⑨ — forward is already taken by the interlock bar)
       Both heads' levers therefore point aft, which is what makes
       `ONE STANDING SPOT SERVES BOTH GUNS` work.

   2.  FIG 2.4 GOVERNS THE LEVER. Arm 0.085, travel 37.97°, ball chord 0.055 —
       internally exact to four decimals. Figs 2.2 (0.0662 / 22.1°) and 2.3
       (0.055 / 30.9°) are overridden. The pivot, however, is Fig 2.2's r 0.065
       (AMB-7): Fig 2.4 has no reliable radial datum. Consequence, discovered by
       closing the linkage rather than assumed: with the pivot pulled in to
       r 0.065 the crank→pawl link bar can no longer be Fig 2.4's 0.0502 — it
       has to be 0.0295 to reach the pawl. See LINK below.

   3.  THE RIB CLASH IS MODELLED, NOT HIDDEN (AMB-3). The frame rib at z +0.340
       and the head's Ø0.130 at z 0.235…0.365 interfere. The head is drawn where
       the plates put it and a stub of the rib is drawn through it, with the
       interference volume caged in ROOM.warn — the one genuine FAULT on this
       bench. The rib stub belongs to the room, not to this mechanism; it is
       here only because the shell does not draw ribs and the clash has to be
       visible from inside the viewport.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── channel durations, shared with `anims` so update() can convert phase→seconds
      without ever touching a real clock ─────────────────────────────────────── */
const EJ_DUR = 1.4;
const OP_DUR = 1.2;

const D2R = Math.PI / 180;
const cl01   = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ramp   = (u, a, b) => cl01((u - a) / (b - a));
const smooth = (s) => s * s * (3 - 2 * s);
const seg    = (u, a, b) => smooth(ramp(u, a, b));

/* ════════════════════════════════════════════════════════════════════════════
   DIMENSIONS — all metres, all from spec-02-breech.md §5 unless marked
   ═══════════════════════════════════════════════════════════════════════════ */
const AX_X = 0.440, AX_Z = 0.300;          // head axis, mirrored about x = 0
const FACE = 1.800, CEIL = 2.000;          // breech face / ceiling plane

const R_OD = 0.065, R_BORE = 0.046;        // Ø0.130 OD, Ø0.092 bore
const R_REB = 0.0645;                      // the 0.0133-deep bottom rebate the
                                           // cover sits in. Fig 2.2 draws it at
                                           // the full OD; opened 0.5 mm so the
                                           // lip is not coincident with the wall.
const Y_HTOP = 2.0678, Y_REB = 1.81333;
const Y_SHUT = 2.0533;                     // chamber top / shutter underside

const CLIP_R = 0.045, CLIP_H = 0.160;      // Ø0.090 × 0.160
const CLIP_B0 = 1.81222;                   // home: bottom face (Fig 2.2 wins over
const CLIP_T0 = CLIP_B0 + CLIP_H;          //  Fig 2.3 — conflict #11)
const RIM_R = 0.05222, RIM_H = 0.00889;    // the rim the pawls hold

const PAWL_Y = 1.89670, PAWL_H = 0.0178, PAWL_D = 0.01278;
const PAWL_W = 0.030;                      // circumferential width — INVENTED (AMB-8)

const PIV_Y = 1.86778, PIV_Z = R_OD;       // eject-lever pivot (Fig 2.2)
const A_REST = 30 * D2R, A_PULL = 68 * D2R;// below horizontal (Fig 2.4, exact)
const ARM = 0.085, CRANK = 0.0301;
/* LINK: Fig 2.4 prints 0.0502, but that plate's own pivot sits at r 0.094–0.106.
   Anchored on Fig 2.2's r 0.065 (AMB-7's recommendation) the link that puts the
   pawl face flush with the OD at rest is 0.02953. Derived, not transcribed. */
const LINK = 0.02953;
const BALL_R = 0.031428 / 2;
const ARM_W = 0.0206, ARM_D = 0.016;       // depth INVENTED (AMB-8)

const HINGE_Y = 1.80667, HINGE_Z = -0.05667;
const COVER_MAX = 86 * D2R;                // drawn extreme; the spec suggests 90

/* Kicker. Fig 2.2 draws it 0.0756 long with the clip fully home; the label says
   0.022 compressed. Conflict #1 — the LABEL and Fig 2.3 win, which forces the
   spring's fixed seat to be an annular ledge at clip-top + 0.022 rather than the
   chamber roof at 2.0511. INVENTED: the ledge. Its consequence is that the
   spring bears on the clip's top-face annulus outboard of the nose field, so its
   pitch circle opens from Ø0.0756 to Ø0.0840 to clear the noses (see NOSE). */
const KICK_SEAT = CLIP_T0 + 0.022;         // 1.99422
const KICK_R = 0.0420, KICK_MIN = 0.022, KICK_MAX = 0.052;

/* Catch stirrup ⑬. Chord 0.1467 at the face, hanging 0.05667 below it. Those two
   numbers define one circular arc: R 0.07581, centre y 1.81914, span 150.7°.
   Plan form is undetermined (AMB-8) — read as a wire bail in the y–z plane. */
const BAIL_R = 0.07581, BAIL_TUBE = 0.0035, BAIL_ARC = 2.6306;
const BAIL_CY = 1.81914, BAIL_MZ = -0.07336;
const BAIL_STOW = -2.20;                   // folded up forward under thrust

/* BAIL_DROP — PANDA'S CALL, and a departure from the plate.
   As dimensioned the bail crown sits 0.05667 below the face, which arrests the
   clip after only 0.065 of travel with 0.107 of it still up the bore — nothing
   like Fig 2.3's drawn 0.210 clear. It is a fumble catcher, not an eject catch,
   exactly as its own caption admits. Ruling: hang it below.
   The arc itself is untouched — every drawn dimension survives (R 0.07581,
   chord 0.1467, span 150.7°). What is added is a pair of drop legs that carry
   the same bail 0.220 below the face instead of 0.0567, so a fully ejected clip
   lands in it. The legs are «INVENTED»; the bail is the plate's. */
const BAIL_DROP = 0.220 - 0.05667;         // 0.16333 of added leg
const CATCH_B = 1.74333 - BAIL_DROP + BAIL_TUBE;   // clip bottom now 1.58350

/* Clip noses ④. AMB-5: only ONE row of four is drawn, at 0.020 pitch spanning
   0.060 — i.e. grid lines at ±0.010 and ±0.030. Read as a 0.020 square grid
   clipped to the clip's radius: 12 rounds. Round count and pattern are INVENTED;
   the pitch and the nose size are not. */
const NOSE = [];
for (const gx of [-0.030, -0.010, 0.010, 0.030])
  for (const gz of [-0.030, -0.010, 0.010, 0.030])
    if (Math.hypot(gx, gz) <= 0.034) NOSE.push([gx, gz]);

/* Frame rib (AMB-3). Only its z is a room constant; web thickness and how far it
   stands proud of the ceiling are INVENTED. */
const RIB_Z = 0.340, RIB_T = 0.050, RIB_DROP = 0.060;

/* ════════════════════════════════════════════════════════════════════════════
   POSE — every moving part as a pure function of (u, op, gravity)
   ────────────────────────────────────────────────────────────────────────────
   Nothing below reads a clock, integrates, or remembers a previous frame. Feed
   the same u twice, forwards or backwards, and you get the same pose: that is
   the whole contract with the bench's scrub.

   The eject timeline is Fig 2.3's three steps, and its ORDER is load-bearing —
   `PAWLS RETRACT, THE COVER SWINGS ON ITS PIN, AND THE KICKER SHOVES THE CLIP`:

     0.00–0.10  LATCHED — the only state the gun can fire in
     0.10–0.28  lever 30° → 68°   (the pawls come with it, through the linkage)
     0.20–0.40  cover swings to 86°
     0.36–0.46  kicker's powered 0.030
     0.46–      the clip is free — THIS is where gravity branches
     0.80–0.94  fresh clip pushed up
     0.84–0.96  lever returns; the pawls click shut behind the fresh clip
   ═══════════════════════════════════════════════════════════════════════════ */
function leverAngle(u, armed){
  return A_REST + (A_PULL - A_REST) * armed * (seg(u, 0.10, 0.28) - seg(u, 0.84, 0.96));
}
function coverAngle(u, armed){
  return COVER_MAX * armed * (seg(u, 0.20, 0.40) - seg(u, 0.80, 0.92));
}
/* The pawl is not scripted: it is where the rigid link puts it. Retraction and
   its ordering ahead of the cover fall out of the crank geometry for free. */
function pawlFaceZ(a){
  const cy = PIV_Y + CRANK * Math.sin(a);
  const cz = PIV_Z - CRANK * Math.cos(a);
  const dy = PAWL_Y - cy;
  const h2 = LINK * LINK - dy * dy;
  return { cy, cz, z: cz + Math.sqrt(h2 > 0 ? h2 : 0) };
}
/* How far the SPENT clip has dropped below home. Powered 0.030, then free:
     thrust  — weight takes it, 9.81 m/s², all the way to the deck
     micro-g — it coasts at the kicker's exit speed until the stirrup stops it */
function spentDrop(u, micro, armed){
  const powered = smooth(ramp(u, 0.36, 0.46)) * 0.030;
  if (u <= 0.46) return powered * armed;
  const tau = (u - 0.46) * EJ_DUR;
  const d = micro
    ? Math.min(0.030 + 0.30 * tau, CLIP_B0 - CATCH_B)      // cradled at 0.0654
    : Math.min(0.030 + 4.905 * tau * tau, CLIP_B0);        // decked at u ≈ 0.89
  return d * armed;
}

/* ════════════════════════════════════════════════════════════════════════════
   BUILD HELPERS
   ═══════════════════════════════════════════════════════════════════════════ */
function lathe(T, pts, key, parent, surf, segs = 22){
  const v = pts.map(p => new T.Vector2(p[0], p[1]));
  v.push(v[0].clone());                                     // close the section
  const m = new T.Mesh(new T.LatheGeometry(v, segs), surf(key));
  parent.add(m);
  return m;
}
function buildClip(ctx, parent){
  const T = ctx.THREE;
  const g = new T.Group();                 // origin = the clip's BOTTOM face
  parent.add(g);

  /* body + rim collar + its two 45° ramps, one lathed profile */
  const rr = RIM_R - CLIP_R;               // 0.00722 → 45° ramps are 0.00722 tall
  const yR0 = CLIP_H - 0.0844, yR1 = CLIP_H - 0.0756;
  lathe(T, [
    [0, 0], [CLIP_R, 0],
    [CLIP_R, yR0 - rr], [RIM_R, yR0], [RIM_R, yR1], [CLIP_R, yR1 + rr],
    [CLIP_R, CLIP_H], [0, CLIP_H],
  ], 'slugCap', g, ctx.surf, 24);

  /* grab ring — the feature the hand takes it by, at the bottom face */
  const ring = new T.Mesh(new T.TorusGeometry(0.0311, 0.0078, 6, 18), ctx.surf('felt'));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.0067;
  g.add(ring);

  /* noses, standing 0.020 proud of the top face, presented UP toward the gun */
  for (const [nx, nz] of NOSE){
    const n = new T.Mesh(new T.CylinderGeometry(0.0050, 0.00778, 0.020, 8),
                         ctx.surf('canCap'));
    n.position.set(nx, CLIP_H + 0.010, nz);
    g.add(n);
  }
  return g;
}

/* ════════════════════════════════════════════════════════════════════════════
   ONE HEAD
   ═══════════════════════════════════════════════════════════════════════════ */
function buildHead(ctx, rec, sign, tag, side){
  const T = ctx.THREE, surf = ctx.surf, keep = (m) => (rec.parts.push(m), m);

  const g = new T.Group();
  g.position.set(sign * AX_X, 0, AX_Z);    // y stays absolute: local y IS room y
  g.name = 'head:' + tag;
  rec.group.add(g);
  const h = { sign, group: g };

  /* ① overhead plating, with the Ø0.130 hole the housing passes through */
  keep(lathe(T, [[R_OD, CEIL], [0.105, CEIL], [0.105, CEIL + 0.012], [R_OD, CEIL + 0.012]],
             'hull2', g, surf, 20));

  /* ② breech housing — Ø0.130 OD, Ø0.092 bore, 0.200 below the ceiling and
        0.0678 above it, with the 0.0133 bottom rebate the cover seats into */
  keep(lathe(T, [
    [R_REB, FACE], [R_REB, Y_REB], [R_BORE, Y_REB],
    [R_BORE, Y_HTOP], [R_OD, Y_HTOP], [R_OD, FACE],
  ], 'hull2', g, surf, 26));

  /* ⑩ feed throat — Ø0.092 chamber reduced to Ø0.05111, on up to the gun */
  keep(lathe(T, [
    [0.02556, 2.0878], [0.02556, 2.170], [0.0378, 2.170],
    [0.0378, 2.0878], [R_OD, Y_HTOP], [R_BORE, Y_HTOP],
  ], 'hull', g, surf, 20));

  /* ⑦ outer shutter — machine-driven, never by hand. Plan shape and retract
        direction are undetermined (AMB-8): read as a plate sliding OUTBOARD. */
  h.shutter = keep(ctx.edged(ctx.box(0.100, 0.01444, 0.100, 0, 2.0606, 0, 'hull', g)));

  /* ⑧ interlock bar — the machine's only veto, forward wall, slides in y */
  h.interlock = keep(ctx.edged(ctx.box(0.020, 0.2222, 0.0078, 0, 1.9422, -0.0728, 'phos', g)));

  /* ⑨ pump-down port + valve. Fig 2.2 does not say which side; forward is taken
        by ⑧, so it is run OUTBOARD to the hull — INVENTED (AMB-2/AMB-8). */
  keep(ctx.box(0.0244, 0.0133, 0.014, sign * 0.07555, 1.9722, 0, 'hull', g));
  ctx.cyl(0.004, 0.0244, sign * 0.0989, 1.9722, 0, 'x', 'hull', g, 8);
  h.valve = keep(ctx.edged(ctx.box(0.0133, 0.0133, 0.0133, sign * 0.1111, 1.9722, 0, 'phos', g)));

  /* ⑭ label-plate recess, cast into the wall opposite the lever */
  keep(ctx.box(0.0189, 0.0289, 0.004, 0, 1.85335, -0.0625, 'phos', g));

  /* ⑤ retaining pawls ×2, sliding radially in the wall. Only the AFT one is
        linked to the crank; the forward one is assumed yoked to it (AMB-8). */
  h.pawlA = keep(ctx.edged(ctx.box(PAWL_W, PAWL_H, PAWL_D, 0, PAWL_Y, 0, 'phos', g)));
  h.pawlF = keep(ctx.edged(ctx.box(PAWL_W, PAWL_H, PAWL_D, 0, PAWL_Y, 0, 'phos', g)));
  h.link  = keep(ctx.edged(ctx.box(0.010, 0.0104, LINK, 0, 0, 0, 'line2', g)));

  /* ⑥ kicker spring — 8 struts on the pitch circle + a bearing ring, plus the
        fixed seat ledge the label forces us to invent (see KICK_SEAT). */
  lathe(T, [[0.0395, KICK_SEAT], [R_BORE, KICK_SEAT],
            [R_BORE, KICK_SEAT + 0.005], [0.0395, KICK_SEAT + 0.005]], 'hull', g, surf, 20);
  h.kick = [];
  for (let i = 0; i < 8; i++){
    const a = (i / 8) * Math.PI * 2;
    const s = new T.Mesh(new T.BoxGeometry(0.005, 1, 0.005), surf('phos'));
    s.position.set(Math.cos(a) * KICK_R, 0, Math.sin(a) * KICK_R);
    g.add(s); h.kick.push(s);
  }
  h.kickRing = keep(new T.Mesh(new T.TorusGeometry(KICK_R, 0.0018, 5, 20), surf('phos')));
  h.kickRing.rotation.x = Math.PI / 2; g.add(h.kickRing);

  /* ⑪ hinged latch cover — the inner door, and per the plate the only part a
        hand ever touches, so its cam is amber. Hinge is horizontal, ⟂ to the
        y–z section, i.e. along x, on the FORWARD side. */
  h.cover = new T.Group();
  h.cover.position.set(0, HINGE_Y, HINGE_Z);
  g.add(h.cover);
  keep(ctx.cyl(R_REB, 0.01333, 0, 0, -HINGE_Z, 'y', 'hull', h.cover, 24));
  keep(ctx.edged(ctx.box(0.018, 0.0222, 0.0196, 0, 0, 0.12247, 'lamp', h.cover)));  // cam latch
  ctx.cyl(0.005555, 0.030, 0, HINGE_Y, HINGE_Z, 'x', 'line2', g, 8);               // hinge pin

  /* ⑫ eject lever — FIG 2.4. Pivot boss, pin, over-centre torsion spring and
        the sprung detent are fixed to the housing; the arm, ball and crank are
        one rigid body on the pivot. */
  ctx.cyl(0.01145, 0.020, 0, PIV_Y, PIV_Z, 'x', 'hull', g, 12);
  ctx.cyl(0.005, 0.035, 0, PIV_Y, PIV_Z, 'x', 'line2', g, 8);
  for (const [i, cr] of [[-1, 0.0171], [0, 0.0214], [1, 0.0257]]){
    const tor = new T.Mesh(new T.TorusGeometry(cr, 0.0016, 5, 18), surf('phos'));
    tor.rotation.y = Math.PI / 2;
    tor.position.set(i * 0.006, PIV_Y, PIV_Z);
    g.add(tor);
  }
  keep(ctx.edged(ctx.box(0.014, 0.0143, 0.010, 0, 1.8250, 0.0700, 'line2', g)));   // detent

  h.lever = new T.Group();
  h.lever.position.set(0, PIV_Y, PIV_Z);
  g.add(h.lever);
  keep(ctx.edged(ctx.box(ARM_D, ARM_W, ARM, 0, 0, ARM / 2, 'hull', h.lever)));
  const ball = new T.Mesh(new T.SphereGeometry(BALL_R, 14, 10), surf('lamp'));
  ball.position.set(0, 0, ARM); h.lever.add(ball); keep(ball);
  keep(ctx.box(0.0064, 0.0064, CRANK, 0, 0, -CRANK / 2, 'line2', h.lever));

  /* ④ the clips. Two instances, not one: a loop that has to put a clip back
        where it started cannot do it by teleporting the spent one home. Which
        of the two is visible is a pure function of phase. */
  h.spent = buildClip(ctx, g);
  h.fresh = buildClip(ctx, g);

  /* ⑬ catch stirrup (OPTIONAL on the plate — dashed). Hinged on its forward
        mounting so it can be stowed; deployed only in micro-g. */
  h.bail = new T.Group();
  h.bail.position.set(0, FACE, BAIL_MZ);
  g.add(h.bail);
  {
    const plane = new T.Group();
    plane.rotation.y = Math.PI / 2;
    /* dropped by BAIL_DROP so the crown clears a full ejection — see the note
       on BAIL_DROP. The hinge stays at the face, so stowing still pivots about
       the drawn forward mounting and not about the new low point. */
    plane.position.set(0, BAIL_CY - FACE - BAIL_DROP, -BAIL_MZ);
    const tor = new T.Mesh(new T.TorusGeometry(BAIL_R, BAIL_TUBE, 6, 40, BAIL_ARC),
                           surf('lamp'));
    tor.rotation.z = Math.PI * 1.5 - BAIL_ARC / 2;     // centre the arc on −y
    plane.add(tor); h.bail.add(plane); keep(tor);

    /* the drop legs «INVENTED». The arc's two ends sit at plane-local
       (±R·sin(ARC/2), +R·cos(ARC/2)) = (±0.07334, +0.01917) — which is the
       plate's 0.1467 chord, checked. Each leg rises from there back to the
       hinge line, so the bail reads as slung, not floating. */
    const ex = BAIL_R * Math.sin(BAIL_ARC / 2);
    const ey = BAIL_R * Math.cos(BAIL_ARC / 2);
    for (const s of [-1, 1]){
      const leg = new T.Mesh(
        new T.CylinderGeometry(BAIL_TUBE, BAIL_TUBE, BAIL_DROP, 6), surf('lamp'));
      leg.position.set(s * ex, ey + BAIL_DROP / 2, 0);
      plane.add(leg); keep(leg);
    }
  }

  /* ── AMB-3, made visible ─────────────────────────────────────────────────
     A stub of the frame rib at z +0.340, drawn through the head exactly where
     the room constants put it, and the interference volume caged in warn.
     This is the only warn in the file and the only genuine fault on the bench. */
  keep(ctx.box(0.340, RIB_DROP, RIB_T, 0, CEIL - RIB_DROP / 2, RIB_Z - AX_Z, 'hull', g));
  {
    const cage = new T.LineSegments(
      new T.EdgesGeometry(new T.BoxGeometry(0.110, RIB_DROP, RIB_T)),
      new T.LineBasicMaterial({ color: new T.Color(ctx.ROOM.warn) }));
    cage.position.set(0, CEIL - RIB_DROP / 2, RIB_Z - AX_Z);
    g.add(cage); keep(cage);
  }

  /* the head's own static plate — drawn ONCE, never repainted */
  const plate = ctx.labelPlate([
    `${tag} · ${side}`,
    `Ø0.130 · FACE y1.800 · x ${(sign * AX_X).toFixed(3)} z +0.300`,
    'LEVER FIG 2.4 · 0.085 ARM · 37.97°',
    'RIB CLASH z+0.340 — 0.025 INTERFERENCE',
  ], 0.28, 0.105, { ppm: 1100 });
  plate.position.set(sign * 0.16, 1.615, 0.02);
  plate.userData.billboard = true;
  g.add(plate);

  /* what is NOT modelled here gets a cage, not a silent omission */
  ctx.envelope(rec, 0.18, 0.26, 0.30, sign * AX_X, 2.33, AX_Z,
               `${tag} GUN — ABOVE THE PLATING`, 0.22);

  return h;
}

/* ════════════════════════════════════════════════════════════════════════════
   THE DEF
   ═══════════════════════════════════════════════════════════════════════════ */
export default {
  label: 'BREECH',

  anims: [
    { name: 'open',  dur: OP_DUR, loop: false },  // the machine's handover: shutter
                                                  // bolts, interlock drops, pump valve
    { name: 'eject', dur: EJ_DUR, loop: true  },  // Fig 2.3's three steps; branches
                                                  // on ctx.gravity when the clip is free
  ],

  build(ctx){
    this.heads = [
      buildHead(ctx, this, -1, 'PD-1', 'PORT'),
      buildHead(ctx, this, +1, 'PD-2', 'STBD'),
    ];
    /* AMB-1: +x is taken as starboard, so PD-1 is at x −0.440. Flip both if the
       project settles the other way — nothing else in this file depends on it. */
  },

  update(t, ctx){
    if (!this.heads) return;
    const u     = this.phase.eject;
    const armed = smooth(this.phase.open);      // nothing moves by hand until the
    const op    = smooth(this.phase.open);      // shutter is bolted (⑧'s whole job)
    const micro = ctx.gravity === 'micro-g';

    const a  = leverAngle(u, armed);
    const cv = coverAngle(u, armed);
    const pw = pawlFaceZ(a);

    /* clip positions — spent, then fresh */
    let sDrop = spentDrop(u, micro, armed);
    let sZ = 0;
    if (micro){                                  // cradled, then taken by a hand
      const take = seg(u, 0.70, 0.84);
      sDrop += take * 0.26;
      sZ = take * 0.24;
    }
    const fDrop = (1 - seg(u, 0.80, 0.94)) * 0.42;
    const warm  = armed < 0.05;                  // still in the machine's handover
    const sVis  = warm || u < (micro ? 0.86 : 0.96);
    const fVis  = !warm && u >= 0.80;

    /* the kicker follows whichever clip is in the bore */
    const active = fVis ? fDrop : sDrop;
    const kLen = Math.min(KICK_MAX, Math.max(KICK_MIN, KICK_SEAT - (CLIP_T0 - active)));

    for (const h of this.heads){
      /* +a, not −a: R_x(θ)·ẑ = (0, −sinθ, cosθ), so a positive rotation is the
         one that carries the arm DOWN and aft. The check is Fig 2.4's own ball
         heights — 1.8253 at rest, 1.7890 pulled. */
      h.lever.rotation.x = a;

      h.pawlA.position.z =  (pw.z - PAWL_D / 2);
      h.pawlF.position.z = -(pw.z - PAWL_D / 2);

      /* the link bar is a rigid 0.0295 rod: both ends are known, so place it
         between them rather than animating it on its own curve */
      const dy = PAWL_Y - pw.cy, dz = pw.z - pw.cz;
      h.link.position.set(0, (pw.cy + PAWL_Y) / 2, (pw.cz + pw.z) / 2);
      h.link.rotation.x = Math.atan2(-dy, dz);

      h.cover.rotation.x = cv;

      for (const s of h.kick){ s.scale.y = kLen; s.position.y = KICK_SEAT - kLen / 2; }
      h.kickRing.position.y = KICK_SEAT - kLen;

      h.spent.visible = sVis;
      h.spent.position.set(0, CLIP_B0 - sDrop, sZ);
      h.fresh.visible = fVis;
      h.fresh.position.set(0, CLIP_B0 - fDrop, 0);

      /* ⑦/⑧ the machine side: shutter open while feeding, bolted once the hand
         is allowed near the cover. `op` clamps at 1 — that end state is the
         servicing state, which is the state this bench exists to look at. */
      h.shutter.position.x = h.sign * 0.105 * (1 - op);
      h.interlock.position.y = 1.9422 - 0.020 * op;
      h.valve.rotation.x = op * Math.PI / 2;

      /* ⑬ deployed in micro-g, where it is the only thing that stops the clip;
         stowed under thrust, where weight does the work and hands do the catch */
      h.bail.rotation.x = micro ? 0 : BAIL_STOW;
    }
  },
};

/* ════════════════════════════════════════════════════════════════════════════
   mech-trickle.js  —  the SEATED reload route: feed port, chute, metering head

   Loaded by servicing-viewer.html §8. Default-exports a `def` object in the
   shape §7 of that file documents. `build`/`update` are called with `this`
   bound to the mechanism record, so `this.group` is a THREE.Group already
   parented to the room: LOCAL COORDINATES ARE ROOM COORDINATES (y = 0 is the
   deck, −z is forward). Do not re-offset.

   THIS ONE IS NOT ON ANY PLATE YET — it is objective B, invented for this pass.
   The brief is design-B-trickle.md. In one line:

     Standing gives you a magazine. Seated gives you a drip.

   A clip pushed into a feed port at the seated console trickles rounds up a
   chute to the breech at 0.70 s a round against the gun's native 0.42 s cycle.
   The gun is never dead and never full-rate — to get back to full rate you
   stand. Positively driven, so it reads the same under thrust and micro-g.

   ── HOW THE ANIMATION STAYS PURE IN t ───────────────────────────────────────
   A column of rounds crawling up a pipe is the classic thing that gets written
   as `pos += speed*dt` and then dies the first time the scrub runs backwards.
   It is not written that way here. Two symmetry tricks do all the work:

     · ROUNDS.  Round i sits at arc-length d_i = (i + 2·ease(p))·PITCH from the
       throat. Over one feed cycle the whole column advances exactly 2·PITCH, so
       at p→1 round i lands on the slot round i+2 held at p=0. Same parity, same
       branch, identical picture — the wrap is invisible, and every pose is a
       closed-form function of p alone.
     · SPROCKET.  The wheel has TEETH-fold rotational symmetry, so spinning it
       through exactly 2π/TEETH and snapping back to 0 is not a snap at all: the
       two poses are the same object. angle = (2π/TEETH)·ease(p), no accumulator.

   `ease` dwells for the back 38 % of the cycle, which is what makes a positively
   indexed feed look indexed rather than poured.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── the route, in room coordinates ──────────────────────────────────────────
   Brief waypoints, and what was done to them:

     1  (0.960, 0.920, −1.180)  port throat            — SUPERSEDED, see PORT_Z:
                                                         moved to (0.960, 0.780,
                                                         −0.880), down 0.140 and
                                                         aft 0.300 at Panda's
                                                         direction 2026-08-15
     2  (1.140, 1.400, −1.050)  rise up the stbd wall  — SUPERSEDED with it; the
                                                         wall climb moved aft to
                                                         z −0.868 so the run does
                                                         not double back
     3  (0.990, 1.790, −0.700)  onto the F4 chamfer    — see OFFSET below
     4  (0.990, 1.790, +0.300)  run aft, manifold      — see OFFSET below
     5  branch to (+0.440,1.800,+0.300) and a crossing at y 1.930 to
        (−0.440,1.800,+0.300)                          — see CROSSING below

   OFFSET.  Waypoints 3 and 4 sit exactly on the F4 chamfer plane (x + y = 2.78,
   both sum to 2.780). A hose whose CENTRELINE is on the plating is a hose
   buried in the plating, so they are read as the contact line and the
   centreline is stood off 0.038 m along the facet's inward normal
   (−1,−1)/√2 → (0.9631, 1.7631). Rib OD is 0.060, so the ribs clear the
   plating by 0.008 m: clipped to the wall, not sunk into it.

   CROSSING.  The crossing keeps the briefed height y 1.930. Its z DOES move.
   Run at z +0.300 as the waypoint list implies, it would pass straight through
   the starboard breech housing (Ø0.130 about the axis at x +0.440, z +0.300,
   y 1.800…2.000) — the crossing has to get past the head it is not feeding. It
   is routed forward at z ≈ +0.120 instead and swings aft again at x −0.440.
   Height unchanged; see the report for the clearances.                        */

const CHAM_OFF_X = 0.9631, CHAM_OFF_Y = 1.7631;   // chamfer run, stood off 0.038

/* RE-ROUTED 2026-08-15 with the port move (see PORT_Z). The old route ran
   FORWARD to z −1.050 to climb the wall; from a port now at z −0.880 that would
   be a backtrack — the hose going forward only to come aft again. These
   waypoints are monotonic in z instead: leave the block, go outboard, climb the
   starboard wall in place, and only then run aft along the chamfer.
   NOTE: this is NOT shorter than the route it replaces — see the cold-start
   note on PORT_Z. It is 2.060 m against ~2.02, because the port also dropped
   0.140 and the climb ate the aft saving. Re-routed for shape, not for length. */
const TRUNK = [
  [0.960, 0.855, -0.880],       // leaves the PD-1 port block
  [1.070, 0.950, -0.868],       // outboard past the PD-2 block
  [1.145, 1.220, -0.868],       // climbs the starboard wall
  [1.145, 1.520, -0.830],       // still on the wall, turning onto the chamfer
  [CHAM_OFF_X, CHAM_OFF_Y, -0.700],   // onto F4, stood off 0.038
  [CHAM_OFF_X, CHAM_OFF_Y, -0.200],
  [CHAM_OFF_X, CHAM_OFF_Y,  0.280],   // the manifold (0.020 fwd of the brief's
];                                    //        z, to stay off the +0.340 rib)

/* FRAME RIBS.  spec-02 §1 gives them as room constants at z −1.020, −0.400,
   +0.340, +1.060 — and flags AMB-3, that the breech head's own Ø0.130 already
   overlaps the +0.340 rib by 0.025. Nothing of this mechanism is allowed to
   make that worse than it has to be, so: the manifold is shortened to stop at
   z +0.335, branch S is held at z ≤ +0.300 (rib face clear by 0.010 at the rib
   ribs' OD), and the starboard sprocket is hung FORWARD of its branch instead
   of aft. What remains is reported, not hidden — see the report for the collar
   saddle, which inherits AMB-3 because it shares the head's footprint.        */
const RIBS_Z = [-1.020, -0.400, 0.340, 1.060];

/* branch S — the short one, to the STARBOARD head at x +0.440 */
const BRANCH_S = [
  [CHAM_OFF_X, CHAM_OFF_Y, 0.280],
  [0.880, 1.845, 0.295],        // climbing off the chamfer
  [0.760, 1.925, 0.300],        // onto the flat overhead
  [0.640, 1.932, 0.300],
  [0.540, 1.932, 0.300],        // lands on the collar, r 0.100 from the axis
];

/* branch P — the overhead crossing, y 1.930, to the PORT head at x −0.440 */
const BRANCH_P = [
  [CHAM_OFF_X, CHAM_OFF_Y, 0.280],
  [0.880, 1.840, 0.230],
  [0.760, 1.922, 0.170],
  [0.300, 1.930, 0.120],        // ← the crossing proper, forward of both heads
  [-0.200, 1.930, 0.100],
  [-0.400, 1.930, 0.090],
  [-0.440, 1.931, 0.150],
  [-0.440, 1.932, 0.200],       // lands on the collar, r 0.100 from the axis
];

const HOSE_R  = 0.0225;   // core bore — "~0.045 across"
const RIB_R   = 0.0300;   // segment rib OD/2 — armoured hose, not garden hose
const RIB_PITCH = 0.130;

const PITCH  = 0.070;     // lug pitch: one round per lug, two lugs per cycle
const TEETH  = 12;

const HEAD_Y   = 1.800;   // the breech face
const COLLAR_Y = 1.932;   // transfer-collar band centre
const COLLAR_H = 0.060;   // band 1.902 … 1.962
const COLLAR_R = 0.092;

/* the eject lever, from spec-02 §4.3 (Fig 2.4 governs, Fig 2.2 anchors it):
   pivot r 0.065 / y 1.868, arm 0.085, rest 30° below horizontal, pulled 68°,
   travel 37.97°, ball Ø0.03143. Recomputed here so the clearance printed at
   build time is derived, not transcribed. */
const LEV = { pivotR:0.065, pivotY:1.868, arm:0.085, bossR:0.01145,
              restDeg:30.0, pullDeg:68.0, ballR:0.015715 };

/* ── the port assembly's anchor ──────────────────────────────────────────────
   MOVED 2026-08-15 at Panda's direction: DOWN 0.140 and AFT 0.300, judged by
   eye in the bench rather than derived. Everything in the assembly — blocks,
   throats, gates, tags, rack, the flying clip and the first two trunk waypoints
   — hangs off PORT_X / PORT_Z / PORTS[].y, so the move is these five numbers
   and the chute follows. Nothing below re-states a raw z again.

   What it actually buys, measured rather than assumed:
     · REACH — REAL, and the main gain. Aft is toward the shoulder (z −0.350),
       so the port gets NEARER: 1.272 m → 1.120 m, comfortably inside the
       1.321 m PD-1 CLIP latch bound that justifies the placement at all.
       PD-2's port comes in at 1.100.
     · POSTURE — real. At y 0.780 the lower port is near armrest height, so the
       clip goes in on a push along the wing rather than a reach up and over it.
     · COLD START — **NO SAVING. This was claimed here and it was wrong.**
       The intuition was that moving aft shortens the run to the manifold. It
       does, but moving DOWN lengthens the climb by slightly more, and the two
       nearly cancel:  stbd 2.520 → 2.544 m (12.6 → 12.72 s), port 3.600 →
       3.634 m (18.0 → 18.17 s). The move costs ~0.1 s of latency, it does not
       buy any back. Left as-is because the reach gain is worth 0.1 s, but do
       not repeat the claim. Re-derive from `route.LT/LS/LP` at 0.200 m/s
       (the column advances 2·PITCH per 0.70 s cycle) rather than trusting this.
   The trunk was re-routed, not stretched — see TRUNK. */
const PORT_X = 0.960;
const PORT_Z = -0.880;                             // was −1.180
const PORTS  = [                                   // stacked, matching panel C
  { y: 0.780, tag: 'PD-1' },                       // was 0.920
  { y: 0.925, tag: 'PD-2' },                       // was 1.065
];
const THROAT_MOUTH = PORT_Z + 0.082, THROAT_BACK = PORT_Z - 0.082;

const D2R = Math.PI / 180;
const ease = (p) => {                    // move for 62 % of the cycle, then dwell
  const q = Math.min(1, Math.max(0, p / 0.62));
  return q * q * (3 - 2 * q);
};

export default {
  label: 'TRICKLE',

  anims: [
    { name: 'insert', dur: 1.4, loop: false },  // a clip going into the port
    { name: 'feed',   dur: 0.7, loop: true  },  // ONE round up the chute
    { name: 'meter',  dur: 0.7, loop: true  },  // the sprocket tooth at the head
  ],

  build(ctx){
    const TH = ctx.THREE, G = this.group;
    const V  = (x, y, z) => new TH.Vector3(x, y, z);
    const YUP = V(0, 1, 0), ZUP = V(0, 0, 1);

    /* shared materials — one per palette role, not one per mesh.
       lamp  = human: the gate a hand opens, the rack a hand loads.
       phos  = machine: the chute, the manifold, the collar, the sprocket.
       warn  is untouched — nothing here is a fault. */
    const M = {
      hose : ctx.surf('phos'),
      hand : ctx.surf('lamp'),
      slug : ctx.surf('slugCap'),
    };
    /* The SLEEVE is translucent and the ribs are not. An opaque Ø0.045 hose
       hides the one thing this mechanism exists to show — the drip — so the
       conduit is drawn as an inspection sleeve: you read the round column
       through it and the armour ribs still give it the hose idiom. Not art;
       the same one-flag transparency the shell's own envelope skin uses. */
    M.sleeve = ctx.surf('phos');
    M.sleeve.transparent = true;
    M.sleeve.opacity = 0.26;
    M.sleeve.depthWrite = false;
    const keep = (m) => { G.add(m); this.parts.push(m); return m; };

    const curve = (pts) => new TH.CatmullRomCurve3(
      pts.map(p => V(p[0], p[1], p[2])), false, 'centripetal', 0.5);

    const trunk = curve(TRUNK), brS = curve(BRANCH_S), brP = curve(BRANCH_P);
    const LT = trunk.getLength(), LS = brS.getLength(), LP = brP.getLength();

    /* ── 1. the conduit ──────────────────────────────────────────────────── */
    const ribGeo = new TH.TorusGeometry(HOSE_R + 0.004, RIB_R - HOSE_R - 0.004, 6, 14);
    const runTube = (c, len) => {
      keep(new TH.Mesh(new TH.TubeGeometry(c, Math.max(24, Math.round(len * 40)),
                                           HOSE_R, 10, false), M.sleeve));
      const n = Math.max(2, Math.floor(len / RIB_PITCH));
      for (let i = 0; i <= n; i++){
        const u = i / n;
        const rib = new TH.Mesh(ribGeo, M.hose);
        rib.position.copy(c.getPointAt(u));
        rib.quaternion.setFromUnitVectors(ZUP, c.getTangentAt(u).normalize());
        G.add(rib);
      }
    };
    runTube(trunk, LT); runTube(brS, LS); runTube(brP, LP);

    /* the PD-2 riser: the upper port's stub into the trunk */
    {
      const a = V(PORT_X, 1.000, PORT_Z + 0.004), b = V(1.062, 1.050, PORT_Z + 0.010);
      const st = new TH.Mesh(new TH.CylinderGeometry(HOSE_R, HOSE_R,
                               a.distanceTo(b), 10), M.hose);
      st.position.copy(a).lerp(b, 0.5);
      st.quaternion.setFromUnitVectors(YUP, b.clone().sub(a).normalize());
      G.add(st);
    }

    /* ── 2. the manifold — the diverter that interleaves the two heads ────── */
    {
      const mf = ctx.edged(ctx.box(0.098, 0.098, 0.110,
        CHAM_OFF_X, CHAM_OFF_Y, 0.280, 'phos', G));   // z 0.225 … 0.335, rib-clear
      mf.rotation.z = -Math.PI / 4;                 // one face flat on the chamfer
      this.parts.push(mf);
      const pl = ctx.labelPlate(['MANIFOLD', 'ALTERNATES HEADS', '0.35 s / ROUND HERE'],
                                0.26, 0.088, { ppm: 1100 });
      pl.position.set(0.860, 1.640, 0.300);
      pl.userData.billboard = true;
      G.add(pl);
    }

    /* ── 3. transfer collar + metering sprocket, one pair per head ──────────
       The collar is a 120° SADDLE, not a ring. A ring at this height would sit
       straight through the interlock bar (spec-02 ⑧: r 0.0689…0.0767,
       y 1.8311…2.0533, on the wall opposite the lever). The saddle is clocked
       onto the arriving chute and leaves the lever/interlock diameter open.  */
    this.sprockets = [];
    const collar = (headX, entryDir, sprocketAt, spinAxis) => {
      const th = Math.atan2(entryDir.x, entryDir.z);       // three's cylinder θ
      const band = new TH.Mesh(new TH.CylinderGeometry(COLLAR_R, COLLAR_R,
          COLLAR_H, 18, 1, true, th - Math.PI / 3, 2 * Math.PI / 3), M.hose);
      band.position.set(headX, COLLAR_Y, 0.300);
      keep(band);

      // the injection nipple, through the housing wall into the lock chamber
      const nip = new TH.Mesh(new TH.CylinderGeometry(0.020, 0.020, 0.052, 10), M.hose);
      nip.position.set(headX + entryDir.x * 0.082, COLLAR_Y, 0.300 + entryDir.z * 0.082);
      nip.quaternion.setFromUnitVectors(YUP, entryDir);
      keep(nip);

      // two clamp lugs, so it reads as a clamp rather than a sleeve
      for (const s of [-1, 1]){
        const lug = new TH.Mesh(new TH.BoxGeometry(0.016, 0.014, 0.030), M.hose);
        const a = th + s * Math.PI / 3;
        lug.position.set(headX + Math.sin(a) * COLLAR_R, COLLAR_Y, 0.300 + Math.cos(a) * COLLAR_R);
        lug.rotation.y = a;
        G.add(lug);
      }

      /* the sprocket. Axis VERTICAL, wheel offset sideways so the tooth tips
         reach the chute centreline — the teeth index the rounds going past.
         Vertical axis is not decoration: an axis in the vertical plane would
         put the wheel either through the 2.000 ceiling or down into the lever's
         swept envelope. This way it stays in the 1.922…1.942 band. */
      const hub = new TH.Group();
      hub.position.copy(sprocketAt);
      hub.quaternion.setFromUnitVectors(YUP, spinAxis);
      G.add(hub);
      const spin = new TH.Group(); hub.add(spin);
      spin.add(new TH.Mesh(new TH.CylinderGeometry(0.026, 0.026, 0.020, 16), M.hose));
      const toothGeo = new TH.BoxGeometry(0.009, 0.019, 0.016);
      for (let i = 0; i < TEETH; i++){
        const a = (i / TEETH) * Math.PI * 2;
        const tt = new TH.Mesh(toothGeo, M.hose);
        tt.position.set(Math.cos(a) * 0.031, 0, Math.sin(a) * 0.031);
        tt.rotation.y = -a;
        spin.add(tt);
      }
      this.sprockets.push(spin);
      this.parts.push(spin);
    };

    // sprocket S hangs FORWARD of its branch (z 0.264, spanning 0.228…0.300):
    // aft of it would put the wheel straight into the +0.340 frame rib.
    collar(+0.440, V(1, 0, 0), V(0.600, COLLAR_Y, 0.264), YUP);   // stbd, entered from +x
    collar(-0.440, V(0, 0, -1), V(-0.476, COLLAR_Y, 0.130), YUP); // port, entered from −z

    /* ── 4. the feed ports — two, stacked, on the stbd console wing cheek ─── */
    /* The console wing is not bench furniture, so a stub of it is drawn to
       carry the ports instead of leaving them floating. It runs FORWARD to the
       bulkhead, not inboard: an inboard cheek is a screen between the chair and
       the gate, and a gate you cannot see from the chair is not a seated
       control. The throats face aft for the same reason — the clip goes in on a
       push away from the chest, along the wing, not around it. */
    ctx.edged(ctx.box(0.130, 0.430, 0.250, PORT_X, 0.820, PORT_Z - 0.220, 'panel', G));

    this.gates = [];
    for (const p of PORTS){
      ctx.edged(ctx.box(0.150, 0.130, 0.190, PORT_X, p.y, PORT_Z, 'hull', G));

      // clip throat, aft-facing: the clip is pushed FORWARD (−z) off the lap
      const thr = new TH.Mesh(new TH.CylinderGeometry(0.052, 0.052, 0.164, 16, 1, true),
                              M.hand);
      thr.position.set(PORT_X, p.y, (THROAT_MOUTH + THROAT_BACK) / 2);
      thr.rotation.x = Math.PI / 2;
      keep(thr);

      /* Hinged sprung gate — TWO of them. The chute's far end opens into the
         breech lock chamber, which spec-02 ⑨ evacuates before the shutter
         opens, so this route crosses the pressure boundary and a single sprung
         flap is not a seal. Modelled as an outer hand gate (amber) and an inner
         machine gate (phosphor) with a lock volume between. Flagged in the
         report — the brief did not ask for this and it is not free. */
      const gate = new TH.Group();
      gate.position.set(PORT_X, p.y + 0.058, THROAT_MOUTH);
      G.add(gate);
      ctx.edged(ctx.box(0.112, 0.112, 0.010, 0, -0.058, 0, 'lamp', gate));
      // the spring: a stubby torsion coil on the hinge line
      const spr = new TH.Mesh(new TH.CylinderGeometry(0.011, 0.011, 0.084, 8), M.hand);
      spr.rotation.z = Math.PI / 2; gate.add(spr);
      // the handle a glove actually grabs
      const hnd = new TH.Mesh(new TH.CylinderGeometry(0.008, 0.008, 0.070, 8), M.hand);
      hnd.rotation.z = Math.PI / 2; hnd.position.set(0, -0.110, 0.012); gate.add(hnd);
      this.gates.push(gate);

      // inner (machine) gate at the back of the lock
      const inner = new TH.Mesh(new TH.BoxGeometry(0.104, 0.104, 0.008), M.hose);
      inner.position.set(PORT_X, p.y, THROAT_BACK); keep(inner);

      const tag = ctx.labelPlate([p.tag + ' FEED', 'CLIP 60 · 0.70 s/RND'],
                                 0.20, 0.068, { ppm: 1100 });
      tag.position.set(PORT_X + 0.150, p.y + 0.012, PORT_Z + 0.160);   // clear of the gate
      tag.userData.billboard = true;
      G.add(tag);
    }

    /* ── 5. console ready rack — 2 clips per gun, 4 total ──────────────────
       Sited by the same rule the brief sites the port by: everything a seated
       hand touches stays inside the 1.321 m the PD-1 CLIP latch already costs.
       Both rows are checked against that bound at build time (printed below). */
    const CLIP_R = 0.045, CLIP_L = 0.160;
    const clipGeo = new TH.CylinderGeometry(CLIP_R, CLIP_R, CLIP_L, 16);
    this.rack = [];
    const ROWS = [0.660, 0.540];
    for (const ry of ROWS){
      ctx.edged(ctx.box(0.240, 0.014, 0.026, PORT_X, ry - 0.050, PORT_Z + 0.080, 'lamp', G));
      ctx.edged(ctx.box(0.240, 0.014, 0.026, PORT_X, ry - 0.050, PORT_Z - 0.080, 'lamp', G));
      // positive retention: a strap over the clips. In micro-g an open shelf
      // is a clip dispenser. This is the one part of the mechanism that had to
      // care which way is down — see the report.
      ctx.edged(ctx.box(0.240, 0.010, 0.014, PORT_X, ry + 0.050, PORT_Z, 'lamp', G));
      for (const dx of [-0.052, 0.052]){
        const c = new TH.Mesh(clipGeo, M.slug);
        c.position.set(PORT_X + dx, ry, PORT_Z);
        c.rotation.x = Math.PI / 2;
        G.add(c); this.rack.push(c);
      }
    }

    /* the clip in flight, driven by `insert` */
    this.flyClip = new TH.Mesh(clipGeo, M.slug);
    this.flyClip.rotation.x = Math.PI / 2;
    keep(this.flyClip);

    /* ── 6. the rounds in the chute ───────────────────────────────────────── */
    const roundGeo = new TH.CylinderGeometry(0.011, 0.0085, 0.030, 8);
    this.rounds = [];
    const N = Math.ceil((LT + Math.max(LS, LP)) / PITCH) + 2;
    for (let i = 0; i < N; i++){
      const m = new TH.Mesh(roundGeo, M.slug);
      G.add(m);
      this.rounds.push(m);
    }
    this.route = { trunk, brS, brP, LT, LS, LP, N };

    const plate = ctx.labelPlate([this.label, 'SEATED FEED ROUTE',
                                  'ONE ROUND / 0.70 s'], 0.30, 0.102, { ppm: 1100 });
    plate.position.set(PORT_X + 0.02, 1.090, PORT_Z);
    plate.userData.billboard = true;
    G.add(plate);

    /* ── 7. the numbers this model exists to produce ──────────────────────── */
    const shoulder = V(0, 1.010, -0.350);          // the seated shoulder
    const reach = (x, y, z) => shoulder.distanceTo(V(x, y, z));

    // eject-lever swept envelope, rebuilt from spec-02 §4.3
    const ballR = (d) => LEV.pivotR + LEV.arm * Math.cos(d * D2R);
    const ballY = (d) => LEV.pivotY - LEV.arm * Math.sin(d * D2R);
    const chord = Math.hypot(ballR(LEV.restDeg) - ballR(LEV.pullDeg),
                             ballY(LEV.restDeg) - ballY(LEV.pullDeg));
    const levTop = LEV.pivotY + LEV.bossR;         // highest point of the whole lever
    const levBallTop = Math.max(ballY(LEV.restDeg), ballY(LEV.pullDeg)) + LEV.ballR;
    const collarBottom = COLLAR_Y - COLLAR_H / 2;

    // the overhead crossing vs a standing head
    const crossY = 1.930, crossUnder = crossY - RIB_R;
    const MAN_TOP = 1.750;                          // bench manikin, 1.750 m tall

    console.log(
      `[trickle] chute lengths  trunk ${LT.toFixed(3)} m · brS ${LS.toFixed(3)} · brP ${LP.toFixed(3)}` +
      ` · rounds resident ${((LT + (LS + LP) / 2) / PITCH).toFixed(1)}` +
      ` · first-round latency ${(((LT + LS) / PITCH) * 0.35).toFixed(1)} s (stbd)` +
      `, ${(((LT + LP) / PITCH) * 0.35).toFixed(1)} s (port)`
    );
    console.log(
      `[trickle] lever check  chord ${chord.toFixed(4)} m (spec 0.055)` +
      ` · lever top ${levTop.toFixed(4)} · ball top ${levBallTop.toFixed(4)}` +
      ` · collar bottom ${collarBottom.toFixed(4)}` +
      ` → CLEARANCE ${(collarBottom - levTop).toFixed(4)} m to the pivot boss, ` +
      `${(collarBottom - levBallTop).toFixed(4)} m to the ball`
    );
    console.log(
      `[trickle] crossing check  y ${crossY.toFixed(3)} rib underside ${crossUnder.toFixed(3)}` +
      ` · standing manikin top ${MAN_TOP.toFixed(3)}` +
      ` → CLEARANCE ${(crossUnder - MAN_TOP).toFixed(3)} m vertical;` +
      ` crossing at z +0.120 vs the standing spot z +0.550 (head z +0.452…+0.648)` +
      ` → ${(0.452 - 0.120).toFixed(3)} m of z separation as well`
    );
    /* frame ribs: what still touches one, and by how much */
    {
      const sadMaxZ = 0.300 + COLLAR_R * Math.sin(Math.PI / 3);   // stbd saddle, ±60° about +x
      const headMaxZ = 0.300 + 0.065;                             // the head's own OD
      const crossings = [];
      for (const z of RIBS_Z){
        for (let i = 0; i <= 600; i++){
          const p = trunk.getPointAt(i / 600);
          if (Math.abs(p.z - z) < RIB_R){ crossings.push(z); break; }
        }
      }
      console.log(
        `[trickle] frame ribs  trunk crosses z ${crossings.join(' / ') || '(none)'}` +
        ` — needs a notch or a standoff clip at each · stbd collar saddle reaches` +
        ` z ${sadMaxZ.toFixed(3)} vs the +0.340 rib (the head itself already reaches` +
        ` ${headMaxZ.toFixed(3)} — spec-02 AMB-3, inherited not created)`
      );
    }
    console.log(
      `[trickle] seated reach  PD-1 port ${reach(PORT_X, PORTS[0].y, PORT_Z).toFixed(3)} m ·` +
      ` PD-2 port ${reach(PORT_X, PORTS[1].y, PORT_Z).toFixed(3)} ·` +
      ` rack rows ${reach(PORT_X, ROWS[0], PORT_Z).toFixed(3)} / ${reach(PORT_X, ROWS[1], PORT_Z).toFixed(3)}` +
      ` — all against the 1.321 m PD-1 CLIP latch already worked seated`
    );

    /* Gravity: the whole point of a positively driven chute is that nothing
       here changes. The listener exists to say so out loud, and to name the one
       part that would have needed it. */
    ctx.onGravityChange((mode) => {
      console.log(`[trickle] gravity → ${mode}: no geometry changes. The chute is ` +
        `sprocket-driven end to end; the ready rack is strapped, not shelved.`);
    });
  },

  update(t, ctx){
    const TH = ctx.THREE;
    const e = ease(this.phase.feed);
    const { trunk, brS, brP, LT, LS, LP, N } = this.route;

    /* ── rounds: closed form in the phase, no accumulator ─────────────────── */
    if (!this._v){ this._v = new TH.Vector3(); this._q = new TH.Vector3(0,1,0); }
    for (let i = 0; i < N; i++){
      const m = this.rounds[i];
      const d = (i + 2 * e) * PITCH;
      let c, u;
      if (d <= LT){ c = trunk; u = d / LT; }
      else {
        // at the manifold the column interleaves: even indices go starboard,
        // odd go port. Index parity survives the 2-pitch wrap, so the split is
        // stable under the scrub.
        const rem = d - LT;
        c = (i % 2 === 0) ? brS : brP;
        const len = (i % 2 === 0) ? LS : LP;
        /* PURITY: past the end of its branch the round is hidden — but its
           transform is still written, parked at the branch end. `continue`-ing
           here without writing left a stale pose from whichever t ran last, so
           the same t gave a different scene depending on scrub direction. It is
           invisible, but the contract is "pure in t", not "pure in t wherever
           someone happens to be looking". Caught by a 40-sample forward/reverse/
           shuffled sweep: 552 transforms diverging by up to 0.104 m. */
        if (rem > len){
          m.visible = false;
          m.position.copy(c.getPointAt(1));
          m.quaternion.setFromUnitVectors(this._q, c.getTangentAt(1).normalize());
          continue;
        }
        u = rem / len;
      }
      m.visible = true;
      m.position.copy(c.getPointAt(Math.min(1, Math.max(0, u))));
      m.quaternion.setFromUnitVectors(this._q, c.getTangentAt(Math.min(1, Math.max(0, u))).normalize());
    }

    /* ── sprockets: one tooth per round, TEETH-fold symmetric so it is seamless */
    const a = (Math.PI * 2 / TEETH) * ease(this.phase.meter);
    for (const s of this.sprockets) s.rotation.y = a;

    /* ── the clip going in, on `insert` (loop:false → clamps at 1) ─────────── */
    {
      const p = this.phase.insert;
      // 0.00–0.45 lifted off the rack, 0.45–0.80 pushed home, 0.80–1.00 gate shuts
      const k = Math.min(1, Math.max(0, (p - 0.05) / 0.75));
      const s = k * k * (3 - 2 * k);
      const z = (PORT_Z + 0.195) + s * (-0.205);
      const y = PORTS[0].y + (1 - s) * (0.660 - PORTS[0].y) * (1 - s * 0.35);
      this.flyClip.position.set(PORT_X, y, z);
      this.flyClip.visible = p > 0.02;

      const open = Math.max(0, Math.min(1,
        (p < 0.62) ? (p - 0.30) / 0.20 : (0.92 - p) / 0.16));
      this.gates[0].rotation.x = open * 1.05;
      this.gates[1].rotation.x = 0;
    }
  },
};

/* ════════════════════════════════════════════════════════════════════════════
   mech-welder.js  —  the seam welder, its wall bracket, and a hull crack

   Loaded by servicing-viewer.html §8. Default-exports a `def` object in the
   shape §7 of that file documents. `build`/`update` are called with `this`
   bound to the mechanism record, so `this.group` is a THREE.Group already
   parented to the room: LOCAL COORDINATES ARE ROOM COORDINATES (y = 0 is the
   deck, −z is forward). Do not re-offset.

   Modelled from spec-01-welder.md (extracted from sketches-servicing.html
   Figs 1.1–1.5). Every number below is metres, room frame, and traceable to a
   line of that spec. Where the spec marks something INVENTED or AMBIGUOUS the
   reading taken here is flagged  «INVENTED»  in a comment on the spot.

   THREE THINGS THIS FILE COMMITS TO, ALL FROM THE SPEC'S DISAGREEMENT LIST
   ─────────────────────────────────────────────────────────────────────────
   · THE BEAD ADVANCES ON THE CHORD, NOT ON THE DEVELOPED PATH.
     0.040 m/s × 2.74 s = 0.1094 = the plate's "0.110 OF 0.200 SEALED · 2.8 s
     IN", where 0.200 is the end-to-end chord. The polyline's developed length
     is 0.2233 — 11.5 % longer. Advance along the path and every printed time
     on the plate goes wrong. So `d` below is a CHORD distance, and the bead
     front is the point on the polyline whose projection onto the chord axis
     equals d. The `bead` channel is 5.00 s long, which is 0.2002/0.040 exactly:
     one full crack per loop, at the plate's rate, in real time.
   · PLATE THICKNESS IS 0.004 (D1). The plates draw 0.064 / 0.0145 / 0.004 on
     three different figures. Only 4.0 mm makes "PENETRATION 3.0 OF 4.0 — 75 %
     OF A PLATE, NOT A PLATE" mean anything, so the crackable skin is 4.0 mm.
   · THE TOOL PARTITION COMES FROM FIG 1.3, NOT FIG 1.2 (D10).

   PURITY. update() is a pure function of `this.phase.*` and ctx.gravity. No
   accumulators, no Date.now(), no state carried between frames — the bench
   scrub hands it any t in any order and the pose must be the same either way.
   ═══════════════════════════════════════════════════════════════════════════ */

const TAU = Math.PI * 2;

/* ── the room-frame anchors ──────────────────────────────────────────────── */
const WALL_X   = -1.200;          // F7 port wall, inner (cabin) face
const SKIN     =  0.004;          // D1: the pressure skin is 4.0 mm
const RIB_Z    =  0.340;          // "FRAME RIB z +0.340"
const AXIS_X   = -1.1137;         // stowed tool axis   (B–B)
const AXIS_Y   =  1.050;          // "1.050 TO DECK"    (D11: not 1.032)
const MOUTH_Z  =  0.5335;         // mouth-ring outer face, stowed
const ROLL     = -0.646;          // ≈ −37° «INVENTED» — §8.2, inferred from
                                  // foreshortening (33–40°), never stated.

/* ── the crack, facet-local (a along the run, b across it) ── spec §4.1 ──── */
const CRACK = [
  [0.0000,  0.0000], [0.0257,  0.0100], [0.0486, -0.0057],
  [0.0743,  0.0043], [0.1000, -0.0114], [0.1257, -0.0014],
  [0.1486,  0.0129], [0.1743,  0.0029], [0.2000, -0.0086],
];
const CHORD  = Math.hypot(0.2000, -0.0086);      // 0.20018 — the printed 0.200
const UHAT   = [0.2000 / CHORD, -0.0086 / CHORD];
const SEGL = [], CUM = [0];
for (let i = 0; i < CRACK.length - 1; i++){
  SEGL.push(Math.hypot(CRACK[i+1][0]-CRACK[i][0], CRACK[i+1][1]-CRACK[i][1]));
  CUM.push(CUM[i] + SEGL[i]);
}
const DEV = CUM[CUM.length - 1];                 // 0.2233 developed
const PITCH = 0.006;                             // D4: printed stacked-dime
const NDIME = Math.floor(DEV / PITCH);           //     pitch, not the drawn 0.0091

/* point + tangent + CHORD coordinate at developed arclength s */
function walk(s){
  s = Math.max(0, Math.min(DEV, s));
  let i = 0; while (i < SEGL.length - 1 && s > CUM[i+1]) i++;
  const f = (s - CUM[i]) / SEGL[i];
  const p = CRACK[i], q = CRACK[i+1];
  const a = p[0] + f * (q[0] - p[0]);
  const b = p[1] + f * (q[1] - p[1]);
  return { a, b,
           ta: (q[0]-p[0]) / SEGL[i], tb: (q[1]-p[1]) / SEGL[i],
           c:  a * UHAT[0] + b * UHAT[1] };      // ← the chord coordinate
}

/* the three crack windows, on F7 forward of the bracket. Fig 1.4's panels are
   unlabelled and generic (§8.3): putting all three states on one wall is a
   bench convention, not the plate's. y0 sits the run inside crack 1's drawn
   band (y 0.56…0.98, Fig 1.1). */
const PANELS = [
  { key:'A', z: -0.20, d: () => 0,     lines:['A · OPEN',  '0.200 SEAM · 0.9 g/s'] },
  { key:'B', z: -0.55, d: null,        lines:['B · WELDING','0.040 m/s OF CHORD']  },
  { key:'C', z: -0.90, d: () => CHORD, lines:['C · SEALED', 'PEN 3.0 OF 4.0']      },
];
const CRACK_Y0 = 0.620;

const clamp01 = x => x < 0 ? 0 : (x > 1 ? 1 : x);
const smooth  = x => { x = clamp01(x); return x * x * (3 - 2 * x); };

/* developed arclength at which the CHORD coordinate equals d — the inverse of
   walk().c. Monotonic (a increases along every segment), so one walk of the 8
   segments solves it exactly: no iteration, no state, pure in d. */
function frontS(d){
  for (let i = 0; i < SEGL.length; i++){
    const c0 = CRACK[i][0]   * UHAT[0] + CRACK[i][1]   * UHAT[1];
    const c1 = CRACK[i+1][0] * UHAT[0] + CRACK[i+1][1] * UHAT[1];
    if (d <= c1 || i === SEGL.length - 1){
      const f = c1 > c0 ? clamp01((d - c0) / (c1 - c0)) : 0;
      return CUM[i] + f * SEGL[i];
    }
  }
  return 0;
}

/* NOTE ON SHAPE: registerMechanism copies only id/label/group/parts/anims/
   phase/build/update onto the record it builds, so inside build/update `this`
   is the RECORD and any other method on the exported object is NOT on it.
   `this.helper()` would be undefined. Hence: helpers are module functions, and
   the one that wants to sit with the def is reached through `def` by name. */

const def = {
  label: 'WELDER',

  anims: [
    { name:'arc',  dur:0.50, loop:true },   // the arc flicker
    { name:'bead', dur:5.00, loop:true },   // 0.2002 m of chord at 0.040 m/s
  ],

  build(ctx){
    const T = ctx.THREE, G = this.group, P = ctx.ROOM;
    const keep = m => { this.parts.push(m); return m; };

    /* one material each, made once — 300 meshes, ~14 materials */
    const M = {
      struct: ctx.surf('hull'),      // bracket plate, rib, struts, cradle
      body:   ctx.surf('hull'),      // the tool's cast body
      barrel: ctx.surf('hull2'),
      ceram:  ctx.surf('ink3'),      // ceramic shroud + prongs
      bottle: ctx.surf('canCap'),
      human:  ctx.surf('lamp'),      // grip, trigger, bottle clips — hand-held
      mach:   ctx.surf('phos'),      // springs, duty lamp — machine
      dial:   ctx.surf('ink2'),
      skin:   ctx.surf('hull2'),     // the 4.0 mm plate patch
      bead:   ctx.surf('tape'),      // #7a7266 ≈ the plate's bead body #7d7268
      crack:  ctx.surf('warn'),      // FAULT — the one thing here that earns warn
      plume:  new T.MeshLambertMaterial({ color:new T.Color('#dff0ea'),
                transparent:true, opacity:.30, side:T.DoubleSide }),
      halo:   new T.MeshLambertMaterial({ color:new T.Color('#dff0ea'),
                transparent:true, opacity:.10, side:T.DoubleSide }),
      heat:   new T.MeshLambertMaterial({ color:new T.Color(P.lamp),
                transparent:true, opacity:.16, side:T.DoubleSide }),
      arc:    new T.MeshLambertMaterial({ color:new T.Color(P.phosLight),
                transparent:true, opacity:.7, side:T.DoubleSide }),
    };

    const mesh = (geo, mat, parent) => { const m = new T.Mesh(geo, mat); parent.add(m); return m; };
    const rod  = (a, b, r, mat, parent) => {          // a cylinder between 2 points
      const d = new T.Vector3().subVectors(b, a), len = d.length();
      const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 8), mat);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), d.clone().normalize());
      parent.add(m); return m;
    };

    /* ══ 1. THE BRACKET, on F7 at z +0.340 ══════════════════════════ §2 ══ */
    const br = new T.Group(); G.add(br); this.bracket = br;

    /* 2.1 base plate — 0.340 (z) × 0.232 (y) × 0.021 (x), flush on F7.
       Its centre is z +0.373: 0.033 AFT of the rib, not centred on it. */
    ctx.edged(ctx.box(0.021, 0.2323, 0.3403, WALL_X + 0.0105, 1.005, 0.373, 'hull', br));

    /* 2.2 frame rib — 0.055 in z, behind the skin. Height and depth «INVENTED»
       (§8.7): drawn only as a clipped rect. Taken as the full facet height and
       0.024 deep, outboard of the wall. */
    ctx.box(0.024, 1.160, 0.055, WALL_X - 0.012, 1.000, RIB_Z, 'hull2', br);

    /* 2.3 bolts ×4 — Ø0.013, heads on the plate face.
       D2: MODELLED WHERE DRAWN, AND THEY MISS THE RIB. The rib spans z
       +0.313…+0.367; these sit at z +0.5206 / +0.2255, i.e. 0.15–0.18 m away,
       on bare skin — flatly against "BOLTED TO THE FRAME RIB, NOT TO SKIN".
       Drawing them where the plate draws them is the only way the reader sees
       the contradiction. */
    for (const z of [0.5206, 0.2255])
      for (const y of [1.0984, 0.9113])
        keep(ctx.cyl(0.0065, 0.006, WALL_X + 0.024, y, z, 'x', 'hull2', br, 10));

    /* 2.4 spring jaws ×2 — 270° C-springs, mouth 0.048 facing inboard (+x),
       1.2 mm stock (D15: the drawn 4.0 mm is stroke weight), 0.0226 wide in z.
       Extruded ring segments: the shape plane IS the room (x,y) plane and the
       extrusion runs along z, so no rotation is needed. */
    const jaw = (cx, cy, R, z) => {
      const s = new T.Shape();
      s.absarc(cx, cy, R + 0.0006, Math.PI/4, Math.PI/4 + 3*Math.PI/2, false);
      s.absarc(cx, cy, R - 0.0006, Math.PI/4 + 3*Math.PI/2, Math.PI/4, true);
      const m = mesh(new T.ExtrudeGeometry(s, { depth:0.0226, bevelEnabled:false }), M.mach, br);
      m.position.z = z - 0.0113;
      /* the two lead-in flares, ~0.017 long at the ±45° tips «INVENTED» form */
      for (const sg of [1, -1]){
        const a = sg * Math.PI/4;
        const t0 = new T.Vector3(cx + Math.cos(a)*R,          cy + Math.sin(a)*R,          z);
        const t1 = new T.Vector3(cx + Math.cos(a)*(R+0.0165), cy + Math.sin(a)*(R+0.0165), z);
        rod(t0, t1, 0.0011, M.mach, br);
      }
      return m;
    };
    /* rear jaw (bubble 3) — the one B–B cuts: R 0.0339 on the tool axis, tips
       at ±45° giving the printed 0.048 mouth. */
    keep(jaw(AXIS_X, AXIS_Y, 0.0339, 0.292));
    /* forward jaw (bubble 2) — "WRAPS BARREL AND BOTTLE AS ONE". Its centre is
       the midpoint of the barrel and slung-bottle axes; R 0.0645 «INVENTED» —
       snug on that bundle (0.035 half-pitch + 0.026 bottle radius + clearance).
       The elevation draws it 0.158 tall (⇒ R 0.079), which is looser than the
       bundle needs; the drawn height includes the flare tips. */
    keep(jaw(-1.09265, 1.02205, 0.0645, 0.4287));

    /* 2.5 stand-off struts — plate face out to each jaw's back. z width 0.0226
       «INVENTED» (§8.6, taken as the jaw width); one per jaw «INVENTED» (§8.9). */
    ctx.box(0.0330, 0.0097, 0.0226, -1.1625, 1.0500, 0.292,  'hull', br);
    ctx.box(0.0218, 0.0097, 0.0226, -1.1681, 1.0221, 0.4287, 'hull', br);

    /* 2.6 nozzle cradle — "SCALLOPED, KEEPS THE MOUTH OFF THE PLATE".
       DEPARTURE FROM THE DRAWING, DELIBERATE. The elevation cuts its V notch
       into the cradle's FORWARD face (apex z +0.5174, y 1.050, depth 0.0161).
       A forward-facing V cannot cradle a cylinder that runs along z — and the
       drawn block, extruded in x, would pass straight through the nozzle. So
       the same 0.0452 × 0.0710 outline and the same 0.0161 notch depth are
       kept, with the V turned 90° onto the INBOARD (+x) face where it can
       actually take the nozzle, and the block clipped at x −1.140 so it stops
       under the mouth ring. Depth in x is «INVENTED» either way (§8.5). */
    {
      const s = new T.Shape();
      s.moveTo(-1.1790, 1.0145); s.lineTo(-1.1400, 1.0145);
      s.lineTo(-1.1400, 1.0277); s.lineTo(-1.1561, 1.0500);   // V flank + apex
      s.lineTo(-1.1400, 1.0723); s.lineTo(-1.1400, 1.0855);
      s.lineTo(-1.1790, 1.0855); s.closePath();
      const m = mesh(new T.ExtrudeGeometry(s, { depth:0.0452, bevelEnabled:false }), M.struct, br);
      m.position.z = 0.5013;
      keep(m);
    }

    /* 2.7 spare bottle + clips. Ø0.052 per D5 (the spare is drawn 0.048 on the
       same plate as a 0.052 tool bottle — one bottle, one diameter). Its x is
       never drawn «INVENTED»: resting on the base plate, 0.004 clear of it. */
    const SPARE_X = -1.1490;
    {
      const sb = keep(mesh(new T.CapsuleGeometry(0.026, 0.1335, 4, 12), M.bottle, br));
      sb.position.set(SPARE_X, 0.929, 0.4150);
      sb.rotation.x = Math.PI/2;
    }
    for (const z of [0.5239, 0.3061]){
      const c = mesh(new T.TorusGeometry(0.028, 0.0022, 6, 16, Math.PI*1.4), M.human, br);
      c.position.set(SPARE_X, 0.929, z);
      c.rotation.z = 0.3 * Math.PI;         // the gap faces inboard: it lifts out +x
    }

    /* 2.8 tether anchor «INVENTED» (§8.13) — the 0.9 m lanyard's length is
       given, its anchor is never drawn. Put on the plate's forward-lower corner. */
    const anchor = new T.Vector3(-1.1745, 0.930, 0.2255);
    mesh(new T.TorusGeometry(0.006, 0.0016, 6, 12), M.mach, br).position.copy(anchor);

    /* ══ 2. THE TOOL, stowed ═══════════════════════════════════════ §3 ══ */
    /* Local frame is the plate's: +z = u (aft from the mouth face), +y = v
       (tool "up"), +x = w (out of Fig 1.3's page). The stow transform is a
       yaw of π — which sends +u to room −z, i.e. z = 0.5335 − u, the nozzle
       pointing AFT «INVENTED ORIENTATION» (§8.1: derived from "LOOKING
       OUTBOARD"; if that reading is wrong every z in the bracket mirrors about
       z +0.340) — then the roll about the tool axis. */
    const stow = new T.Group();
    stow.position.set(AXIS_X, AXIS_Y, MOUTH_Z);
    stow.rotation.y = Math.PI;
    G.add(stow);
    const tool = new T.Group();
    tool.rotation.z = ROLL;                  // grip + bottle swung inboard
    stow.add(tool);
    this.tool = tool;

    /* 1 · mouth ring / ceramic shroud, and the flare behind it */
    keep(ctx.cyl(0.0263, 0.0105, 0, 0, 0.00525, 'z', 'ink3', tool, 16));
    {   // truncated cone Ø0.0484 → Ø0.0337 over u 0.0105…0.0947
      const m = mesh(new T.CylinderGeometry(0.01685, 0.0242, 0.0842, 16), M.ceram, tool);
      m.rotation.x = -Math.PI/2;             // +y → +z, so the wide end faces the mouth
      m.position.set(0, 0, 0.0526);
    }
    /* 2 · stand-off prongs ×3 — they set the 0.012 arc gap. They reach 0.0358
       FORWARD of the mouth face (so, stowed, they overhang the Fig 1.1 cut at
       z +0.550 by 0.019). The electrode they measure from is never drawn
       «INVENTED, §8.11» and is not modelled. */
    for (let i = 0; i < 3; i++){
      const a = i * TAU/3 + 0.3;
      const c = Math.cos(a), s = Math.sin(a);
      rod(new T.Vector3(c*0.0245, s*0.0245,  0.000),
          new T.Vector3(c*0.0285, s*0.0285, -0.012), 0.0016, M.ceram, tool);
      rod(new T.Vector3(c*0.0285, s*0.0285, -0.012),
          new T.Vector3(c*0.0285, s*0.0285, -0.0358), 0.0016, M.ceram, tool);
    }
    /* 3 · barrel Ø0.034 · 5 · body Ø0.058 cast, rounded aft (Fig 1.3's
       partition, per D10 — Fig 1.2 splits the same 0.320 differently) */
    keep(ctx.cyl(0.017, 0.0927, 0, 0, 0.1411, 'z', 'hull2', tool, 14));
    keep(ctx.cyl(0.029, 0.1242, 0, 0, 0.2474, 'z', 'hull',  tool, 16));
    {   // the ≈0.0147 aft fillet, as a squashed cap
      const cap = mesh(new T.SphereGeometry(0.029, 14, 7, 0, TAU, 0, Math.PI/2), M.body, tool);
      cap.rotation.x = Math.PI/2; cap.scale.y = 0.0147/0.029;
      cap.position.set(0, 0, 0.3095);
    }
    /* 7 · gas bottle Ø0.052 × 0.185 slung at v −0.070 (Fig 1.3's offset, D13),
       with its regulator and the jumper hose — the tool's ONLY flexible run:
       there is no umbilical (§3.4). */
    {
      const b = mesh(new T.CapsuleGeometry(0.026, 0.1335, 4, 12), M.bottle, tool);
      b.rotation.x = Math.PI/2; b.position.set(0, -0.070, 0.13265); keep(b);
      ctx.box(0.030, 0.0432, 0.0274, 0, -0.070, 0.2390, 'hull2', tool);   // regulator
      for (const u of [0.0863, 0.1684]){                                   // 8 · straps
        const st = mesh(new T.TorusGeometry(0.0272, 0.0018, 6, 14), M.struct, tool);
        st.position.set(0, -0.070, u);
      }
      const hose = new T.CatmullRomCurve3([
        new T.Vector3(0, -0.0480, 0.2527), new T.Vector3(0, -0.0380, 0.2740),
        new T.Vector3(0, -0.0260, 0.2620), new T.Vector3(0, -0.0210, 0.2400),
        new T.Vector3(0, -0.0290, 0.2320),
      ]);
      mesh(new T.TubeGeometry(hose, 24, 0.0035, 6, false), M.struct, tool);
    }
    /* 9 · grip — raked 9.6° aft of −v. The rake check: a half-length of 0.0571
       tipped 9.6° puts the heel centre at u 0.2935, which is exactly where the
       plate draws it. Cross-section depth in w is «INVENTED» (§8.15). Amber:
       the grip and the trigger are the human interface. */
    {
      const g = ctx.box(0.034, 0.1142, 0.0568, 0, -0.0883, 0.284, 'lamp', tool);
      g.rotation.x = -0.1676; keep(g);
    }
    /* 4 · trigger — pivoted at its top, hangs into the guard. Pivot, throw and
       return are all «INVENTED» (§8.10 — only "0.030 GLOVE CLEARANCE" is
       given): 0.20 rad of pull, drawn aft toward the grip. */
    const trig = new T.Group();
    trig.position.set(0, -0.040, 0.2335);
    tool.add(trig); this.trigger = trig;
    {
      const bl = mesh(new T.BoxGeometry(0.016, 0.042, 0.008), M.human, trig);
      bl.position.y = -0.021;
    }
    {   // 4 · trigger guard, root u 0.2232 → the grip at u 0.3011, bow at v −0.114
      const gd = new T.CatmullRomCurve3([
        new T.Vector3(0, -0.030, 0.2232), new T.Vector3(0, -0.085, 0.2300),
        new T.Vector3(0, -0.114, 0.2520), new T.Vector3(0, -0.108, 0.2850),
        new T.Vector3(0, -0.085, 0.3011),
      ]);
      mesh(new T.TubeGeometry(gd, 24, 0.0040, 6, false), M.struct, tool);
    }
    /* 6 · gauge (gas remaining) and duty lamp. The needle is STATE, not motion:
       parked at the drawn +39° ≈ 71 % of the 180° sweep and left there — a
       needle that swept with the bench clock would be inventing a consumption
       model the plates do not give. Duty lamp green = READY (amber armed /
       red dry, per the plate). */
    ctx.cyl(0.006, 0.0230, 0, 0.0405, 0.2779, 'y', 'hull2', tool, 8);
    keep(ctx.cyl(0.01685, 0.008, 0, 0.0589, 0.2779, 'x', 'ink2', tool, 16));
    {
      const nd = new T.Group();
      nd.position.set(-0.005, 0.0589, 0.2779); nd.rotation.x = -0.68;   // +39°
      tool.add(nd);
      mesh(new T.BoxGeometry(0.0022, 0.0140, 0.0022), M.dial, nd).position.y = 0.007;
    }
    ctx.cyl(0.0079, 0.003, -0.0280, 0.0105, 0.2968, 'x', 'hull2', tool, 10);
    keep(ctx.cyl(0.00525, 0.004, -0.0292, 0.0105, 0.2968, 'x', 'phos', tool, 10));
    /* 10 · tether eye */
    {
      const e = mesh(new T.TorusGeometry(0.0063, 0.0016, 6, 12), M.struct, tool);
      e.position.set(0, 0.0189, 0.3200); e.rotation.y = Math.PI/2;
    }

    /* 2.8 the lanyard itself — 0.9 m, so it must hang in a bight. BOTH runs are
       «INVENTED» in shape; the two exist so gravity has something to say. */
    const eye = new T.Vector3(-1.1251, 1.0651, 0.2135);   // tether eye, in room
    const lan = (pts) => {
      const m = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.0022, 5, false),
                     M.struct, G);
      return m;
    };
    this.lanThrust = lan([ eye,
      new T.Vector3(-1.140, 0.900, 0.222), new T.Vector3(-1.152, 0.720, 0.220),
      new T.Vector3(-1.160, 0.612, 0.221), new T.Vector3(-1.168, 0.740, 0.224), anchor ]);
    this.lanMicro = lan([ eye,
      new T.Vector3(-1.060, 1.120, 0.190), new T.Vector3(-0.962, 1.030, 0.262),
      new T.Vector3(-1.005, 0.938, 0.300), new T.Vector3(-1.098, 0.918, 0.248), anchor ]);

    /* label plate for the stow station — drawn ONCE, never repainted */
    {
      const p = ctx.labelPlate(['WELDER · STOWED', 'F7 PORT · z +0.340 · y 1.050',
                                '2.1 kg · 0.320 LONG'], 0.240, 0.082, { ppm:1300 });
      p.position.set(-1.060, 1.235, 0.373); p.userData.billboard = true; G.add(p);
    }

    /* the 0.210 stores-rack clash (§2.10 / §8.25) is prose only — the rack is
       never drawn or dimensioned anywhere on the page, and which axis the
       0.210 runs along is unknown. Reserve it as a cage and put nothing in it. */
    ctx.envelope(this, 0.100, 0.232, 0.210, WALL_X + 0.050, 1.005, 0.6482,
                 'STORES RACK · 0.210 CLASH · UNDRAWN', 0.28);

    /* ══ 3. THE CRACK, three states ════════════════════════════════ §4 ══ */
    this.panels = PANELS.map(spec => def.panel(this, ctx, M, mesh, spec));
  },

  /* one crack window: 4.0 mm plate patch, riveted seam, the polyline, the bead
     laid as 0.006-pitch stacked dimes, the arc at the front, and the plume.
     Reached through the module-scope `def` binding, NOT through `this`: `this`
     is the record, and the record carries only build/update. */
  panel(rec, ctx, M, mesh, spec){
    const T = ctx.THREE;
    const g = new T.Group(); rec.group.add(g);
    const zc = spec.z, y0 = CRACK_Y0;

    /* the plate itself — 4.0 mm, cabin face on the wall plane (D1) */
    ctx.edged(ctx.box(SKIN, 0.251, 0.260, WALL_X - SKIN/2, y0 + 0.100, zc, 'hull2', g));

    /* 4.8 the riveted seam that runs 0.0486 across from the crack */
    ctx.box(0.002, 0.230, 0.005, WALL_X + 0.001, y0 + 0.100, zc + 0.0486, 'hull', g);
    for (let i = 0; i < 4; i++){
      const r = mesh(new T.SphereGeometry(0.0037, 8, 5), M.skin, g);
      r.position.set(WALL_X + 0.0018, y0 + 0.020 + i * 0.060, zc + 0.0486);
      r.scale.x = 0.6;
    }

    /* the open crack: the polyline in 0.006 pieces so the bead can bury it
       piece by piece. Drawn 0.0017 of hairline inside a 0.0063 halo — here one
       warn-coloured sliver, barely proud so it reads at all. */
    const cracks = [], dimes = [];
    const geoC = new T.BoxGeometry(1, 1, 1);
    const geoD = new T.SphereGeometry(1, 10, 6);
    for (let i = 0; i < NDIME; i++){
      const s = (i + 0.5) * PITCH, p = walk(s);
      const y = y0 + p.a, z = zc + p.b, phi = Math.atan2(p.tb, p.ta);
      if (spec.key !== 'C'){
        const c = mesh(geoC, M.crack, g);
        c.position.set(WALL_X + 0.0008, y, z);
        c.scale.set(0.0016, PITCH * 1.05, 0.0032);
        c.rotation.x = phi;
        c.userData.c = p.c; cracks.push(c);
      }
      if (spec.key !== 'A'){
        /* a stacked dime: half a squashed sphere above the plate face —
           0.012 across, 0.003 proud (D3: the drawn crown apex is only 1.5,
           the dimension and both plates say 3.0), 0.006 along. */
        const d = mesh(geoD, M.bead, g);
        d.position.set(WALL_X, y, z);
        d.scale.set(0.003, 0.0037, 0.006);
        d.rotation.x = phi;
        d.userData.c = p.c; dimes.push(d);
      }
    }

    /* C · the heat tint — 0.229 × 0.074 band, rotated 1.5°. Whether it ever
       fades is not stated (§8.23); here it is permanent, like the scar. */
    if (spec.key === 'C'){
      const h = mesh(new T.PlaneGeometry(0.074, 0.229), M.heat, g);
      h.position.set(WALL_X + 0.0006, y0 + 0.100, zc - 0.002);
      h.rotation.y = Math.PI/2; h.rotation.z = 0.0262;
    }

    /* the plume: condensate at the cabin-side lip. 4 wisps over a full 0.200
       of open seam (Fig 1.4 panel A), ≈0.054 tall, ≈1 per 0.05 m — so they go
       out as the bead comes up. */
    const wisps = [];
    if (spec.key !== 'C'){
      const cone = new T.ConeGeometry(0.0075, 0.054, 6, 1, true);
      cone.translate(0, 0.027, 0);
      for (let i = 0; i < 4; i++){
        const p = walk((i + 0.5) * DEV / 4);
        const w = mesh(cone, M.plume, g);
        w.position.set(WALL_X + 0.004, y0 + p.a, zc + p.b);
        w.userData.c = p.c; w.userData.i = i;
        wisps.push(w);
      }
    }
    /* the halo — the thing that actually makes a crack findable across a dim
       cabin ("FOUND BY LOOKING, NOT BY A FAULT LINE") */
    let halo = null;
    if (spec.key !== 'C'){
      halo = mesh(new T.PlaneGeometry(0.148, 0.246), M.halo, g);
      halo.rotation.y = Math.PI/2;
      halo.position.set(WALL_X + 0.010, y0 + 0.100, zc);
    }
    /* the arc, at the bead front — B only */
    let arc = null;
    if (spec.key === 'B'){
      arc = mesh(new T.SphereGeometry(0.013, 10, 8), M.arc, g);
      arc.position.set(WALL_X + 0.004, y0, zc);
    }

    const p = ctx.labelPlate(spec.lines, 0.170, 0.058, { ppm:1500, tone:'warn' });
    p.position.set(WALL_X + 0.060, y0 + 0.255, zc);
    p.userData.billboard = true; g.add(p);

    return { key:spec.key, zc, cracks, dimes, wisps, halo, arc, d:spec.d };
  },

  update(t, ctx){
    const pb = this.phase.bead, pa = this.phase.arc;

    /* the arc flicker — continuous across the channel wrap, pure in pa */
    const flick = 0.55 + 0.45 * Math.abs(Math.sin(pa*TAU*3 + Math.sin(pa*TAU)*1.7));
    /* the trigger is held for the run and let go at the end. "LET GO HERE AND
       IT STAYS HERE" — release freezes d; on this loop the channel restarts it. */
    const pull = smooth(pb / 0.05) * (1 - smooth((pb - 0.94) / 0.06));
    this.trigger.rotation.x = -0.20 * pull;

    /* micro-g: the lanyard floats instead of hanging. Read every frame. */
    const micro = ctx.gravity === 'micro-g';
    this.lanThrust.visible = !micro;
    this.lanMicro.visible  =  micro;

    for (const pan of this.panels){
      /* d is a CHORD distance from the fixed start end — 0.040 m/s of chord,
         monotonic, never restarted mid-crack ("RESUME FROM THE SAME END").
         Panel B is the live one; A is d=0 and C is d=CHORD, evaluated the same
         way so all three go through one code path. */
      const d = pan.d ? pan.d() : pb * CHORD;
      const open = Math.max(0, 1 - d / CHORD);

      for (const c of pan.cracks) c.visible = c.userData.c > d;   // still open
      for (const b of pan.dimes)  b.visible = b.userData.c <= d;  // already laid

      if (pan.arc){
        const f = walk(frontS(d));
        pan.arc.position.set(WALL_X + 0.004, CRACK_Y0 + f.a, pan.zc + f.b);
        pan.arc.visible = pull > 0.05;
        pan.arc.scale.setScalar(0.75 + 0.45 * flick);
        pan.arc.material.opacity = 0.35 + 0.45 * flick;
      }
      if (pan.halo){
        /* the halo shrinks onto whatever is still open, and dies with it */
        const f = walk(frontS(d));
        pan.halo.visible = open > 0.02;
        pan.halo.scale.y = Math.max(0.04, open);
        pan.halo.position.y = CRACK_Y0 + (f.a + 0.2000) / 2;
        pan.halo.material.opacity = 0.10 * open;
      }
      for (const w of pan.wisps){
        w.visible = w.userData.c > d;
        /* a slow bob on the bead channel — no accumulator, pure in pb */
        const bob = 1 + 0.16 * Math.sin(TAU * (pb + w.userData.i * 0.25));
        w.scale.set(1, bob * (0.55 + 0.45 * open), 1);
        /* condensate curls inboard and up under thrust; straight out in
           micro-g, where nothing tells it which way is up */
        w.rotation.set(0, 0, micro ? -Math.PI/2 : -Math.PI/2 + 0.61);
      }
    }
  },
};

export default def;

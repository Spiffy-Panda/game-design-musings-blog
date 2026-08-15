/* render/mech/welder.js — the seam welder, its wall bracket, and a hull crack.
 *
 * LAYER: render. Three.js only through adapter.js (ARCHITECTURE.md L.4).
 * C.3 render half. EVERY NUMBER COMES FROM core/mech/welder.js.
 *
 * ── THE MATERIAL BUG THIS FILE EXISTS TO NOT REPRODUCE ──────────────────────
 * The bench built ONE halo material and shared it between crack panels A and B,
 * then wrote `.opacity` to it from both inside the same update loop. B ran last,
 * so panel A's halo rendered at panel B's opacity for the whole of its life —
 * a fade that looked like it worked and was reading the wrong panel's state.
 * Every surface whose opacity is animated now gets surfUnique(), the adapter's
 * documented escape from the material cache, and panel A's halo is not animated
 * at all: A is a steady state, so its halo is built at its final value and
 * carries no part id. A material that nothing writes cannot be written wrongly.
 *
 * ── OPACITY IS AN EXTRA KEY ON THE POSE RECORD ──────────────────────────────
 * C.3 Transforms carry pos/rot/scale/visible. Two parts here fade, so their
 * records carry an additional `opacity`. A.applyPose() ignores it — the extra
 * key is inert to anything that only knows the contract — and applyPose() below
 * reads it and writes the part's own material. See core/mech/welder.js note 2.
 *
 * ── WHAT IS NOT BUILT ───────────────────────────────────────────────────────
 * The stow-station label plate, the three crack-window captions, and the caged
 * 0.210 stores-rack clash. No labelPlate() or envelope() in the adapter. The
 * rack clash was prose on the plate anyway — the rack is drawn nowhere and which
 * axis its 0.210 runs along is unknown — so its numbers sit in DIMS.RACK_CLASH
 * and nothing is drawn. NO FRAME RIB EITHER: render/fixtures.js owns those now.
 *
 * ⚠ THE BRACKET CANNOT SIT FLUSH. Drawing the room's rib instead of the bench's
 * makes a clash visible that the bench's own numbers hid. The room's ring frame
 * stands RIB_W = 0.055 INBOARD of the plating; the bracket's base plate is
 * 0.021 thick, flush on the wall, and spans z 0.203…0.543, which contains the
 * rib at 0.329…0.351. The plate wants a notch or a stand-off and is drawn with
 * neither. Modelled where drawn, as with the bolts below — this bench shows its
 * contradictions rather than quietly resolving them.
 */

import * as WE from '../../core/mech/welder.js';

const D = WE.DIMS;
const TAU = Math.PI * 2;

/** A sphere, as a lathed half-circle. The adapter has no sphere primitive;
 *  render/mech/breech.js carries the same six lines for the same reason, and
 *  that duplication is the signal that it belongs in the adapter. */
function dome(A, r, key, parent, seg = 10, rings = 6, half = false) {
  const profile = [];
  const span = half ? Math.PI / 2 : Math.PI;
  for (let i = 0; i <= rings; i++) {
    const t = (i / rings) * span;
    profile.push([Math.sin(t) * r, Math.cos(t) * r]);
  }
  return A.lathe(profile, key, parent, { segments: seg, close: false });
}

/** A capsule profile — a cylinder of `len` capped by hemispheres of `r`, about
 *  its own +y. Gas bottles; the adapter has no capsule either. */
function capsuleProfile(r, len, rings = 6) {
  const h = len / 2;
  const p = [];
  for (let i = 0; i <= rings; i++) {            // bottom cap
    const t = (i / rings) * (Math.PI / 2);
    p.push([Math.sin(t) * r, -h - Math.cos(t) * r]);
  }
  for (let i = rings; i >= 0; i--) {            // top cap
    const t = (i / rings) * (Math.PI / 2);
    p.push([Math.sin(t) * r, h + Math.cos(t) * r]);
  }
  return p;
}

/** An arc of tube in a plane — partial tori, which the adapter's ring() cannot
 *  do. Used for the bottle clips, whose gap is what lets a bottle lift out. */
function arcTube(A, cx, cy, z, R, tube, a0, a1, key, parent) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = a0 + (i / 16) * (a1 - a0);
    pts.push([cx + Math.cos(t) * R, cy + Math.sin(t) * R, z]);
  }
  return A.tube(A.catmullRom(pts), key, parent,
                { segments: 24, radius: tube, radialSegments: 5 });
}

/** A translucent surface with its OWN material. Lambert + DoubleSide, as the
 *  bench had them — these are thin planes and open cones read from both sides. */
function fadeMat(A, key, opacity) {
  const m = A.surfUnique(key);
  m.transparent = true;
  m.opacity = opacity;
  return m;
}

/* ── one crack window ─────────────────────────────────────────────────────────
 * 4.0 mm plate patch, riveted seam, the polyline, the bead laid as 0.006-pitch
 * stacked dimes, the arc at the front, and the plume.
 *
 * `key` is 'A' (open) | 'B' (welding) | 'C' (sealed). A and C are STEADY STATES:
 * every crack, dime, halo and heat tint in them is built in its final condition
 * and gets no part id, because a part that cannot change cannot go stale. Only
 * B's bead and both plumes' bob are animated. */
function buildPanel(A, root, parts, fades, key, zc) {
  const g = A.group(root);
  const y0 = D.CRACK_Y0;
  const sealed = key === 'C';
  const open = key === 'A';

  /* the plate itself — 4.0 mm, cabin face on the wall plane (D1) */
  A.edged(A.box(D.SKIN, D.PANEL_H, D.PANEL_W,
                D.WALL_X - D.SKIN / 2, y0 + 0.100, zc, 'hull2', g));

  /* 4.8 the riveted seam that runs 0.0486 across from the crack */
  A.box(0.002, 0.230, 0.005, D.WALL_X + 0.001, y0 + 0.100, zc + D.SEAM_OFF, 'hull', g);
  for (let i = 0; i < 4; i++) {
    dome(A, 0.0037, 'hull2', g, 8, 5)
      .position.set(D.WALL_X + 0.0018, y0 + 0.020 + i * 0.060, zc + D.SEAM_OFF);
  }

  /* the polyline in 0.006 pieces so the bead can bury it piece by piece. The
   * crack is drawn 0.0017 of hairline inside a 0.0063 halo; here one warn sliver
   * barely proud, so it reads at all. */
  for (let i = 0; i < D.NDIME; i++) {
    const p = WE.dimeAt(i);
    const y = y0 + p.a, z = zc + p.b, phi = Math.atan2(p.tb, p.ta);
    if (!sealed) {
      const c = A.box(D.SLIVER[0], D.SLIVER[1], D.SLIVER[2],
                      D.WALL_X + 0.0008, y, z, 'warn', g);
      c.rotation.x = phi;
      if (key === 'B') parts[`b.crack.${i}`] = c;
    }
    if (!open) {
      /* a stacked dime: half a squashed sphere above the plate face — 0.012
       * across, 0.003 proud (D3: the drawn crown apex is only 1.5, the dimension
       * and both plates say 3.0), 0.006 along. */
      const d = dome(A, 1, 'tape', g, 10, 6);
      d.position.set(D.WALL_X, y, z);
      d.scale.set(D.DIME_W, D.DIME_H, D.DIME_L);
      d.rotation.x = phi;
      if (key === 'B') parts[`b.dime.${i}`] = d;
    }
  }

  /* C · the heat tint — 0.229 × 0.074 band, rotated 1.5°. Whether it ever fades
   * is not stated (§8.23); here it is permanent, like the scar. Nested so each
   * node turns on ONE axis (PORTING.md P.2). */
  if (sealed) {
    const face = A.group(g);
    face.position.set(D.WALL_X + 0.0006, y0 + 0.100, zc - 0.002);
    face.rotation.y = Math.PI / 2;
    const h = A.plane(D.HEAT_W, D.HEAT_H, fadeMat(A, 'lamp', 0.16));
    h.rotation.z = D.HEAT_TILT;
    face.add(h);
  }

  /* the plume: condensate at the cabin-side lip. 4 wisps over a full 0.200 of
   * open seam (Fig 1.4 panel A), ≈0.054 tall, ≈1 per 0.05 m — so they go out as
   * the bead comes up. Each wisp is a node at the lip with the cone standing on
   * it, so a y-scale grows the cone from its base. */
  const plume = fadeMat(A, '#dff0ea', 0.30);
  if (!sealed) {
    for (let i = 0; i < D.PLUME_N; i++) {
      const p = WE.wispAt(i);
      const node = A.group(g);
      node.position.set(D.WALL_X + 0.004, y0 + p.a, zc + p.b);
      const cone = A.cone(0, D.PLUME_R, D.PLUME_H, 0, D.PLUME_H / 2, 0,
                          'y', 'hull', node, 6);
      A.setMaterial(cone, plume);
      parts[`${key.toLowerCase()}.wisp.${i}`] = node;
    }
  }

  /* the halo — the thing that actually makes a crack findable across a dim cabin
   * ("FOUND BY LOOKING, NOT BY A FAULT LINE"). ONE MATERIAL EACH: see the header. */
  if (!sealed) {
    const mat = fadeMat(A, '#dff0ea', D.HALO_OPACITY);
    const halo = A.plane(D.HALO_W, D.HALO_H, mat);
    halo.rotation.y = Math.PI / 2;
    halo.position.set(D.WALL_X + 0.010, y0 + 0.100, zc);
    g.add(halo);
    if (key === 'B') { parts['b.halo'] = halo; fades['b.halo'] = mat; }
  }

  /* the arc, at the bead front — B only */
  if (key === 'B') {
    const mat = fadeMat(A, 'phosLight', 0.7);
    const arc = dome(A, D.ARC_R, 'phosLight', g, 10, 8);
    A.setMaterial(arc, mat);
    arc.position.set(D.WALL_X + 0.004, y0, zc);
    parts['b.arc'] = arc;
    fades['b.arc'] = mat;
  }
}

/**
 * @returns { root, parts, applyPose } — the C.3 render surface.
 */
export function build(A, opts = {}) {
  const root = A.group(opts.parent || null);
  const parts = {};
  const fades = {};      // part id -> its own material, for the opacity key

  /* ══ 1. THE BRACKET, on F7 at z +0.340 ════════════════════════════ §2 ══ */
  const br = A.group(root);

  /* 2.1 base plate. Its centre is z +0.373: 0.033 AFT of the rib, not centred
   *     on it. See the ⚠ in the header — it cannot be flush across the rib. */
  A.edged(A.box(D.PLATE_T, D.PLATE_Y, D.PLATE_Z,
                D.WALL_X + D.PLATE_T / 2, D.PLATE_CY, D.PLATE_CZ, 'hull', br));

  /* 2.3 bolts ×4. D2: MODELLED WHERE DRAWN, AND THEY MISS THE RIB — the room's
   *     rib spans z 0.329…0.351 and these sit 0.10-0.17 m away on bare skin,
   *     flatly against "BOLTED TO THE FRAME RIB, NOT TO SKIN". Drawing them
   *     where the plate draws them is the only way a reader sees it. */
  for (const z of D.BOLT_Z) {
    for (const y of D.BOLT_Y) {
      A.cyl(D.BOLT_R, D.BOLT_LEN, D.WALL_X + 0.024, y, z, 'x', 'hull2', br, 10);
    }
  }

  /* 2.4 spring jaws ×2 — 270° C-springs, mouth 0.048 facing inboard (+x),
   *     1.2 mm stock (D15: the drawn 4.0 mm is stroke weight), 0.0226 wide in z.
   *     The shape plane IS the room (x, y) plane and the extrusion runs along z,
   *     so no rotation is needed anywhere here. */
  const jaw = (cx, cy, R, z) => {
    const sh = A.shape();
    sh.absarc(cx, cy, R + D.JAW_STOCK, Math.PI / 4, Math.PI / 4 + 3 * Math.PI / 2, false);
    sh.absarc(cx, cy, R - D.JAW_STOCK, Math.PI / 4 + 3 * Math.PI / 2, Math.PI / 4, true);
    A.extrude(sh, 'phos', br, { depth: D.JAW_W, curveSegments: 24 })
      .position.z = z - D.JAW_W / 2;
    /* the two lead-in flares at the ±45° tips, ~0.017 long «INVENTED» in form */
    for (const sg of [1, -1]) {
      const a = sg * Math.PI / 4;
      A.strut([cx + Math.cos(a) * R, cy + Math.sin(a) * R, z],
              [cx + Math.cos(a) * (R + D.JAW_FLARE), cy + Math.sin(a) * (R + D.JAW_FLARE), z],
              D.JAW_FLARE_R, 'phos', br, 6);
    }
  };
  /* rear jaw (bubble 3) — the one B-B cuts: R 0.0339 on the tool axis, tips at
   *     ±45° giving the printed 0.048 mouth. */
  jaw(D.AXIS_X, D.AXIS_Y, D.JAW_REAR_R, D.JAW_REAR_Z);
  /* forward jaw (bubble 2) — "WRAPS BARREL AND BOTTLE AS ONE" */
  jaw(D.JAW_FWD_X, D.JAW_FWD_Y, D.JAW_FWD_R, D.JAW_FWD_Z);

  /* 2.5 stand-off struts — plate face out to each jaw's back. z width «INVENTED»
   *     (§8.6, taken as the jaw width); one per jaw «INVENTED» (§8.9). */
  A.box(0.0330, 0.0097, D.JAW_W, -1.1625, 1.0500, D.JAW_REAR_Z, 'hull', br);
  A.box(0.0218, 0.0097, D.JAW_W, -1.1681, 1.0221, D.JAW_FWD_Z, 'hull', br);

  /* 2.6 nozzle cradle — the outline and the deliberate 90° turn of its V notch
   *     are argued in core/mech/welder.js CRADLE. */
  {
    const sh = A.shape();
    WE.CRADLE.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
    sh.closePath();
    A.extrude(sh, 'hull', br, { depth: WE.CRADLE_DEPTH }).position.z = WE.CRADLE_Z;
  }

  /* 2.7 spare bottle + clips. Ø0.052 per D5. Its x is never drawn «INVENTED»:
   *     resting on the base plate, 0.004 clear of it. */
  {
    const b = A.lathe(capsuleProfile(D.BOTTLE_R, D.BOTTLE_BODY), 'canCap', br,
                      { segments: 12, close: false });
    b.position.set(D.SPARE_X, D.SPARE_Y, D.SPARE_Z);
    b.rotation.x = Math.PI / 2;
    for (const z of D.CLIP_Z) {
      /* the gap faces inboard: the bottle lifts out toward +x */
      arcTube(A, 0, 0, 0, 0.028, 0.0022, 0.3 * Math.PI, 0.3 * Math.PI + Math.PI * 1.4,
              'lamp', br).position.set(D.SPARE_X, D.SPARE_Y, z);
    }
  }

  /* 2.8 tether anchor «INVENTED» (§8.13) — the 0.9 m lanyard's length is given,
   *     its anchor is never drawn. Put on the plate's forward-lower corner. */
  A.ring(0.006, 0.0016, D.ANCHOR[0], D.ANCHOR[1], D.ANCHOR[2], 'phos', br, 6, 12);

  /* ══ 2. THE TOOL, stowed ═══════════════════════════════════════════ §3 ══
   * Local frame is the plate's: +z = u (aft from the mouth face), +y = v (tool
   * "up"), +x = w (out of Fig 1.3's page). The stow transform is a yaw of π —
   * which sends +u to room -z, the nozzle pointing AFT «INVENTED ORIENTATION»
   * (§8.1; if that reading is wrong every z in the bracket mirrors about
   * z +0.340) — then the roll about the tool axis. */
  const stow = A.group(root);
  stow.position.set(D.AXIS_X, D.AXIS_Y, D.MOUTH_Z);
  stow.rotation.y = Math.PI;
  const tool = A.group(stow);
  tool.rotation.z = D.ROLL;               // grip + bottle swung inboard

  /* 1 · mouth ring / ceramic shroud, and the flare behind it.
   *     ⚠ CORRECTED IN THE PORT. The spec has Ø0.0484 at u 0.0105 tapering to
   *     Ø0.0337 at u 0.0947 — wide end at the mouth. The bench wrote
   *     `rotation.x = -π/2` with the comment "+y → +z, so the wide end faces the
   *     mouth"; -π/2 sends +y to -z, so it built the flare backwards. Going
   *     through the adapter's own axis argument gives the spec's orientation. */
  A.cyl(D.MOUTH_R, D.MOUTH_T, 0, 0, D.MOUTH_T / 2, 'z', 'ink3', tool, 16);
  A.cone(D.SHROUD_R0, D.SHROUD_R1, D.SHROUD_LEN, 0, 0, D.SHROUD_CZ, 'z', 'ink3', tool, 16);

  /* 2 · stand-off prongs ×3 — they set the 0.012 arc gap. They reach 0.0358
   *     FORWARD of the mouth face (so, stowed, they overhang the Fig 1.1 cut at
   *     z +0.550 by 0.019). The electrode they measure from is never drawn
   *     «INVENTED, §8.11» and is not modelled. */
  for (let i = 0; i < D.PRONG_N; i++) {
    const a = i * TAU / D.PRONG_N + 0.3;
    const c = Math.cos(a), s = Math.sin(a);
    A.strut([c * D.PRONG_IN, s * D.PRONG_IN, 0],
            [c * D.PRONG_OUT, s * D.PRONG_OUT, D.PRONG_KNEE], D.PRONG_R, 'ink3', tool, 6);
    A.strut([c * D.PRONG_OUT, s * D.PRONG_OUT, D.PRONG_KNEE],
            [c * D.PRONG_OUT, s * D.PRONG_OUT, D.PRONG_TIP], D.PRONG_R, 'ink3', tool, 6);
  }

  /* 3 · barrel · 5 · body, cast and rounded aft (Fig 1.3's partition, per D10 —
   *     Fig 1.2 splits the same 0.320 differently) */
  A.cyl(D.BARREL_R, D.BARREL_LEN, 0, 0, D.BARREL_CZ, 'z', 'hull2', tool, 14);
  A.cyl(D.BODY_R, D.BODY_LEN, 0, 0, D.BODY_CZ, 'z', 'hull', tool, 16);
  {
    const cap = dome(A, D.BODY_R, 'hull', tool, 14, 7, true);   // the ≈0.0147 aft fillet
    cap.rotation.x = Math.PI / 2;
    cap.scale.y = D.FILLET / D.BODY_R;
    cap.position.set(0, 0, D.FILLET_CZ);
  }

  /* 7 · gas bottle slung at v -0.070 (Fig 1.3's offset, D13), with its regulator
   *     and the jumper hose — the tool's ONLY flexible run: there is no
   *     umbilical (§3.4). 8 · straps. */
  {
    const b = A.lathe(capsuleProfile(D.BOTTLE_R, D.BOTTLE_BODY), 'canCap', tool,
                      { segments: 12, close: false });
    b.position.set(0, D.SLUNG_V, D.BOTTLE_CZ);
    b.rotation.x = Math.PI / 2;
    A.box(D.REG[0], D.REG[1], D.REG[2], 0, D.SLUNG_V, D.REG_CZ, 'hull2', tool);
    for (const u of D.STRAP_Z) {
      A.ring(D.STRAP_R, D.STRAP_TUBE, 0, D.SLUNG_V, u, 'hull', tool, 6, 14);
    }
    A.tube(A.catmullRom(WE.JUMPER), 'hull', tool,
           { segments: 24, radius: 0.0035, radialSegments: 6 });
  }

  /* 9 · grip — raked 9.6° aft of -v. The rake check: a half-length of 0.0571
   *     tipped 9.6° puts the heel centre at u 0.2935, exactly where the plate
   *     draws it. Cross-section depth in w is «INVENTED» (§8.15). Amber: the
   *     grip and the trigger are the human interface. */
  A.box(D.GRIP[0], D.GRIP[1], D.GRIP[2], 0, D.GRIP_V, D.GRIP_CZ, 'lamp', tool)
    .rotation.x = D.GRIP_RAKE;

  /* 4 · trigger — pivoted at its top, hangs into the guard. Pivot, throw and
   *     return are all «INVENTED» (§8.10): 0.20 rad of pull, drawn aft toward
   *     the grip. And its guard, root u 0.2232 -> the grip at u 0.3011. */
  const trig = A.group(tool);
  trig.position.set(0, D.TRIG_V, D.TRIG_CZ);
  parts.trigger = trig;
  A.box(D.TRIG_BLADE[0], D.TRIG_BLADE[1], D.TRIG_BLADE[2], 0, -0.021, 0, 'lamp', trig);
  A.tube(A.catmullRom(WE.GUARD), 'hull', tool,
         { segments: 24, radius: 0.0040, radialSegments: 6 });

  /* 6 · gauge (gas remaining) and duty lamp. THE NEEDLE IS STATE, NOT MOTION:
   *     parked at the drawn +39° ≈ 71 % of the 180° sweep and left there — a
   *     needle that swept with the bench clock would be inventing a consumption
   *     model the plates do not give. Duty lamp green = READY. */
  A.cyl(0.006, 0.0230, 0, D.GAUGE_STEM, D.GAUGE_CZ, 'y', 'hull2', tool, 8);
  A.cyl(D.GAUGE_R, 0.008, 0, D.GAUGE_V, D.GAUGE_CZ, 'x', 'ink2', tool, 16);
  {
    const nd = A.group(tool);
    nd.position.set(-0.005, D.GAUGE_V, D.GAUGE_CZ);
    nd.rotation.x = D.NEEDLE_ANGLE;
    A.box(0.0022, 0.0140, 0.0022, 0, 0.007, 0, 'ink2', nd);
  }
  A.cyl(0.0079, 0.003, -0.0280, D.LAMP_V, D.LAMP_CZ, 'x', 'hull2', tool, 10);
  A.cyl(D.LAMP_R, 0.004, D.LAMP_X, D.LAMP_V, D.LAMP_CZ, 'x', 'phos', tool, 10);

  /* 10 · tether eye */
  A.ring(D.TETHER_EYE_R, 0.0016, D.TETHER_EYE[0], D.TETHER_EYE[1], D.TETHER_EYE[2],
         'hull', tool, 6, 12).rotation.y = Math.PI / 2;

  /* 2.8 the lanyard itself — 0.9 m, so it must hang in a bight. BOTH runs are
   *     «INVENTED» in shape; the two exist so gravity has something to say, and
   *     which one is visible is the only thing gravity changes in this file. */
  parts.lanyardThrust = A.tube(A.catmullRom(WE.LANYARD_THRUST), 'hull', root,
                               { segments: 40, radius: 0.0022, radialSegments: 5 });
  parts.lanyardMicro = A.tube(A.catmullRom(WE.LANYARD_MICRO), 'hull', root,
                              { segments: 40, radius: 0.0022, radialSegments: 5 });

  /* ══ 3. THE CRACK, three states ════════════════════════════════════ §4 ══
   * Fig 1.4's panels are unlabelled and generic (§8.3): putting all three states
   * on one wall is a BENCH convention, not the plate's. */
  ['A', 'B', 'C'].forEach((key, i) => buildPanel(A, root, parts, fades, key, D.PANEL_Z[i]));

  return {
    root,
    parts,
    applyPose(rec) {
      for (const id in rec) {
        const t = rec[id];
        const node = parts[id];
        if (node) A.applyPose(node, t);
        /* the extra key — see the header. Each of these has its own material. */
        if (t.opacity !== undefined && fades[id]) fades[id].opacity = t.opacity;
      }
    },
  };
}

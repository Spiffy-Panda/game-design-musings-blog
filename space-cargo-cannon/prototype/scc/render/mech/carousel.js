/* render/mech/carousel.js — the six-station clip carousel, as geometry.
 *
 * LAYER: render. Three.js only through adapter.js (ARCHITECTURE.md L.4).
 * C.3 render half. EVERY NUMBER COMES FROM core/mech/carousel.js — including the
 * spec-θ helpers ma/px/py, which are imported rather than re-derived because
 * getting that sign convention wrong mirrors the whole assembly and still looks
 * plausible (spec §0: it is what makes Fig 3.1's own caption wrong).
 *
 * FRAME. Everything hangs off ONE group at the drum axis, so spec-θ and the
 * local frame are the same thing. Local +x = room +x; local -z = into the room.
 *
 * ── WHAT IS NOT BUILT, AND WHY ──────────────────────────────────────────────
 * · THE PERIPHERAL SKIRT. Fig 3.2 ghosts it at r 0.32222…0.34889 over 0.110 of
 *   z. Without something like it the printed "WHILE A CLIP IS UNDER THE SHROUD
 *   IT CANNOT COME OUT AT ALL" is untrue of a face plate, which blocks nothing
 *   radial — but at the radius drawn it saws through the grab ring of every
 *   stowed clip, which sweep to r 0.34002. Neither plate can have both. The
 *   bench caged it with ctx.envelope(); the adapter has no cage facility, so its
 *   dimensions live in core/mech/carousel.js DIMS.SKIRT_* and nothing is drawn.
 * · THE FOUR LABEL PLATES (two readouts, two option captions). No labelPlate()
 *   in the adapter. The A/B distinction they announced is now opts.empties and
 *   is visible in the geometry itself: under B the drum carries no spent clip
 *   and the canvas bin exists.
 */

import * as CA from '../../core/mech/carousel.js';
import { buildClip } from './clip.js';

const D = CA.DIMS;
const O = CA.OUTLINES;
const { ma, px, py } = CA;
const TAU = Math.PI * 2;

/** An annulus, or an annular sector between two spec-θ, extruded +z from z = 0.
 *  PORTING.md P.3: the outline is data, the extrusion is engine work. */
function annulus(A, rIn, rOut, depth, key, parent, thA, thB, curveSegments = 72) {
  const sh = A.shape();
  if (thA === undefined) {
    sh.absarc(0, 0, rOut, 0, TAU, false);
    const hole = A.subPath();
    hole.absarc(0, 0, rIn, 0, TAU, true);
    sh.holes.push(hole);
  } else {
    const a0 = ma(thB), a1 = ma(thA);      // ma() flips the sense: B -> A is CCW
    sh.absarc(0, 0, rOut, a0, a1, false);
    sh.absarc(0, 0, rIn, a1, a0, true);
    sh.closePath();
  }
  return A.extrude(sh, key, parent, { depth, curveSegments });
}

/** A closed polygon in the x-y plane, extruded +z. */
function polyPrism(A, pts, depth, key, parent) {
  const sh = A.shape();
  pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  return A.extrude(sh, key, parent, { depth });
}

/* ── ONE RETAINING PAWL, per station ───────────────────────────── M3/Q9 ──────
 * Fig 3.2 draws one at the port and then says the other five have one too ("the
 * pawl could fail and nothing would happen"), so it rides the DRUM, not the
 * bulkhead. The quad is exactly as drawn in (r, z), moved 0.045 tangentially so
 * it lies ALONGSIDE the clip rather than through its centreline — the radial
 * section superimposes the two, and drawn on the centreline the pawl is simply
 * inside the clip. Swing is NOT DRAWN: 30° «INVENTED», about the tangential pin.
 */
function buildRetainPawl(A, parent) {
  const piv = A.group(parent);
  piv.position.set(O.retainPawlPivot.r, D.PAWL_Y, O.retainPawlPivot.z);

  const quad = O.retainPawlQuad.map(([r, z]) =>
    [r - O.retainPawlPivot.r, -(z - O.retainPawlPivot.z)]);   // shape +y -> local -z
  const lever = polyPrism(A, quad, 0.010, 'ink3', piv);
  lever.rotation.x = -Math.PI / 2;      // shape +y -> local -z, extrusion -> +y
  lever.position.y = -0.005;

  /* the pin axis is TANGENTIAL, which is this frame's +y — a cylinder's own
   * axis, so no rotation at all. */
  A.cyl(0.00556, 0.018, 0, 0, 0, 'y', 'hull2', piv, 8);

  /* THE NOSE THAT ACTUALLY BITES, and it got longer in the port. The lever sits
   * beside the clip, so a tab has to reach back in across the groove. Fig 3.1's
   * rim-groove line is at r 0.25484, a 25 mm reach; the unified clip puts the
   * groove at mid-length, r 0.200, an 80 mm reach. That is a real cost of
   * modelling the clip once — see core/mech/clip.js RECONCILIATION 1 — and it
   * lands on the one part of this linkage that was never drawn. «INVENTED». */
  const reach = O.retainPawlPivot.r - D.NOSE_R;
  const zLocal = D.Z_CLIP_C - O.retainPawlPivot.z;
  const yLocal = 0.046 - D.PAWL_Y;
  A.box(reach, 0.010, 0.010, -reach / 2, yLocal, zLocal, 'ink3', piv);
  A.box(0.0088, 0.012, 0.012, -reach, yLocal, zLocal, 'ink3', piv);

  /* leaf spring Q11, r 0.28889…0.30000 — a machine part, so phosphor, not the
   * plate's amber (amber is reserved for human surfaces in this build). It is
   * fixed to the station, not to the pawl, so it is built on the parent. */
  A.tube(A.catmullRom(O.retainPawlLeaf.map(([r, z]) => [r, D.PAWL_Y, z])),
         'phos', parent, { segments: 20, radius: 0.0018, radialSegments: 5 });

  return piv;
}

/**
 * @returns { root, parts, applyPose } — the C.3 render surface.
 */
export function build(A, opts = {}) {
  const root = A.group(opts.parent || null);
  const parts = {};

  const car = A.group(root);
  car.position.set(D.AX, D.AY, D.AZ);
  const stat = A.group(car);      // bulkhead-fixed
  const drum = A.group(car);      // rotates
  parts.drum = drum;

  /* ══ 1. STATIC · bulkhead furniture ═══════════════════════ Fig 3.1 P1/P2 ══
   * Back plate + can rim — the printed Ø0.600 HOUSING. Everything about the
   * static shell except that diameter and the 0.170 depth is «INVENTED» (spec
   * §6 I): no can, back plate or bearing retainer is drawn anywhere. */
  A.edged(annulus(A, D.R_BOSS, D.CAN_R, 0.006, 'panelwall', stat)).position.z = -0.006;
  annulus(A, 0.294, D.CAN_R, 0.060, 'panelwall', stat).position.z = -0.060;

  /* mounting lugs ×4 on the bolt circle. Depth 0.020 «INVENTED» (spec §6 B:
   * Fig 3.1 carries no z at all). */
  for (const th of [0, 90, 180, 270]) {
    const lug = A.box(0.04516, 0.03548, 0.020,
                      px(D.LUG_R, th), py(D.LUG_R, th), -0.013, 'hull2', stat);
    lug.rotation.z = ma(th);
    A.edged(lug);
    A.cyl(0.00645, 0.026, px(D.LUG_R, th), py(D.LUG_R, th), -0.013, 'z', 'hull2', stat, 8);
  }

  /* axle boss + bearing (Q2/Q3). The boss is where the 19.11 mm of drawn
   * over-depth is taken out: 0.0789 drawn -> 0.0598 here. */
  A.cyl(D.R_BOSS, -D.Z_BOSS_F, 0, 0, D.Z_BOSS_F / 2, 'z', 'hull2', stat, 14);
  A.cyl(D.R_BEAR, 0.012, 0, 0, -0.030, 'z', 'ink3', stat, 10);

  /* ══ 2. STATIC · the shroud ═══════════════════════════════ Fig 3.1 P6/P7 ══
   * r 0.10323 -> 0.30000, 308° of wrap, one 52° wedge removed spanning θ 4°->56°
   * and centred on the port at 30°. The chord of that opening at the inner
   * radius is 2 × 0.10323 × sin 26° = 0.09050 — exactly one clip diameter. */
  A.edged(annulus(A, D.SHR_IN, D.SHR_OUT, D.SHR_T, 'hull', stat,
                  D.WEDGE_B, D.WEDGE_A + 360)).position.z = D.Z_SHR_F;

  /* port lip — the two amber radials that close the cut. Amber because this is
   * the edge a gloved hand finds. Cross-section «INVENTED», kept coplanar with
   * the shroud so nothing breaks the 0.170. */
  for (const th of [D.WEDGE_A, D.WEDGE_B]) {
    const rm = (D.SHR_IN + D.SHR_OUT) / 2;
    const lip = A.box(D.SHR_OUT - D.SHR_IN, 0.010, D.SHR_T,
                      px(rm, th), py(rm, th), D.Z_SHR_F + D.SHR_T / 2, 'lamp', stat);
    lip.rotation.z = ma(th);
  }

  /* how the shroud attaches is drawn NOWHERE (spec §6 I). Three posts at r 0.350
   * — outboard of the grab-ring sweep at 0.34002 — off a flange on the can, all
   * clear of the wedge. THIS is what puts the real envelope at Ø0.712. */
  for (const th of [120, 200, 280]) {
    A.box(0.058, 0.012, 0.010, px(0.327, th), py(0.327, th), -0.030,
          'panelwall', stat).rotation.z = ma(th);
    A.cyl(0.006, 0.140, px(D.POST_R, th), py(D.POST_R, th), -0.100, 'z',
          'panelwall', stat, 8);
    A.box(0.062, 0.012, D.SHR_T, px(0.325, th), py(0.325, th),
          D.Z_SHR_F + D.SHR_T / 2, 'panelwall', stat).rotation.z = ma(th);
  }

  /* ══ 3. STATIC · the hub detent pawl ══════════════════════════ Fig 3.1 P5 ══
   * Pin axis parallel to z, so it swings in the face plane. It must NOT ride the
   * drum. The drawn polygon's tip stops 0.0158 short of the star's tooth
   * envelope — drawing slack — so the two tip vertices are pulled 0.018 inward
   * to make the engagement read as an engagement. */
  {
    const P = O.hubPawlPivot;
    const V = O.hubPawlPoly.map(([x, y], i) => {
      if (i < 2) return [x, y];
      const k = (Math.hypot(x, y) - O.hubPawlTipPull) / Math.hypot(x, y);
      return [x * k, y * k];
    });
    const piv = A.group(stat);
    piv.position.set(P[0], P[1], (D.Z_PLATE_F + D.Z_STAR_F) / 2);
    parts.hubPawl = piv;

    polyPrism(A, V.map(([x, y]) => [x - P[0], y - P[1]]), 0.010, 'ink3', piv)
      .position.z = -0.005;
    A.cyl(0.01129, 0.014, 0, 0, 0, 'z', 'hull2', piv, 10);

    A.tube(A.catmullRom(O.hubPawlLeaf.map(([x, y]) =>
      [x, y, (D.Z_PLATE_F + D.Z_STAR_F) / 2])),
      'phos', stat, { segments: 20, radius: 0.0022, radialSegments: 5 });
  }

  /* ══ 4. ROTATING · plate, hub, star, spring, backstop ═══ Fig 3.1 P3/P4 ══
   * drum plate r 0.280 x 0.01444 thick. «CONFLICT» Fig 3.2's label says `DRUM
   * PLATE, 0.013`; its own drawn band measures 0.01444. Taken as drawn. */
  A.edged(annulus(A, D.R_BOSS + 0.0015, D.R_DRUM, D.Z_PLATE_A - D.Z_PLATE_F,
                  'panel', drum)).position.z = D.Z_PLATE_F;
  A.cyl(D.R_HUB, 0.020, 0, 0, D.Z_PLATE_F + 0.003, 'z', 'hull2', drum, 20);

  /* the 6-tooth detent star — rollers of r 0.01452 on a r 0.08710 circle at
   * θ 0/60/…/300 (Fig 3.1), in the 0.02556 band forward of the plate that
   * Fig 3.2 gives it. Both plates used, neither adjusted. */
  for (let i = 0; i < 6; i++) {
    const th = i * 60;
    A.cyl(D.R_TOOTH, D.Z_PLATE_F - D.Z_STAR_F,
          px(D.R_HUB, th), py(D.R_HUB, th), (D.Z_PLATE_F + D.Z_STAR_F) / 2,
          'z', 'hull2', drum, 10);
  }

  /* clock spring in the hub cavity, put AFT of the plate because the star
   * already owns the forward face at overlapping radii. The arbor square pokes
   * forward through the shroud's open bore — the only way a hand could ever
   * reach it, and spec §6 N notes no winding access is drawn on any plate. */
  A.cyl(D.R_SPRH, 0.030, 0, 0, D.Z_PLATE_A + 0.016, 'z', 'hull2', drum, 20);
  {
    const pts = [];
    for (let i = 0; i <= D.SPIRAL_SEGS; i++) {
      const f = i / D.SPIRAL_SEGS;
      const a = f * TAU * D.SPIRAL_TURNS;
      const r = D.SPIRAL_R0 + (D.SPIRAL_R1 - D.SPIRAL_R0) * f;
      pts.push([Math.cos(a) * r, Math.sin(a) * r, D.Z_PLATE_A + 0.016]);
    }
    A.tube(A.catmullRom(pts), 'phos', drum,
           { segments: 160, radius: 0.0016, radialSegments: 5 });
  }
  A.box(D.ARBOR, D.ARBOR, 0.026, 0, 0, D.Z_PLATE_F - 0.009, 'lamp', drum);

  /* backstop Q6 — read as a FULL annular wall, not six separate stops (spec
   * §6 H): one ring is the cheaper part and nothing calls for six. Trimmed at
   * the shroud's aft face; drawn, it runs 6.7 mm into the shroud. */
  annulus(A, D.BS_IN, D.BS_OUT, D.Z_CLIP_A - D.Z_CLIP_F, 'panel', drum)
    .position.z = D.Z_CLIP_F;

  /* ══ 5. ROTATING · the six stations ══════════════════════════ Fig 3.1 P8 ══ */
  for (let j = 0; j < D.STATIONS; j++) {
    const g = A.group(drum);
    g.rotation.z = ma(D.PORT_TH + 60 * j);

    /* pocket rails — the cradle the clip lies in. The rect on Fig 3.1 is the
     * clip's ENVELOPE, not the pocket walls; the walls are «INVENTED». Stopped
     * at r 0.245 so they clear the retaining pawl. */
    for (const s of [-1, 1]) {
      A.box(D.RAIL_OUT - D.ST_IN, 0.006, 0.060,
            (D.ST_IN + D.RAIL_OUT) / 2, s * D.RAIL_HALF_Y, D.Z_CLIP_A - 0.030,
            'panel', g);
    }

    /* the clip carrier. Two instances, one visible — see the note in
     * core/mech/carousel.js PARTS. Rz(π/2) sends the clip's +y (nose) to local
     * -x, so the nose faces the hub and the grab ring stands outboard. */
    const carrier = A.group(g);
    parts[`st${j}.clip`] = carrier;
    parts[`st${j}.clipFull`] = buildClip(A, { parent: carrier, tone: 'full' });
    parts[`st${j}.clipSpent`] = buildClip(A, { parent: carrier, tone: 'spent' });
    parts[`st${j}.clipFull`].rotation.z = Math.PI / 2;
    parts[`st${j}.clipSpent`].rotation.z = Math.PI / 2;

    parts[`st${j}.pawl`] = buildRetainPawl(A, g);

    /* ── _R.6 · THE SPENT TAB ────────────────────────────────────────────
     * «INVENTED» — see DIMS.TAB_* in core/mech/carousel.js for the four bounds
     * that site it. AMBER, and that is a palette decision with a reason: this
     * build reserves `warn` red for FAULTS, and Fig 3.1's own red flagging of
     * spent stations was already rejected on those grounds ("a spent clip is not
     * a fault"). It is amber because it is a thing a hand is being told to go
     * and deal with — the same rule that makes the port lip and the hand gates
     * amber.
     *
     * The hinge group is the posed part; the blade hangs off it at +x so a
     * rotation about the group's own +y folds the blade back toward the
     * bulkhead. The seat plate stays on the station, so a RELEASED flag reads as
     * a tab lying in its seat rather than as a stray plate on the rim, and a
     * stowed one reads as a sliver against it. */
    {
      const zHinge = D.Z_CLIP_F + D.TAB_T / 2;

      /* THE OUTRIGGER, and it is not decoration: r 0.306 is outboard of the drum
       * plate's own 0.280 rim, so without a bracket the tab floats in air. It
       * stands off the plate's forward face and stops at z -0.157, five
       * millimetres aft of the shroud's 0.162 inner face, so it sweeps past the
       * static shroud rather than through it. Held at r 0.286…0.300 for the same
       * reason — the shroud's OD is 0.300. */
      const zArmF = -0.157;                    // 0.005 aft of the shroud's 0.162
      A.box(0.014, 0.026, D.Z_PLATE_F - zArmF, 0.290, D.TAB_Y,
            (D.Z_PLATE_F + zArmF) / 2, 'hull2', g);
      A.box(0.038, 0.026, 0.010, 0.271, D.TAB_Y, D.Z_PLATE_F - 0.005, 'hull2', g);

      /* the seat, on the STATION and not on the hinge, so a flat tab reads as a
       * tab lying in its seat rather than as a stray plate on the rim */
      A.box(D.TAB_LEN + 0.006, D.TAB_W + 0.006, 0.004,
            D.TAB_R + D.TAB_LEN / 2, D.TAB_Y, zHinge + 0.005, 'hull2', g);
      A.cyl(0.0045, D.TAB_W + 0.008, D.TAB_R, D.TAB_Y, zHinge, 'y', 'hull2', g, 8);

      const hinge = A.group(g);
      hinge.position.set(D.TAB_R, D.TAB_Y, zHinge);
      parts[`st${j}.tab`] = hinge;
      A.edged(A.box(D.TAB_LEN, D.TAB_W, D.TAB_T, D.TAB_LEN / 2, 0, 0, 'lamp', hinge));
      /* a stiffening fold along the free edge — it is what makes the blade read
       * as standing up rather than as a bright rectangle on the drum */
      A.box(0.006, D.TAB_W, 0.014, D.TAB_LEN - 0.003, 0, -0.008, 'lamp', hinge);
    }
  }

  /* the loose clip — the one in the hand, between the port and wherever it goes.
   * Parented to the carousel and not to a station, because a fall is not a
   * station-local motion. */
  {
    const holder = A.group(car);
    parts.looseHolder = holder;
    const inner = A.group(holder);
    inner.rotation.z = ma(D.PORT_TH);
    const mount = A.group(inner);
    mount.position.x = D.ST_OUT;
    parts.looseFull = buildClip(A, { parent: mount, tone: 'full' });
    parts.looseSpent = buildClip(A, { parent: mount, tone: 'spent' });
    parts.looseFull.rotation.z = Math.PI / 2;
    parts.looseSpent.rotation.z = Math.PI / 2;
  }

  /* ══ 6. OPTION B · the canvas bin ═════════════════════════════ Fig 3.3 ══
   * Fig 3.3 has NO SCALE and NO ROOM PLACEMENT (spec §6 J), and the bin is on no
   * deck plan. Only the proportions are the plate's — 2.09 : 1.64 : 1, mouth :
   * base : height, a tapered open box with a woven skin. The placement is
   * «INVENTED»: on the deck directly under the port, so a clip dropped under
   * thrust lands in it. */
  {
    const bin = A.group(root);
    bin.position.set(px(D.TIP_R, D.PORT_TH) + D.AX, 0, D.BIN_Z);
    parts.bin = bin;
    const mat = A.surf('canvas');
    const MO = D.BIN_MOUTH / 2, BA = D.BIN_BASE / 2, HT = D.BIN_H;
    const P = [[-MO, HT, -MO], [MO, HT, -MO], [MO, HT, MO], [-MO, HT, MO]];
    const Q = [[-BA, 0, -BA], [BA, 0, -BA], [BA, 0, BA], [-BA, 0, BA]];
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      const side = A.quadMesh(P[i], P[k], Q[k], Q[i], mat);
      bin.add(side);
      A.edged(side);
    }
    bin.add(A.quadMesh(Q[0], Q[3], Q[2], Q[1], mat));
  }

  return {
    root,
    parts,
    applyPose(rec) {
      for (const id in rec) {
        const node = parts[id];
        if (node) A.applyPose(node, rec[id]);
      }
    },
  };
}

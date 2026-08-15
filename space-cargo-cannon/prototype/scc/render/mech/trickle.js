/* render/mech/trickle.js — the seated reload route, as geometry.
 *
 * LAYER: render. Three.js only through adapter.js (ARCHITECTURE.md L.4).
 * C.3 render half. EVERY NUMBER COMES FROM core/mech/trickle.js.
 *
 * ══ THE DIVISION OF LABOUR OVER THE CURVE — PORTING.md P.3 ═════════════════
 * This file builds the VISIBLE PIPE from the adapter's Catmull-Rom, and takes
 * every POSITION ALONG THE RUN — each rib, each round — from core's own
 * arc-length walk of the same waypoints. That is not belt-and-braces. Godot's
 * Curve3D is cubic Bézier with baked sampling; reparameterising moves every
 * round in the chute and therefore moves the 2.060 m trunk, the 12.7 s starboard
 * latency and the rib crossings with it. The pipe is cosmetic and may be
 * whatever the engine draws; the spacing is arithmetic and must not be.
 *
 * The two agree to sampling accuracy because core evaluates the same nonuniform
 * centripetal construction three.js does — if a rib ever visibly leaves the
 * tube, that is the signal that they have diverged.
 *
 * ── WHAT IS NOT BUILT ───────────────────────────────────────────────────────
 * The four label plates (manifold caption, two port tags, the mechanism plate)
 * and the console diagnostics. The adapter has no labelPlate(), and core/ does
 * not print — so every number the bench logged at build time is now exported as
 * core/mech/trickle.js DERIVED and a caller displays it. The retraction that
 * matters most, that moving the port aft bought NO cold-start saving, is in that
 * file's PORT_Z block where it cannot be lost.
 */

import * as TR from '../../core/mech/trickle.js';
import { buildClip, GRAB_TO_MID } from './clip.js';

const D = TR.DIMS;
const TAU = Math.PI * 2;

/** A node whose local +y points along `tan`, at `pos`, as TWO NESTED
 *  SINGLE-AXIS rotations — the same decomposition core/mech/trickle.js pose()
 *  uses for the rounds, and for the same reason (PORTING.md P.2). Returns the
 *  inner node; hang geometry off it. */
function alignY(A, parent, pos, tan) {
  const outer = A.group(parent);
  outer.position.set(pos[0], pos[1], pos[2]);
  outer.rotation.y = Math.atan2(tan[0], tan[2]);
  const inner = A.group(outer);
  inner.rotation.x = Math.acos(Math.max(-1, Math.min(1, tan[1])));
  return inner;
}

/** An annular sector, extruded, then stood up so the extrusion runs along +y.
 *  The adapter has no partial cylinder, and the collar is a 120° SADDLE rather
 *  than a ring on purpose — a ring at this height sits straight through the
 *  breech's interlock bar (spec-02 ⑧). Shape angle φ maps to room direction
 *  (cos φ, 0, -sin φ) after the stand-up, which is why the callers below pass
 *  atan2(-dz, dx) rather than three's cylinder θ. */
function arcBand(A, rIn, rOut, height, a0, a1, key, parent) {
  const sh = A.shape();
  sh.absarc(0, 0, rOut, a0, a1, false);
  sh.absarc(0, 0, rIn, a1, a0, true);
  sh.closePath();
  const m = A.extrude(sh, key, parent, { depth: height, curveSegments: 24 });
  m.rotation.x = -Math.PI / 2;      // extrusion +z -> room +y
  return m;
}

/**
 * @returns { root, parts, applyPose } — the C.3 render surface.
 */
export function build(A, opts = {}) {
  const root = A.group(opts.parent || null);
  const parts = {};

  /* ── 1. THE CONDUIT ───────────────────────────────────────────────────────
   * THE SLEEVE IS TRANSLUCENT AND THE RIBS ARE NOT. An opaque Ø0.045 hose hides
   * the one thing this mechanism exists to show — the drip — so the conduit is
   * drawn as an inspection sleeve: you read the round column through it and the
   * armour ribs still give it the hose idiom.
   *
   * The sleeve material must NOT be the cached surf('phos'): the bench mutated
   * `.transparent` and `.opacity` on the shared material, which in this build
   * would turn every phosphor solid in the room translucent. surfUnique() is the
   * documented escape from the cache and this is exactly its case. */
  const sleeve = A.surfUnique('phos');
  sleeve.transparent = true;
  sleeve.opacity = 0.26;
  sleeve.depthWrite = false;

  const runs = [
    [TR.TRUNK, TR.ROUTE.trunk],
    [TR.BRANCH_S, TR.ROUTE.brS],
    [TR.BRANCH_P, TR.ROUTE.brP],
  ];
  for (const [waypoints, poly] of runs) {
    const curve = A.catmullRom(waypoints);
    const tube = A.tube(curve, 'phos', root, {
      segments: Math.max(24, Math.round(poly.len * 40)),
      radius: D.HOSE_R, radialSegments: 10,
    });
    A.setMaterial(tube, sleeve);

    /* ribs, placed by ARC LENGTH off core's polyline — never off the curve */
    const n = Math.max(2, Math.floor(poly.len / D.RIB_PITCH));
    for (let i = 0; i <= n; i++) {
      const at = TR.atArc(poly, (i / n) * poly.len);
      const node = alignY(A, root, at.pos, at.tan);
      A.ring(D.HOSE_R + 0.004, D.RIB_R - D.HOSE_R - 0.004, 0, 0, 0, 'phos', node, 6, 14)
        .rotation.x = Math.PI / 2;
    }
  }

  /* the PD-2 riser: the upper port's stub into the trunk */
  A.strut([D.PORT_X, 1.000, D.PORT_Z + 0.004], [1.062, 1.050, D.PORT_Z + 0.010],
          D.HOSE_R, 'phos', root, 10);

  /* ── 2. THE MANIFOLD — THE FORK ─────────────────────────────────────────
   * This box IS the fork of _R.8: one feed arrives from the rack and two legs
   * leave it, one per cannon. It is the last point on the run that belongs to
   * both guns. TRUNK's last waypoint and BOTH branches' first waypoint are the
   * same point by construction in core/mech/trickle.js, so the block sits on the
   * junction rather than near it.
   * ~~"the diverter that INTERLEAVES the two heads"~~ — it does not interleave
   * anything; core/sim/servicing.js forkTarget() hands each round to one leg and
   * skips a leg that is already full.
   * z 0.225…0.335, so it stops clear of the +0.340 frame rib. */
  A.edged(A.box(D.MANIFOLD, D.MANIFOLD, D.MANIFOLD_D,
                D.CHAM_OFF_X, D.CHAM_OFF_Y, D.MANIFOLD_Z, 'phos', root))
    .rotation.z = -Math.PI / 4;                 // one face flat on the chamfer

  /* ── 3. TRANSFER COLLAR + METERING SPROCKET, one pair per head ───────────*/
  const collar = (key, headX, entryDir, sprocketAt) => {
    const phi = Math.atan2(-entryDir[2], entryDir[0]);
    arcBand(A, D.COLLAR_R - 0.006, D.COLLAR_R, D.COLLAR_H,
            phi - Math.PI / 3, phi + Math.PI / 3, 'phos', root)
      .position.set(headX, D.COLLAR_Y - D.COLLAR_H / 2, 0.300);

    /* the injection nipple, through the housing wall into the lock chamber.
     * Both entry directions are axis-aligned, so the adapter's own axis argument
     * places it — no rotation triple to get wrong. */
    const axis = entryDir[0] !== 0 ? 'x' : 'z';
    A.cyl(D.NIPPLE_R, D.NIPPLE_LEN,
          headX + entryDir[0] * D.NIPPLE_OFF, D.COLLAR_Y, 0.300 + entryDir[2] * D.NIPPLE_OFF,
          axis, 'phos', root, 10);

    /* two clamp lugs, so it reads as a clamp rather than a sleeve */
    const th = Math.atan2(entryDir[0], entryDir[2]);
    for (const s of [-1, 1]) {
      const a = th + s * Math.PI / 3;
      A.box(0.016, 0.014, 0.030,
            headX + Math.sin(a) * D.COLLAR_R, D.COLLAR_Y, 0.300 + Math.cos(a) * D.COLLAR_R,
            'phos', root).rotation.y = a;
    }

    /* the sprocket. Axis VERTICAL, wheel offset sideways so the tooth tips reach
     * the chute centreline — the teeth index the rounds going past. Vertical is
     * not decoration: an axis in the vertical plane would put the wheel either
     * through the 2.000 ceiling or down into the eject lever's swept envelope.
     * This way it stays in the 1.922…1.942 band. */
    const hub = A.group(root);
    hub.position.set(sprocketAt[0], sprocketAt[1], sprocketAt[2]);
    const spin = A.group(hub);
    parts[key] = spin;
    A.cyl(D.SPROCKET_R, D.SPROCKET_H, 0, 0, 0, 'y', 'phos', spin, 16);
    for (let i = 0; i < D.TEETH; i++) {
      const a = (i / D.TEETH) * TAU;
      A.box(0.009, 0.019, 0.016,
            Math.cos(a) * D.TOOTH_R, 0, Math.sin(a) * D.TOOTH_R, 'phos', spin)
        .rotation.y = -a;
    }
  };
  /* sprocket S hangs FORWARD of its branch (z 0.264, spanning 0.228…0.300): aft
   * of it would put the wheel straight into the +0.340 frame rib. */
  collar('sprocketS', +0.440, [1, 0, 0], [0.600, D.COLLAR_Y, 0.264]);
  collar('sprocketP', -0.440, [0, 0, -1], [-0.476, D.COLLAR_Y, 0.130]);

  /* ── 4. THE FEED PORTS — two, stacked, on the stbd console wing cheek ────
   * The console wing is not bench furniture, so a stub of it is drawn to carry
   * the ports instead of leaving them floating. It runs FORWARD to the bulkhead,
   * not inboard: an inboard cheek is a screen between the chair and the gate,
   * and a gate you cannot see from the chair is not a seated control. The
   * throats face aft for the same reason — the clip goes in on a push away from
   * the chest, along the wing, not around it. */
  A.edged(A.box(D.WING_W, D.WING_H, D.WING_D,
                D.PORT_X, D.WING_Y, D.PORT_Z - 0.220, 'panel', root));

  TR.PORTS.forEach((p, i) => {
    A.edged(A.box(D.BLOCK_W, D.BLOCK_H, D.BLOCK_D, D.PORT_X, p.y, D.PORT_Z, 'hull', root));

    /* clip throat, aft-facing. Drawn as a closed cylinder: the adapter has no
     * open-ended primitive and the mouth is covered by the gate anyway. */
    A.cyl(D.THROAT_R, D.THROAT_LEN, D.PORT_X, p.y,
          (D.THROAT_MOUTH + D.THROAT_BACK) / 2, 'z', 'lamp', root, 16);

    /* the hand gate — amber, because a hand opens it */
    const gate = A.group(root);
    gate.position.set(D.PORT_X, p.y + D.GATE_LIFT, D.THROAT_MOUTH);
    parts[`gate.${i}`] = gate;
    A.edged(A.box(D.GATE_W, D.GATE_W, D.GATE_T, 0, -D.GATE_LIFT, 0, 'lamp', gate));
    A.cyl(0.011, 0.084, 0, 0, 0, 'x', 'lamp', gate, 8);           // torsion coil
    A.cyl(0.008, 0.070, 0, -0.110, 0.012, 'x', 'lamp', gate, 8);  // the handle

    /* the inner MACHINE gate at the back of the lock — phosphor, static */
    A.box(0.104, 0.104, 0.008, D.PORT_X, p.y, D.THROAT_BACK, 'phos', root);
  });

  /* ── 5. CONSOLE READY RACK — 2 clips per gun, 4 total ────────────────────
   * Sited by the same rule the brief sites the port by: everything a seated hand
   * touches stays inside the 1.321 m the PD-1 CLIP latch already costs. See
   * core/mech/trickle.js DERIVED.reachRack for where they actually land. */
  const seatClip = (parent, x, y, z) => {
    /* the source positioned bare cylinders by their CENTRES; this clip's origin
     * is its grab face, so it is offset half a length. Rx(-π/2) sends the clip's
     * +y (nose) to room -z, i.e. the grab face aft, toward the hand — the clip
     * goes in on a push forward. */
    const g = A.group(parent);
    g.position.set(x, y, z);
    const c = buildClip(A, { parent: g, tone: 'full' });
    c.position.z = GRAB_TO_MID;
    c.rotation.x = -Math.PI / 2;
    return g;
  };

  for (const ry of D.RACK_ROWS) {
    A.edged(A.box(0.240, 0.014, 0.026, D.PORT_X, ry - 0.050, D.PORT_Z + 0.080, 'lamp', root));
    A.edged(A.box(0.240, 0.014, 0.026, D.PORT_X, ry - 0.050, D.PORT_Z - 0.080, 'lamp', root));
    /* positive retention: a strap over the clips. In micro-g an open shelf is a
     * clip dispenser. THIS IS THE ONE PART OF THE MECHANISM THAT HAD TO CARE
     * WHICH WAY IS DOWN, and it is static geometry — which is why pose() can
     * ignore gravity entirely. */
    A.edged(A.box(0.240, 0.010, 0.014, D.PORT_X, ry + 0.050, D.PORT_Z, 'lamp', root));
    for (const dx of [-D.RACK_DX, D.RACK_DX]) seatClip(root, D.PORT_X + dx, ry, D.PORT_Z);
  }

  /* the clip in flight, driven by `insert` */
  parts.flyClip = seatClip(root, 0, 0, 0);

  /* ── 6. THE ROUNDS IN THE CHUTE — THREE COLUMNS, ONE FEED ───────────────
   * Two nested single-axis nodes per round — see the note on PARTS in
   * core/mech/trickle.js. The taper leads: the narrow end is +y, which is the
   * direction of travel.
   *
   * ONE COLUMN PER RUN, and the run list comes from core (TR.RUNS: the trunk and
   * one leg per gun). Nothing here decides how many slots a run gets or where a
   * round sits — `run.slots` and the arc lattice are core's, and this file only
   * builds a node for each id core declares. That is the C.3 split: if the
   * branch waypoints move, the node count follows without this file changing. */
  for (const run of TR.RUNS) {
    for (let i = 0; i < run.slots; i++) {
      const swing = A.group(root);
      const tilt = A.group(swing);
      parts[`round.${run.id}.${i}`] = swing;
      parts[`round.${run.id}.${i}.tilt`] = tilt;
      A.cone(D.ROUND_R_TIP, D.ROUND_R_ROOT, D.ROUND_LEN, 0, 0, 0, 'y', 'slugCap', tilt, 8);
    }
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

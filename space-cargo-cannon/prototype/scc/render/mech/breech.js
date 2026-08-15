/* render/mech/breech.js — the two overhead PD breech heads, as geometry.
 *
 * LAYER: render. Three.js only through adapter.js (ARCHITECTURE.md L.4).
 * C.3 render half. EVERY NUMBER COMES FROM core/mech/breech.js — nothing here
 * restates a dimension, and the arguments about which plate won live there.
 *
 * Structure: one group per head at (±AX_X, 0, AX_Z), local y IS room y so the
 * lathe profiles can be written in room heights. Static geometry carries no part
 * id; the thirteen moving nodes per head are registered under `<head>.<part>`.
 *
 * ── TWO THINGS THIS FILE DOES NOT DRAW, AND WHY ─────────────────────────────
 *
 * · THE FRAME RIB. The bench drew a stub of it here because the shell it ran in
 *   had no ribs. render/fixtures.js draws all four ring frames now, on all eight
 *   facets, at core/units.js's RIB_W / RIB_D. Drawing a second one here is how
 *   the 0.050-vs-0.022 drift happened in the first place. What IS still drawn is
 *   the interference CAGE — see below.
 * · A LABEL PLATE. The bench had ctx.labelPlate() and ctx.envelope(); the
 *   adapter has neither, so the head's printed plate ("Ø0.130 · FACE y1.800 ·
 *   LEVER FIG 2.4 · RIB CLASH z+0.340") is not built. Its content survives in
 *   core/mech/breech.js's header, which is the durable place for it anyway.
 *
 * ── THE ADAPTER HAS NO SPHERE AND NO PARTIAL TORUS ──────────────────────────
 * Two primitives this mechanism wants are missing from render/adapter.js, so
 * both are built from primitives that ARE there: the lever ball is a lathed
 * half-circle, and the catch stirrup's 150.7° arc is a tube swept along a curve.
 * Both are honest engine-neutral constructions rather than reaching for the
 * `THREE` escape hatch, but if a third caller wants either shape they belong in
 * the adapter. render/mech/welder.js carries the same `dome` helper for the same
 * reason; that duplication is the signal.
 */

import * as B from '../../core/mech/breech.js';
import { buildClip } from './clip.js';

const D = B.DIMS;
const TAU = Math.PI * 2;

/** A sphere, as a lathed half-circle. See the header note. */
function dome(A, r, key, parent, seg = 14, rings = 7) {
  const profile = [];
  for (let i = 0; i <= rings; i++) {
    const t = (i / rings) * Math.PI;
    profile.push([Math.sin(t) * r, -Math.cos(t) * r]);
  }
  return A.lathe(profile, key, parent, { segments: seg, close: false });
}

/** The twelve edges of a box, as hairlines. The bench had ctx.envelope() for
 *  caging a volume it would not model; this is that, reduced to what the adapter
 *  can do. Used once, for the rib interference. */
function wireBox(A, w, h, d, x, y, z, key, parent) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const c = [
    [-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz],
    [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz],
  ];
  const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4],
             [0, 4], [1, 5], [2, 6], [3, 7]];
  const pts = [];
  for (const [a, b] of E) {
    pts.push([c[a][0] + x, c[a][1] + y, c[a][2] + z]);
    pts.push([c[b][0] + x, c[b][1] + y, c[b][2] + z]);
  }
  const seg = A.segments(pts, A.lineMat(key, 1));
  parent.add(seg);
  return seg;
}

function buildHead(A, root, parts, head) {
  const { id, sign } = head;
  const g = A.group(root);
  g.position.set(sign * D.AX_X, 0, D.AX_Z);
  const put = (name, node) => { parts[`${id}.${name}`] = node; return node; };

  /* ① overhead plating · ② breech housing · ⑩ feed throat.
   *    PORTING.md P.3: the profiles are data in core/, the sweep is here. */
  A.lathe(B.PROFILES.plating, 'hull2', g, { segments: 20 });
  A.lathe(B.PROFILES.housing, 'hull2', g, { segments: 26 });
  A.lathe(B.PROFILES.throat, 'hull', g, { segments: 20 });

  /* ⑦ outer shutter — machine-driven, never by hand. Plan shape and retract
   *    direction are undetermined (AMB-8): read as a plate sliding OUTBOARD.
   *    Built at the origin because pose() writes its full position. */
  put('shutter', A.edged(A.box(D.SHUTTER_W, D.SHUTTER_T, D.SHUTTER_W, 0, 0, 0, 'hull', g)));

  /* ⑧ interlock bar — the machine's only veto, forward wall, slides in y */
  put('interlock', A.edged(
    A.box(0.020, D.INTERLOCK_H, D.INTERLOCK_T, 0, 0, 0, 'phos', g)));

  /* ⑨ pump-down port + valve, run OUTBOARD to the hull — INVENTED (AMB-2/8),
   *    because forward is already taken by ⑧ */
  A.box(0.0244, 0.0133, 0.014, sign * 0.07555, D.PORT_Y, 0, 'hull', g);
  A.cyl(0.004, 0.0244, sign * 0.0989, D.PORT_Y, 0, 'x', 'hull', g, 8);
  put('valve', A.edged(
    A.box(0.0133, 0.0133, 0.0133, sign * D.VALVE_X, D.PORT_Y, 0, 'phos', g)));

  /* ⑭ label-plate recess, cast into the wall opposite the lever */
  A.box(0.0189, 0.0289, 0.004, 0, 1.85335, -0.0625, 'phos', g);

  /* ⑤ retaining pawls ×2, sliding radially in the wall, and the rigid link */
  put('pawlA', A.edged(A.box(D.PAWL_W, D.PAWL_H, D.PAWL_D, 0, 0, 0, 'phos', g)));
  put('pawlF', A.edged(A.box(D.PAWL_W, D.PAWL_H, D.PAWL_D, 0, 0, 0, 'phos', g)));
  put('link', A.edged(A.box(0.010, 0.0104, D.LINK, 0, 0, 0, 'line2', g)));

  /* ⑥ kicker — the fixed seat ledge conflict #1 forces us to invent, then eight
   *    struts on the pitch circle and the bearing ring they push through.
   *    THE EIGHT STRUTS ARE ONE POSED PART. Each is built 1 m tall at y = 0, so
   *    scaling the parent in y sets every strut's LENGTH and leaves the pitch
   *    circle alone. See the note in core/mech/breech.js pose(). */
  A.lathe(B.PROFILES.kickSeat, 'hull', g, { segments: 20 });
  const springs = A.group(g);
  for (let i = 0; i < D.KICK_N; i++) {
    const a = (i / D.KICK_N) * TAU;
    A.box(0.005, 1, 0.005, Math.cos(a) * D.KICK_R, 0, Math.sin(a) * D.KICK_R, 'phos', springs);
  }
  put('kickSprings', springs);
  const kickRing = A.ring(D.KICK_R, 0.0018, 0, 0, 0, 'phos', g, 5, 20);
  kickRing.rotation.x = Math.PI / 2;
  put('kickRing', kickRing);

  /* ⑪ hinged latch cover — per the plate the only part a hand ever touches, so
   *    its cam is amber. Hinge is horizontal, ⟂ to the y-z section, i.e. along
   *    x, on the FORWARD side. */
  const cover = A.group(g);
  cover.position.set(0, D.HINGE_Y, D.HINGE_Z);
  A.cyl(D.R_REB, D.COVER_T, 0, 0, -D.HINGE_Z, 'y', 'hull', cover, 24);
  A.edged(A.box(0.018, 0.0222, 0.0196, 0, 0, D.CAM_Z, 'lamp', cover));
  put('cover', cover);
  A.cyl(0.005555, 0.030, 0, D.HINGE_Y, D.HINGE_Z, 'x', 'line2', g, 8);   // hinge pin

  /* ⑫ eject lever — FIG 2.4. Boss, pin, over-centre torsion spring and the
   *    sprung detent are fixed to the housing; arm, ball and crank are one rigid
   *    body on the pivot. */
  A.cyl(D.PIV_BOSS_R, 0.020, 0, D.PIV_Y, D.PIV_Z, 'x', 'hull', g, 12);
  A.cyl(D.PIV_PIN_R, 0.035, 0, D.PIV_Y, D.PIV_Z, 'x', 'line2', g, 8);
  for (const [i, cr] of [[-1, 0.0171], [0, 0.0214], [1, 0.0257]]) {
    const tor = A.ring(cr, 0.0016, i * 0.006, D.PIV_Y, D.PIV_Z, 'phos', g, 5, 18);
    tor.rotation.y = Math.PI / 2;
  }
  A.edged(A.box(0.014, 0.0143, 0.010, 0, D.DETENT_Y, D.DETENT_Z, 'line2', g));

  const lever = A.group(g);
  lever.position.set(0, D.PIV_Y, D.PIV_Z);
  A.edged(A.box(D.ARM_D, D.ARM_W, D.ARM, 0, 0, D.ARM / 2, 'hull', lever));
  dome(A, D.BALL_R, 'lamp', lever).position.set(0, 0, D.ARM);
  A.box(0.0064, 0.0064, D.CRANK, 0, 0, -D.CRANK / 2, 'line2', lever);
  put('lever', lever);

  /* ④ TWO clip instances. A loop that has to put a clip back where it started
   *    cannot do it by teleporting the spent one home. Both are posed on every
   *    call whether or not they are visible.
   *    ⚠ The unified clip's grab ring stands 0.06002 proud of its grab face, and
   *    with the clip home at y 1.81222 that puts the ring at y 1.75218 — 0.048
   *    BELOW the breech face, through the closed cover. Drawn as it falls; the
   *    argument and the two ways out are in core/mech/clip.js RECONCILIATION 2. */
  put('clipSpent', buildClip(A, { parent: g, tone: 'spent' }));
  put('clipFresh', buildClip(A, { parent: g, tone: 'full' }));

  /* ⑬ catch stirrup (OPTIONAL on the plate — dashed). Hinged on its forward
   *    mounting so it can be stowed; deployed only in micro-g. */
  const bail = A.group(g);
  bail.position.set(0, D.FACE, D.BAIL_MZ);
  put('bail', bail);
  {
    /* the arc's own plane, turned onto y-z and dropped by BAIL_DROP so the crown
     * clears a full ejection. The hinge stays at the face, so stowing still
     * pivots about the drawn forward mounting and not about the new low point. */
    const plane = A.group(bail);
    plane.rotation.y = Math.PI / 2;
    plane.position.set(0, D.BAIL_CY - D.FACE - D.BAIL_DROP, -D.BAIL_MZ);

    const a0 = Math.PI * 1.5 - D.BAIL_ARC / 2;
    const arcPts = [];
    for (let i = 0; i <= 24; i++) {
      const t = a0 + (i / 24) * D.BAIL_ARC;
      arcPts.push([Math.cos(t) * D.BAIL_R, Math.sin(t) * D.BAIL_R, 0]);
    }
    A.tube(A.catmullRom(arcPts), 'lamp', plane,
           { segments: 40, radius: D.BAIL_TUBE, radialSegments: 6 });

    /* the drop legs «INVENTED». The arc's two ends sit at plane-local
     * (±R·sin(ARC/2), +R·cos(ARC/2)) = (±0.07334, +0.01917) — which is the
     * plate's 0.1467 chord, checked. Each leg rises from there back to the hinge
     * line, so the bail reads as slung rather than floating. */
    const ex = D.BAIL_R * Math.sin(D.BAIL_ARC / 2);
    const ey = D.BAIL_R * Math.cos(D.BAIL_ARC / 2);
    for (const s of [-1, 1]) {
      A.cyl(D.BAIL_TUBE, D.BAIL_DROP, s * ex, ey + D.BAIL_DROP / 2, 0, 'y', 'lamp', plane, 6);
    }
  }

  /* ── AMB-3, MADE VISIBLE ─────────────────────────────────────────────────
   * The rib itself belongs to render/fixtures.js. What is drawn here is the
   * interference volume, caged in `warn` — the one genuine fault on this bench.
   * At core/units.js's RIB_D the rib spans z 0.329…0.351 and this head's Ø0.130
   * spans 0.235…0.365, so the rib's ENTIRE web passes through the head. The
   * clash the bench reported survives the room's smaller rib; only its z extent
   * shrinks, from 0.050 to 0.022. That answers the open question in units.js:
   * smaller than reported, and not absent. */
  wireBox(A, D.CLASH_X, D.RIB_W, D.RIB_D,
          0, D.CEIL - D.RIB_W / 2, D.RIB_Z - D.AX_Z, 'warn', g);

  return g;
}

/**
 * Build both heads.
 * @returns { root, parts, applyPose } — the C.3 render surface.
 */
export function build(A, opts = {}) {
  const root = A.group(opts.parent || null);
  const parts = {};
  for (const head of B.HEADS) buildHead(A, root, parts, head);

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

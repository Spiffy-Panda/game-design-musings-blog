/* core/mech/clip.js — the ammunition clip. ONE object, three hosts.
 *
 * LAYER: core. No imports. No THREE. See ARCHITECTURE.md L.1-L.3.
 * C.3 core half, degenerate: the clip is RIGID, so it owns no channels and no
 * posed parts. Every motion a clip makes belongs to the mechanism holding it,
 * which poses the clip's ROOT node. See PARTS at the bottom.
 *
 * RECONCILIATION R.5. Three bench mechanisms drew this same physical object in
 * three local frames and to three different feature sets:
 *
 *   breech    a lathed body; a PROUD rim collar at mid-length; a grab ring lying
 *             flat in the bottom face; twelve round-noses standing off the top
 *   carousel  a radial cylinder; a CUT GROOVE near the outboard end; a coloured
 *             flag sleeve; a neck with the grab ring standing on it
 *   trickle   a bare cylinder, r 0.045 x 0.160, four of them in a rack
 *
 * All three agree on Ø0.090 x 0.160 and on nothing else. The reconciliations
 * below each name what was given up. Two of them have consequences that show on
 * screen, and both are recorded rather than smoothed away — this bench's habit
 * is to draw a clash and cage it, not to hide it (see the breech's rib stub and
 * the carousel's shroud skirt).
 *
 * ── THE FRAME ────────────────────────────────────────────────────────────────
 * y = 0 is the GRAB face — the end a hand takes. +y runs to the NOSE face, the
 * end presented to the gun. x/z are the cross-section. Hosts mount this frame:
 *
 *   breech    clip +y = room +y      standing in the bore, grab face down
 *   carousel  clip +y = -radius      lying along a drum radius, grab face out
 *   trickle   clip +y = room -z      in the rack, grab face aft toward the hand
 *
 * Note that the neck and ring live at NEGATIVE y — outboard of the grab face —
 * so the object is 0.22002 long overall and only 0.160 of that is the body.
 */

/* ── RECONCILIATION 1 · THE RETENTION BAND IS A GROOVE, AT MID-LENGTH ─────────
 * The carousel proved the collar cannot be proud: the clip band is exactly
 * Ø0.090 deep, so anything standing proud of the body punches through the
 * shroud plane at z +1.380. So it is a 6 mm groove, root r 0.039 — the
 * carousel's cross-section.
 *
 * WHERE it sits is the harder half, and the two plates are 55 mm apart:
 *   breech    y 0.0756…0.0844 from the grab face — dead centre of the 0.160
 *   carousel  y 0.0213…0.0290 from the grab face — near the grab end
 *             (Fig 3.1's `rim-groove line` at drum radius 0.25484)
 * The BREECH POSITION WINS, on two independent corroborations against one:
 * spec-02 puts the retaining pawls at room y 1.89670 with the clip home at
 * 1.81222, i.e. 0.0845 above the grab face — the band's own top edge — and the
 * breech's whole eject linkage is DERIVED from that pawl height (LINK = 0.02953
 * exists only because the pawl is there). Moving it 55 mm makes |dy| exceed the
 * link length and the linkage cannot close at all.
 * COST, and it is real: the carousel's retaining-pawl nose now has to reach from
 * its pivot at r 0.280 in to r 0.200 instead of r 0.2549. That nose is «NOT
 * DRAWN» on any plate and was already invented, so the cost lands on the one
 * part of the linkage that was never dimensioned. */

/* ── RECONCILIATION 2 · THE RING STANDS ON A NECK, PLANE CONTAINING THE PULL ──
 * Both rings are the same size — breech torus 0.0311/0.0078 (outer Ø0.0778),
 * carousel 0.03292/0.00550 (outer Ø0.0768, bore Ø0.055 as printed). They differ
 * in PLANE and in whether the ring is recessed into the grab face (breech) or
 * stands on a neck (carousel).
 * The carousel's wins because it is the only one that lands a published number:
 * with the ring centre at drum radius 0.30160 the presented clip's tip reaches
 * 0.34002, and y = 1.050 - 0.340·sin30° = 0.88000, the printed hand height, to
 * five decimals. It also carries the only stated argument — a ring you pull
 * wants its own plane to contain the pull — and the pull is along the clip axis
 * in all three hosts.
 *
 * ⚠ DEFECT, FOUND ONLY BY UNIFYING. The ring projects 0.06002 beyond the grab
 * face. In the breech the clip's grab face sits at room y 1.81222 and the closed
 * cover occupies 1.80000…1.81333, so the ring hangs to y 1.75218 — 0.048 BELOW
 * the breech face, straight through the closed cover and into the cabin. The
 * source clips did not collide because the breech's was recessed; one object
 * cannot be recessed in one host and proud in another. Not adjudicated here:
 * either the clip sits 0.060 deeper (which contradicts Fig 2.2's CLIP_B0) or the
 * cover takes a boss. Drawn as it falls; see render/mech/breech.js. */

/* ── RECONCILIATION 3 · THE BODY IS THE FULL 0.160, AND THAT FIXES THE NECK ───
 * The carousel modelled a 0.14667 solid with a 0.03493 neck; the breech and the
 * printed "Ø0.090 x 0.160" both say the body is 0.160. Taking 0.160 puts the
 * grab face exactly on the station envelope's outer radius (r 0.280 = the
 * carousel's own ST_OUT, which its comments call the clip envelope), and the
 * neck then has to be 0.02160 to keep the ring centre at 0.30160 — so every
 * published carousel number survives, and the object gets 13 mm longer in the
 * solid rather than in a neck nobody dimensioned. This is a better fit to both
 * plates than either source had. */

export const DIMS = {
  /* the body — the one thing all three sources agree on */
  R: 0.045,                 // Ø0.090
  LEN: 0.160,

  /* retention groove, at mid-length. 6 mm deep (carousel), positioned by the
   * breech's pawl height. GROOVE_MID is LEN/2 exactly and that is not a
   * coincidence worth trusting — it is what the two plates happen to give. */
  GROOVE_R: 0.039,
  GROOVE_Y0: 0.0756,
  GROOVE_Y1: 0.0844,

  /* neck + grab ring, OUTBOARD of the grab face (negative y) */
  NECK_LEN: 0.02160,        // derived — see RECONCILIATION 3
  NECK_W: 0.01556,          // Q12, drawn
  NECK_D: 0.04000,          // Q12, drawn
  RING_MAJ: 0.03292,        // bore Ø0.055, printed
  RING_MIN: 0.00550,        // tube radius «INVENTED» (carousel spec §6)
  TIP: 0.06002,             // NECK_LEN + RING_MAJ + RING_MIN — how far the ring
                            // stands beyond the grab face. The number that makes
                            // the carousel's 0.88000 hand height come out, and
                            // the number that fouls the breech cover.

  /* flag sleeve — a coloured band near the nose end, 0.7 mm proud of the body.
   * Fig 3.1 draws a 0.01452 x 0.07097 tab on the clip's inner end; a flat tab
   * would sit inside the Ø0.090, so it is read as a sleeve. It is what tells a
   * full clip from a spent one at a glance, through the shroud's port cut-out. */
  FLAG_Y0: 0.1429,
  FLAG_Y1: 0.1574,
  FLAG_DR: 0.0007,

  /* round noses, standing off the nose face, presented UP toward the gun.
   * AMB-5: only ONE row of four is drawn, at 0.020 pitch spanning 0.060 — grid
   * lines at ±0.010 and ±0.030. Read as a 0.020 square grid clipped to the
   * clip's radius: 12 rounds. Round COUNT and PATTERN are INVENTED; the pitch
   * and the nose size are not. */
  NOSE_H: 0.020,
  NOSE_R_TIP: 0.00500,
  NOSE_R_ROOT: 0.00778,
  NOSE_PITCH: 0.020,
  NOSE_FIELD_R: 0.034,

  /* ── A LODGER, and it is not a clip dimension ─────────────────────────────
   * The room's thrust acceleration. It lives here because the clip is the object
   * both the breech and the carousel DROP, and this is the one module both
   * already import — which is the only way to stop it drifting again.
   *
   * The two sources disagreed: the breech fell at 9.81 (unmarked, an unexamined
   * Earth default) and the carousel at 3.0, marked «INVENTED — a readable fall».
   * 9.81 WINS, because the breech's eject timeline was tuned against it: the
   * spent clip reaches the deck at u ≈ 0.88 of a 1.4 s channel, inside the loop.
   * At 3.0 it is still falling at u = 1.24 and the channel wraps mid-drop. The
   * carousel survives the faster number unchanged — both of its fall paths clamp
   * at their destination, they just arrive sooner.
   * 9.81 is itself an assumption. Nothing in this build states the pod's thrust,
   * and a cargo pod under 1 g of sustained burn is a claim, not a measurement.
   * MOVE THIS TO core/units.js the moment that file grows a dynamics section. */
  G_THRUST: 9.81,
};

/* The nose grid, as data. Derived rather than written out so the clipping rule
 * stays visible: change NOSE_FIELD_R and the count changes with it. */
export const NOSE_GRID = (() => {
  const out = [];
  const line = [-0.030, -0.010, 0.010, 0.030];
  for (const gx of line) {
    for (const gz of line) {
      if (Math.hypot(gx, gz) <= DIMS.NOSE_FIELD_R) out.push([gx, gz]);
    }
  }
  return out;                      // 12: the four corners fall outside r 0.034
})();

/* ── C.3 surface ─────────────────────────────────────────────────────────────
 * Empty on purpose, and the emptiness is the design. A clip has no internal
 * degree of freedom: it slides, it falls, it is carried, and every one of those
 * is the HOST's motion applied to the clip's root. Giving the clip channels
 * would put the same fall in three files again, which is the thing R.5 exists to
 * stop. Hosts declare a part id for each clip instance they own and pose it.
 *
 * pose() still returns a fresh empty record rather than a shared constant, so
 * the "never hand out a cached object" rule holds uniformly across all five
 * mechanism modules and the purity harness needs no special case. */
export const CHANNELS = [];
export const PARTS = [];
export function pose(/* phase, opts */) { return {}; }

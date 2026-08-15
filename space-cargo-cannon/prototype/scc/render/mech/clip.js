/* render/mech/clip.js — the clip's geometry. Built ONCE, mounted three ways.
 *
 * LAYER: render. Three.js only through adapter.js (ARCHITECTURE.md L.4).
 * C.3 render half of core/mech/clip.js — which is where every number below comes
 * from and where the three-way reconciliation is argued. Read that file first;
 * this one only sweeps the profiles.
 *
 * R.5. The breech, the carousel and the trickle each drew this object. They now
 * all call buildClip() and mount the returned node in their own frame:
 *
 *   breech    clip +y = room +y   standing in the bore, grab face down
 *   carousel  clip +y = -radius   along a drum radius, grab face outboard
 *   trickle   clip +y = room -z   in the rack, grab face aft toward the hand
 *
 * THE CLIP IS ONE MESH TREE WITH NO MOVING PART, so it exposes no part ids and
 * no applyPose. The host declares an id for each instance it owns and poses the
 * ROOT this returns. That is the whole reason the object could be collapsed: the
 * three sources' motion was never the clip's, it was the holder's.
 */

import { DIMS as C, NOSE_GRID } from '../../core/mech/clip.js';

/* Palette per state. FULL is `slugCap`, the room palette's own name for this
 * object's colour; SPENT is `felt`, a muted warm grey.
 * NOT `warn`: Fig 3.1 flags spent stations red, and red is FAULTS ONLY in this
 * build (core/units.js ROOM). A spent clip is not a fault, it is stock. */
export const TONES = {
  full: { body: 'slugCap', flag: 'phos' },
  spent: { body: 'felt', flag: 'tape' },
};

/**
 * @param {*} A       the render adapter
 * @param {object} o  { parent, tone: 'full'|'spent', noses, flag, ring }
 * @returns the root node — mount it, pose it, that is the whole surface.
 *
 * The three feature flags exist for hosts that genuinely cannot see a feature
 * (nothing uses them today) — they are NOT a licence to give one host its own
 * clip. If a host needs a different clip, the plates disagree and the argument
 * belongs in core/mech/clip.js, not in a flag here.
 */
export function buildClip(A, { parent = null, tone = 'full', noses = true,
                               flag = true, ring = true } = {}) {
  const T = TONES[tone] || TONES.full;
  const root = A.group(parent);

  /* BODY + GROOVE, one lathed profile. The groove's flanks are 45°, so the ramp
   * height equals its depth (R - GROOVE_R = 0.006) — which is what lets a pawl
   * nose ride out of it under load rather than having to be lifted clear. */
  const ramp = C.R - C.GROOVE_R;
  A.lathe([
    [0, 0], [C.R, 0],
    [C.R, C.GROOVE_Y0 - ramp], [C.GROOVE_R, C.GROOVE_Y0],
    [C.GROOVE_R, C.GROOVE_Y1], [C.R, C.GROOVE_Y1 + ramp],
    [C.R, C.LEN], [0, C.LEN],
  ], T.body, root, { segments: 24 });

  /* FLAG — the coloured sleeve that tells a full clip from a spent one across a
   * dim cabin. It is what shows through the carousel shroud's port cut-out. */
  if (flag) {
    A.cyl(C.R + C.FLAG_DR, C.FLAG_Y1 - C.FLAG_Y0,
          0, (C.FLAG_Y0 + C.FLAG_Y1) / 2, 0, 'y', T.flag, root, 16);
  }

  /* NECK + GRAB RING, standing C.TIP proud of the grab face at negative y.
   * The torus's own plane is x-y, which already CONTAINS the clip axis — no
   * rotation, and therefore nothing for PORTING.md P.2 to get wrong. That the
   * ring's plane contains the pull is the carousel's argument and the reason
   * this geometry won; see core/mech/clip.js RECONCILIATION 2. */
  if (ring) {
    A.box(C.NECK_W, C.NECK_LEN, C.NECK_D, 0, -C.NECK_LEN / 2, 0, 'lamp', root);
    A.ring(C.RING_MAJ, C.RING_MIN, 0, -C.NECK_LEN, 0, 'lamp', root, 8, 24);
  }

  /* NOSES — twelve rounds standing 0.020 proud of the nose face, presented up
   * toward the gun. Tapered tip-up, as drawn. */
  if (noses) {
    for (const [nx, nz] of NOSE_GRID) {
      A.cone(C.NOSE_R_TIP, C.NOSE_R_ROOT, C.NOSE_H,
             nx, C.LEN + C.NOSE_H / 2, nz, 'y', 'canCap', root, 8);
    }
  }

  return root;
}

/** Where a host should put the clip's ORIGIN if it wants the clip's MID-LENGTH
 *  at a given point. The bench trickle positioned bare cylinders by their
 *  centres; this clip's origin is its grab face, so anything carrying a source
 *  centre-position offsets by this. */
export const GRAB_TO_MID = C.LEN / 2;

/* render/panels/draw-b.js — PANEL B, the PLATE the centre screen is set into.
 *
 * LAYER: render. Reads core/, draws through gui-wireframe. No THREE.
 *
 * A bezel, a title, a maker's line, and nothing else. The ledger that used to
 * live in this plate's gutters has moved to panel A, which already carried half
 * of it. The instructional silkscreen is gone too: the grab handles ride the
 * outer arc of each wedge with a stalk and grip ridges and they grow under the
 * pointer — at ~11 screen px they read as knobs. A line of text on the wall
 * telling you to drag was the one piece of tutorial in the room, and this design
 * does not do tutorials.
 *
 * WHY THIS IS A SEPARATE MESH FROM BV: see the bandwidth block in host.js. This
 * plate is furniture; drawn as part of the play area's texture it cost half the
 * frame rate re-uploading an unchanged bezel.
 *
 * SIM STATE READ: none. B is a `static` panel in the host's table — it uploads
 * exactly once per captions toggle. `S` is accepted only to match the draw
 * signature.
 */

import { PLATE, VIEWPORT } from '../../core/units.js';
import { REACH, HW } from '../../core/tuning.js';
import { DEG } from '../../core/math.js';
import { cap } from './host.js';

export function drawB(p, S, view) {
  const w = p.w, h = p.h;
  p.clear({ fill: 'ground' });

  /* Both lines live in the TOP band. There is no bottom band to put them in:
   * the plate's lowest 24 mm sits below the sightline over the desk shelf's top
   * edge (y 0.754 on this plane, from the seated eye) and is invisible from the
   * chair at any FOV. That is also why VIEWPORT.oy is 0.020 rather than 0.030 —
   * the 46 mm top margin it buys is what the title band needs; at a 30 mm
   * margin the outer bezel course ran straight through the caption's baseline.
   * There is nothing to lose at the bottom. */
  cap(p, view, VIEWPORT.ox, h - 0.016, 'B · POINT-DEFENCE FIELD', 'lamp');

  /* The maker's line quotes two tuning values. The source wrote them as the
   * literal string 'REACH 0.40 · ARC 60°', which starts lying the first time
   * either is tuned. Composed from core/tuning.js instead — and note the arc is
   * TWICE the half-width, which is the sort of factor-of-two a literal hides. */
  p.text(w - VIEWPORT.ox, h - 0.016,
         `REACH ${REACH.toFixed(2)} · ARC ${Math.round((2 * HW) / DEG)}°`,
         { size: 0.0082, tone: 'ink3', align: 'right', upper: true, tracking: 0.12 });

  /* Two hairline courses around where BV hangs, and four bezel screws. The play
   * area itself is a separate mesh 1 mm proud of this one — see host.js's table.
   * The courses are drawn on THIS plate rather than as BV's own border so that
   * BV's canvas is play area edge to edge and nothing decorative rides in its
   * 30 Hz upload. */
  const { ox, oy, w: vw, h: vh } = VIEWPORT;
  p.frame(ox - 0.014, oy - 0.014, vw + 0.028, vh + 0.028, { tone: 'line2' });
  p.frame(ox - 0.004, oy - 0.004, vw + 0.008, vh + 0.008, { tone: 'line' });
  for (const sx of [ox - 0.009, ox + vw + 0.009])
    for (const sy of [oy - 0.009, oy + vh + 0.009])
      p.rule(sx - 0.005, sy, sx + 0.005, sy, { tone: 'line2' });

  /* PLATE is imported for the size assertion below rather than for drawing:
   * the plate's own w/h come from the panel the host built out of PLATE, so if
   * they ever disagree the bezel courses are being drawn on the wrong canvas. */
  if (Math.abs(w - PLATE.w) > 1e-6 || Math.abs(h - PLATE.h) > 1e-6)
    console.warn('panels/draw-b: panel size', w, h, '!= units.PLATE', PLATE.w, PLATE.h);
}

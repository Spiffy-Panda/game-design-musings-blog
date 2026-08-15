/* render/panels/draw-port.js — the PORT wall: the rack.
 *
 * LAYER: render. Reads core/, draws through gui-wireframe. No THREE.
 *
 * STATIC PANEL. It has no signature over simulation state because it has no
 * simulation state — it is the wall's own drafting surface, and it redraws only
 * when captions are toggled. The source omitted it from the signature map
 * entirely, which was correct and unstated; host.js's table now says
 * `redraw: 'static'` so the omission reads as a decision.
 *
 * The wall says so itself, in the standing-orders box: nothing here is a
 * mechanic in this build. That text is load-bearing — it is what stops a player
 * hunting the room for interactions that do not exist, and it is the only place
 * the build admits its own scope.
 *
 * SIM STATE READ: none.
 */

import { PATCHES } from '../../core/tuning.js';
import { cap } from './host.js';

export function drawPORT(p, S, view) {
  const h = p.h;
  p.clear({ fill: 'ground' });
  cap(p, view, 0.03, h - 0.030, 'E · THE RACK', 'lamp');

  /* SIX SLOTS is furniture, not a derivation. tuning.SPARES also happens to be
   * 6 and it would be easy to write `${SPARES} SLOTS` here — but the rack is not
   * where spare clips are modelled, so the two numbers agreeing is a
   * coincidence and tying them would fake a relationship. Left literal on
   * purpose. */
  p.frame(0.050, 0.660, 0.900, 0.340,
          { label: view.caps ? 'STORES · 6 SLOTS' : null, tone: 'line2' });

  p.frame(1.020, 0.600, 0.840, 0.400,
          { label: view.caps ? 'STANDING ORDERS' : null, tone: 'line2', dashed: true });
  p.rows(1.045, 0.930, 0.800,
    ['NOTHING ON THIS WALL IS A MECHANIC',
     'IN THIS BUILD. THE RACK IS FURNITURE',
     'AND THE LOCKER IS SHUT.',
     '',
     'THE GAME IS ON THE CENTRE SCREEN.'],
    { lineH: 0.052, size: 0.0125, tone: 'ink3', fade: false });

  cap(p, view, 0.050, 0.615, 'scuffed latch on the slot you use most', 'ink3');

  /* the one hand-made mark in the room. chalk()'s wobble is hashed out of its
   * own coordinates, so it is the same scuff every redraw. */
  p.chalk(0.055, 0.245, 0.170, 0.248, { tone: 'ink2' });

  cap(p, view, 0.050, 0.225, 'TOOL ROLL — the last one taken leaves a bare shelf', 'ink3');
  /* this one IS the tuning value: patch mats on the wall are the patches the
   * player spends, and the source's literal 4 was PATCHES all along. */
  cap(p, view, 0.640, 0.225, `PATCH MATS · ${PATCHES}`, 'ink3');
  cap(p, view, 1.240, 0.520, 'SPARES LOCKER', 'ink3');
}

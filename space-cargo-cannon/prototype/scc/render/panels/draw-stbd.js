/* render/panels/draw-stbd.js — the STARBOARD wall: the plant.
 *
 * LAYER: render. Reads nothing from core/ but the kit's tones. No THREE.
 *
 * STATIC PANEL — see host.js's table, `redraw: 'static'`. No simulation state
 * feeds it; it uploads once, and again on a captions toggle.
 *
 * Every number on this wall is FURNITURE and none of it is in core/tuning.js on
 * purpose. 16 taps, 4 open, 26 A, five fuse strips — they are set dressing for a
 * plant the build does not simulate, and putting them in tuning.js would imply
 * a balance lever that does not exist. The wall says as much in its own caption.
 * The kettle is off.
 *
 * SIM STATE READ: none.
 */

import { cap } from './host.js';

const TAPS = 16, TAPS_OPEN = 4;   // furniture, not tuning — see the header

export function drawSTBD(p, S, view) {
  const h = p.h;
  p.clear({ fill: 'ground' });
  /* phos, not lamp: the plant is a machine thing. units.js's palette rule is
   * amber for human things, phosphor green for machine things. */
  cap(p, view, 0.03, h - 0.030, 'THE PLANT', 'phos');

  p.frame(0.050, 0.620, 0.700, 0.400,
          { label: view.caps ? `COOLING MANIFOLD · ${TAPS} TAPS` : null, tone: 'line2' });
  const st = [];
  for (let i = 0; i < TAPS; i++)
    st.push({ tone: i < TAPS_OPEN ? 'phos' : 'ink3', filled: i < TAPS_OPEN });
  /* tiles() reads its state array ROW-MAJOR FROM THE TOP-LEFT tile, not from
   * the bottom — so the open taps are the top row, which is how a manifold is
   * labelled. */
  p.tiles(0.090, 0.655, 0.620, 0.300, 4, 4, st, { tone: 'line2', notch: false });
  cap(p, view, 0.050, 0.595,
      `${TAPS_OPEN} of ${TAPS} open · nothing in this build draws on them`, 'ink3');

  p.frame(0.820, 0.620, 0.460, 0.400,
          { label: view.caps ? 'BUS · FUSE STRIPS' : null, tone: 'line2' });
  p.segments(0.850, 0.790, 0.400, 0.085, '26A', { cells: 4, tone: 'ink' });
  for (let i = 0; i < 5; i++)
    p.rule(0.870 + i * 0.078, 0.660, 0.870 + i * 0.078, 0.760, { tone: 'line2', width: 0.004 });

  p.frame(1.350, 0.620, 0.500, 0.400,
          { label: view.caps ? 'KETTLE · MUG · HOOK' : null, tone: 'line2', dashed: true });
  p.text(1.375, 0.870, 'off', { size: 0.0125, tone: 'ink2', maxW: 0.450 });

  cap(p, view, 0.470, 0.330, 'PUMP', 'ink3');
  cap(p, view, 0.810, 0.330, 'SCRUBBER', 'ink3');
  cap(p, view, 1.350, 0.470, 'kettle', 'ink3');
  cap(p, view, 1.620, 0.470, 'mug', 'ink3');
}

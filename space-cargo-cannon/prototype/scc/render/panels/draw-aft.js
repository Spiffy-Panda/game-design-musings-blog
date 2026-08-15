/* render/panels/draw-aft.js — the AFT bulkhead: the hatch.
 *
 * LAYER: render. Reads nothing from core/ but the kit's tones. No THREE.
 *
 * STATIC PANEL — see host.js's table, `redraw: 'static'`.
 *
 * This is the wall the player turns around to see, so it is the one that has to
 * be honest about the joke: the hatch opens onto the same room. The crossed
 * placeholder is the kit's own "content goes here" mark, used literally rather
 * than as a stand-in — there is no design behind the hatch and pretending
 * otherwise would be worse than admitting it.
 *
 * The taped photograph is greeked rather than written. Whatever it is a
 * photograph OF is the player's, and any three lines this build wrote there
 * would be the build's instead.
 *
 * SIM STATE READ: none. AFT is unique among the nine in having no live element
 * at all — even the dial is a fixed 0.3, a pressure gauge that never moves.
 */

import { cap } from './host.js';

export function drawAFT(p, S, view) {
  p.clear({ fill: 'ground' });

  p.frame(0.380, 0.060, 0.740, 0.940, { tone: 'line2' });
  cap(p, view, 0.380, 1.020, 'HATCH — OPENS ONTO THE SAME ROOM', 'ink3');
  p.placeholder(0.420, 0.100, 0.660, 0.820, { tone: 'line2' });
  /* ticks:0 — a dial with no scale reads as a sealed gauge rather than an
   * instrument someone is expected to take a value off. */
  p.dial(1.050, 0.520, 0.045, 0.3, { tone: 'line2', ticks: 0, needleTone: 'ink3' });

  p.frame(0.040, 0.700, 0.290, 0.230, { tone: 'line2', dashed: true });
  cap(p, view, 0.040, 0.950, 'TAPED PHOTOGRAPH', 'ink3');
  p.greek(0.065, 0.890, 0.240, { lines: 3, lineH: 0.055, tone: 'line2' });

  p.frame(1.180, 0.560, 0.280, 0.130, { tone: 'line2' });
  cap(p, view, 1.180, 0.710, 'LOG BOOK', 'ink3');
}

/* render/panels/draw-d.js — PANEL D, the desk band.
 *
 * LAYER: render. Reads core/, draws through gui-wireframe. No THREE.
 *
 * The log line, and nothing that needs reading fast. The desk band once carried
 * a second copy of credits / cleared / diverted / passed / hull; panel A is
 * their one home now and D keeps only what A does not say — the clock, and the
 * yard's standing rates.
 *
 * The rates are the reason this panel exists at all: the whole economy is
 * legible only if the prices are somewhere you can look at them without leaving
 * the chair, and they are all constants, so they cost one upload per second at
 * most (D's signature is whole seconds).
 *
 * SIM STATE READ (assumption; from the source's `G`):
 *   S.t   seconds since the transit started
 */

import { PLATE_PRICE, CLIP, EXCHANGE_S, PATCH_S } from '../../core/tuning.js';

export function drawD(p, S, view) {
  const w = p.w, h = p.h;
  p.clear({ fill: 'ground' });

  /* cap() is not used for D's own title: it is drawn at the same size but the
   * band is short enough that losing it to the captions toggle would leave the
   * panel unlabelled with a rule floating above nothing. */
  if (view.caps)
    p.text(0.03, h - 0.028, 'D · LOG',
           { size: 0.0088, tone: 'lamp', upper: true, tracking: 0.14 });
  p.rule(0.03, h - 0.048, w - 0.03, h - 0.048, { tone: 'line' });

  const mm = Math.floor(S.t / 60), ss = Math.floor(S.t % 60);
  /* Every value below is read from core/tuning.js. The source printed the
   * clip size and the two durations as literals in the same string as their
   * labels, which is exactly how a readout ends up a tuning pass behind. */
  const cells = [
    ['ELAPSED', `${mm}:${String(ss).padStart(2, '0')}`, 'ink'],
    ['PLATE',   `${PLATE_PRICE} CR`, 'ink2'],
    ['CLIP',    `${CLIP} RD · ${EXCHANGE_S.toFixed(1)} S`, 'ink2'],
    ['PATCH',   `${PATCH_S.toFixed(1)} S`, 'ink2'],
  ];
  cells.forEach(([k, v, tone], i) => {
    const x = 0.06 + i * 0.330;
    if (view.caps)
      p.text(x, 0.185, k, { size: 0.0080, tone: 'ink3', upper: true, tracking: 0.16 });
    p.text(x, 0.075, v, { size: 0.0180, tone, weight: 600 });
  });

  /* The one rule of the game that is not visible anywhere else. It is a
   * statement about the design, not a hint: a big rock has no death state, so a
   * player who keeps firing at one is not being slow, they are being wrong. */
  p.text(w - 0.06, 0.075, 'BIG ROCKS CANNOT BE BROKEN — ONLY SHOVED',
         { size: 0.0090, tone: 'ink3', align: 'right', upper: true, tracking: 0.14 });
}

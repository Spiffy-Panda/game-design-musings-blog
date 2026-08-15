/* render/panels/draw-ovhd.js — the OVERHEAD plate: the cabin lamp's readout.
 *
 * LAYER: render. Reads nothing from core/ but the kit's tones. No THREE.
 *
 * The smallest panel in the room (0.62 x 0.26 m) and the only one whose change
 * signature reads NO simulation state — the cabin lamp is a property of the
 * room, not of the run. host.js's table marks it `redraw: 'signature'` all the
 * same, because unlike the three wall panels its content genuinely does change
 * while the game is running; it is just driven by `view`, not by `S`.
 *
 * The lamp is one of exactly two light sources in the room (units.js LIGHTS)
 * and it is the only thing in the build the player can change that has no
 * effect on the game. That is deliberate. It is labelled as such.
 *
 * VIEW STATE READ:
 *   view.lampLvl   0..1, the cabin lamp's setting. Written by app/boot.js;
 *                  the same value drives LIGHTS.cabinLamp's intensity in
 *                  render/room.js, so this readout and the light cannot drift.
 *
 * SIM STATE READ: none.
 */

export function drawOVHD(p, S, view) {
  const w = p.w, h = p.h;
  p.clear({ fill: 'ground' });

  p.frame(0.030, 0.030, w - 0.060, h - 0.060, { tone: 'line2', dashed: true });
  p.text(w / 2, h / 2 + 0.020, 'CABIN LAMP  ' + Math.round(view.lampLvl * 100) + '%',
         { size: 0.0135, tone: 'lamp', align: 'center', upper: true, tracking: 0.12 });
  /* not suppressed by the captions toggle: it is the label, not a caption, and
   * with it hidden the plate reads as a real instrument. */
  p.text(w / 2, h / 2 - 0.045, 'the coziness dial',
         { size: 0.0105, tone: 'ink3', align: 'center' });
}

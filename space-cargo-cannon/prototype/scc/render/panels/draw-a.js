/* render/panels/draw-a.js — PANEL A, the ledger. Hull, and how hard the lane is
 * trying.
 *
 * LAYER: render. Reads core/, draws through gui-wireframe. No THREE.
 *
 * A is the ONLY home for the ledger. The desk band (D) and panel B's gutters
 * were both showing the same five numbers in an earlier pass; both were
 * stripped and this is where they landed.
 *
 * SIM STATE READ (core/sim/state.js did not exist when this was written — these
 * are ASSUMPTIONS, taken from the source prototype's `G` object, which the sim
 * is being ported from):
 *   S.t           seconds since the transit started
 *   S.platesLost  cumulative, keeps counting past HULL_PLATES
 *   S.patches     patch mats remaining
 *   S.credits  S.cleared  S.diverted  S.passed
 *   S.act         null, or { kind:'patch'|'clip', k?:number, t, total }
 *                 t counts DOWN to 0; total is the duration it started at
 *
 * DERIVED HERE, not read: hull remaining and the repair bill. They were one-line
 * helpers beside `G` in the source (`hullLeft`, `bill`); if core/sim/ grows
 * equivalents, import those and delete these two.
 */

import { HULL_PLATES, PATCHES, PLATE_PRICE, SPAWN } from '../../core/tuning.js';
import { bill as billOf, net } from '../../core/sim/economy.js';
import { intensity } from '../../core/lane.js';
import { lerp } from '../../core/math.js';
import { cap, hoverIs } from './host.js';

/* ── Geometry the input layer derives its regions from ───────────────────────
 * EXPORTED ON PURPOSE. The source hand-copied this rectangle into its hit-test
 * table and it stayed correct only by coincidence — the two copies were never
 * checked against each other. input/regions.js imports this; it does not
 * retype it. Panel metres, origin bottom-left, y up: the raycast layer converts
 * UV to panel metres precisely so the region and the drawing call are the same
 * numbers with no flip. */
export const PATCH_BTN = { x: 0.075, y: 0.588, w: 0.235, h: 0.052 };

/* The hull ladder. The source hard-coded a 0.042 pitch and a 0.034 bar for
 * exactly twelve plates, so raising HULL_PLATES would have run the ladder off
 * the right edge of its frame. INVENTED: pitch derived from the span instead.
 * At HULL_PLATES = 12 this reproduces the source to within 1 mm. */
const LADDER = { x: 0.075, y: 0.735, w: 0.496, h: 0.048, duty: 0.81 };

const hullLeft = (S) => Math.max(0, HULL_PLATES - S.platesLost);
/* billOf and net now come from core/sim/economy.js — see the import. This file
 * used to derive the bill itself, with a note to stop doing so once the sim
 * grew the helper. It has. */
const handsFree = (S) => !S.act;

export function drawA(p, S, view) {
  const h = p.h;
  p.clear({ fill: 'ground' });
  cap(p, view, 0.03, h - 0.030, 'A · HULL & TRANSIT', 'lamp');

  const hl = hullLeft(S);
  const patching = !!S.act && S.act.kind === 'patch';

  /* ── HULL ─────────────────────────────────────────────────────────────── */
  p.frame(0.050, 0.560, 0.540, 0.250, {
    label: view.caps ? `HULL · ${HULL_PLATES} PLATES` : null,
    tone: patching ? 'lamp' : 'line2',
  });
  const pitch = LADDER.w / HULL_PLATES;
  for (let i = 0; i < HULL_PLATES; i++) {
    p.bar(LADDER.x + i * pitch, LADDER.y, pitch * LADDER.duty, LADDER.h,
          i < hl ? 1 : 0,
          /* three left is the point where the ladder turns: it is roughly one
           * more unlucky pass, and it is the last moment patching still pays. */
          { tone: hl <= 3 ? 'warn' : 'lamp', track: 'line', outline: null });
  }
  p.text(LADDER.x, 0.696,
         `${hl} / ${HULL_PLATES}  ·  ${S.platesLost} lost  ·  no auto-repair`,
         { size: 0.0098, tone: 'ink3' });

  /* ── THE PATCH CONTROL ────────────────────────────────────────────────────
   * The in-run half of the hull economy. It costs PATCH_S seconds of the one
   * pair of hands, which is PATCH_S seconds of not aiming — that trade is the
   * whole mechanic, so the button says how long it is taking while it runs. */
  const pb = PATCH_BTN;
  const canPatch = handsFree(S) && S.patches > 0 && S.platesLost > 0;
  const hotP = hoverIs(view, 'A', 'PATCH') && canPatch;
  p.frame(pb.x, pb.y, pb.w, pb.h, {
    tone: patching ? 'lamp' : (hotP ? 'lamp' : (canPatch ? 'line2' : 'line')),
    fill: hotP ? 'surface' : null,
  });
  if (patching) {
    p.bar(pb.x + 0.006, pb.y + 0.006, pb.w - 0.012, pb.h - 0.012,
          1 - S.act.t / S.act.total, { tone: 'lamp', track: 'line', outline: null });
    p.text(pb.x + pb.w / 2, pb.y + 0.018, 'PATCHING ' + S.act.t.toFixed(1) + ' S',
           { size: 0.0098, tone: 'ink', align: 'center', upper: true, tracking: 0.10 });
  } else {
    p.text(pb.x + pb.w / 2, pb.y + 0.018, S.patches > 0 ? 'PATCH A PLATE' : 'NO PATCHES',
           { size: 0.0098, tone: S.patches > 0 ? (canPatch ? 'lamp' : 'ink3') : 'warn',
             align: 'center', upper: true, tracking: 0.10 });
  }
  p.text(0.330, 0.604, `PATCHES ${S.patches} / ${PATCHES}`,
         { size: 0.0098, tone: 'ink2', upper: true, tracking: 0.10 });
  p.text(0.330, 0.572, `BERTH ${PLATE_PRICE} CR/PLATE`,
         { size: 0.0092, tone: 'ink3', upper: true, tracking: 0.10 });

  /* ── TRANSIT INTENSITY ────────────────────────────────────────────────────
   * The two figures under the bar are the spawn table, read live. The source
   * printed `0.95 - 0.59*i` and `0.12 + 0.45*i` as literals; both are now the
   * same lerp core/sim/field.js will use, so a tuning change cannot leave this
   * readout lying. */
  const it = intensity(S.t);
  p.frame(0.050, 0.360, 0.540, 0.170, { label: view.caps ? 'TRANSIT INTENSITY' : null, tone: 'line2' });
  p.bar(0.075, 0.388, 0.490, 0.042, it, { tone: 'phos', track: 'line', outline: 'line2' });
  p.text(0.075, 0.452, Math.round(it * 100) + '%', { size: 0.016, tone: 'phos', weight: 600 });
  p.text(0.195, 0.452,
         'spawn ' + lerp(SPAWN.intervalBase, SPAWN.intervalAtFull, it).toFixed(2) +
         ' s · big ' + Math.round(lerp(SPAWN.bigChanceBase, SPAWN.bigChanceAtFull, it) * 100) + '%',
         { size: 0.0092, tone: 'ink3' });

  /* ── THE RUN ──────────────────────────────────────────────────────────────
   * Credits and the bill sit side by side because the whole economy is the gap
   * between them; NET at the bottom is that gap stated once, so nobody has to
   * do the subtraction while a rock is inbound. */
  const bill = billOf(S);
  p.frame(0.050, 0.080, 0.540, 0.250, { label: view.caps ? 'RUN' : null, tone: 'line2' });
  cap(p, view, 0.075, 0.268, 'CREDITS', 'ink3');
  p.text(0.075, 0.212, '$' + S.credits, { size: 0.022, tone: 'phos', weight: 600 });
  cap(p, view, 0.330, 0.268, 'REPAIR BILL', 'ink3');
  p.text(0.330, 0.212, '−$' + bill,
         { size: 0.022, tone: bill > 0 ? 'warn' : 'ink3', weight: 600 });

  const tri = [['CLEARED', S.cleared, 'phos'], ['DIVERTED', S.diverted, 'lamp'],
               ['PASSED', S.passed, 'ink3']];
  tri.forEach(([k, v, tone], i) => {
    const x = 0.075 + i * 0.175;
    cap(p, view, x, 0.158, k, 'ink3');
    p.text(x, 0.110, String(v), { size: 0.015, tone, weight: 600 });
  });

  cap(p, view, 0.050, 0.040, `NET  $${net(S)}  AFTER THE YARD`, 'ink3');
}

/* render/panels/draw-c.js — PANEL C, the console.
 *
 * LAYER: render. Reads core/, draws through gui-wireframe. No THREE.
 *
 * Two blocks, one per PD, and EVERY control in the build lives here: a large
 * ARC knob, a small PRIORITY knob, and a clip exchange latch. The screen next
 * door shows what is happening; this is where you do things. That split is the
 * design — nothing on BV is grabbable.
 *
 * SIM STATE READ (assumptions; core/sim/state.js did not exist when this was
 * written, fields taken from the source prototype's `G`):
 *   S.pds[]  { name, a, pri, cool, rounds, spares, flash }
 *              a     arc centreline, radians from straight up, +ve to starboard
 *              pri   priority offset from `a`, clamped |pri| <= HW
 *              cool  seconds remaining on the shot cycle, counts DOWN to 0
 *              flash >0 while the muzzle is lit
 *   S.act    null, or { kind:'clip'|'patch', k:number, t, total }
 */

import { CYCLE, CLIP, HW, A_INNER, A_OUTER, PD_COUNT } from '../../core/tuning.js';
import { clamp01 } from '../../core/math.js';
import { cap, signedDeg, hoverIs, draggingIs } from './host.js';

/* ════════════════════════════════════════════════════════════════════════════
   GEOMETRY SHARED WITH THE HIT-TEST LAYER — exported, never hand-copied.

   input/regions.js DERIVES its regions from these three tables. The raycast
   layer converts a panel hit's UV to (uv.x*w, uv.y*h) — PANEL METRES, y up,
   origin bottom-left, which is already the kit's coordinate contract — so a
   region and the drawing call that paints it are literally the same numbers
   with no flip anywhere.

   The region ids the input layer is expected to mint from these, because the
   host's C signature and the hover predicates below already spell them:
     'ARC<i>'   the arc knob for PD i        (KNOB entries with kind 'arc')
     'PRI<i>'   the priority knob for PD i   (KNOB entries with kind 'pri')
     'EXCH<i>'  the exchange latch for PD i  (EXCH(i))
   ═══════════════════════════════════════════════════════════════════════════ */

/** Bottom edge of PD i's block, panel metres. 0.345 is the block pitch. */
export const BLOCK_Y = (i) => 0.455 - i * 0.345;

/** Every knob on the panel, in draw order. `r` is the knob body radius; the
 *  tick ring runs out to r*1.16 and a hit region should use the body, not the
 *  ring — grabbing a tick and having the knob jump is worse than a small target. */
export const KNOB = [];
for (let i = 0; i < PD_COUNT; i++) {
  const y0 = BLOCK_Y(i);
  KNOB.push({ pd: i, kind: 'arc', id: 'ARC' + i, cx: 0.135, cy: y0 + 0.132, r: 0.056 });
  KNOB.push({ pd: i, kind: 'pri', id: 'PRI' + i, cx: 0.265, cy: y0 + 0.132, r: 0.033 });
}

/** The exchange latch for PD i. Bottom-left corner plus size, panel metres. */
export const EXCH = (i) => ({ x: 0.330, y: BLOCK_Y(i) + 0.036, w: 0.205, h: 0.052 });

/** How many pips the shot cycle is drawn as. NOT a tuning value — it is this
 *  readout's resolution, and it is exported because host.js's change signature
 *  for C quantises `cool` to exactly this many steps. Written in one place or
 *  the panel uploads at a rate that does not match what it draws. */
export const CYCLE_PIPS = 8;

/* ── Knob travel ─────────────────────────────────────────────────────────────
 * 240 degrees of sweep with the gap at the BOTTOM, which is where a real
 * panel-mount pot puts its dead zone and where the index mark is hardest to
 * read anyway. Math convention (CCW, 0 = +x); A0 > A1 so the sweep is clockwise,
 * the way a dial reads. */
const KNOB_A0 = Math.PI * 1.20, KNOB_A1 = -Math.PI * 0.20;
export const KNOB_SWEEP = { a0: KNOB_A0, a1: KNOB_A1 };

/* ── The knobs are MIRRORED, not copied ──────────────────────────────────────
 * PD-1 lives on negative angles and PD-2 on positive ones, so driving both from
 * the raw angle gave the two consoles OPPOSITE senses: up swung PD-1 inward and
 * PD-2 outward, and the index marks read backwards from each other. Both knobs
 * are therefore driven by a SPREAD in 0..1 — 0 is the inner stop, 1 the outer —
 * and the sign is applied on the way out. Turning both up spreads the battery;
 * turning both down brings it forward. Same for priority, where +1 is always
 * "toward the outside of MY OWN arc".
 *
 * DUPLICATION FLAGGED: these four were `SIDE`/`spreadOf`/`priOf`/`setPri` in the
 * source, sitting with the gun code, not the panel code. They belong in
 * core/sim/guns.js, which did not exist when this was written. When it does,
 * import them and delete this block — the setters are NOT reproduced here, so
 * there is nothing here for the input layer to bind to by accident. */
export const SIDE = (i) => (i === 0 ? -1 : 1);
export const spreadOf = (S, i) => (Math.abs(S.pds[i].a) - A_INNER) / (A_OUTER - A_INNER);
export const priOf = (S, i) => (SIDE(i) * S.pds[i].pri) / HW;   // -1..+1, + is outward

/* ── A knob, drawn with PUBLIC kit calls only ────────────────────────────────
 * The source's drawKnob reached under the kit's API for `p._circle` and `p._t`.
 * It does not here. The kit has no public circle with a controllable line
 * width, so:
 *   · a FILLED disc is frame(x,y,d,d,{radius:r}) — a rounded rect whose corner
 *     radius equals half its side IS a circle, and frame is public;
 *   · a STROKED ring at a chosen width is emitted as rule() segments, because
 *     frame's stroke is fixed at the kit's hairline.
 * Kit gap noted in the handover: a public `circle()` taking `lw` would delete
 * `ring()` below. 48 segments at these radii puts each chord under 0.5 device
 * px of sagitta, which is under the kit's own snapping tolerance. */
const RING_SEGS = 48;

function disc(p, cx, cy, r, opts) {
  p.frame(cx - r, cy - r, r * 2, r * 2, { radius: r, ...opts });
}
function ring(p, cx, cy, r, { tone = 'line2', width } = {}) {
  let px = cx + r, py = cy;                     // start at angle 0
  for (let i = 1; i <= RING_SEGS; i++) {
    const a = (i / RING_SEGS) * Math.PI * 2;
    const nx = cx + Math.cos(a) * r, ny = cy + Math.sin(a) * r;
    p.rule(px, py, nx, ny, { tone, width });
    px = nx; py = ny;
  }
}

/** A knob: round body, tick ring, and an index mark that IS the reading. */
function drawKnob(p, k, frac, hot, held) {
  const { cx, cy, r } = k;
  const live = hot || held;

  disc(p, cx, cy, r, { tone: 'ground', fill: 'ground' });
  ring(p, cx, cy, r, { tone: live ? 'lamp' : 'line2', width: held ? 0.0026 : 0.0016 });
  ring(p, cx, cy, r * 0.62, { tone: 'line', width: 0.0010 });

  /* travel ticks around the live range; the two end ticks read darker so the
   * stops are findable without turning the knob into them. */
  for (let q = 0; q <= 8; q++) {
    const a = KNOB_A0 + (KNOB_A1 - KNOB_A0) * (q / 8);
    const rr0 = r * 1.02, rr1 = r * 1.16;
    p.rule(cx + Math.cos(a) * rr0, cy + Math.sin(a) * rr0,
           cx + Math.cos(a) * rr1, cy + Math.sin(a) * rr1,
           { tone: q === 0 || q === 8 ? 'ink3' : 'line2', width: 0.0012 });
  }

  const a = KNOB_A0 + (KNOB_A1 - KNOB_A0) * clamp01(frac);
  p.rule(cx + Math.cos(a) * r * 0.18, cy + Math.sin(a) * r * 0.18,
         cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92,
         { tone: live ? 'lamp' : 'ink', width: held ? 0.0034 : 0.0026 });

  /* centre boss. Hairline stroke is fine here — at r*0.14 the fill carries it. */
  disc(p, cx, cy, r * 0.14, { tone: 'ink3', fill: live ? 'lamp' : 'ink3' });
}

export function drawC(p, S, view) {
  const w = p.w, h = p.h;
  p.clear({ fill: 'ground' });
  cap(p, view, 0.03, h - 0.030, 'C · PD BATTERY', 'lamp');

  /* ONE PAIR OF HANDS: any manual action locks every control on this console,
   * including the other PD's. That is the whole cost model of servicing — it is
   * not a per-gun lockout. */
  const free = !S.act;

  S.pds.forEach((pd, i) => {
    const y0 = BLOCK_Y(i);
    const reloading = !!S.act && S.act.kind === 'clip' && S.act.k === i;
    const dry = pd.rounds <= 0;

    /* no frame `label` — the name is drawn below at reading size, and the kit's
     * label would put a second, smaller copy of it in the corner. */
    p.frame(0.030, y0, w - 0.060, 0.320, { tone: reloading ? 'lamp' : 'line2' });

    /* LEFT COLUMN: name, angle, then the two knobs under them. The angle used
     * to share a row with the cycle pips and the two collided. */
    p.text(0.052, y0 + 0.282, pd.name,
           { size: 0.0160, tone: pd.flash > 0 ? 'phos' : 'ink', weight: 600 });
    p.text(0.052, y0 + 0.238, signedDeg(pd.a),
           { size: 0.0160, tone: 'phos', weight: 600 });

    const kArc = KNOB[i * 2], kPri = KNOB[i * 2 + 1];
    drawKnob(p, kArc, spreadOf(S, i),
             free && hoverIs(view, 'C', kArc.id), draggingIs(view, 'C', kArc.id));
    drawKnob(p, kPri, (priOf(S, i) + 1) / 2,
             free && hoverIs(view, 'C', kPri.id), draggingIs(view, 'C', kPri.id));
    cap(p, view, kArc.cx, y0 + 0.040, 'ARC', 'ink3', 'center');
    cap(p, view, kPri.cx, y0 + 0.040, 'PRIORITY', 'ink3', 'center');
    p.text(kPri.cx, y0 + 0.012, signedDeg(pd.pri),
           { size: 0.0098, tone: 'ink3', align: 'center' });

    /* RIGHT COLUMN: cycle, clip, exchange — stacked clear of the left column */
    cap(p, view, 0.330, y0 + 0.282, 'CYCLE', 'ink3');
    /* pips, not a continuous bar: the cycle is the one readout you check with
     * peripheral vision, and a count reads faster than a length. */
    const lit = dry ? 0 : Math.round((1 - pd.cool / CYCLE) * CYCLE_PIPS);
    for (let q = 0; q < CYCLE_PIPS; q++)
      p.bar(0.330 + q * 0.0262, y0 + 0.236, 0.0195, 0.0180, q < lit ? 1 : 0,
            { tone: q < lit ? 'phos' : 'line', track: 'line', outline: null });

    cap(p, view, 0.330, y0 + 0.196, 'CLIP', 'ink3');
    p.bar(0.330, y0 + 0.150, 0.205, 0.0220, pd.rounds / CLIP,
          { tone: dry ? 'warn' : (pd.rounds < CLIP * 0.25 ? 'lamp' : 'phos'),
            track: 'line', outline: 'line2' });
    p.text(0.330, y0 + 0.116,
           (dry ? 'EMPTY' : pd.rounds + '/' + CLIP) + '  ·  SPARE ' + pd.spares,
           { size: 0.0092, tone: dry ? 'warn' : 'ink2', upper: true, tracking: 0.10 });

    /* the exchange latch — a real control, and the only way ammunition moves */
    const e = EXCH(i);
    const canExch = free && pd.spares > 0 && pd.rounds < CLIP;
    const hotE = hoverIs(view, 'C', 'EXCH' + i) && canExch;
    p.frame(e.x, e.y, e.w, e.h, {
      tone: reloading ? 'lamp' : (hotE ? 'lamp' : (canExch ? 'line2' : 'line')),
      fill: hotE ? 'surface' : null,
    });
    if (reloading) {
      p.bar(e.x + 0.006, e.y + 0.006, e.w - 0.012, e.h - 0.012,
            1 - S.act.t / S.act.total, { tone: 'lamp', track: 'line', outline: null });
      p.text(e.x + e.w / 2, e.y + 0.018, 'EXCHANGING ' + S.act.t.toFixed(1) + ' S',
             { size: 0.0098, tone: 'ink', align: 'center', upper: true, tracking: 0.10 });
    } else {
      p.text(e.x + e.w / 2, e.y + 0.018, pd.spares > 0 ? 'EXCHANGE CLIP' : 'NO SPARES',
             { size: 0.0098, tone: pd.spares > 0 ? (canExch ? 'lamp' : 'ink3') : 'warn',
               align: 'center', upper: true, tracking: 0.10 });
    }
  });

  /* The only two lines of instruction anywhere in the room, and they are
   * silkscreen on the console rather than tutorial text on the screen. */
  cap(p, view, 0.030, 0.062, 'ARC SETS WHERE IT CAN SHOOT', 'ink3');
  cap(p, view, 0.030, 0.030, 'PRIORITY SETS WHERE INSIDE THAT IT LOOKS FIRST', 'ink3');
}

/* NOTE FOR THE INPUT LAYER: the knob -> state direction (the source's
 * `setSpread` / `setPri`) is deliberately NOT written here. It writes
 * simulation state and belongs in core/sim/guns.js; putting it in a draw file
 * would give the console a second, drifting copy of the arc limits. This file
 * exports only the geometry and the state -> knob readings. */

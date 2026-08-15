/* render/panels/draw-c.js — PANEL C, the console.
 *
 * LAYER: render. Reads core/, draws through gui-wireframe. No THREE (one
 * documented escape to the raw Canvas2D context; see THE CLIP, below).
 *
 * Two blocks, one per PD, and EVERY control in the build lives here: the ARC
 * FIELD, a small PRIORITY knob, and two three-position FEED switches. The screen
 * next door shows what is happening; this is where you do things. That split is
 * the design — nothing on BV is grabbable.
 *
 * SIM STATE READ:
 *   S.pds[]  { name, a, pri, cool, mag, feed, flash }
 *              a     arc centreline, radians from straight up, +ve to starboard
 *              pri   priority offset from `a`, clamped |pri| <= HW. STORED IN
 *                    SHIP SIGN; the readout converts (see _R.4 below).
 *              cool  seconds remaining on the shot cycle, counts DOWN to 0
 *              mag   the INTERNAL MAGAZINE, 0..CLIP. Drain-only, refilled by the
 *                    exchange. NOT the same object as a CLIP in the rack.
 *              feed  { tube, mag } each 'off'|'low'|'high' — the per-gun feed
 *                    policy (_R.2), and the FEED switches below are its control.
 *              flash >0 while the muzzle is lit
 *   S.act    null, or { kind:'clip'|'patch', k:number, clip, t, total }
 *   S.trickle { on, legs[] } — the OTHER pool. `legs[i].resident` is gun i's
 *              tube ammunition, and this panel is the only place the player can
 *              watch it against the magazine.
 *   S.rack    the SHARED clip rack. Read through core/sim/servicing.js queries
 *              rather than by hand, because "how many clips are left" is one
 *              number for the whole ship now — so it is drawn ONCE, in the panel
 *              header, and not once per gun. The old per-block copy was flagged
 *              in this header as "honest but not a design"; this is the fix.
 *
 * ══ _R.1 — THE EXCHANGE LATCH IS GONE, AND THAT ORPHANS THINGS ══════════════
 * The 'EXCHANGE CLIP' latch and its `EXCH(i)` rectangle are deleted. Panda asked
 * for the control to go, not the mechanism, so core/sim/servicing.js `startClip`
 * and `canExchange` are UNTOUCHED and still exported. What is orphaned is the
 * only CALLER: input/regions.js was the one producer of `S.act.kind === 'clip'`,
 * which is what app/mech-driver.js drives BOTH `breechPhases` and
 * `carouselPhases` from. With no caller, the ceiling breech and the carousel drum
 * sit at their rest poses for the whole run, and nothing refills `pd.mag`.
 * That is a known, accepted consequence — do not "fix" it here by re-adding a
 * latch. app/boot.js exposes the servicing module on `window.__scc.sim` so the
 * path stays exercisable by hand and the removal stays reversible.
 *
 * ══ _R.3 — THE ARC CONTROL IS DRAWN IN SHIP SPACE ═══════════════════════════
 * It was a generic knob whose 240-degree drawn sweep had nothing to do with the
 * arc it set. It is now a window onto the same picture BV draws. The whole
 * console-space <-> ship-space correspondence is stated at ARC_FIELD below; it is
 * derived from core/tuning.js and nothing about it is hand-fitted.
 *
 * ══ _R.4 — PRIORITY IS PRINTED LOCAL TO ITS OWN CANNON ══════════════════════
 * The MODEL was already mirrored: core/sim/guns.js `priOf`/`setPri` apply
 * `SIDE(i)`, so +1 has always meant "toward the outside of MY OWN arc" on both
 * guns. Only the READOUT was wrong — it printed `pd.pri` raw, which is a SHIP
 * bearing offset (+ve to starboard), so the two consoles showed opposite signs
 * for the same physical intent. The model is untouched; the readout now prints
 * `SIDE(i) * pd.pri` and says `+ OUTBOARD` underneath so the sign cannot be
 * misread. See guns.js:35-51 for why driving the model off raw angle is a trap.
 */

import {
  CYCLE, CLIP, HW, A_INNER, A_OUTER, PD_COUNT, TRICKLE_CAPACITY,
  VW, VH, SHIP, REACH,
} from '../../core/tuning.js';
import { clamp01 } from '../../core/math.js';
import { SIDE, spreadOf, priOf } from '../../core/sim/guns.js';
import {
  sourceFor, clipsLeft, anyClipEmpty,
  FEED_MODES, FEED_SOURCES, feedModeOf,
} from '../../core/sim/servicing.js';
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
     'ARC<i>'                the arc field for PD i        (ARC_FIELD(i))
     'PRI<i>'                the priority knob for PD i    (KNOB entries)
     'FEED<i>:<src>:<mode>'  one feed-switch cell          (FEED_CELLS)
   ~~'EXCH<i>' the exchange latch for PD i (EXCH(i))~~ — deleted with the latch
   (_R.1). Nothing mints it any more and nothing should.
   ═══════════════════════════════════════════════════════════════════════════ */

/** Bottom edge of PD i's block, panel metres. 0.345 is the block pitch. */
export const BLOCK_Y = (i) => 0.455 - i * 0.345;

/* ── _R.3 — THE ARC FIELD: A WINDOW ONTO SHIP SPACE ──────────────────────────
 * "Match the main screen" does not by itself say what matches what, so the
 * correspondence is DEFINED here and everything below derives from it.
 *
 *   THE CROP     the field shows the WHOLE play space: 0..VW across, 0..VH down,
 *                the same rectangle render/panels/draw-bv.js fills. So the box is
 *                9:16 portrait by construction (VW/VH = 0.45/0.80), the pod sits
 *                at the same fraction of it that it does on the big screen
 *                (SHIP.y/VH = 0.719 — the bottom third), and the pod never moves
 *                because tuning.SHIP is a constant.
 *
 *   THE SCALE    ONE uniform scale, s = w/VW = h/VH panel metres per design unit.
 *                Not two — an anisotropic map would turn a 30-degree wedge into
 *                something that is 30 degrees at only two bearings, and the arc
 *                would stop being readable as an angle at all.
 *
 *   THE AXES     ship space is y-DOWN (draw-bv.js's transform; screen y grows
 *                downward), the drawing kit is y-UP. So x maps straight through
 *                and y FLIPS, exactly once, in shipPt() below. That single flip
 *                is the only sign difference between this file and draw-bv.js,
 *                and it is why a bearing `a` points along (sin a, +cos a) here
 *                where draw-bv writes (sin a, -cos a) for the same direction.
 *
 *   THE ANGLES   bearings are radians from straight UP, +ve to starboard —
 *                core/sim/guns.js's convention, used unconverted.
 *
 *   WHAT IS CROPPED  the wedge runs past the side of the field at wide spreads.
 *                THE MAIN SCREEN CROPS IT TOO (at A_OUTER + HW = 110 deg the
 *                wedge edge is 0.376 du off the pod against a half-field of
 *                0.225), so cropping is the faithful behaviour, not a defect.
 *
 * The BOX SIZE is the one free number: 0.118 m wide is what the left column can
 * give it. Its height is DERIVED, never typed, or the aspect drifts. */
export const ARC_W = 0.118;
export const ARC_H = ARC_W * (VH / VW);
export const ARC_FIELD = (i) => ({ x: 0.052, y: BLOCK_Y(i) + 0.058, w: ARC_W, h: ARC_H });

/** Design units (y DOWN, origin top-left of the play field) -> panel metres
 *  (y UP, origin bottom-left of the panel). THE correspondence, in two lines. */
export const shipPt = (f, x, y) => [f.x + (x / VW) * f.w, f.y + (1 - y / VH) * f.h];

/** A point at bearing `a` and radius `r` (design units) from the pod. */
const bearingPt = (f, r, a) =>
  shipPt(f, SHIP.x + Math.sin(a) * r, SHIP.y - Math.cos(a) * r);

/** Every knob on the panel, in draw order. `r` is the knob body radius; the
 *  tick ring runs out to r*1.16 and a hit region should use the body, not the
 *  ring — grabbing a tick and having the knob jump is worse than a small target.
 *
 *  ONLY THE PRIORITY KNOBS ARE KNOBS NOW. The arc control was `kind:'arc'` in
 *  this same array and is ARC_FIELD above instead — a rectangle, not a disc, so
 *  it cannot share the {cx,cy,r} shape input/regions.js derives from. `kind` is
 *  kept because the input layer branches on it and a single-valued discriminator
 *  is still cheaper than the day a third knob arrives without one. */
export const KNOB = [];
for (let i = 0; i < PD_COUNT; i++) {
  KNOB.push({ pd: i, kind: 'pri', id: 'PRI' + i, cx: 0.245, cy: BLOCK_Y(i) + 0.185, r: 0.042 });
}

/* ── _R.2 — THE FEED SWITCHES ────────────────────────────────────────────────
 * One switch per gun per source, three positions each: OFF / LOW / HIGH. Panda
 * asked for "checkboxs to {enable, disable, low pri, hi pri}" — four words for
 * three states, because "enable" is not a fourth position, it is what LOW and
 * HIGH have in common. So: three cells, each DIRECTLY settable rather than a
 * click-to-advance cycle. `cycleFeedMode` exists and is not used here; a
 * three-way cycle makes reaching OFF from LOW a two-click hunt, and this is a
 * control the player touches while a rock is falling.
 *
 * The cell is the hit target AND the drawn key, so both come off FEED_CELLS.
 * MODES and SOURCES are imported from core/sim/servicing.js rather than spelled
 * here: that file's FEED_SOURCES array literal IS the tie-break order, and a
 * second copy of it on the drawing side is exactly the drift this panel's
 * geometry-export convention exists to prevent. */
const FEED_ROW_Y = { tube: 0.152, mag: 0.056 };
export const FEED_ROW = (i, src) =>
  ({ x: 0.330, y: BLOCK_Y(i) + FEED_ROW_Y[src], w: 0.205, h: 0.030 });

export const FEED_CELLS = [];
for (let i = 0; i < PD_COUNT; i++) {
  for (const src of FEED_SOURCES) {
    const r = FEED_ROW(i, src);
    const cw = r.w / FEED_MODES.length;
    FEED_MODES.forEach((mode, m) => {
      FEED_CELLS.push({
        pd: i, src, mode,
        id: 'FEED' + i + ':' + src + ':' + mode,
        x: r.x + m * cw, y: r.y, w: cw, h: r.h,
      });
    });
  }
}

/** How many pips the shot cycle is drawn as. NOT a tuning value — it is this
 *  readout's resolution, and it is exported because host.js's change signature
 *  for C quantises `cool` to exactly this many steps. Written in one place or
 *  the panel uploads at a rate that does not match what it draws. */
export const CYCLE_PIPS = 8;

/* ── Knob travel ─────────────────────────────────────────────────────────────
 * 240 degrees of sweep with the gap at the BOTTOM, which is where a real
 * panel-mount pot puts its dead zone and where the index mark is hardest to
 * read anyway. Math convention (CCW, 0 = +x); A0 > A1 so the sweep is clockwise,
 * the way a dial reads.
 *
 * THIS IS THE PRIORITY KNOB'S TRAVEL AND NOTHING ELSE'S NOW. It used to serve
 * the arc knob too, where the mismatch was the whole of _R.3's complaint: 240
 * drawn degrees standing in for 55 degrees of real arc travel, with no
 * relationship between the two. The priority knob keeps it, because priority is
 * genuinely a scalar in -1..+1 and a pot is the right object for a scalar. */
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
 * ~~DUPLICATION FLAGGED: these four were `SIDE`/`spreadOf`/`priOf`/`setPri` in
 * the source, sitting with the gun code, not the panel code. They belong in
 * core/sim/guns.js, which did not exist when this was written. When it does,
 * import them and delete this block.~~ DONE — guns.js exists and owns them, and
 * they are imported at the top of this file rather than re-declared. That matters
 * for _R.4 specifically: the panel's idea of which way is outboard and the
 * simulation's are now the same function, so the readout cannot drift from the
 * model the way it just had.
 *
 * They are RE-EXPORTED because they were exported from here before and something
 * may be binding to them; the setters are still NOT reproduced, so there is
 * nothing here for the input layer to bind to by accident. */
export { SIDE, spreadOf, priOf };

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

/* ── THE CLIP, and the one place this file leaves the kit ────────────────────
 * The wedge runs off the side of the arc field at wide spreads (see ARC_FIELD),
 * and gui-wireframe has NO PUBLIC CLIP — every primitive save()s and restore()s
 * around itself, so a clip set outside them survives, but the region has to be
 * set on the raw context. render/panels/draw-bv.js already escapes to `p.ctx`
 * for its whole body and documents why; this is the same escape, two lines wide.
 *
 * The metre -> device-px conversion below MIRRORS the kit's private `_px`/`_py`
 * (x * ppm, (h - y) * ppm). That duplication is the cost of the missing clip and
 * it is flagged as a kit gap alongside the missing public `circle(lw)` above: a
 * public `p.clipRect(x, y, w, h)` would delete both lines and this paragraph. */
function clipTo(p, f) {
  const c = p.ctx;
  c.save();
  c.beginPath();
  c.rect(f.x * p.ppm, (p.h - (f.y + f.h)) * p.ppm, f.w * p.ppm, f.h * p.ppm);
  c.clip();
}
const unclip = (p) => p.ctx.restore();

/* An arc of constant radius, emitted as kit rule() segments because the kit has
 * no public curve either. 18 segments across a 60-degree wedge mouth is under a
 * quarter of a device pixel of sagitta at this radius. */
const ARC_SEGS = 18;
function shipArc(p, f, r, a0, a1, opts, segs = ARC_SEGS) {
  let [px, py] = bearingPt(f, r, a0);
  for (let q = 1; q <= segs; q++) {
    const [nx, ny] = bearingPt(f, r, a0 + (a1 - a0) * (q / segs));
    p.rule(px, py, nx, ny, opts);
    px = nx; py = ny;
  }
}

/** A ray from the pod out to radius `r` at bearing `a`. */
function shipRay(p, f, r0, r1, a, opts) {
  const [x0, y0] = bearingPt(f, r0, a);
  const [x1, y1] = bearingPt(f, r1, a);
  p.rule(x0, y0, x1, y1, opts);
}

/* ── _R.3 — THE ARC FIELD, DRAWN ─────────────────────────────────────────────
 * Everything in here is in DESIGN UNITS and goes through shipPt/bearingPt, so
 * there is no second coordinate convention to keep straight and no number in
 * this function that would have to change if the box moved or resized.
 *
 * What is drawn, outermost first:
 *   THE ENVELOPE   the total sky this gun can ever cover — from SIDE*(A_INNER-HW)
 *                  to SIDE*(A_OUTER+HW). It is the pair of hard stops made
 *                  visible, and it replaces the knob's two darker end ticks.
 *                  At HW 30 / INNER 25 / OUTER 80 that runs -5 to 110 degrees:
 *                  the -5 is the OVERLAP, the frontal sliver both guns reach.
 *   THE OTHER GUN  its live wedge, outline only, at the dimmest tone in the
 *                  palette. The arc control's whole job is deciding how far
 *                  apart the two arcs sit, and that question cannot be asked of
 *                  a picture with one arc in it.
 *   THIS WEDGE     a - HW to a + HW at REACH: two edges, the rim arc, and a
 *                  hatched mouth so it reads as a solid sector rather than as
 *                  three unrelated strokes. Phosphor, matching BV.
 *   THE CARET      the priority point at a + pri, same shape BV draws, so the
 *                  PRIORITY knob has a spatial readout too.
 *   THE POD        three strokes, pointing up, at SHIP. It never moves.
 */
function drawArcField(p, S, i, f, hot, held) {
  const pd = S.pds[i];
  const s = SIDE(i);
  const live = hot || held;

  p.frame(f.x, f.y, f.w, f.h, { tone: live ? 'lamp' : 'line2' });

  clipTo(p, f);

  /* the envelope, and its two stops drawn as radial ticks at the rim */
  const e0 = s * (A_INNER - HW), e1 = s * (A_OUTER + HW);
  shipArc(p, f, REACH, e0, e1, { tone: 'line', width: 0.0010 }, 30);
  for (const a of [e0, e1]) {
    shipRay(p, f, REACH * 0.90, REACH * 1.06, a, { tone: 'ink3', width: 0.0012 });
  }

  /* the other gun, outline only. THREE TONES, AND THE ORDER IS THE HIERARCHY:
   * phos for this wedge, `line2` for the other gun's, `line` for the envelope.
   * At `line` (#2a3331 against a #181e1c ground) the other gun was invisible at
   * the seated lamp level, which defeats the reason it is drawn — measured on
   * the panel, not guessed. */
  for (let k = 0; k < S.pds.length; k++) {
    if (k === i) continue;
    const o = S.pds[k].a;
    shipArc(p, f, REACH, o - HW, o + HW, { tone: 'line2', width: 0.0010 });
    shipRay(p, f, 0, REACH, o - HW, { tone: 'line2', width: 0.0010 });
    shipRay(p, f, 0, REACH, o + HW, { tone: 'line2', width: 0.0010 });
  }

  /* this gun's wedge */
  const tone = live ? 'lamp' : 'phos';
  const lw = held ? 0.0022 : 0.0016;
  shipRay(p, f, 0, REACH, pd.a - HW, { tone, width: lw });
  shipRay(p, f, 0, REACH, pd.a + HW, { tone, width: lw });
  shipArc(p, f, REACH, pd.a - HW, pd.a + HW, { tone, width: lw });
  /* the mouth hatch: the sector's presence without a fill the kit cannot give */
  shipArc(p, f, REACH * 0.88, pd.a - HW, pd.a + HW, { tone: 'line2', width: 0.0010 });
  for (let q = 0; q <= 6; q++) {
    const a = pd.a - HW + (2 * HW) * (q / 6);
    shipRay(p, f, REACH * 0.88, REACH, a, { tone: 'line2', width: 0.0010 });
  }

  /* the priority caret — the same chevron BV draws, at the same bearing */
  const aim = pd.a + pd.pri;
  shipRay(p, f, REACH * 0.58, REACH * 0.84, aim, { tone: 'phos', width: 0.0022 });
  const [tx, ty] = bearingPt(f, REACH * 0.84, aim);
  for (const w of [-0.14, 0.14]) {
    const [bx, by] = bearingPt(f, REACH * 0.62, aim + w);
    p.rule(bx, by, tx, ty, { tone: 'phos', width: 0.0018 });
  }

  /* the pod, pointing up, at the one position the game never changes */
  const nose = shipPt(f, SHIP.x, SHIP.y - 0.019);
  const stbd = shipPt(f, SHIP.x + 0.014, SHIP.y + 0.014);
  const port = shipPt(f, SHIP.x - 0.014, SHIP.y + 0.014);
  p.rule(nose[0], nose[1], stbd[0], stbd[1], { tone: 'ink', width: 0.0018 });
  p.rule(stbd[0], stbd[1], port[0], port[1], { tone: 'ink', width: 0.0018 });
  p.rule(port[0], port[1], nose[0], nose[1], { tone: 'ink', width: 0.0018 });

  unclip(p);
}

/* ── _R.2 — A THREE-POSITION FEED SWITCH ─────────────────────────────────────
 * Three cells in a row, one per mode, and the SELECTED cell is REVERSE VIDEO —
 * a solid amber block with the label knocked out of it. That is the choice the
 * dim room forces: outline-only states differ by a hairline, and a hairline at
 * 0.62 lamp level from the seated eye is a coin flip. A filled block is the one
 * thing on this panel readable with peripheral vision, and amber is right
 * because a switch position is a HUMAN thing (red stays reserved for faults).
 *
 * `enabled` is the hands-lock: while any manual action runs, every control on
 * this console is out of reach and the switch is drawn inert. It still shows its
 * position — a control you cannot touch is not a control whose setting you are
 * allowed to forget. */
function drawFeedSwitch(p, view, S, i, src, enabled) {
  const cur = feedModeOf(S, i, src);
  for (const c of FEED_CELLS) {
    if (c.pd !== i || c.src !== src) continue;
    const on = c.mode === cur;
    const hot = enabled && hoverIs(view, 'C', c.id);
    p.frame(c.x, c.y, c.w, c.h, {
      tone: on ? (enabled ? 'lamp' : 'ink3') : (hot ? 'lamp' : 'line2'),
      fill: on ? (enabled ? 'lamp' : 'ink3') : (hot ? 'surface' : null),
    });
    p.text(c.x + c.w / 2, c.y + 0.0105, c.mode, {
      size: 0.0092, align: 'center', upper: true, tracking: 0.10,
      weight: on ? 600 : 400,
      maxW: c.w - 0.008,
      tone: on ? 'ground' : (hot ? 'ink' : 'ink3'),
    });
  }
}

export function drawC(p, S, view) {
  const w = p.w, h = p.h;
  p.clear({ fill: 'ground' });
  cap(p, view, 0.03, h - 0.030, 'C · PD BATTERY', 'lamp');

  /* ── THE RACK, DRAWN ONCE, IN THE PANEL HEADER (_R.5, _R.6) ────────────────
   * It used to be printed inside each gun's block, which meant the same number
   * twice — this file's own header called that "honest but not a design". There
   * is ONE rack and both routes draw from it, so it belongs to the ship and it
   * sits with the panel title.
   *
   * _R.6, MONITOR HALF: the panel says only THAT a clip has gone empty. It does
   * NOT say which. core/sim/servicing.js exports `emptyStations` and it is
   * deliberately not called here — the popped tab on the clip in the carousel is
   * what tells you the station, and putting the number here would delete the
   * reason to look at the room. `anyClipEmpty` is a bare boolean for exactly
   * this. AMBER, not red: a spent clip is a thing to attend to, not a fault.
   *
   * ⚠ NOT RIGHT-ALIGNED TO THE PANEL EDGE, AND THAT IS A SIGHTLINE FINDING, NOT
   * A TASTE ONE. It was, and from the seated eye the OUTBOARD-TOP corner of this
   * panel is behind room geometry — 'RACK 9/12' was completely hidden and
   * 'SPENT CLIP IN RACK' was cut mid-word. The right column's own readouts at
   * x 0.535 are clear because they sit lower; it is the top corner that is
   * blocked. So the rack readout hangs off x 0.330, the right column's left
   * edge, which is inside the clear zone. Anything added to this header band
   * should stay left of ~0.55 for the same reason. */
  const left = clipsLeft(S);
  p.text(0.330, h - 0.032, 'RACK ' + left + '/' + S.rack.clips.length,
         { size: 0.0110, upper: true, tracking: 0.10,
           tone: left > 0 ? 'phos' : 'warn', weight: 600 });
  if (anyClipEmpty(S)) {
    /* 'SPENT CLIP', not 'SPENT CLIP IN RACK' — the longer string ran into the
     * outboard occluder too. It sits directly under 'RACK n/12', so the shorter
     * one loses nothing. And it still says only THAT one is spent (_R.6). */
    cap(p, view, 0.330, h - 0.056, 'SPENT CLIP', 'lamp');
  }

  /* ONE PAIR OF HANDS: any manual action locks every control on this console,
   * including the other PD's. That is the whole cost model of servicing — it is
   * not a per-gun lockout. */
  const free = !S.act;

  S.pds.forEach((pd, i) => {
    const y0 = BLOCK_Y(i);
    const reloading = !!S.act && S.act.kind === 'clip' && S.act.k === i;
    const f = ARC_FIELD(i);

    /* THE TWO POOLS. EVERY GUN HAS A LEG NOW (_R.8), so `fed` is no longer
     * "is the chute pointed at me" — that question is gone with the single
     * chute. It is the master switch plus this gun's own TUBE policy: a gun
     * whose TUBE source is 'off' will never eat from its leg, so the leg is not
     * feeding it whatever is standing in there.
     *
     * `eating` and `dry` both come from the policy resolver rather than being
     * recomputed here — the panel must show the source the gun will ACTUALLY
     * use, and a second copy of the priority rules on the drawing side is the
     * exact drift check-contracts.mjs was written for. */
    const src = sourceFor(S, i);
    const fed = !!S.trickle && S.trickle.on && pd.feed.tube !== 'off';
    const tube = S.trickle ? S.trickle.legs[i].resident : 0;
    const eating = src === 'tube';
    const dry = src === null;

    /* no frame `label` — the name is drawn below at reading size, and the kit's
     * label would put a second, smaller copy of it in the corner. */
    p.frame(0.030, y0, w - 0.060, 0.320, { tone: reloading ? 'lamp' : 'line2' });

    /* ── LEFT COLUMN: the arc field, then the priority knob beside it ────────
     * The gun's name sits across the top of the block; the ARC FIELD takes the
     * outboard half of the column and the PRIORITY knob the inboard half, which
     * puts the knob next to the caret it moves. */
    p.text(0.052, y0 + 0.290, pd.name,
           { size: 0.0160, tone: pd.flash > 0 ? 'phos' : 'ink', weight: 600 });

    drawArcField(p, S, i, f,
                 free && hoverIs(view, 'C', 'ARC' + i), draggingIs(view, 'C', 'ARC' + i));
    cap(p, view, f.x, y0 + 0.032, 'ARC', 'ink3');
    /* THE BEARING STAYS IN SHIP SIGN — it is a bearing, it is the number BV's
     * picture is drawn from, and the field beside it now shows which way that
     * sign points. Only PRIORITY is converted (_R.4); the two are labelled
     * differently for exactly that reason. */
    p.text(f.x + f.w, y0 + 0.028, signedDeg(pd.a),
           { size: 0.0130, tone: 'phos', align: 'right', weight: 600 });

    const kPri = KNOB[i];
    drawKnob(p, kPri, (priOf(S, i) + 1) / 2,
             free && hoverIs(view, 'C', kPri.id), draggingIs(view, 'C', kPri.id));
    cap(p, view, kPri.cx, y0 + 0.106, 'PRIORITY', 'ink3', 'center');
    /* ── _R.4, THE READOUT HALF ──────────────────────────────────────────────
     * LOCAL TO THIS CANNON, mirrored port against starboard: `SIDE(i) * pd.pri`.
     * The stored value is a SHIP offset (+ve to starboard), so printing it raw
     * gave the two consoles opposite signs for the same physical intent — both
     * guns aimed hard outboard read +055 on one console and −055 on the other.
     * THE MODEL WAS ALREADY RIGHT (core/sim/guns.js priOf/setPri apply SIDE);
     * this line is the whole of the fix, and the legend under it is what makes
     * the convention readable without knowing that. */
    p.text(kPri.cx, y0 + 0.074, signedDeg(SIDE(i) * pd.pri),
           { size: 0.0130, tone: 'phos', align: 'center', weight: 600 });
    cap(p, view, kPri.cx, y0 + 0.048, '+ OUTBOARD', 'ink3', 'center');

    /* ── RIGHT COLUMN: cycle, then the two pools, each with its FEED switch ──
     * TWO BARS WHERE THERE WAS ONE, and the second one is the whole point of
     * the two-pool model: TUBE is what the gun is eating, MAG is the reserve it
     * falls through to. The player must be able to watch the reserve start
     * moving, because that is the only warning that the chute has fallen behind
     * and a standing exchange is coming. Hiding it would delete the pressure.
     *
     * EACH POOL IS NOW A GROUP OF THREE ROWS — caption + count, bar, switch —
     * so the control sits under the thing it controls and there is never a
     * question which source a switch belongs to. The room for the two switches
     * came from deleting the exchange latch (_R.1) and from moving the rack
     * count into the panel header. */
    cap(p, view, 0.330, y0 + 0.286, 'CYCLE', 'ink3');
    /* The one fault line in the block, and it is the only red on the panel.
     * A gun mid-exchange is DOWN, not faulted, so that case takes the row
     * first and takes it in amber. */
    if (reloading) {
      p.text(0.535, y0 + 0.286, 'EXCHANGE ' + S.act.t.toFixed(1) + ' S',
             { size: 0.0092, align: 'right', upper: true, tracking: 0.10, tone: 'lamp' });
    } else if (dry) {
      p.text(0.535, y0 + 0.286, 'DRY',
             { size: 0.0092, align: 'right', upper: true, tracking: 0.10,
               tone: 'warn', weight: 600 });
    }
    /* pips, not a continuous bar: the cycle is the one readout you check with
     * peripheral vision, and a count reads faster than a length. */
    const lit = dry ? 0 : Math.round((1 - pd.cool / CYCLE) * CYCLE_PIPS);
    for (let q = 0; q < CYCLE_PIPS; q++)
      p.bar(0.330 + q * 0.0262, y0 + 0.248, 0.0195, 0.0200, q < lit ? 1 : 0,
            { tone: q < lit ? 'phos' : 'line', track: 'line', outline: null });

    /* WHICH SOURCE IS THIS GUN ACTUALLY EATING RIGHT NOW — the question the
     * feed policy makes askable and therefore the one the panel has to answer.
     * A solid phosphor tab in the gutter beside the source's caption row, and
     * only ever one of them, because `sourceFor` returns one answer. It is a
     * MACHINE reading (what the gun is doing), so phosphor, against the amber
     * of the switch that asked for it. */
    const feedTab = (rowY, on) => {
      if (!on) return;
      p.bar(0.3105, rowY - 0.0035, 0.0120, 0.0155, 1,
            { tone: 'phos', track: null, outline: null });
    };

    /* TUBE — the rounds standing in THIS GUN'S LEG. ~~ONE CHUTE, ONE GUN: the
     * PD the chute is not on reads NO FEED.~~ Superseded: both guns have a leg,
     * so NO FEED now means the seated route is off. OFF is different and says so
     * separately: the route is running and THIS GUN'S switch is closed. Both are
     * statements about a setting and not faults, so neither is red. */
    feedTab(y0 + 0.216, eating);
    cap(p, view, 0.330, y0 + 0.216, 'TUBE', 'ink3');
    const tubeOff = pd.feed.tube === 'off';
    p.text(0.535, y0 + 0.216,
           tubeOff ? 'OFF' : (fed ? tube + '/' + TRICKLE_CAPACITY : 'NO FEED'),
           { size: 0.0092, align: 'right', upper: true, tracking: 0.10,
             tone: !fed ? 'ink3' : (tube <= 0 ? 'warn' : (eating ? 'phos' : 'ink2')) });
    p.bar(0.330, y0 + 0.190, 0.205, 0.0200, fed ? tube / TRICKLE_CAPACITY : 0,
          { tone: !fed ? 'line' : (tube <= 0 ? 'warn'
                                 : (tube < TRICKLE_CAPACITY * 0.25 ? 'lamp' : 'phos')),
            track: 'line', outline: 'line2' });
    drawFeedSwitch(p, view, S, i, 'tube', free);

    /* MAG — the internal magazine. Drawn DIM while the tube is feeding, because
     * a held reserve is not news; it brightens the moment it starts draining. */
    feedTab(y0 + 0.120, src === 'mag');
    cap(p, view, 0.330, y0 + 0.120, 'MAG', 'ink3');
    const magOff = pd.feed.mag === 'off';
    p.text(0.535, y0 + 0.120,
           magOff ? 'OFF' : (pd.mag <= 0 ? 'EMPTY' : pd.mag + '/' + CLIP),
           { size: 0.0092, align: 'right', upper: true, tracking: 0.10,
             tone: magOff ? 'ink3'
                 : (pd.mag <= 0 ? 'warn' : (eating ? 'ink3' : 'phos')) });
    /* `ink3`, not `ink2`, for the held reserve. ink2 is #a9b4b0 — measured on
     * the panel it was the LOUDEST bar in the block, which is the exact
     * opposite of what the line above claims to do. */
    p.bar(0.330, y0 + 0.094, 0.205, 0.0200, pd.mag / CLIP,
          { tone: magOff ? 'line'
                : (pd.mag <= 0 ? 'warn'
                  : (eating ? 'ink3' : (pd.mag < CLIP * 0.25 ? 'lamp' : 'phos'))),
            track: 'line', outline: 'line2' });
    drawFeedSwitch(p, view, S, i, 'mag', free);
  });

  /* The only lines of instruction anywhere in the room, and they are silkscreen
   * on the console rather than tutorial text on the screen. The third is new
   * with the feed switches: a control whose two settings both mean "on" needs
   * one line saying what separates them.
   *
   * KEPT NO LONGER THAN LINE 2, deliberately — line 2 is about the longest
   * string that still clears the outboard occluder from the seated eye (see the
   * rack readout's note above). The first draft ended '· TUBE BREAKS A TIE' and
   * that tail was invisible from the chair, which is the worst possible place to
   * lose the half of a rule that explains the tie-break. */
  cap(p, view, 0.030, 0.078, 'ARC SETS WHERE IT CAN SHOOT', 'ink3');
  cap(p, view, 0.030, 0.052, 'PRIORITY SETS WHERE INSIDE THAT IT LOOKS FIRST', 'ink3');
  cap(p, view, 0.030, 0.026, 'FEED · HIGH IS SPENT BEFORE LOW', 'ink3');
}

/* NOTE FOR THE INPUT LAYER: the knob -> state direction (the source's
 * `setSpread` / `setPri`) is deliberately NOT written here. It writes
 * simulation state and belongs in core/sim/guns.js; putting it in a draw file
 * would give the console a second, drifting copy of the arc limits. This file
 * exports only the geometry and the state -> knob readings. */

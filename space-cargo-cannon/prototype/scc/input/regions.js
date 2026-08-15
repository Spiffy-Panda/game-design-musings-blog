/* input/regions.js — the hit-region table.
 *
 * LAYER: input. Imports core/ only. See ARCHITECTURE.md L.6 — input/ may not
 * import from render/ or audio/.
 *
 * THE DERIVATION PROBLEM, AND HOW IT IS SOLVED HERE. Every rectangle on this
 * panel already exists in a draw file: `KNOB` and `EXCH()` in
 * render/panels/draw-c.js, `PATCH_BTN` in render/panels/draw-a.js. Those are the
 * numbers the pixels are painted from and they are the numbers a hit test has to
 * agree with. The source prototype hand-copied panel A's patch rectangle into
 * its hit table (tincan-pd.html:1837 against its drawA `pb`); the two matched
 * only because nobody had touched either since they were typed. Two independent
 * sources for one rectangle is a bug with a fuse on it.
 *
 * But L.6 forbids importing render/ from here, so this file cannot reach the
 * exports directly. The resolution is INJECTION: `createRegions()` takes the
 * geometry as an argument and app/boot.js — the one module allowed to see both
 * layers — passes the draw files' own exports straight in. No coordinate is
 * retyped anywhere in this file. The only numbers written below are pointer
 * ergonomics (drag gains, detent count), which are this layer's own property and
 * exist nowhere else.
 *
 * COORDINATES are PANEL METRES: origin bottom-left, +y up. That is the drawing
 * kit's contract, and input/pointer.js converts a raycast UV to it with no flip
 * precisely so a region and the draw call that paints it are the same numbers.
 */

import { PD_COUNT, CLIP } from '../core/tuning.js';
import { clamp01 } from '../core/math.js';
import { EVENTS } from '../core/events.js';
import { spreadOf, priOf, setSpread, setPri } from '../core/sim/guns.js';
import { handsFree, startClip, startPatch } from '../core/sim/servicing.js';

/* ── A KNOB FOLLOWS THE HAND, IN PIXELS ───────────────────────────────────────
 * Both knobs drag in CSS PIXELS, not panel metres. Panel C is canted and read at
 * roughly 40 degrees of obliquity, so a metre-space drag on it has a gain that
 * changes with where the camera is looking — the same hand movement would turn
 * the knob by different amounts depending on how you happened to be sitting. A
 * knob is a thing you turn by feel, so the gain is fixed in the space the hand
 * actually moves in.
 *
 * These are px of travel for the FULL range of the control. ARC spans 0..1 of
 * spread; PRI spans -1..+1, hence the factor of two on its delta.
 *
 * Vertical drag only. Pulling UP opens the arc outward, which matches the
 * direction the drawn index mark sweeps.
 */
export const ARC_PX = 150;
export const PRI_PX = 130;

/* ── Detents ──────────────────────────────────────────────────────────────────
 * DETENTS is the number of steps the full travel of a knob is quantised into for
 * the purpose of emitting `ui.detent`. It changes nothing about the value: the
 * knob remains continuous and the simulation sees the raw float. It only decides
 * where the audio layer gets a click.
 *
 * WHY 16. It is a pixel-feel number, not a geometry number, so it belongs here
 * rather than being derived from anything: at ARC_PX = 150 a detent is 9.4 px of
 * travel and at PRI_PX = 130 it is 8.1 px, which is about the smallest movement
 * a fingertip places deliberately on a trackpad. Coarser and a careful
 * adjustment is silent; finer and a brisk sweep stops being a countable ratchet
 * and becomes a buzz. A full-travel sweep in half a second gives 32 clicks per
 * second, which reads as a fast burr rather than a tone.
 *
 * It is deliberately NOT derived from the knob's drawn tick ring. draw-c.js
 * draws nine ticks (eight intervals) but does not export that count, and 16 sits
 * at exactly half-tick resolution against it — every drawn tick is a detent,
 * with one between — so the two read as agreeing without this file depending on
 * a literal it cannot see. If draw-c.js ever exports its tick count, derive from
 * it and delete this paragraph.
 *
 * Quantisation is CLAMPED, so a drag that runs past a stop stops clicking
 * instead of ratcheting against a wall.
 */
export const DETENTS = 16;

const detentIndex = (v01) => Math.round(clamp01(v01) * DETENTS);

/* Emit `ui.detent` when the gesture crosses a step. The index is seeded from the
 * value the gesture STARTED on, so the first pixel of movement does not fire a
 * click for a step that was never crossed. `t` is sim time, per the event
 * catalogue — the audio layer schedules against it. */
function detent(bus, S, g, control, v01, start01) {
  if (g.detent === undefined) g.detent = detentIndex(start01);
  const idx = detentIndex(v01);
  if (idx === g.detent) return;
  g.detent = idx;
  bus.emit(EVENTS.UI_DETENT, { control, index: idx, t: S.t });
}

/* ── The region record ────────────────────────────────────────────────────────
 * {
 *   id      'ARC0' | 'PRI0' | 'EXCH0' | 'PATCH' | ...  — the id the draw files'
 *           hoverIs()/draggingIs() predicates already spell.
 *   panel   the host's panel record id ('A', 'C'). Present on the record itself
 *           so pointer.js never has to attach it, which keeps region identity
 *           stable across a hover — the source spread-copied its regions on every
 *           resolve and no two hovers ever produced the same object.
 *   x0,y0,x1,y1   panel metres, bottom-left / top-right.
 *   cursor  a CSS cursor name. It says A TARGET EXISTS, never WHICH.
 *   live()  true if the control exists at all right now.
 *   valueAt()  the value a drag on this region starts from. Absent = not draggable.
 *   onDrag(g)  g is the gesture record from pointer.js: { dx, dy, v0, moved,
 *              detent }, dx/dy in CSS px from the press point, +dy downward.
 *   onClick(g) fired only if the press travelled under the click threshold.
 * }
 *
 * A DISABLED CONTROL IS ABSENT, NOT DISABLED. `live()` returning false makes the
 * region not exist: no cursor, no hover mark, nothing to probe, and the pointer
 * falls through to camera look. That is the point — a dead button that still
 * eats the press is worse than no button, because it silently swallows the drag
 * that would have turned the view. While a manual action runs, that is EVERY
 * control on the console at once: one pair of hands (core/sim/servicing.js).
 *
 * ARC AND PRI CARRY NO onClick, ON PURPOSE. An accidental press must never move
 * the solution. A knob that teleported to wherever you happened to click would
 * lose an aim you had spent the last ten seconds setting up, and there is no
 * undo in a transit. Only the two latches and the patch button click.
 *
 * The `live()` predicates below restate the guards inside startClip/startPatch.
 * That restatement is deliberate and safe in one direction only: the sim
 * functions are the authority and still refuse, so a live() that is too
 * permissive produces a dead click rather than an illegal action. If those
 * guards ever grow, export a predicate from core/sim/servicing.js and call it
 * from here instead.
 */

/**
 * createRegions({ geom, getS, bus }) -> Map<panelId, Region[]>
 *
 *   geom   panel geometry, injected by app/boot.js from the draw files:
 *            KNOB       array from render/panels/draw-c.js — {pd, kind, id, cx, cy, r}
 *            EXCH       (i) => {x, y, w, h} from render/panels/draw-c.js
 *            PATCH_BTN  {x, y, w, h} from render/panels/draw-a.js
 *          KNOB_SWEEP is NOT required: the knobs drag in pixels, so the angular
 *          sweep the index mark is drawn through never enters the hit test.
 *   getS   () => the live sim state. A function, not the object, so a run reset
 *          that swaps the state does not strand the region table on the old one.
 *   bus    core/events.js bus. The regions EMIT `ui.detent` and nothing else.
 */
export function createRegions({ geom, getS, bus }) {
  const { KNOB, EXCH, PATCH_BTN } = geom;
  const regions = new Map();

  /* ── PANEL C, the console ──────────────────────────────────────────────────
   * Built by walking KNOB itself rather than indexing it as KNOB[i*2] the way
   * the source did. The array already carries `pd`, `kind` and `id`; reading
   * them means adding a third knob to a block cannot silently shift the pairing.
   *
   * The region is the knob BODY (radius r), not the tick ring at r*1.16 —
   * draw-c.js says so and it is right: grabbing a tick and having the knob jump
   * under your finger is worse than a slightly small target. */
  const cRegions = [];

  for (const k of KNOB) {
    const rect = { x0: k.cx - k.r, y0: k.cy - k.r, x1: k.cx + k.r, y1: k.cy + k.r };

    if (k.kind === 'arc') {
      cRegions.push({
        id: k.id, panel: 'C', ...rect,
        cursor: 'ns-resize',
        live: () => handsFree(getS()),
        valueAt: () => spreadOf(getS(), k.pd),
        /* ABSOLUTE from the value the gesture started on, never accumulated: a
         * sum of per-move deltas drifts, because every move that lands outside
         * the clamp is quietly lost and never comes back. */
        onDrag: (g) => {
          const S = getS();
          const v = g.v0 + -g.dy / ARC_PX;
          setSpread(S, k.pd, v);
          detent(bus, S, g, k.id, v, g.v0);
        },
      });
    } else {
      cRegions.push({
        id: k.id, panel: 'C', ...rect,
        cursor: 'ns-resize',
        live: () => handsFree(getS()),
        valueAt: () => priOf(getS(), k.pd),
        /* PRI spans -1..+1 over PRI_PX, hence the 2. Detents are counted on the
         * 0..1 remap so both knobs click the same number of times end to end. */
        onDrag: (g) => {
          const S = getS();
          const v = g.v0 + (-g.dy * 2) / PRI_PX;
          setPri(S, k.pd, v);
          detent(bus, S, g, k.id, (v + 1) / 2, (g.v0 + 1) / 2);
        },
      });
    }
  }

  /* The exchange latch — the only way ammunition moves by hand. PD_COUNT comes
   * from core/tuning.js, the same constant draw-c.js builds KNOB from. */
  for (let i = 0; i < PD_COUNT; i++) {
    const e = EXCH(i);
    cRegions.push({
      id: 'EXCH' + i, panel: 'C',
      x0: e.x, y0: e.y, x1: e.x + e.w, y1: e.y + e.h,
      cursor: 'pointer',
      live: () => {
        const S = getS();
        /* Gated on the INTERNAL MAGAZINE, never on the tube: the exchange is
         * the only thing that refills `mag`, and the chute is not loaded by
         * hand. Mirrors the gate in core/sim/servicing.js startClip. */
        return handsFree(S) && S.pds[i].spares > 0 && S.pds[i].mag < CLIP;
      },
      onClick: () => { startClip(getS(), i, bus); },
    });
  }

  regions.set('C', cRegions);

  /* ── PANEL A, the ledger ───────────────────────────────────────────────────
   * One control. The rectangle IS draw-a.js's PATCH_BTN — the same object the
   * frame and the progress bar are drawn from, injected rather than copied. */
  regions.set('A', [
    {
      id: 'PATCH', panel: 'A',
      x0: PATCH_BTN.x, y0: PATCH_BTN.y,
      x1: PATCH_BTN.x + PATCH_BTN.w, y1: PATCH_BTN.y + PATCH_BTN.h,
      cursor: 'pointer',
      live: () => {
        const S = getS();
        return handsFree(S) && S.patches > 0 && S.platesLost > 0;
      },
      onClick: () => { startPatch(getS(), bus); },
    },
  ]);

  /* Panel BV has NO region and no other panel does either. The screen is a
   * readout; every verb in the build is on C, plus the patch latch on A. That
   * split is the design and it is worth stating here, because "the big screen
   * does nothing when clicked" otherwise reads as an omission. */

  return regions;
}

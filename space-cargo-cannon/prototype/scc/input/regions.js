/* input/regions.js — the hit-region table.
 *
 * LAYER: input. Imports core/ only. See ARCHITECTURE.md L.6 — input/ may not
 * import from render/ or audio/.
 *
 * THE DERIVATION PROBLEM, AND HOW IT IS SOLVED HERE. Every rectangle on this
 * panel already exists in a draw file: `KNOB`, `ARC_FIELD()` and `FEED_CELLS` in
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

import { PD_COUNT } from '../core/tuning.js';
import { clamp01 } from '../core/math.js';
import { EVENTS } from '../core/events.js';
import { spreadOf, priOf, setSpread, setPri } from '../core/sim/guns.js';
import { handsFree, startPatch, setFeedMode } from '../core/sim/servicing.js';

/* ── A CONTROL FOLLOWS THE HAND, IN PIXELS ────────────────────────────────────
 * Both the priority knob and the arc field drag in CSS PIXELS, not panel metres.
 * Panel C is canted and read at roughly 40 degrees of obliquity, so a metre-space
 * drag on it has a gain that changes with where the camera is looking — the same
 * hand movement would move the control by different amounts depending on how you
 * happened to be sitting. A knob is a thing you turn by feel, so the gain is
 * fixed in the space the hand actually moves in.
 *
 * ⚠ THE ARC CONTROL NOW DEPICTS SHIP SPACE (_R.3) AND STILL DRAGS IN PIXELS.
 * That is a decision, not an oversight, and there are two reasons:
 *   · the obliquity argument above is unchanged — the field is painted on the
 *     same canted panel the knob was;
 *   · an ANGULAR drag (grab the wedge, swing it round the pod) needs the
 *     pointer's position in panel metres on every move, and the gesture record
 *     input/pointer.js hands to onDrag carries only CSS-pixel DELTAS from the
 *     press point (pointer.js onMove: g.dx, g.dy). Panel-metre coordinates exist
 *     only at hit-resolve time. Angular drag is therefore a change to the
 *     injection contract between pointer.js and this file, not a change to a
 *     formula — out of scope here, and worth doing deliberately if at all.
 *
 * These are px of travel for the FULL range of the control. ARC spans 0..1 of
 * spread; PRI spans -1..+1, hence the factor of two on its delta.
 *
 * Vertical drag only, and THE ARC'S SIGN IS REVERSED FROM WHAT IT WAS:
 *
 *   ~~"Pulling UP opens the arc outward, which matches the direction the drawn
 *   index mark sweeps."~~
 *
 * There is no index mark any more. There is a picture of the ship, and in it the
 * wedge SWINGS DOWN as it opens outward — the centreline runs from 25 degrees
 * off the bow at the inner stop to 80 at the outer, so its tip descends
 * monotonically down the field. Pulling up to push the wedge down is inverted
 * mouse-look on a control whose whole point is now that it is spatial. So
 * pulling DOWN opens the arc outward, and the wedge follows the hand.
 *
 * It stays MIRROR-SAFE, which is what core/sim/guns.js:35-42 warns about: down
 * spreads BOTH guns outward, so the two consoles keep the same sense. The knob
 * is what could not be mirrored; a picture of each gun's own side of the ship
 * can be, because the mirroring is visible in it.
 *
 * NOT PROPAGATED TO PRI, and the asymmetry is deliberate rather than missed: the
 * priority knob is still a knob with a drawn index mark, and up-for-more is what
 * a pot does. Flagged for Panda in the handover — if the console wants one rule
 * ("down is outboard") the flip belongs here, on one line.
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
 *   id      'ARC0' | 'PRI0' | 'FEED0:tube:high' | 'PATCH' | ...  — the id the
 *           draw files' hoverIs()/draggingIs() predicates already spell.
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
 * the solution. A control that teleported to wherever you happened to click would
 * lose an aim you had spent the last ten seconds setting up, and there is no
 * undo in a transit. That applies with MORE force now the arc control is a
 * picture of the ship: a picture invites being poked at, and a poke that
 * re-aimed the gun to the poked bearing would be the single most expensive
 * mis-hit on the panel. Only the feed cells and the patch button click.
 *
 * The `live()` predicates below restate the guards inside startPatch. That
 * restatement is deliberate and safe in one direction only: the sim functions
 * are the authority and still refuse, so a live() that is too permissive
 * produces a dead click rather than an illegal action. If those guards ever
 * grow, export a predicate from core/sim/servicing.js and call it from here
 * instead.
 */

/**
 * createRegions({ geom, getS, bus, work }) -> { get(panelId) -> Region[] }
 *
 * ⚠ THE RETURN TYPE CHANGED FROM A BARE Map, and only in a way input/pointer.js
 * cannot see: it calls `regions.get(hit.panel)` and nothing else, which is the
 * whole coupling and is still satisfied. What it gains is a MODE — the audio
 * workshop puts different controls on the same two panels, and a Map cannot hold
 * two answers for the key 'A'. The two tables are built once, eagerly, and `get`
 * picks between them; nothing is rebuilt per hit.
 *
 *   geom   panel geometry, injected by app/boot.js from the draw files:
 *            KNOB        array from render/panels/draw-c.js — {pd, kind, id, cx, cy, r}
 *            ARC_FIELD   (i) => {x, y, w, h} from render/panels/draw-c.js
 *            FEED_CELLS  array from render/panels/draw-c.js —
 *                        {pd, src, mode, id, x, y, w, h}
 *            PATCH_BTN   {x, y, w, h} from render/panels/draw-a.js
 *          ~~EXCH~~ is gone with the exchange latch (_R.1).
 *          KNOB_SWEEP is NOT required: the knob drags in pixels, so the angular
 *          sweep the index mark is drawn through never enters the hit test. Nor
 *          is any of the arc field's INTERNAL geometry — its ship-space mapping
 *          decides what is painted inside the box, and the hit test only needs
 *          the box.
 *   getS   () => the live sim state. A function, not the object, so a run reset
 *          that swaps the state does not strand the region table on the old one.
 *   bus    core/events.js bus. The regions EMIT `ui.detent` and nothing else.
 *
 *   work   THE AUDIO WORKSHOP, injected whole, or omitted — in which case the
 *          mode never changes and only the game table exists. It carries the
 *          catalogue, the LAYOUT FUNCTION from render/panels/draw-workshop.js,
 *          and the handlers, because every one of those lives in a layer this
 *          file may not import (L.6: render/ for the geometry, audio/ for the
 *          verbs). Same arrangement as `geom` above and for the same reason.
 *            getMode()      'game' | 'workshop'
 *            sources        the catalogue array
 *            layout(srcs)   -> { rows: [{id, x, y, w, h}], … }
 *            rowsRect       AUDITION_BTN / SOLO_BTN as {AUD, SOLO}
 *            select(id)     set the selected source
 *            canAudition(src) / audition(src)
 *            canSolo(src)     / toggleSolo(src)
 */
export function createRegions({ geom, getS, bus, work = null }) {
  const { KNOB, ARC_FIELD, FEED_CELLS, PATCH_BTN } = geom;
  const regions = new Map();

  /* ── PANEL C, the console ──────────────────────────────────────────────────
   * Built by walking KNOB itself rather than indexing it as KNOB[i*2] the way
   * the source did. The array already carries `pd`, `kind` and `id`; reading
   * them means adding a knob to a block cannot silently shift the pairing.
   *
   * KNOB IS THE PRIORITY KNOBS AND NOTHING ELSE NOW. The arc control was an
   * entry in it with `kind: 'arc'`; it is a rectangle in ship space
   * (draw-c.js ARC_FIELD) and gets its own loop below. `kind` is still read so
   * that an entry which is not a priority knob cannot be silently treated as
   * one.
   *
   * The region is the knob BODY (radius r), not the tick ring at r*1.16 —
   * draw-c.js says so and it is right: grabbing a tick and having the knob jump
   * under your finger is worse than a slightly small target. */
  const cRegions = [];

  for (const k of KNOB) {
    if (k.kind !== 'pri') continue;
    cRegions.push({
      id: k.id, panel: 'C',
      x0: k.cx - k.r, y0: k.cy - k.r, x1: k.cx + k.r, y1: k.cy + k.r,
      cursor: 'ns-resize',
      live: () => handsFree(getS()),
      valueAt: () => priOf(getS(), k.pd),
      /* PRI spans -1..+1 over PRI_PX, hence the 2. Detents are counted on the
       * 0..1 remap so both controls click the same number of times end to end. */
      onDrag: (g) => {
        const S = getS();
        const v = g.v0 + (-g.dy * 2) / PRI_PX;
        setPri(S, k.pd, v);
        detent(bus, S, g, k.id, (v + 1) / 2, (g.v0 + 1) / 2);
      },
    });
  }

  /* The ARC FIELD (_R.3). The rectangle is the whole box — the picture inside it
   * is a readout and has no sub-targets, so there is exactly one region per gun
   * and no part of the ship-space mapping crosses into this file. */
  for (let i = 0; i < PD_COUNT; i++) {
    const f = ARC_FIELD(i);
    cRegions.push({
      id: 'ARC' + i, panel: 'C',
      x0: f.x, y0: f.y, x1: f.x + f.w, y1: f.y + f.h,
      cursor: 'ns-resize',
      live: () => handsFree(getS()),
      valueAt: () => spreadOf(getS(), i),
      /* ABSOLUTE from the value the gesture started on, never accumulated: a
       * sum of per-move deltas drifts, because every move that lands outside
       * the clamp is quietly lost and never comes back.
       *
       * `+g.dy`, not `-g.dy`. See the sign note at the top of this file: the
       * wedge descends the field as it opens outward, so a downward drag is the
       * one that follows it. */
      onDrag: (g) => {
        const S = getS();
        const v = g.v0 + g.dy / ARC_PX;
        setSpread(S, i, v);
        detent(bus, S, g, 'ARC' + i, v, g.v0);
      },
    });
  }

  /* ── THE FEED SWITCHES (_R.2) ───────────────────────────────────────────────
   * One region per CELL, twelve in all (2 guns x 2 sources x 3 modes), and each
   * sets its mode DIRECTLY rather than advancing a cycle. `cycleFeedMode` exists
   * for a control that steps; this is not one, because reaching OFF from LOW by
   * cycling is a two-click hunt on a control the player uses under pressure.
   *
   * `setFeedMode` is the sim's own setter and it validates the source and the
   * mode itself, so a cell whose id ever went stale writes nothing rather than
   * poking a garbage string into the policy. The strings here are not typed in:
   * they arrive on the cell records, which draw-c.js builds from
   * servicing.js's own FEED_SOURCES and FEED_MODES.
   *
   * NO DETENT. `ui.detent` is the continuous-control click; a switch that lands
   * in a position wants its own sound, and inventing an event for it is the
   * audio layer's call (core/events.js owns the catalogue), not this file's. */
  for (const c of FEED_CELLS) {
    cRegions.push({
      id: c.id, panel: 'C',
      x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h,
      cursor: 'pointer',
      /* ONE PAIR OF HANDS. A feed switch is a thing on the console you reach
       * for, so it is locked out by a manual action exactly as the knobs are —
       * and, per the header, a locked-out control is ABSENT, so the press falls
       * through to camera look instead of being eaten. */
      live: () => handsFree(getS()),
      onClick: () => { setFeedMode(getS(), c.pd, c.src, c.mode); },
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
   * does nothing when clicked" otherwise reads as an omission.
   *
   * ⚠ AND `startClip` NOW HAS NO CALLER ANYWHERE (_R.1). This file was the only
   * one, so with the exchange latch deleted nothing in the running build ever
   * sets `S.act.kind === 'clip'` — which is what app/mech-driver.js drives both
   * the ceiling breech and the carousel drum from, and the only thing that
   * refills `S.pds[k].mag`. The sim function is INTACT and still exported; it is
   * reachable by hand through `window.__scc.sim.startClip(__scc.S, 0, __scc.bus)`
   * so the mechanism path can still be exercised and so this is one line to undo.
   * Do not re-add a latch here to "fix" it — Panda removed the control on
   * purpose and the replacement is not this file's to invent. */

  /* ── THE WORKSHOP TABLE ─────────────────────────────────────────────────────
   * A second, complete set of regions for the same two panels. It is not a patch
   * on the game table and it does not inherit from it: in workshop mode panel C
   * is a parameter sheet, so the arc fields and the feed switches DO NOT EXIST
   * there, and building this as an overlay would have left twelve invisible feed
   * cells swallowing presses over a panel that no longer draws them.
   *
   * NO `handsFree` GATE ANYWHERE IN HERE, and that is deliberate. The one-pair-
   * of-hands rule is a game rule about a person in a chair reaching for a
   * console; a dev inspecting the mix is not that person, and locking the source
   * list out for the duration of a patch would be the rule leaking into a place
   * it does not mean anything. What IS gated is what the audio layer can
   * actually do — auditioning needs a live context, soloing needs a bed layer —
   * and those gates are the handlers' own, asked through `canAudition` /
   * `canSolo` rather than restated here.
   *
   * A DEAD LATCH IS DRAWN, NOT ABSENT — the opposite of the console's rule two
   * hundred lines up. draw-workshop.js argues it there: on the console a
   * disabled control that ate the press would swallow a camera drag, while here
   * "this source cannot be auditioned" is the information the panel exists to
   * give. `live()` still refuses, so the press falls through to look, and the
   * drawn-but-refusing latch is the label that explains why. */
  const workRegions = new Map();

  if (work) {
    const L = work.layout(work.sources);
    const srcById = Object.fromEntries(work.sources.map((s) => [s.id, s]));

    workRegions.set('A', L.rows.map((r) => ({
      id: 'WSRC:' + r.id, panel: 'A',
      x0: r.x, y0: r.y, x1: r.x + r.w, y1: r.y + r.h,
      cursor: 'pointer',
      live: () => true,
      onClick: () => { work.select(r.id); },
    })));

    const btn = (id, rect, can, act) => ({
      id, panel: 'C',
      x0: rect.x, y0: rect.y, x1: rect.x + rect.w, y1: rect.y + rect.h,
      cursor: 'pointer',
      live: () => can(srcById[work.getSel()]),
      onClick: () => { act(srcById[work.getSel()]); },
    });

    workRegions.set('C', [
      btn('WAUD', work.rowsRect.AUD, (s) => !!s && work.canAudition(s), (s) => work.audition(s)),
      btn('WSOLO', work.rowsRect.SOLO, (s) => !!s && work.canSolo(s), (s) => work.toggleSolo(s)),
    ]);
  }

  const workshopOn = () => !!work && work.getMode() === 'workshop';

  return {
    /* The only method input/pointer.js calls. */
    get(panelId) {
      return (workshopOn() ? workRegions : regions).get(panelId);
    },
    /* Both tables, for a console and for anything that wants to enumerate the
     * build's controls without knowing which mode is up. */
    game: regions,
    workshop: workRegions,
  };
}

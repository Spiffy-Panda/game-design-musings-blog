/* render/panels/host.js — panel -> textured quad, and the dirty scheduler.
 *
 * LAYER: render. ARCHITECTURE.md L.4 applies: THREE appears nowhere in this
 * file. Every three.js object is built through render/adapter.js.
 *
 * This file exists because of BANDWIDTH, not because of tidiness. Read the two
 * blocks below before changing anything about when a panel redraws.
 *
 * ── WHAT THIS FILE NEEDS FROM render/adapter.js ─────────────────────────────
 * The adapter is INJECTED as a namespace object (`A`), not imported — the same
 * convention render/room.js uses with `createRoom(A)`. That keeps L.4 true by
 * construction: there is no import of adapter.js here to accidentally become an
 * import of three.js. Four calls, and they are the only engine contact the
 * whole panels/ directory has:
 *
 *   A.canvasTexture(canvas, renderer) -> texture
 *     sRGB colour space (the kit's palette is sRGB hex and comes out washed
 *     otherwise) and max anisotropy (every panel is read at a slant from the
 *     chair). Needs the renderer for the anisotropy cap, which is why this
 *     factory takes one.
 *   A.texMat(texture) -> material      UNLIT. Not a style choice: the room has
 *     exactly two lights (units.js LIGHTS) and the panels ARE the instrument
 *     backlight, so they must not take shading from either.
 *   A.plane(w, h, material) -> node    w x h metres, facing +z in its parent.
 *   A.markTextureDirty(texture)        the re-upload trigger the budget below
 *     is entirely about. One call site, at the bottom of _build.
 *   A.add(parent, child)
 *
 * `mounts` comes from `createRoom(A).mounts` — a record keyed by the names in
 * core/units.js MOUNTS, each a group whose local +z points INTO the room.
 *
 * ── THE BANDWIDTH REGIME (measured on the source prototype) ─────────────────
 * Every commit() sets texture.needsUpdate, and three.js re-uploads the WHOLE
 * canvas rather than a sub-rect. There is no partial upload to reach for.
 *
 * Drawn as ONE forward plate, the bezel and the title were part of the
 * per-frame upload: 720 x 720 x 4 B = 2.07 MB at 30 Hz = 62 MB/s, MEASURED at
 * 32 fps against 60 fps with the upload suppressed. Half the frame rate, to
 * re-send furniture that had not changed. Hence PLATE (B) and VIEWPORT (BV) are
 * separate meshes with separate textures — units.js declares both and points
 * here for this note.
 *
 * BV's ppm is picked from its MEASURED on-screen size, not from its metres. At
 * the default 76 deg FOV the viewport covers 258 x 459 CSS px on a 1122 x 701
 * stage, and the stage cannot get bigger (.wrap capped at 1180 px). So 1:1
 * would be 389 ppm. 520 ppm (345 x 614 = 0.847 MB, 25.4 MB/s at 30 Hz) buys
 * 1.34x supersampling — the plane is never exactly frontal-parallel, and it
 * still reads if someone zooms — at a bandwidth already proven to hold 60 fps.
 * 800 ppm here would be 2.43 MB, i.e. worse than the bug above.
 *
 * THE RULE THAT FALLS OUT: ppm is chosen from a panel's measured on-screen size,
 * never from habit. The two 900 ppm wing panels are the exception that proves
 * it — they are small, they redraw only on a change, and their type is the
 * finest in the room.
 *
 * ── THE TWO-TIER DIRTY SCHEME ───────────────────────────────────────────────
 * BV animates continuously, so it is the one canvas that cannot be driven by a
 * change signature: it is marked on a fixed BV_HZ clock, which is the redraw
 * rate the whole build is budgeted against.
 *
 * Everything else redraws when — and only when — its own rendering would
 * differ, tested by a CHANGE SIGNATURE: a string of the state that panel
 * actually draws, QUANTISED TO THE PRECISION IT IS DRAWN AT. Quantising is the
 * point. `Math.round(intensity*200)` is not sloppiness, it is the resolution of
 * the bar that reads it; an unquantised float would differ every step and the
 * panel would upload every frame while looking identical.
 *
 * A third class is declared here that the source only had by accident: STATIC.
 * PORT, STBD and AFT have no signature entry in the source at all — they are
 * drawn once and then only on a captions toggle. That is correct, because their
 * content is furniture, but absence from a map is not a statement. They are
 * marked `redraw: 'static'` in the table so the next reader can tell the
 * intent from the omission. B joins them: the source classified B as a
 * signature panel and then wrote a signature that is a constant, with a comment
 * saying so. Same class, now named.
 */

import { ROOM, MOUNTS, PANELS as PANEL_GEOM } from '../../core/units.js';
import { intensity } from '../../core/lane.js';
import { CYCLE } from '../../core/tuning.js';

/* NOTE ON THE IMPORT CYCLE: the draw modules import `cap` and `signedDeg` back
 * out of this file, so host <-> draw-* is a cycle. It is benign — nothing is
 * dereferenced at module-evaluation time, only inside functions called long
 * after both modules have finished evaluating. The alternative was an eleventh
 * file for two helpers. */
import { drawA }    from './draw-a.js';
import { drawB }    from './draw-b.js';
import { drawBV }   from './draw-bv.js';
import { drawC, CYCLE_PIPS } from './draw-c.js';
import { drawD }    from './draw-d.js';
import { drawPORT } from './draw-port.js';
import { drawSTBD } from './draw-stbd.js';
import { drawAFT }  from './draw-aft.js';
import { drawOVHD } from './draw-ovhd.js';

import { drawWorkA, drawWorkBV, drawWorkC } from './draw-workshop.js';

import { createPanel } from '../gui-wireframe.js';

/* ── The theme the kit is handed ─────────────────────────────────────────────
 * gui-wireframe names its tones for a light drafting-paper default. The room is
 * a windowless pod lit by one dimmed amber lamp, so the mapping inverts:
 * `surface` is the dark panel face, `ground` the darker recess behind it.
 * Derived from units.js ROOM rather than restated — the palette has exactly one
 * home. */
export const PANEL_THEME = {
  surface: ROOM.panel, ground: ROOM.panelwall,
  line:    ROOM.line,  line2:  ROOM.line2,
  ink:     ROOM.ink,   ink2:   ROOM.ink2,  ink3: ROOM.ink3,
  lamp:    ROOM.lamp,  phos:   ROOM.phos,  warn: ROOM.warn,
};

/* ── Bezel face depths, and where they went ──────────────────────────────────
 * They are core/units.js `DEPTH` now, and each panel's standoff is baked into
 * units.js PANELS as `dz`: a panel sits a fraction of a millimetre proud of the
 * bezel box it is set into, and BV sits a further millimetre proud of B. AFT
 * and OVHD are the two that do NOT sit on a bezel box — the hatch bulkhead and
 * the overhead strip are flush surfaces, so their `dz` is a bare standoff and
 * not derived from DEPTH at all.
 *
 * This file used to declare them a second time as `BEZEL_DEPTH`, and
 * render/fixtures.js a third time as its own `DEPTH` — three copies of three
 * numbers, agreeing only by luck. All three read units.js now. If a depth
 * changes, it changes there.
 */

/* Mount names this host expects in the `mounts` record, from render/room.js —
 * the keys of core/units.js MOUNTS, which is also what room.js builds from.
 *   FA/FC  the canted forward wings (port / starboard cluster)
 *   FWD    the forward bulkhead, square on
 *   DESK   the desk band, tipped back
 *   PORT/STBD/AFT/OVHD  the four walls the room has surfaces on          */
const MOUNT_NAMES = Object.keys(MOUNTS);

/* ── Small helpers shared by every draw file ─────────────────────────────────
 * Function declarations, deliberately: they hoist, so the import cycle noted
 * above cannot bite even if the evaluation order changes. */

/** A silkscreen caption. Suppressed wholesale when captions are off — that
 *  toggle is the reason PORT/STBD/AFT redraw at all. */
export function cap(p, view, x, y, str, tone = 'ink3', align = 'left') {
  if (!view.caps) return p;
  return p.text(x, y, str, { size: 0.0088, tone, align, upper: true, tracking: 0.14 });
}

/** Radians -> a fixed-width signed degree string, e.g. "-025°". Fixed width so
 *  the reading does not jitter sideways as the knob turns. U+2212 for the minus
 *  sign: the ASCII hyphen is narrower than the digits in the mono face and the
 *  column wobbled. */
export function signedDeg(rad) {
  const v = Math.round((rad * 180) / Math.PI);
  return (v < 0 ? '−' : '+') + String(Math.abs(v)).padStart(3, '0') + '°';
}

/** Pointer predicates. The draw functions take their hover affordances from
 *  these; the input layer writes `view.hover` / `view.gesture`. */
export function hoverIs(view, panel, id) {
  return !!view.hover && view.hover.panel === panel && view.hover.id === id;
}
export function draggingIs(view, panel, id) {
  return !!view.gesture && view.gesture.reg.panel === panel && view.gesture.reg.id === id;
}

/* ── The clock tier ──────────────────────────────────────────────────────────
 * 30 Hz. Not 60: at 520 ppm BV is 0.847 MB per upload, and 60 Hz would be
 * 50.8 MB/s for motion that is already smooth at half that. */
export const BV_HZ = 30;

/* ── THE SECOND MODE ─────────────────────────────────────────────────────────
 * `view.mode` is 'game' (the default, and everything above is written for it) or
 * 'workshop' — the audio dev area, which takes over the three forward faces and
 * leaves the other six alone. A panel opts in by carrying an `alt` block with
 * the same three fields its game half has; a panel with no `alt` draws its game
 * content in both modes, which is what D, PORT, STBD, AFT and OVHD do.
 *
 * ONE FUNCTION RESOLVES THE MODE and both update() and flush() call it, so the
 * signature that decides a panel is dirty and the draw that repaints it cannot
 * be looking at different halves of the table — which is the one bug a
 * two-mode panel host can have that neither checker would catch.
 *
 * THE BANDWIDTH LEDGER MOVES, AND IT MOVES DOWNWARD. In workshop mode BV stops
 * being a clock panel: the diagram only changes when the selection does, so it
 * drops from 25.4 MB/s to approximately nothing. C picks some of that up,
 * because its output meter is live — the RMS is quantised to 2 dB, which is
 * ~10 px of a 297 px bar at 900 ppm, so sustained gunfire repaints it on the
 * order of ten times a second (1.6 MB each, ~16 MB/s) and a quiet room repaints
 * it never. Coarser than the meter can draw, on purpose: a meter quantised to
 * its own pixel resolution would upload every frame to move a hairline.
 */
export const MODES = ['game', 'workshop'];

/** The half of a panel's spec that applies in `mode`. */
function specFor(spec, mode) {
  return (mode === 'workshop' && spec.alt) ? spec.alt : spec;
}

/* ── THE PANEL TABLE, RENDER HALF ────────────────────────────────────────────
 * One entry per face, keyed by the same ids as core/units.js PANELS.
 *
 * THE TABLE IS SPLIT IN TWO AND THIS HALF IS THE RENDERING HALF. Where a face
 * is — `mount, w, h, x, y, dz`, metres in its mount's frame — is core/units.js
 * PANELS, because render/fixtures.js places wall furniture against those same
 * frames and two files cannot be made to agree except by giving them one
 * source. What a face COSTS and when it redraws is here, because ppm and the
 * dirty tier are rendering decisions and units.js is engine-free. A port
 * replaces this file and keeps units.js.
 *
 * `redraw` is the tier:
 *   'clock'      the BV accumulator marks it; no signature exists or could
 *   'signature'  redraw iff sig(S, view) differs from last frame
 *   'static'     content does not depend on S at all; only the caption toggle
 *                can change it. Its sig reads view flags and nothing else.
 *
 * WING SIZING, measured, do not re-derive by eye: the plate is 0.724 wide where
 * an earlier one was 0.90, so it subtends 18.3 deg from the eye against 21.5,
 * and the wings mostly did not need to move. They get 0.03 m anyway, for a
 * 1.7 deg gap between B's bezel and A's. Pushing them further (A at -0.86, C at
 * 0.90 was tried) walks their OUTER edges past the 51.3 deg half-frame and
 * clips the hull ladder and the cycle pips off the side of the screen. Measured
 * both ways. The numbers that note is about are units.js PANELS A / B / C — it
 * lives here because it is why the wings are where they are, and because this
 * is the file that got measured.
 */
export const PANEL_RENDER = {
  A: {
    /* 900: small panel, finest type in the room, redraws only on a change. */
    ppm: 900, redraw: 'signature', draw: drawA,
    sig: (S, v) => [
      S.platesLost, S.patches,
      /* 200 steps across the intensity bar's 0.490 m at 900 ppm = 441 px, so
       * one step is ~2 px. Finer than that would upload for sub-pixel change. */
      Math.round(intensity(S.t) * 200),
      S.credits, S.cleared, S.diverted, S.passed,
      v.caps ? 1 : 0,
      /* the patch progress bar is drawn to one decimal; quantise to match */
      S.act ? S.act.kind + S.act.t.toFixed(1) : '-',
      hoverIs(v, 'A', 'PATCH') ? 1 : 0,
    ].join('|'),
    alt: {
      redraw: 'signature', draw: drawWorkA,
      /* The list itself is static; what moves is the selection, the hover, and
       * the eight bed gains it draws as bars. Gains are quantised to 3 dp — one
       * step is 0.001 of a 130 px bar drawn against a 0.35 full scale, i.e.
       * well under a pixel, so this is generous. It can afford to be: the gains
       * are CONSTANT except during a 1.4 s phase crossfade, because every LFO in
       * bed.js modulates through a connection rather than by writing `.value`. */
      sig: (S, v) => {
        const w = v.work || {};
        const gains = (w.live && w.live.layers) || {};
        return [
          w.sel || '-', (w.sources || []).length,
          w.live && w.live.live ? 1 : 0,
          v.hoverKey || '-', v.caps ? 1 : 0,
          Object.keys(gains).sort().map((k) => gains[k].toFixed(3)).join(','),
        ].join('|');
      },
    },
  },
  B: {
    /* 620, not 900: the plate is 0.724 x 1.246 m of bezel and two lines of
     * type. At 900 it would be a 652 x 1121 canvas — 2.9 MB — for content that
     * uploads once per run. 620 gives 449 x 773 and the hairlines still land on
     * single device pixels at this viewing distance. */
    ppm: 620, redraw: 'static', draw: drawB,
    sig: (S, v) => (v.caps ? 1 : 0) + '',
  },
  BV: {
    ppm: 520, redraw: 'clock', draw: drawBV, sig: null,
    /* The one panel whose TIER changes with the mode. The play field animates
     * and could not have a signature; a static node diagram animates not at all
     * and must not be on a clock, or the workshop would upload 0.847 MB thirty
     * times a second to redraw the same picture. */
    alt: {
      redraw: 'signature', draw: drawWorkBV,
      sig: (S, v) => [(v.work && v.work.sel) || '-', v.caps ? 1 : 0].join('|'),
    },
  },
  C: {
    ppm: 900, redraw: 'signature', draw: drawC,
    sig: (S, v) => [
      /* Whole degrees: the readouts print whole degrees, and the drawn arc now
       * moves ~1.7 px per degree — the wedge rim sits at REACH scaled into the
       * ARC FIELD, 0.105 m at 900 ppm = 94 px of radius (_R.3), where the knob
       * it replaced was r = 0.056 m and moved under a pixel per degree. Still
       * the right quantiser: it is the resolution the NUMBER is printed at, and
       * a finer one would upload for motion the reading does not show.
       *
       * BOTH GUNS' `a` FEED BOTH BLOCKS NOW. The arc field draws the other gun's
       * wedge as context, so PD-0's block repaints when PD-1 swings. This
       * `join(',')` over the whole array already covers that — it would not if
       * it were ever narrowed to the block's own gun. */
      S.pds.map((p) => Math.round((p.a * 180) / Math.PI)).join(','),
      S.pds.map((p) => Math.round((p.pri * 180) / Math.PI)).join(','),
      /* the cycle strip is discrete pips — quantise to the pip, not the phase.
       * CYCLE_PIPS comes from draw-c.js so the two cannot disagree. */
      S.pds.map((p) => Math.round((1 - p.cool / CYCLE) * CYCLE_PIPS)).join(','),
      S.pds.map((p) => (p.flash > 0 ? 1 : 0)).join(','),
      /* BOTH POOLS. The magazine alone would leave the tube bar frozen while
       * the gun visibly fires out of it — the panel would look broken in
       * exactly the case the two-pool model exists to show.
       *
       * PER LEG NOW, and the rack count is shared. `p.spares` is gone with the
       * per-gun spare pile; the rack is one number for the whole panel, so it is
       * appended once rather than per gun. The feed modes are in here because a
       * mode change repaints both bars' emphasis and moves no count at all —
       * leave them out and the panel silently ignores the control. */
      S.pds.map((p) => p.mag + '/' + p.feed.tube + p.feed.mag).join(','),
      (S.trickle.on ? 1 : 0) + ':' + S.trickle.legs.map((L) => L.resident).join('/')
        + ':' + S.rack.clips.reduce((n, c) => n + (c.rounds > 0 ? 1 : 0), 0),
      S.act ? S.act.kind + S.act.k + S.act.t.toFixed(1) : '-',
      v.hoverKey || '-', v.gesture ? v.gesture.reg.id : '-',
      v.caps ? 1 : 0,
    ].join('|'),
    alt: {
      redraw: 'signature', draw: drawWorkC,
      /* 2 dB on the meter — see the bandwidth note at MODES. The rest of the
       * panel changes only on a selection, a hover, a solo, or the lamp dial. */
      sig: (S, v) => {
        const w = v.work || {};
        const L = w.live || {};
        return [
          w.sel || '-',
          L.live ? L.state : 'off',
          Number.isFinite(L.phase) ? L.phase : '-',
          Math.round(Math.max(-90, 20 * Math.log10(Math.max(L.rms || 0, 1e-5))) / 2),
          L.solo || '-',
          Number.isFinite(L.character) ? L.character.toFixed(2) : '-',
          v.hoverKey || '-', v.caps ? 1 : 0,
        ].join('|');
      },
    },
  },
  D: {
    ppm: 620, redraw: 'signature', draw: drawD,
    /* the clock is the only live thing on the desk band and it reads whole
     * seconds, so this uploads at most 1 Hz. */
    sig: (S, v) => [Math.floor(S.t), v.caps ? 1 : 0].join('|'),
  },
  PORT: {
    ppm: 560, redraw: 'static', draw: drawPORT,
    sig: (S, v) => (v.caps ? 1 : 0) + '',
  },
  STBD: {
    ppm: 560, redraw: 'static', draw: drawSTBD,
    sig: (S, v) => (v.caps ? 1 : 0) + '',
  },
  AFT: {
    ppm: 520, redraw: 'static', draw: drawAFT,
    sig: (S, v) => (v.caps ? 1 : 0) + '',
  },
  OVHD: {
    ppm: 700, redraw: 'signature', draw: drawOVHD,
    /* ODDITY WORTH NAMING: the only signature that reads no simulation state.
     * The cabin lamp is a view value, so OVHD tracks `view`, not `S`. */
    sig: (S, v) => String(Math.round(v.lampLvl * 100)),
  },
};

/* The two halves joined, in units.js's declaration order — which is also the
 * order the panels are built and flushed in. units.js is the authority on WHICH
 * faces exist: a face with geometry and no render half is a build error rather
 * than a silently missing panel.
 *
 * `z` here is units.js's `dz`, renamed on the way in because the field is a
 * node position once it reaches A.plane(). */
export const PANELS = Object.entries(PANEL_GEOM).map(([id, g]) => {
  const r = PANEL_RENDER[id];
  if (!r) throw new Error('panels/host: units.js PANELS has no render half for ' + id);
  return { id, mount: g.mount, w: g.w, h: g.h, x: g.x, y: g.y, z: g.dz, ...r };
});

export const PANEL_BY_ID = Object.fromEntries(PANELS.map((s) => [s.id, s]));

/* ── The host ───────────────────────────────────────────────────────────────*/

/**
 * Build every panel, hang it off its mount, and return the scheduler.
 *
 * @param {object}  opts
 * @param {object}  opts.A         render/adapter.js as a namespace object
 * @param {object}  opts.renderer  from A.createRenderer(); needed only for the
 *                                 anisotropy cap A.canvasTexture reads
 * @param {object}  opts.mounts    createRoom(A).mounts
 * @param {object} [opts.theme]    tone table for the kit; defaults to PANEL_THEME
 * @param {object} [opts.view]     initial view flags (see `view` below)
 */
export function createPanelHost({ A, renderer, mounts,
                                  theme = PANEL_THEME, view = {} } = {}) {
  const missing = MOUNT_NAMES.filter((m) => !mounts || !mounts[m]);
  if (missing.length) throw new Error('panels/host: missing mounts: ' + missing.join(', '));
  if (!A) throw new Error('panels/host: the adapter namespace is required');

  const recs = [];
  const byId = Object.create(null);
  let bAccum = 0;                      // the BV clock's remainder, seconds
  const lastSig = Object.create(null); // id -> last signature string

  for (const spec of PANELS) {
    const panel = createPanel({ w: spec.w, h: spec.h, ppm: spec.ppm, theme });
    const texture = A.canvasTexture(panel.canvas, renderer);
    /* THE ONLY UPLOAD SITE IN THE BUILD. Everything above about bandwidth is
     * about how often this line runs. */
    panel.onCommit = () => A.markTextureDirty(texture);

    const node = A.plane(spec.w, spec.h, A.texMat(texture));
    node.position.set(spec.x, spec.y, spec.z);
    A.add(mounts[spec.mount], node);

    const rec = { id: spec.id, spec, panel, texture, node, w: spec.w, h: spec.h };
    recs.push(rec);
    byId[spec.id] = rec;
  }

  const host = {
    panels: recs,
    byId,
    /* View flags. Not simulation state — these are things the room knows about
     * itself. The input layer writes hover/gesture; the boot layer writes
     * caps/lampLvl. `hoverKey` is a flattened 'panel:id' the C signature reads,
     * kept alongside `hover` because the source's signature used it and a
     * string compares cheaper than two field reads per frame. */
    view: {
      caps: true,
      lampLvl: 0.62,
      hover: null,
      hoverKey: null,
      gesture: null,
      /* 'game' | 'workshop'. `work` is the audio catalogue and its live
       * snapshot, injected by app/boot.js — render/ may not import audio/. */
      mode: 'game',
      work: null,
      ...view,
    },

    dirty: new Set(PANELS.map((s) => s.id)),   // everything draws once on frame 1

    /** stats the overlay reads; bRate is BV's measured upload rate */
    stats: { draws: 0, bDraws: 0 },

    get(id) { return byId[id]; },

    setView(patch) { Object.assign(host.view, patch); return host; },

    markDirty(...ids) { for (const i of ids) host.dirty.add(i); return host; },

    /**
     * Per-frame scheduling. Owns the BV accumulator and the signature compare;
     * marks dirty, draws nothing. Call once per RENDERED frame with the real
     * frame dt — not the fixed sim step (ARCHITECTURE.md C.4): the panels are a
     * view and are allowed to be frame-rate coupled, the simulation is not.
     */
    update(S, dt) {
      const mode = host.view.mode;
      const iv = 1 / BV_HZ;
      /* THE CLOCK ONLY RUNS FOR A PANEL THAT IS ON THE CLOCK IN THIS MODE. Left
       * unconditional it would mark the workshop's node diagram dirty thirty
       * times a second and the signature below would never get to say no —
       * 0.847 MB per upload to redraw a picture that did not change. The
       * accumulator is zeroed rather than left to run while the clock is off, so
       * switching back to game mode does not fire a stale catch-up. */
      if (specFor(PANEL_BY_ID.BV, mode).redraw === 'clock') {
        bAccum += dt;
        if (bAccum >= iv) {
          /* SUBTRACT, DO NOT ZERO. Zeroing throws away the remainder, and at
           * 60 fps that is the difference between a true 30 Hz and a MEASURED
           * 24 Hz stutter. The second clause only bounds the backlog after a tab
           * stall, where catching up is pointless. */
          bAccum -= iv;
          if (bAccum > iv) bAccum = 0;
          host.dirty.add('BV');
        }
      } else {
        bAccum = 0;
      }
      for (const spec of PANELS) {
        const half = specFor(spec, mode);
        if (!half.sig) continue;
        const s = half.sig(S, host.view);
        if (s !== lastSig[spec.id]) { lastSig[spec.id] = s; host.dirty.add(spec.id); }
      }
      return host;
    },

    /**
     * Draw and upload every dirty panel. Separate from update() so the frame
     * loop can put it after the event drain and the view update, which is where
     * ARCHITECTURE.md C.4 puts it.
     * @returns {number} panels uploaded this frame
     */
    flush(S, force = false) {
      let n = 0;
      for (const rec of recs) {
        if (!force && !host.dirty.has(rec.id)) continue;
        /* draw functions do not commit — one commit site, so every upload in
         * the build is this line. The source had nine commit() calls scattered
         * through nine draw functions. */
        specFor(rec.spec, host.view.mode).draw(rec.panel, S, host.view);
        rec.panel.commit();
        host.dirty.delete(rec.id);
        if (rec.id === 'BV') host.stats.bDraws++;
        n++;
      }
      host.stats.draws += n;
      return n;
    },

    /** Full repaint. Used on a theme swap and after a resize of nothing at all —
     *  the signatures cannot see a palette change, only the caller can. */
    redrawAll(S) { return host.flush(S, true); },

    /**
     * Switch between 'game' and 'workshop'.
     *
     * THE SIGNATURE CACHE IS DROPPED, and it has to be. `lastSig` is keyed by
     * panel id and nothing else, but the two halves of a panel compute entirely
     * different strings — so a workshop signature left in the cache is compared
     * against a game signature next time round. They will differ, which is
     * harmless, right up until the day two of them collide and a panel silently
     * refuses to repaint on the first frame of a mode it has been in before.
     * Cheaper to drop the cache than to reason about that.
     */
    setMode(mode, S) {
      if (mode === host.view.mode) return host;
      host.view.mode = MODES.includes(mode) ? mode : 'game';
      for (const k of Object.keys(lastSig)) delete lastSig[k];
      host.redrawAll(S);
      return host;
    },

    setTheme(nextTheme, S) {
      for (const rec of recs) rec.panel.setTheme(nextTheme);
      return host.flush(S, true);
    },
  };

  return host;
}

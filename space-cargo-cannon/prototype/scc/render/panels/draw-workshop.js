/* render/panels/draw-workshop.js — THE AUDIO WORKSHOP, three faces of it.
 *
 * LAYER: render. Draws through gui-wireframe. No THREE. AND NO IMPORT OF
 * audio/ — ARCHITECTURE.md L.6 forbids it and check-layers.mjs enforces it. The
 * catalogue this file renders arrives on `view.work`, injected by app/boot.js,
 * which is the same shape of arrangement input/regions.js uses to get at the
 * draw files' geometry. Nothing here knows what an AudioContext is.
 *
 * ── WHAT THE MODE IS ────────────────────────────────────────────────────────
 * A DEV AREA, not gameplay. The simulation keeps running underneath — that is
 * deliberate and is most of the point: half the interesting rows in the
 * parameter table are links to live quantities (the lane phase, the field
 * intensity, the lamp dial), and a frozen room would show every one of them at
 * rest. The workshop takes over the three forward faces and leaves the desk
 * band, the walls and the overhead strip exactly as they were.
 *
 *   A   THE SOURCES      every source in the mix, grouped bed / cue / stage.
 *   BV  THE DIAGRAM      how the selected source is made — the actual node
 *                        graph, flowing DOWN the portrait screen.
 *   C   THE PARAMETERS   its parameters, and what each one is tied to.
 *
 * ── WHY THE DIAGRAM FLOWS DOWNWARD ──────────────────────────────────────────
 * A signal chain is conventionally drawn left to right, and it was, first. BV is
 * 0.664 x 1.180 m — 9:16 PORTRAIT — so a seven-stage chain across it gave each
 * node 76 mm of width, which shrank "compressor" to a 4.5 px cap height at BV's
 * 520 ppm. Unreadable, and no amount of abbreviating fixes a chain that gets
 * longer as the graph gets more interesting.
 *
 * So the catalogue's `col` (depth along the chain) runs DOWN the panel and its
 * `row` (parallel voices at the same depth) runs ACROSS. The portrait screen is
 * then working with the graph instead of against it: chains get longer downward,
 * where there is 1.18 m to spend, and the widest thing in the catalogue is five
 * parallel body modes, which is the axis with the fewest entries.
 *
 * ── THE COORDINATE CONTRACT IS THE KIT'S ────────────────────────────────────
 * Panel metres, origin bottom-left, +y UP. Every rectangle exported for the hit
 * test is in those numbers, unflipped, so a region and the draw call that paints
 * it are literally the same values (see input/pointer.js resolveHit).
 */

import { cap, hoverIs } from './host.js';

/* ════════════════════════════════════════════════════════════════════════════
   GEOMETRY SHARED WITH THE HIT-TEST LAYER — exported, never hand-copied.

   input/regions.js derives its workshop regions from `listLayout` and the two
   button rectangles. The region ids it is expected to mint:

     'WSRC:<source id>'   one source row on panel A   (listLayout)
     'WAUD'               the audition latch on C     (AUDITION_BTN)
     'WSOLO'              the solo latch on C         (SOLO_BTN)
   ═══════════════════════════════════════════════════════════════════════════ */

/** The list geometry on panel A. Rows and group headings interleave, so the y of
 *  row n depends on how many headings precede it — which is exactly why this is
 *  a function of the source array and not a table of literals. Both the draw
 *  call and the hit test call it; neither computes a y of its own. */
export function listLayout(sources) {
  const X = 0.030, W = 0.580;
  const ROW_H = 0.0200, ROW_PITCH = 0.0230, HEAD_PITCH = 0.0285;
  /* 0.778 is a BUDGET, not a taste: 28 sources in 3 groups is
   * 3 * 0.0285 + 28 * 0.0230 = 0.730 m, and panel A is 0.860 tall with a header
   * band down to 0.796 and a status line under the list. If the catalogue grows
   * past about 32 entries the list runs off the bottom — the pitches shrink
   * before the start moves, because the header band is what stops the caption
   * colliding with the count. */
  let y = 0.778;                       // top of the first line box
  let group = null;
  const heads = [], rows = [];
  for (const s of (sources || [])) {
    if (s.group !== group) {
      group = s.group;
      heads.push({ group, y: y - 0.012 });
      y -= HEAD_PITCH;
    }
    rows.push({ id: s.id, src: s, x: X, y: y - ROW_H, w: W, h: ROW_H });
    y -= ROW_PITCH;
  }
  return { x: X, w: W, heads, rows, bottom: y };
}

/** The two latches on panel C. Plain rectangles — panel metres, bottom-left. */
export const AUDITION_BTN = { x: 0.042, y: 0.150, w: 0.235, h: 0.044 };
export const SOLO_BTN = { x: 0.302, y: 0.150, w: 0.235, h: 0.044 };

/* ════════════════════════════════════════════════════════════════════════════
   SMALL HELPERS
   ═══════════════════════════════════════════════════════════════════════════ */

/* Word wrap, in CHARACTERS, for the mono face only.
 *
 * The kit has no wrap and should not grow one: `text()` deliberately shrinks to
 * fit and never reflows, because a caption that silently became two lines would
 * push whatever was under it off a panel that has no scrollbar. Wrapping is the
 * caller's business, and this is the caller.
 *
 * The character budget is arithmetic rather than a measurement: in a monospaced
 * face every advance is the same, `size` in the kit is CAP HEIGHT, and the cap
 * ratio is ~0.70, so a glyph advances about size/0.70 * 0.60 = 0.857 * size,
 * plus tracking. At tracking 0.02 that is 0.886 * size. Rounded down, so a long
 * word overhangs by less than one glyph rather than clipping. It is approximate
 * ON PURPOSE — the alternative is measuring text in a file whose whole job is
 * layout, and being one character conservative costs nothing. */
const ADVANCE = 0.886;
function wrap(str, widthM, sizeM) {
  const n = Math.max(8, Math.floor(widthM / (sizeM * ADVANCE)));
  const words = String(str == null ? '' : str).split(/\s+/).filter(Boolean);
  const out = [];
  let line = '';
  for (const w of words) {
    if (!line.length) { line = w; continue; }
    if (line.length + 1 + w.length <= n) { line += ' ' + w; continue; }
    out.push(line); line = w;
  }
  if (line.length) out.push(line);
  return out;
}

/** dB from a linear RMS, floored so a silent graph prints a number rather than
 *  −Infinity. −90 is below anything this mix produces. */
const dbOf = (lin) => (lin > 1e-5 ? 20 * Math.log10(lin) : -90);

/** The selected record, or null. Every draw function starts here, and all three
 *  tolerate `view.work` being absent — the mode can be entered before boot has
 *  finished wiring it, and a panel that throws takes the frame with it. */
function selected(view) {
  const w = view && view.work;
  if (!w || !w.sources || !w.sources.length) return null;
  return w.sources.find((s) => s.id === w.sel) || w.sources[0];
}

/* ════════════════════════════════════════════════════════════════════════════
   PANEL A — THE SOURCES
   ═══════════════════════════════════════════════════════════════════════════ */

export function drawWorkA(p, S, view) {
  const w = (view && view.work) || {};
  const sources = w.sources || [];
  const sel = w.sel;

  p.clear({ fill: 'ground' });
  cap(p, view, 0.030, p.h - 0.026, 'A · AUDIO SOURCES', 'phos');

  p.rule(0.030, 0.796, 0.610, 0.796, { tone: 'line2' });
  p.text(0.030, 0.806, `${sources.length} SOURCES`,
         { size: 0.0088, tone: 'ink3', upper: true, tracking: 0.14 });
  p.text(0.610, 0.806, 'WORKSHOP',
         { size: 0.0088, tone: 'phos', upper: true, tracking: 0.14, align: 'right' });

  if (!sources.length) {
    p.placeholder(0.030, 0.400, 0.580, 0.380, { tone: 'line2' });
    p.text(0.320, 0.580, 'NO CATALOGUE INJECTED',
           { size: 0.011, tone: 'warn', align: 'center', upper: true, tracking: 0.12 });
    return;
  }

  const L = listLayout(sources);
  const live = w.live || {};
  const gains = live.layers || {};

  for (const hd of L.heads) {
    p.text(L.x, hd.y, hd.group, { size: 0.0092, tone: 'lamp', upper: true, tracking: 0.20 });
    p.rule(L.x + 0.062, hd.y + 0.004, L.x + L.w, hd.y + 0.004, { tone: 'line' });
  }

  for (const r of L.rows) {
    const on = r.id === sel;
    const hot = hoverIs(view, 'A', 'WSRC:' + r.id);

    /* THE SELECTION IS A FILL AND A NOTCH, NOT A COLOUR ALONE. The room is lit
     * by one dimmed amber lamp and every panel is read at a slant; a row that
     * differs only in hue disappears at the far end of the list. The notch is
     * the same second channel the kit's `tiles()` uses for the same reason. */
    if (on) {
      p.frame(r.x, r.y, r.w, r.h, { tone: 'phos', fill: 'surface' });
      p.rule(r.x + 0.004, r.y + r.h / 2, r.x + 0.012, r.y + r.h / 2, { tone: 'phos', width: 0.0022 });
    } else if (hot) {
      p.frame(r.x, r.y, r.w, r.h, { tone: 'lamp' });
    }

    p.text(r.x + 0.017, r.y + 0.0055, r.src.name,
           { size: 0.0096, tone: on ? 'ink' : (hot ? 'ink2' : 'ink3'), maxW: 0.300 });

    /* The right-hand column is the layer's LIVE GAIN where there is one, and the
     * spot name otherwise. A bed layer's gain is the single most useful number
     * to see against the list — it is how you find the layer you are hearing —
     * and a cue has no standing level to show, so it says where it comes from
     * instead. */
    const g = r.src.layer ? gains[r.src.layer] : undefined;
    if (Number.isFinite(g)) {
      p.bar(r.x + 0.330, r.y + 0.005, 0.130, r.h - 0.010,
            Math.min(1, g / 0.35), { tone: on ? 'phos' : 'lamp', track: 'line', outline: null });
      p.text(r.x + 0.575, r.y + 0.0055, g.toFixed(3),
             { size: 0.0084, tone: on ? 'ink2' : 'ink3', align: 'right', tracking: 0.02 });
    } else {
      p.text(r.x + 0.575, r.y + 0.0055, r.src.where || '—',
             { size: 0.0082, tone: 'ink3', align: 'right', maxW: 0.245 });
    }
  }

  /* The floor of the list, so it reads as a bounded thing rather than as text
   * that happened to stop. */
  p.rule(L.x, L.bottom, L.x + L.w, L.bottom, { tone: 'line' });
  cap(p, view, L.x, L.bottom - 0.015,
      w.live && w.live.live ? 'CONTEXT LIVE' : 'CONTEXT NOT STARTED — PRESS AUDIO START',
      w.live && w.live.live ? 'phos' : 'warn');
}

/* ════════════════════════════════════════════════════════════════════════════
   PANEL BV — THE DIAGRAM
   ═══════════════════════════════════════════════════════════════════════════ */

/* The diagram field, panel metres. BV is 0.664 x 1.180. */
const DIA = { x: 0.030, y: 0.400, w: 0.604, h: 0.690 };

export function drawWorkBV(p, S, view) {
  p.clear({ fill: 'ground' });
  const src = selected(view);

  cap(p, view, 0.030, p.h - 0.024, 'BV · SIGNAL PATH', 'phos');

  if (!src) {
    p.placeholder(DIA.x, DIA.y, DIA.w, DIA.h, { tone: 'line2' });
    return;
  }

  p.text(0.030, 1.122, src.name,
         { size: 0.0165, tone: 'ink', weight: 600, maxW: 0.604 });
  p.rule(0.030, 1.108, 0.634, 1.108, { tone: 'line2' });

  const nodes = (src.graph && src.graph.nodes) || [];
  const edges = (src.graph && src.graph.edges) || [];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  /* ── The lattice ───────────────────────────────────────────────────────────
   * `col` is depth along the chain and runs DOWN; `row` is a parallel voice at
   * the same depth and runs ACROSS. Both extents are taken from the data rather
   * than declared, so a source with a two-node graph gets big boxes and one with
   * five parallel modes gets small ones, and neither has to be told. */
  const nCol = Math.max(1, Math.max(...nodes.map((n) => n.col)) + 1);
  const nRow = Math.max(1, Math.max(...nodes.map((n) => n.row)) + 1);
  const laneW = DIA.w / nRow;
  const stepY = DIA.h / nCol;
  const boxW = Math.min(laneW * 0.90, 0.300);
  const boxH = Math.min(stepY * 0.62, 0.064);

  const place = (n) => {
    const cx = DIA.x + (n.row + 0.5) * laneW;
    const cy = DIA.y + DIA.h - (n.col + 0.5) * stepY;
    return { cx, cy, x: cx - boxW / 2, y: cy - boxH / 2 };
  };
  const pos = Object.fromEntries(nodes.map((n) => [n.id, place(n)]));

  /* ── Edges first, so a box is never drawn over by a line ───────────────────
   * Routed as an elbow — down out of the source, across at the midpoint, down
   * into the target — rather than as a straight diagonal. Diagonals through a
   * five-lane lattice cross each other at shallow angles and become impossible
   * to follow; an elbow's corners are where the eye picks the line up again.
   * A dashed edge is a SEND or a modulation, not the signal path. */
  for (const e of edges) {
    const a = pos[e[0]], b = pos[e[1]];
    if (!a || !b) continue;
    const opt = e[2] || {};
    const tone = opt.dash ? 'lamp' : 'line2';
    const ay = a.y, by = b.y + boxH;
    const midY = (ay + by) / 2;
    p.rule(a.cx, ay, a.cx, midY, { tone, dashed: !!opt.dash });
    if (Math.abs(a.cx - b.cx) > 0.001) {
      p.rule(a.cx, midY, b.cx, midY, { tone, dashed: !!opt.dash });
    }
    p.rule(b.cx, midY, b.cx, by, { tone, dashed: !!opt.dash });

    /* An arrowhead at the target, so direction survives the elbow. */
    const ah = 0.006;
    p.rule(b.cx - ah, by + ah, b.cx, by, { tone });
    p.rule(b.cx + ah, by + ah, b.cx, by, { tone });

    if (opt.label) {
      p.text(a.cx + 0.006, midY + 0.003, opt.label,
             { size: 0.0072, tone: 'lamp', tracking: 0.06, maxW: 0.090 });
    }
  }

  /* ── The boxes ───────────────────────────────────────────────────────────── */
  for (const n of nodes) {
    const q = pos[n.id];
    p.frame(q.x, q.y, boxW, boxH, { tone: 'line2', fill: 'surface' });
    p.text(q.cx, q.y + boxH - 0.011, n.label,
           { size: 0.0098, tone: 'ink', align: 'center', maxW: boxW - 0.010 });
    if (n.sub) {
      p.text(q.cx, q.y + 0.009, n.sub,
             { size: 0.0074, tone: 'ink3', align: 'center', maxW: boxW - 0.008, tracking: 0.02 });
    }
  }

  /* ── The note ──────────────────────────────────────────────────────────────
   * Under the diagram, because it is the WHY and the diagram is the WHAT. It is
   * the one place in the workshop where the audio layer's own prose is shown
   * rather than paraphrased; audio/workshop.js's `blurb` is written to be read
   * here. */
  p.rule(0.030, 0.372, 0.634, 0.372, { tone: 'line2' });
  cap(p, view, 0.030, 0.356, 'WHY IT IS MADE THIS WAY', 'lamp');
  const lines = wrap(src.blurb, 0.596, 0.0098);
  p.rows(0.030, 0.322, 0.604, lines,
         { lineH: 0.0182, size: 0.0098, tone: 'ink2', fade: false, maxRows: 13 });

  p.rule(0.030, 0.062, 0.634, 0.062, { tone: 'line' });
  p.text(0.030, 0.036, src.file || '', { size: 0.0086, tone: 'ink3', maxW: 0.400 });
  p.text(0.634, 0.036, src.where || '',
         { size: 0.0086, tone: 'ink3', align: 'right', maxW: 0.200 });
}

/* ════════════════════════════════════════════════════════════════════════════
   PANEL C — THE PARAMETERS
   ═══════════════════════════════════════════════════════════════════════════ */

export function drawWorkC(p, S, view) {
  const w = (view && view.work) || {};
  const live = w.live || {};
  const src = selected(view);

  p.clear({ fill: 'ground' });
  cap(p, view, 0.030, p.h - 0.026, 'C · PARAMETERS & LINKS', 'phos');

  if (!src) {
    p.placeholder(0.030, 0.200, 0.520, 0.600, { tone: 'line2' });
    return;
  }

  /* ── Identity ─────────────────────────────────────────────────────────── */
  p.text(0.030, 0.796, src.name, { size: 0.0135, tone: 'ink', weight: 600, maxW: 0.520 });
  p.text(0.030, 0.772, `${src.group} · ${src.where || '—'}`,
         { size: 0.0084, tone: 'ink3', upper: true, tracking: 0.10, maxW: 0.520 });
  p.rule(0.030, 0.760, 0.550, 0.760, { tone: 'line2' });

  /* ── The parameter rows ────────────────────────────────────────────────────
   * Three registers per row, and the three-way split is the whole panel:
   *   NAME    what the parameter is called where it is set
   *   VALUE   what it is set to — in phosphor, because it is the reading
   *   LINK    what it is tied to, in amber, or "fixed" in grey
   *
   * A LINK IS AMBER AND A CONSTANT IS GREY, and that is the one thing this
   * panel is for. Half of what makes the audio layer hard to hold in your head
   * is that some of these numbers are dead constants and some of them are being
   * driven every frame by something in another file, and reading the source
   * does not tell you which without following the caller.
   *
   * Rows are laid out sequentially rather than on a fixed pitch, because a link
   * is prose of unpredictable length. The budget is checked before each row so
   * the panel truncates with a count instead of drawing off its own bottom
   * edge — which is what a fixed pitch would do the first time a link got long.
   */
  const params = src.params || [];
  const X = 0.030, W = 0.520;
  const FLOOR = 0.212;
  let y = 0.736;
  let shown = 0;

  for (const pr of params) {
    const linkLines = pr.link ? wrap(pr.link, W - 0.020, 0.0080) : [];
    const valLines = wrap(String(pr.value), W - 0.014, 0.0092);
    const need = 0.016 + valLines.length * 0.0142 + linkLines.length * 0.0122 + 0.014;
    if (y - need < FLOOR) break;

    p.text(X, y, pr.name,
           { size: 0.0088, tone: 'ink2', upper: true, tracking: 0.12, valign: 'top', maxW: W });
    y -= 0.016;

    p.rows(X + 0.008, y, W - 0.014, valLines,
           { lineH: 0.0142, size: 0.0092, tone: 'phos', fade: false, maxRows: valLines.length });
    y -= valLines.length * 0.0142;

    if (linkLines.length) {
      /* The tie-bar. A short amber rule in the left margin spanning the link
       * text: the link is the only thing on this panel with a vertical extent
       * that varies, so it gets a mark that shows how far it runs. */
      const topY = y;
      p.rows(X + 0.020, y, W - 0.026, linkLines,
             { lineH: 0.0122, size: 0.0080, tone: 'lamp', fade: false, maxRows: linkLines.length });
      y -= linkLines.length * 0.0122;
      p.rule(X + 0.012, topY - 0.002, X + 0.012, y + 0.002, { tone: 'lamp' });
    } else {
      p.text(X + 0.020, y, 'FIXED',
             { size: 0.0078, tone: 'ink3', upper: true, tracking: 0.16, valign: 'top' });
      y -= 0.0122;
    }

    y -= 0.014;
    shown++;
  }

  if (shown < params.length) {
    p.text(X, y, `+ ${params.length - shown} MORE — NOT ENOUGH PANEL`,
           { size: 0.0080, tone: 'warn', upper: true, tracking: 0.10, valign: 'top' });
  }

  /* ── The two latches ───────────────────────────────────────────────────────
   * A latch that cannot act is DRAWN DEAD rather than hidden — the opposite of
   * the console's rule next door, and deliberately so. On panel C in game mode a
   * disabled control is absent so the press falls through to camera look; here,
   * "this source cannot be auditioned" is INFORMATION (it means the source is a
   * bed layer, or that no context exists yet), and hiding the latch would make
   * the reason invisible. input/regions.js still refuses the press.
   */
  const canAud = !!src.event && !!live.live;
  const canSolo = !!src.layer && !!live.live;
  const soloOn = !!src.layer && live.solo === src.layer;

  const latch = (r, id, label, enabled, on) => {
    const hot = hoverIs(view, 'C', id) && enabled;
    p.frame(r.x, r.y, r.w, r.h, {
      tone: on ? 'phos' : (hot ? 'lamp' : (enabled ? 'line2' : 'line')),
      fill: on ? 'surface' : (hot ? 'surface' : null),
    });
    p.text(r.x + r.w / 2, r.y + 0.016, label,
           { size: 0.0094, tone: on ? 'phos' : (enabled ? (hot ? 'lamp' : 'ink2') : 'ink3'),
             align: 'center', upper: true, tracking: 0.10, maxW: r.w - 0.014 });
  };

  latch(AUDITION_BTN, 'WAUD', src.event ? 'audition' : 'no event', canAud, false);
  latch(SOLO_BTN, 'WSOLO', src.layer ? (soloOn ? 'soloed' : 'solo') : 'not a layer', canSolo, soloOn);

  /* ── The live strip ────────────────────────────────────────────────────────
   * What the graph is actually doing, right now, under everything above. The
   * RMS meter is the proof-of-signal: it is read from the analyser AFTER the
   * limiter, so it is what left the graph rather than what was sent into it.
   */
  p.rule(0.030, 0.126, 0.550, 0.126, { tone: 'line2' });
  cap(p, view, 0.030, 0.112, 'OUTPUT', 'ink3');

  const db = dbOf(live.rms || 0);
  p.bar(0.030, 0.064, 0.330, 0.026,
        Math.max(0, (db + 60) / 60), { tone: db > -6 ? 'warn' : 'phos', track: 'line', outline: 'line2' });
  p.text(0.550, 0.070, (live.live ? db.toFixed(1) + ' dB' : 'silent'),
         { size: 0.0105, tone: live.live ? 'phos' : 'ink3', align: 'right' });

  const st = [
    live.live ? String(live.state) : 'no context',
    'phase ' + (Number.isFinite(live.phase) && live.phase >= 0 ? live.phase : '—'),
    'lamp ' + (Number.isFinite(live.character) && live.character >= 0 ? live.character.toFixed(2) : '—'),
    live.solo ? 'SOLO ' + live.solo : null,
  ].filter(Boolean).join('  ·  ');
  p.text(0.030, 0.034, st, { size: 0.0084, tone: live.solo ? 'lamp' : 'ink3', maxW: 0.520 });
}

/* ════════════════════════════════════════════════════════════════════════════
   gui-wireframe.js  —  a Canvas2D drawing kit in the GUI-wireframe idiom

   WHAT THIS IS
   A zero-dependency ES module for drawing instrument panels into a <canvas>.
   The intended consumer maps those canvases onto planes in a 3D scene as
   textures — but this file knows nothing about that. It is deliberately
   renderer-agnostic: no three.js, no WebGL, no DOM beyond createElement, no
   imports of any kind. Give it a size in metres and a palette; it hands back a
   canvas with hairlines on it.

   WHAT "GUI WIREFRAME" MEANS HERE
   Not a videogame wireframe — no neon edges glowing in the dark, no bloom, no
   emissive anything. This is the look of a UI wireframe / lo-fi mockup: the
   artefact a designer hands over *before* visual design exists.
     · uniform hairline strokes, flat, 1 device px at the working resolution
     · light neutral fills with thin borders — boxes read as panels, not lamps
     · crossed-box placeholders where content has not been designed yet
     · small uppercase mono captions, generously tracked, in a muted grey
     · greeked content (rows of short bars) where the real words are not the point
     · flat level bars with a thin outline and a visible empty track
   No gradients, no shadows, no bevels, no glow. Drafting paper, not a HUD.
   When in doubt: thinner, and greyer.

   COORDINATE CONTRACT  —  the one thing to get right
   Every public method takes METRES, with the origin at the panel's BOTTOM-LEFT
   and +y pointing UP. Normal engineering orientation, NOT canvas top-left/y-down.
   A panel is authored the way it would be dimensioned on a drawing; the module
   flips and scales internally (px = m * ppm; canvasY = (h - y) * ppm).
   Rect-ish primitives take (x, y, w, h) where x,y is the BOTTOM-LEFT corner.

   DETERMINISM
   No Math.random() anywhere. The "hand-drawn" wobble in chalk() and the ragged
   line lengths in greek() are hashed out of their own coordinates, so redrawing
   the same panel twice produces identical pixels and nothing shimmers when the
   caller re-renders on every theme change or state tick.
   ═══════════════════════════════════════════════════════════════════════════ */

/* ── the tone vocabulary ──────────────────────────────────────────────────────
   Every `tone` argument in the API is one of these keys, resolved through the
   theme the caller passes in (which it reads out of its own CSS custom
   properties, so light/dark comes for free). A tone string that is not a known
   key is passed through to Canvas verbatim — handy for a one-off debug colour,
   e.g. tone:'#f0f'. */
export const FALLBACK_THEME = {
  surface: '#f5f7f5', ground: '#e9edeb', line: '#ccd3d0', line2: '#adb8b4',
  ink: '#1e2422', ink2: '#3f4a47', ink3: '#5f6a67',
  lamp: '#a94f15', phos: '#1d7460', warn: '#a8452f',
};

const MONO = "'Cascadia Code',Consolas,'SF Mono',ui-monospace,monospace";
const SANS = "'Inter','Segoe UI',system-ui,-apple-system,sans-serif";

/* House constants. HAIR is the whole idiom in one number: at the default
   900 px/m it lands on 1.08 px, which snaps to a single crisp device pixel. */
const HAIR   = 0.0012;            // default stroke width, metres
const DASH   = [0.0085, 0.0055];  // dash pattern, metres
const CAP_FB = 0.70;              // cap-height / font-size, if metrics are unavailable

/* Cap-height ratios measured once per font string and cached. Real metrics beat
   a magic number: `size` in the API is cap height in metres, and callers will
   butt captions up against hairlines expecting that to be literally true. */
const _capRatios = new Map();

const clamp   = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
const clamp01 = (v) => Number.isFinite(v) ? clamp(v, 0, 1) : 0;
const pos     = (v) => Number.isFinite(v) && v > 0;

/* ── deterministic pseudo-noise ───────────────────────────────────────────────
   FNV-1a over the coordinates, quantised to 0.1 mm first so float dust in the
   caller's arithmetic cannot change the wobble between frames. */
function _hash(...nums){
  let h = 0x811c9dc5;
  for (const n of nums){
    const v = (Number.isFinite(n) ? Math.round(n * 10000) : 0) | 0;
    h = Math.imul(h ^ (v & 0xffff), 0x01000193);
    h = Math.imul(h ^ ((v >>> 16) & 0xffff), 0x01000193);
  }
  return h >>> 0;
}
const _r01 = (...n) => (_hash(...n) % 100003) / 100003;   // 0..1
const _r11 = (...n) => _r01(...n) * 2 - 1;                // −1..1

/**
 * Build a panel.
 * @param {object} opts
 * @param {number} opts.w      panel width, METRES
 * @param {number} opts.h      panel height, METRES
 * @param {number} [opts.ppm]  pixels per metre; canvas is round(w*ppm) x round(h*ppm)
 * @param {object} [opts.theme] tone table — { surface, ground, line, line2, ink, ink2, ink3, lamp, phos, warn }
 * @returns {Panel}
 */
export function createPanel(opts = {}){
  return new Panel(opts);
}

class Panel {
  constructor({ w, h, ppm = 900, theme } = {}){
    this.w   = pos(w) ? w : 0.1;
    this.h   = pos(h) ? h : 0.1;
    this.ppm = pos(ppm) ? ppm : 900;
    this.theme = { ...FALLBACK_THEME, ...(theme || {}) };

    this.canvas = document.createElement('canvas');
    this.canvas.width  = Math.max(1, Math.round(this.w * this.ppm));
    this.canvas.height = Math.max(1, Math.round(this.h * this.ppm));
    this.ctx = this.canvas.getContext('2d');

    this.dirty = false;
    this.onCommit = null;      // caller wires this to texture.needsUpdate = true

    /* ctx.letterSpacing is Chrome-only-ish. Probe once; text() falls back to
       manual per-character placement so tracking is honoured either way. */
    this._hasLS = (() => {
      try { this.ctx.letterSpacing = '1px';
            const ok = this.ctx.letterSpacing === '1px';
            this.ctx.letterSpacing = '0px';
            return ok; }
      catch { return false; }
    })();
  }

  /* ════════════════════════════════════════════════════════════════════════
     0.  INTERNALS  —  metres → pixels, tone → colour, snapping
     ═══════════════════════════════════════════════════════════════════════ */

  /** tone key → CSS colour. Unknown strings pass through verbatim. */
  _t(tone, fallback = 'ink3'){
    if (typeof tone !== 'string' || !tone) tone = fallback;
    return this.theme[tone] ?? (tone in FALLBACK_THEME ? FALLBACK_THEME[tone] : tone);
  }
  _px(xm){ return xm * this.ppm; }                       // x: metres → px
  _py(ym){ return (this.h - ym) * this.ppm; }            // y: metres → px, FLIPPED
  _lw(wm){ return Math.max(1, Math.round((pos(wm) ? wm : HAIR) * this.ppm)); }

  /* A 1 px stroke centred on an integer boundary smears across two pixels.
     Snap odd widths to half-pixels and even widths to integers. Fills get plain
     Math.round — sharing the same rounding keeps fill and border coincident. */
  _snap(px, lwPx){
    return (Math.max(1, Math.round(lwPx)) % 2) ? Math.floor(px) + 0.5 : Math.round(px);
  }
  _dash(on){ this.ctx.setLineDash(on ? DASH.map(d => Math.max(1, d * this.ppm)) : []); }

  _font(px, { mono = true, weight = 400 } = {}){
    return `${weight} ${px}px ${mono ? MONO : SANS}`;
  }
  /** cap height px → font-size px, using the font's own metrics where possible */
  _fontPxForCap(capPx, fontAt100){
    let r = _capRatios.get(fontAt100);
    if (r === undefined){
      const c = this.ctx;
      c.save();
      c.font = fontAt100;
      const m = c.measureText('H');
      r = (m.actualBoundingBoxAscent > 0 && m.actualBoundingBoxAscent < 200)
        ? m.actualBoundingBoxAscent / 100 : CAP_FB;
      c.restore();
      _capRatios.set(fontAt100, r);
    }
    return capPx / r;
  }
  /** width of a tracked run, px. ctx.font/letterSpacing must already be set. */
  _runW(str, trackPx){
    const c = this.ctx;
    if (this._hasLS){
      // CSS letter-spacing adds space AFTER the last glyph too; discount it so
      // centre/right alignment lands on the visible run, not on the trailing air.
      return Math.max(0, c.measureText(str).width - trackPx);
    }
    const ch = [...str];
    let w = 0;
    for (const g of ch) w += c.measureText(g).width;
    return w + trackPx * Math.max(0, ch.length - 1);
  }
  /** draw a tracked run with its left edge at xPx, baseline at yPx */
  _drawRun(str, xPx, yPx){
    const c = this.ctx;
    if (this._hasLS){ c.fillText(str, xPx, yPx); return; }
    const trackPx = this._trackPx || 0;
    let x = xPx;
    for (const g of [...str]){
      c.fillText(g, x, yPx);
      x += c.measureText(g).width + trackPx;
    }
  }

  /* One rectangle routine, used by nearly everything above it. */
  _rect(x, y, w, h, { stroke = null, fill = null, lw = HAIR, dashed = false,
                      radius = 0, alpha = 1, strokeAlpha = null, fillAlpha = null } = {}){
    if (!pos(w) || !pos(h)) return;
    const c = this.ctx, lwPx = this._lw(lw);
    const x0 = this._px(x), x1 = this._px(x + w);
    const y0 = this._py(y + h), y1 = this._py(y);          // y0 = top in px
    const rPx = Math.max(0, Math.min(radius * this.ppm, (x1 - x0) / 2, (y1 - y0) / 2));

    c.save();
    if (fill){
      c.globalAlpha = alpha * (fillAlpha ?? 1);
      c.fillStyle = fill;
      this._pathRect(Math.round(x0), Math.round(y0), Math.round(x1) - Math.round(x0),
                     Math.round(y1) - Math.round(y0), rPx);
      c.fill();
    }
    if (stroke){
      c.globalAlpha = alpha * (strokeAlpha ?? 1);
      c.strokeStyle = stroke;
      c.lineWidth = lwPx;
      this._dash(dashed);
      const sx0 = this._snap(x0, lwPx), sx1 = this._snap(x1, lwPx);
      const sy0 = this._snap(y0, lwPx), sy1 = this._snap(y1, lwPx);
      this._pathRect(sx0, sy0, sx1 - sx0, sy1 - sy0, rPx);
      c.stroke();
    }
    c.restore();
  }
  _pathRect(x, y, w, h, r){
    const c = this.ctx;
    c.beginPath();
    if (r > 0.5 && typeof c.roundRect === 'function'){ c.roundRect(x, y, w, h, r); return; }
    if (r > 0.5){                                   // hand-rolled fallback
      c.moveTo(x + r, y);
      c.arcTo(x + w, y,     x + w, y + h, r);
      c.arcTo(x + w, y + h, x,     y + h, r);
      c.arcTo(x,     y + h, x,     y,     r);
      c.arcTo(x,     y,     x + w, y,     r);
      c.closePath(); return;
    }
    c.rect(x, y, w, h);
  }

  /** a single snapped hairline segment, metres in */
  _seg(x0, y0, x1, y1, { stroke, lw = HAIR, dashed = false, alpha = 1 }){
    const c = this.ctx, lwPx = this._lw(lw);
    let ax = this._px(x0), ay = this._py(y0), bx = this._px(x1), by = this._py(y1);
    // Snap only the axis a line does not travel along, so diagonals stay true.
    if (Math.abs(ay - by) < 0.51){ ay = by = this._snap(ay, lwPx); }
    if (Math.abs(ax - bx) < 0.51){ ax = bx = this._snap(ax, lwPx); }
    c.save();
    c.globalAlpha = alpha; c.strokeStyle = stroke; c.lineWidth = lwPx;
    this._dash(dashed);
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    c.restore();
  }

  /** polyline through metre-space points */
  _poly(pts, { stroke, lw = HAIR, alpha = 1, close = false, dashed = false }){
    if (!pts || pts.length < 2) return;
    const c = this.ctx;
    c.save();
    c.globalAlpha = alpha; c.strokeStyle = stroke; c.lineWidth = this._lw(lw);
    c.lineJoin = 'round'; c.lineCap = 'round';
    this._dash(dashed);
    c.beginPath();
    c.moveTo(this._px(pts[0][0]), this._py(pts[0][1]));
    for (let i = 1; i < pts.length; i++) c.lineTo(this._px(pts[i][0]), this._py(pts[i][1]));
    if (close) c.closePath();
    c.stroke();
    c.restore();
  }

  /* Arcs are emitted as metre-space polylines rather than ctx.arc, so the y-flip
     is handled by the same converter as everything else and math-convention
     angles (CCW, 0 = +x) need no sign juggling at the call site. a0 > a1 simply
     sweeps clockwise, which is what a real dial does. */
  _arcPts(cx, cy, r, a0, a1, seg){
    const n = Math.max(2, seg | 0), out = [];
    for (let i = 0; i <= n; i++){
      const a = a0 + (a1 - a0) * (i / n);
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return out;
  }
  _circle(cx, cy, r, { stroke, lw = HAIR, alpha = 1, fill = null, fillAlpha = 1 }){
    if (!pos(r)) return;
    const c = this.ctx;
    c.save();
    c.beginPath();
    c.arc(this._px(cx), this._py(cy), r * this.ppm, 0, Math.PI * 2);
    if (fill){ c.globalAlpha = alpha * fillAlpha; c.fillStyle = fill; c.fill(); }
    if (stroke){ c.globalAlpha = alpha; c.strokeStyle = stroke; c.lineWidth = this._lw(lw);
                 c.setLineDash([]); c.stroke(); }
    c.restore();
  }

  /* ════════════════════════════════════════════════════════════════════════
     1.  HOUSEKEEPING
     ═══════════════════════════════════════════════════════════════════════ */

  /** swap the palette (light/dark flip). Does not redraw — the caller does that. */
  setTheme(theme){
    this.theme = { ...FALLBACK_THEME, ...(theme || {}) };
    this.dirty = true;
    return this;
  }

  /** wipe to a flat fill; optionally stroke the panel border, inset to stay whole */
  clear({ fill = 'surface', border = null } = {}){
    const c = this.ctx;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (fill){ c.fillStyle = this._t(fill, 'surface'); c.fillRect(0, 0, this.canvas.width, this.canvas.height); }
    c.restore();
    if (border){
      const in_ = HAIR / 2;
      this._rect(in_, in_, this.w - 2 * in_, this.h - 2 * in_, { stroke: this._t(border, 'line2') });
    }
    this.dirty = true;
    return this;
  }

  /** dirty = false, and poke the caller's texture-update hook */
  commit(){
    this.dirty = false;
    if (typeof this.onCommit === 'function') this.onCommit(this);
    return this;
  }

  /* ════════════════════════════════════════════════════════════════════════
     2.  BOXES, RULES, PLACEHOLDERS  —  the wireframe's whole grammar
     ═══════════════════════════════════════════════════════════════════════ */

  /**
   * A bordered box. (x,y) is the BOTTOM-LEFT corner. If `label` is given it is
   * drawn as a small uppercase caption INSIDE the frame at its top-left, on a
   * small inset — never outside the box, never sitting on the border.
   */
  frame(x, y, w, h, { label = null, tone = 'line2', fill = null, dashed = false,
                      radius = 0, labelTone = 'ink3', labelSize } = {}){
    if (!pos(w) || !pos(h)) return this;
    this._rect(x, y, w, h, {
      stroke: this._t(tone, 'line2'),
      fill: fill ? this._t(fill, 'ground') : null,
      dashed, radius,
    });
    if (label){
      const size = pos(labelSize) ? labelSize : Math.min(0.0095, h * 0.28);
      const pad  = Math.min(0.008, w * 0.10, h * 0.14);
      this.text(x + pad, y + h - pad, String(label), {
        size, tone: labelTone, upper: true, valign: 'top',
        tracking: 0.14, maxW: Math.max(size, w - 2 * pad),
      });
    }
    this.dirty = true;
    return this;
  }

  /**
   * Type. `size` is CAP HEIGHT IN METRES (0.011 ≈ 11 mm tall caps), converted to
   * a px font size through the font's own cap ratio. `tracking` is letter
   * spacing as a multiple of the font size. `maxW` (metres) shrinks the type to
   * fit — never clips, never wraps. `alpha` is one extra beyond the named
   * options, used by rows() for its fade (see the note there).
   */
  text(x, y, str, { size = 0.011, tone = 'ink2', align = 'left', valign = 'baseline',
                    weight = 400, mono = true, upper = false, tracking = 0.06,
                    maxW = null, alpha = 1 } = {}){
    let s = str == null ? '' : String(str);
    if (upper) s = s.toUpperCase();
    if (!s.length || !pos(size)) return this;

    const c = this.ctx;
    c.save();
    const capPx = Math.max(1, size * this.ppm);
    const probe = this._font(100, { mono, weight });
    let fontPx = this._fontPxForCap(capPx, probe);
    let trackPx = fontPx * (Number.isFinite(tracking) ? tracking : 0);

    const applyFont = () => {
      c.font = this._font(fontPx, { mono, weight });
      if (this._hasLS) c.letterSpacing = `${trackPx}px`;
      this._trackPx = trackPx;
    };
    applyFont();

    let runW = this._runW(s, trackPx);

    /* Shrink-to-fit. Width is very nearly linear in font size (tracking scales
       with it too), so two corrections land inside a pixel. */
    if (pos(maxW)){
      const capW = maxW * this.ppm;
      for (let i = 0; i < 2 && runW > capW; i++){
        fontPx  = Math.max(1, fontPx * (capW / runW) * 0.999);
        trackPx = fontPx * (Number.isFinite(tracking) ? tracking : 0);
        applyFont();
        runW = this._runW(s, trackPx);
      }
    }

    /* Cap height governs vertical placement, not the font's ascent/descent —
       that is what makes captions sit predictably against a hairline. */
    const cap = fontPx * (_capRatios.get(probe) ?? CAP_FB);
    let bx = this._px(x);
    if (align === 'center') bx -= runW / 2;
    else if (align === 'right') bx -= runW;
    let by = this._py(y);
    if (valign === 'top') by += cap;
    else if (valign === 'middle') by += cap / 2;
    // 'baseline' and 'bottom' both put the baseline on y.

    c.globalAlpha = clamp01(alpha);
    c.fillStyle = this._t(tone, 'ink2');
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    this._drawRun(s, Math.round(bx), Math.round(by));
    if (this._hasLS) c.letterSpacing = '0px';
    c.restore();
    this._trackPx = 0;
    this.dirty = true;
    return this;
  }

  /** a hairline. `width` in metres. */
  rule(x0, y0, x1, y1, { tone = 'line2', width = HAIR, dashed = false } = {}){
    this._seg(x0, y0, x1, y1, { stroke: this._t(tone, 'line2'), lw: width, dashed });
    this.dirty = true;
    return this;
  }

  /** the crossed box: rect plus both diagonals. "Content goes here." */
  placeholder(x, y, w, h, { tone = 'line2', fill = null } = {}){
    if (!pos(w) || !pos(h)) return this;
    const col = this._t(tone, 'line2');
    this._rect(x, y, w, h, { stroke: col, fill: fill ? this._t(fill, 'ground') : null });
    this._seg(x, y, x + w, y + h, { stroke: col });
    this._seg(x, y + h, x + w, y, { stroke: col });
    this.dirty = true;
    return this;
  }

  /**
   * Greeked text: `lines` bars standing in for lines of type. The block hangs
   * DOWNWARD from y (y is the top of the first bar's line box), matching rows()
   * and the way text actually flows. Ragged lengths are hashed from the
   * coordinates, so they never change between redraws.
   */
  greek(x, y, w, { lines = 3, lineH = 0.016, tone = 'line2', ragged = true } = {}){
    const n = Math.max(0, Math.floor(lines));
    if (!pos(w) || !n || !pos(lineH)) return this;
    const col = this._t(tone, 'line2');
    const barH = Math.max(HAIR * 2, lineH * 0.34);
    for (let i = 0; i < n; i++){
      const top = y - i * lineH;
      const f = ragged ? 0.30 + 0.70 * _r01(x, y, w, i) : 1;
      this._rect(x, top - barH, w * f, barH, { fill: col, fillAlpha: 0.55 });
    }
    this.dirty = true;
    return this;
  }

  /* ════════════════════════════════════════════════════════════════════════
     3.  LEVELS AND GAUGES
     ═══════════════════════════════════════════════════════════════════════ */

  /** a level bar: visible empty track, flat fill to `frac`, thin outline on top */
  bar(x, y, w, h, frac, { tone = 'phos', track = 'line', vertical = false,
                          outline = 'line2' } = {}){
    if (!pos(w) || !pos(h)) return this;
    const f = clamp01(frac);
    if (track) this._rect(x, y, w, h, { fill: this._t(track, 'line'), fillAlpha: 0.55 });
    if (f > 0){
      const col = this._t(tone, 'phos');
      if (vertical) this._rect(x, y, w, h * f, { fill: col, fillAlpha: 0.85 });
      else          this._rect(x, y, w * f, h, { fill: col, fillAlpha: 0.85 });
    }
    if (outline) this._rect(x, y, w, h, { stroke: this._t(outline, 'line2') });
    this.dirty = true;
    return this;
  }

  /**
   * A round gauge. Angles are math convention (CCW, 0 = +x); the defaults run
   * a0 = 225° down to a1 = −45°, i.e. a0 > a1, which sweeps CLOCKWISE — the way
   * a real dial reads. `frac` is interpolated along that sweep, so nothing has
   * to be reversed by the caller.
   * `label` sits below the dial; `sub` (the numeric value) inside, near the bottom.
   */
  dial(cx, cy, r, frac, { tone = 'ink3', needleTone = 'ink', ticks = 9,
                          a0 = Math.PI * 1.25, a1 = -Math.PI * 0.25,
                          label = null, sub = null } = {}){
    if (!pos(r)) return this;
    const col = this._t(tone, 'ink3');
    this._circle(cx, cy, r, { stroke: col });

    const nT = Math.max(0, Math.floor(ticks));
    for (let i = 0; i < nT; i++){
      const a = nT === 1 ? a0 : a0 + (a1 - a0) * (i / (nT - 1));
      const ca = Math.cos(a), sa = Math.sin(a);
      const inR = (i === 0 || i === nT - 1) ? r * 0.80 : r * 0.86;   // ends read longer
      this._seg(cx + ca * inR, cy + sa * inR, cx + ca * r * 0.97, cy + sa * r * 0.97,
                { stroke: col, alpha: 0.9 });
    }

    const an = a0 + (a1 - a0) * clamp01(frac);
    const nc = this._t(needleTone, 'ink');
    this._seg(cx, cy, cx + Math.cos(an) * r * 0.76, cy + Math.sin(an) * r * 0.76, { stroke: nc });
    this._circle(cx, cy, Math.max(HAIR, r * 0.055), { stroke: nc, fill: nc, fillAlpha: 0.9 });

    if (sub != null) this.text(cx, cy - r * 0.55, sub, {
      size: Math.min(0.010, r * 0.34), tone: needleTone, align: 'center',
      valign: 'middle', tracking: 0.04, maxW: r * 1.5 });
    if (label != null) this.text(cx, cy - r - 0.008, label, {
      size: Math.min(0.0092, r * 0.30), tone: 'ink3', align: 'center',
      valign: 'top', upper: true, tracking: 0.14, maxW: r * 2.6 });

    this.dirty = true;
    return this;
  }

  /** the semicircular cousin: sweep π → 0, with a chord under it */
  arcGauge(cx, cy, r, frac, { tone = 'ink3', needleTone = 'ink', ticks = 9,
                              a0 = Math.PI, a1 = 0, label = null, sub = null } = {}){
    if (!pos(r)) return this;
    const col = this._t(tone, 'ink3');
    this._poly(this._arcPts(cx, cy, r, a0, a1, 44), { stroke: col });
    this._seg(cx - r, cy, cx + r, cy, { stroke: col, alpha: 0.45 });

    const nT = Math.max(0, Math.floor(ticks));
    for (let i = 0; i < nT; i++){
      const a = nT === 1 ? a0 : a0 + (a1 - a0) * (i / (nT - 1));
      const ca = Math.cos(a), sa = Math.sin(a);
      const inR = (i === 0 || i === nT - 1) ? r * 0.80 : r * 0.86;
      this._seg(cx + ca * inR, cy + sa * inR, cx + ca * r * 0.97, cy + sa * r * 0.97,
                { stroke: col, alpha: 0.9 });
    }

    const an = a0 + (a1 - a0) * clamp01(frac);
    const nc = this._t(needleTone, 'ink');
    this._seg(cx, cy, cx + Math.cos(an) * r * 0.80, cy + Math.sin(an) * r * 0.80, { stroke: nc });
    this._circle(cx, cy, Math.max(HAIR, r * 0.05), { stroke: nc, fill: nc, fillAlpha: 0.9 });

    if (sub != null) this.text(cx, cy + r * 0.22, sub, {
      size: Math.min(0.010, r * 0.30), tone: needleTone, align: 'center',
      valign: 'middle', tracking: 0.04, maxW: r * 1.5 });
    if (label != null) this.text(cx, cy - 0.008, label, {
      size: Math.min(0.0092, r * 0.26), tone: 'ink3', align: 'center',
      valign: 'top', upper: true, tracking: 0.14, maxW: r * 2.2 });

    this.dirty = true;
    return this;
  }

  /* ════════════════════════════════════════════════════════════════════════
     4.  BANKS, DIGITS, PRINTOUTS, KEYS
     ═══════════════════════════════════════════════════════════════════════ */

  /**
   * A lamp / annunciator bank filling (x,y,w,h). `states` is read ROW-MAJOR FROM
   * THE TOP-LEFT tile — states[0] is top-left — because that is how a real
   * annunciator panel is read, not how a y-up coordinate system counts.
   * A state is { tone, filled, notched, label } or a bare tone string.
   * `notched` cuts a small triangle into the tile's left edge: a second,
   * non-colour channel, so the panel still reads without hue.
   */
  tiles(x, y, w, h, cols, rows, states, { gap = 0.004, tone = 'line2', notch = true } = {}){
    const nc = Math.max(1, Math.floor(cols)), nr = Math.max(1, Math.floor(rows));
    if (!pos(w) || !pos(h)) return this;
    const g  = Math.max(0, gap);
    const tw = (w - g * (nc - 1)) / nc;
    const th = (h - g * (nr - 1)) / nr;
    if (!pos(tw) || !pos(th)) return this;
    const arr = Array.isArray(states) ? states : [];

    for (let i = 0; i < nc * nr; i++){
      const col = i % nc, row = (i - col) / nc;          // row counted from the TOP
      const tx = x + col * (tw + g);
      const ty = y + h - (row + 1) * th - row * g;       // bottom-left of this tile
      const raw = arr[i];
      const st = (typeof raw === 'string') ? { tone: raw }
               : (raw && typeof raw === 'object') ? raw : {};
      const c = this._t(st.tone, tone);

      this._rect(tx, ty, tw, th, {
        stroke: c, fill: st.filled ? c : null,
        fillAlpha: 0.20, strokeAlpha: st.filled ? 1 : 0.7,
      });

      if (notch && st.notched){
        const nd = Math.min(tw * 0.30, th * 0.42);
        this._poly([[tx, ty + th / 2 - nd], [tx + nd, ty + th / 2], [tx, ty + th / 2 + nd]],
                   { stroke: c });
      }
      if (st.label != null){
        this.text(tx + tw / 2, ty + th / 2, st.label, {
          size: Math.min(0.0080, th * 0.34), tone: st.tone ? st.tone : 'ink3',
          align: 'center', valign: 'middle', upper: true, tracking: 0.08,
          maxW: tw * 0.86,
        });
      }
    }
    this.dirty = true;
    return this;
  }

  /**
   * Digit-wheel / split-flap display: one bordered cell per character. With
   * `cells` given, the string is RIGHT-aligned into that many cells and padded
   * left with blanks (counters count up into their leading digits).
   */
  segments(x, y, w, h, str, { tone = 'ink', cells = null, boxTone = 'line2', size } = {}){
    if (!pos(w) || !pos(h)) return this;
    let ch = [...(str == null ? '' : String(str))];
    const n = pos(cells) ? Math.floor(cells) : Math.max(1, ch.length);
    if (ch.length > n) ch = ch.slice(ch.length - n);
    while (ch.length < n) ch.unshift(' ');

    const cw = w / n;
    const cap = pos(size) ? size : Math.min(h * 0.46, cw * 0.62);
    const bc = this._t(boxTone, 'line2');
    for (let i = 0; i < n; i++){
      const cx = x + i * cw;
      this._rect(cx, y, cw, h, { stroke: bc, strokeAlpha: 0.9 });
      const g = ch[i];
      if (g !== ' ') this.text(cx + cw / 2, y + h / 2, g, {
        size: cap, tone, align: 'center', valign: 'middle', tracking: 0, maxW: cw * 0.82 });
    }
    this.dirty = true;
    return this;
  }

  /**
   * A printout. arr[0] is the TOP row, at y, and each subsequent row sits lineH
   * lower. With `fade`, later rows step down in alpha (older paper, further from
   * the print head). Clipped to y − (maxRows ?? arr.length) · lineH so a long
   * array cannot run off the bottom of its housing.
   */
  rows(x, y, w, arr, { lineH = 0.014, size = 0.0085, tone = 'ink3',
                       fade = true, maxRows = null } = {}){
    const list = Array.isArray(arr) ? arr : [];
    const n = Math.max(0, Math.floor(pos(maxRows) ? Math.min(maxRows, list.length) : list.length));
    const budget = Math.max(0, Math.floor(pos(maxRows) ? maxRows : list.length));
    if (!n || !pos(lineH) || !pos(w)) return this;

    const c = this.ctx;
    c.save();
    const top = this._py(y), bot = this._py(y - budget * lineH);
    c.beginPath();
    c.rect(Math.round(this._px(x)) - 1, Math.round(top) - 1,
           Math.round(w * this.ppm) + 2, Math.round(bot - top) + 2);
    c.clip();
    for (let i = 0; i < n; i++){
      // alpha goes through text()'s own option — text() normalises the context
      // state on entry, so a globalAlpha set out here would be thrown away.
      const a = fade ? clamp(1 - i * (0.70 / Math.max(1, budget - 1)), 0.30, 1) : 1;
      this.text(x, y - i * lineH, list[i] == null ? '' : String(list[i]), {
        size, tone, valign: 'top', tracking: 0.02, maxW: w, alpha: a });
    }
    c.restore();
    this.dirty = true;
    return this;
  }

  /** a grid of key squares; `labels` row-major from the TOP-LEFT key */
  keypad(x, y, w, h, cols, rows, { tone = 'line2', labels = null, gap = 0.006 } = {}){
    const nc = Math.max(1, Math.floor(cols)), nr = Math.max(1, Math.floor(rows));
    if (!pos(w) || !pos(h)) return this;
    const g  = Math.max(0, gap);
    const kw = (w - g * (nc - 1)) / nc;
    const kh = (h - g * (nr - 1)) / nr;
    if (!pos(kw) || !pos(kh)) return this;
    const col = this._t(tone, 'line2');
    const lab = Array.isArray(labels) ? labels : null;

    for (let i = 0; i < nc * nr; i++){
      const c = i % nc, row = (i - c) / nc;
      const kx = x + c * (kw + g);
      const ky = y + h - (row + 1) * kh - row * g;
      this._rect(kx, ky, kw, kh, { stroke: col, radius: Math.min(kw, kh) * 0.10 });
      const t = lab ? lab[i] : null;
      if (t != null && String(t).length) this.text(kx + kw / 2, ky + kh / 2, t, {
        size: Math.min(0.0095, kh * 0.34), tone: 'ink2', align: 'center',
        valign: 'middle', upper: true, tracking: 0.06, maxW: kw * 0.80 });
    }
    this.dirty = true;
    return this;
  }

  /**
   * The bearing-strip primitive. `n` cells across w, `values` an array of n
   * numbers 0..1.
   *
   * EACH CELL ENCODES ITS VALUE BY FILL DENSITY / ALPHA ONLY — never by height,
   * never by size. There is a design rule under this: strength is the only
   * channel the instrument is allowed to carry, so a cell that grew would be
   * smuggling in a second channel and would be wrong. Every socket is
   * full-height, always, whatever the value.
   *
   * `floor` is the alpha of the empty socket outline and the bottom of the fill
   * ramp — raise it (~0.15–0.20) if empty sockets need to read from a distance.
   */
  strip(x, y, w, h, n, values, { tone = 'lamp', track = 'line',
                                 gap = 0.0015, floor = 0.06 } = {}){
    const nc = Math.max(1, Math.floor(n));
    if (!pos(w) || !pos(h)) return this;
    const g  = Math.max(0, gap);
    const cw = (w - g * (nc - 1)) / nc;
    if (!pos(cw)) return this;
    const fl  = clamp01(floor);
    const col = this._t(tone, 'lamp');
    const trk = this._t(track, 'line');
    const vals = Array.isArray(values) ? values : [];

    for (let i = 0; i < nc; i++){
      const cx = x + i * (cw + g);
      const v = clamp01(vals[i]);                       // short arrays pad with 0
      // full-height socket, always the same size
      this._rect(cx, y, cw, h, { stroke: trk, strokeAlpha: fl });
      // and the only thing that ever changes: how densely it is filled
      const a = fl + (1 - fl) * Math.pow(v, 0.80);
      if (v > 0) this._rect(cx, y, cw, h, { fill: col, fillAlpha: a });
    }
    this.dirty = true;
    return this;
  }

  /* ════════════════════════════════════════════════════════════════════════
     5.  CHALK  —  the one hand-made mark on a machine-made panel
     ═══════════════════════════════════════════════════════════════════════ */

  /**
   * A wobbly polyline, for chalk marks the crew put on the panel themselves.
   * The wobble is HASHED FROM THE COORDINATES, not Math.random() — the same
   * mark redrawn is the same pixels, so it does not shimmer on every frame.
   */
  chalk(x0, y0, x1, y1, { tone = 'ink2', jitter = 0.0015 } = {}){
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (!pos(len)) return this;
    const nx = -dy / len, ny = dx / len;                 // unit normal
    const segs = clamp(Math.round(len / 0.018), 3, 28);
    const j = Number.isFinite(jitter) ? jitter : 0;
    const pts = [];
    for (let i = 0; i <= segs; i++){
      const t = i / segs;
      // taper the wobble to nothing at the ends so the mark still hits its marks
      const taper = Math.sin(Math.PI * t);
      const off = _r11(x0, y0, x1, y1, i) * j * taper;
      const drift = _r11(x1, y0, i, x0) * j * 0.35 * taper;   // slight along-axis creep
      pts.push([x0 + dx * t + (dx / len) * drift + nx * off,
                y0 + dy * t + (dy / len) * drift + ny * off]);
    }
    this._poly(pts, { stroke: this._t(tone, 'ink2'), lw: HAIR * 1.4, alpha: 0.9 });
    this.dirty = true;
    return this;
  }
}

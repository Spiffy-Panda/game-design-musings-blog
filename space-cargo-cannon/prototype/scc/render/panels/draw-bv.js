/* render/panels/draw-bv.js — PANEL BV, the centre screen. 9:16 portrait, and the
 * only surface in the room that redraws on a clock rather than on a change.
 *
 * LAYER: render. Reads core/, writes the panel's raw Canvas2D context. No THREE.
 *
 * ── THIS FILE DELIBERATELY ESCAPES THE KIT ──────────────────────────────────
 * gui-wireframe is a drafting kit: hairlines, boxes, captions, metres, y UP.
 * The play area is none of those things — it is a field of polygons in design
 * units with y DOWN, and expressing it through the kit would mean flipping
 * every rock's y at every call site. So the whole canvas IS the viewport, drawn
 * under ONE transform:
 *
 *     ctx.scale(ppm * K, ppm * K)      // 1 unit = 1 design unit, y DOWN
 *
 * That single line is the only place the two coordinate conventions in this
 * build meet. Everything below it is in tuning.js's design units and the tuning
 * block never learns that the panel got bigger — K folds the physical size of
 * the screen into the transform. TEXT IS THE EXCEPTION: type is authored in px,
 * so the float labels unwind the transform and push their coordinates through
 * by hand (see the DPU block at the bottom).
 *
 * SIM STATE READ (core/sim/state.js did not exist when this was written — these
 * are ASSUMPTIONS taken from the source prototype's `G`, which the sim is being
 * ported from). All positions are DESIGN UNITS, y DOWN, origin top-left of the
 * play field:
 *   S.stars[]  { x, y, z, r }            z is the parallax depth, scales r
 *   S.pds[]    { a, pri, flash }         a = arc centreline, radians from
 *                                        straight up, +ve to starboard;
 *                                        pri = priority offset from a, |pri|<=HW
 *   S.rocks[]  { x, y, r, rot, hp, max, k, lit, pts[], bite[] }
 *                pts[] per-vertex radius multipliers (the silhouette)
 *                bite[] per-vertex damage threshold 0..1 (which lump goes first)
 *                k      kind index into tuning.KIND; truthy = big
 *                lit    0..1, "in a wedge" highlight, decays
 *   S.shots[]  { x, y, t }               t = age in seconds
 *   S.parts[]  { x, y, r, t, life }
 *   S.floats[] { x, y, txt, t }
 */

import { ROOM, VIEWPORT } from '../../core/units.js';
import { VW, VH, SHIP, REACH, HW } from '../../core/tuning.js';
import { clamp01 } from '../../core/math.js';

/* Design units -> panel metres. The viewport is authored 9:16 in a fixed
 * VW x VH space and stretched onto whatever physical size the room allows;
 * K is the whole of that conversion. 0.664 / 0.45 = 1.4756 today. */
export const K = VIEWPORT.w / VW;

/* ── The wedge colour ────────────────────────────────────────────────────────
 * The source hard-coded '85,201,159' — ROOM.phos re-encoded as decimal RGB,
 * with no note that it was a duplicate. Derived from the palette instead, so a
 * palette change cannot leave the play area on the old green. The wedges are
 * drawn with PLAIN alpha (not 'lighter'), so overlap compounds and reads
 * brighter — that overlap is the first thing this screen has to communicate. */
const WEDGE = rgbTriplet(ROOM.phos);

function rgbTriplet(hex) {
  const s = String(hex).replace('#', '');
  const n = s.length === 3
    ? parseInt(s[0] + s[0] + s[1] + s[1] + s[2] + s[2], 16)
    : parseInt(s, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}
const wedgeA = (a) => `rgba(${WEDGE},${a})`;

/* ── View-only constants ─────────────────────────────────────────────────────
 * These are NOT balance numbers and are not in tuning.js, but each mirrors a
 * lifetime the simulation owns. If core/sim/ ends up naming them, import from
 * there and delete these — a fade that outlives its particle looks like a bug
 * in the simulation and gets debugged in the wrong file.
 * INVENTED as named constants; the source had them as bare literals. */
const SHOT_FADE_S  = 0.10;   // a shot stroke's whole life
const FLOAT_LIFE_S = 1.4;    // a money label's whole life
const FLOAT_FADE_S = 0.8;    // ...of which the last 0.8 s is the fade out

/* Rock greys. Deliberately outside ROOM: the palette is the pod's interior and
 * these are objects seen through a screen, lit by nothing. */
const ROCK_BIG = '#b3bfba', ROCK_SMALL = '#77837e';

export function drawBV(p, S, _view) {
  const ppm = p.ppm, c = p.ctx;

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.scale(ppm * K, ppm * K);               // 1 unit = 1 design unit, y DOWN
  c.lineJoin = 'round';

  c.fillStyle = ROOM.void;
  c.fillRect(0, 0, VW, VH);

  /* ── stars ─────────────────────────────────────────────────────────────── */
  c.fillStyle = ROOM.ink3;
  c.globalAlpha = 0.30;
  for (const s of S.stars) {
    c.beginPath(); c.arc(s.x, s.y, s.r * s.z, 0, 6.2832); c.fill();
  }
  c.globalAlpha = 1;

  /* ── the wedges ──────────────────────────────────────────────────────────
   * Screen bearing of an arc at angle `a` is (sin a, -cos a): angles are
   * measured from straight UP and y is DOWN, so the -PI/2 below is what turns a
   * bearing-from-up into a canvas arc angle. Fills first, then every outline,
   * so an outline is never buried under the other PD's fill. */
  for (const pd of S.pds) {
    const a0 = pd.a - HW - Math.PI / 2, a1 = pd.a + HW - Math.PI / 2;
    c.fillStyle = wedgeA(0.115);
    c.beginPath();
    c.moveTo(SHIP.x, SHIP.y);
    c.arc(SHIP.x, SHIP.y, REACH, a0, a1);
    c.closePath();
    c.fill();
  }
  c.lineWidth = 0.0016;
  c.strokeStyle = wedgeA(0.45);
  for (const pd of S.pds) {
    const a0 = pd.a - HW - Math.PI / 2, a1 = pd.a + HW - Math.PI / 2;
    c.beginPath(); c.arc(SHIP.x, SHIP.y, REACH, a0, a1); c.stroke();
    c.beginPath(); c.moveTo(SHIP.x, SHIP.y);
    c.lineTo(SHIP.x + Math.sin(pd.a - HW) * REACH, SHIP.y - Math.cos(pd.a - HW) * REACH);
    c.stroke();
    c.beginPath(); c.moveTo(SHIP.x, SHIP.y);
    c.lineTo(SHIP.x + Math.sin(pd.a + HW) * REACH, SHIP.y - Math.cos(pd.a + HW) * REACH);
    c.stroke();
  }

  /* ── the barrels ─────────────────────────────────────────────────────────
   * A short spoke down each wedge's centre line, lit while firing. This is the
   * only place the two guns are physically distinguishable on this screen. */
  c.lineCap = 'round';
  for (const pd of S.pds) {
    const sx = Math.sin(pd.a), sy = -Math.cos(pd.a);
    c.strokeStyle = pd.flash > 0 ? `rgb(${WEDGE})` : ROOM.ink2;
    c.lineWidth = 0.0075;
    c.beginPath();
    c.moveTo(SHIP.x + sx * 0.020, SHIP.y + sy * 0.020);
    c.lineTo(SHIP.x + sx * 0.050, SHIP.y + sy * 0.050);
    c.stroke();
  }

  /* ── THE PRIORITY POINT ──────────────────────────────────────────────────
   * A caret on the arc face at pd.a + pd.pri, showing where inside its arc this
   * PD is concentrating. It is a READOUT, NOT A HANDLE: there is nothing to grab
   * on this screen. Both knobs live on the panel-C console, which is the whole
   * point of the console pass — the game is played on a panel, not on the
   * screen showing the panel's effect. */
  for (const pd of S.pds) {
    const aim = pd.a + pd.pri, sa = Math.sin(aim), ca = Math.cos(aim);
    const r0 = REACH - 0.030, r1 = REACH - 0.004;
    c.strokeStyle = wedgeA(0.85);
    c.lineWidth = 0.0030;
    c.beginPath();
    c.moveTo(SHIP.x + sa * r0, SHIP.y - ca * r0);
    c.lineTo(SHIP.x + sa * r1, SHIP.y - ca * r1);
    c.stroke();
    /* a small open chevron at the tip, so it reads as a pointer not a spoke */
    const w2 = 0.014;
    c.lineWidth = 0.0024;
    c.beginPath();
    c.moveTo(SHIP.x + Math.sin(aim - w2) * r0, SHIP.y - Math.cos(aim - w2) * r0);
    c.lineTo(SHIP.x + sa * r1, SHIP.y - ca * r1);
    c.lineTo(SHIP.x + Math.sin(aim + w2) * r0, SHIP.y - Math.cos(aim + w2) * r0);
    c.stroke();
  }
  c.lineCap = 'butt';

  /* ── the pod ─────────────────────────────────────────────────────────────
   * Static, pointing up, in the bottom third. It NEVER moves — tuning.SHIP is a
   * constant and the whole game is what comes at it, not where it goes. */
  c.fillStyle = ROOM.ink;
  c.beginPath();
  c.moveTo(SHIP.x, SHIP.y - 0.019);
  c.lineTo(SHIP.x + 0.014, SHIP.y + 0.014);
  c.lineTo(SHIP.x - 0.014, SHIP.y + 0.014);
  c.closePath();
  c.fill();

  /* ── rocks ───────────────────────────────────────────────────────────────
   * Damage is drawn two ways, because a big rock CANNOT be destroyed and needs
   * to look worked-over without ever looking nearly dead:
   *   · the silhouette is chewed inward vertex by vertex, in bite[] order, so
   *     the same rock always loses the same lump first;
   *   · cracks are clipped INSIDE the polygon, which is what the c.clip() is
   *     for — they read as fissures, not as scratches on the glass. */
  for (const rk of S.rocks) {
    const f = Math.max(0, rk.hp / rk.max), dmg = 1 - f;

    if (rk.lit > 0.05) {
      c.strokeStyle = wedgeA((0.40 * rk.lit).toFixed(2));
      c.lineWidth = 0.0016;
      c.beginPath(); c.arc(rk.x, rk.y, rk.r * 1.30, 0, 6.2832); c.stroke();
    }

    c.save();
    c.translate(rk.x, rk.y);
    c.rotate(rk.rot);
    c.beginPath();
    for (let k = 0; k < rk.pts.length; k++) {
      const ang = (k / rk.pts.length) * 6.2832;
      const chew = clamp01((dmg - rk.bite[k]) * 2.6);
      const rr = rk.r * rk.pts[k] * (1 - 0.55 * chew);
      if (k === 0) c.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else         c.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    c.closePath();
    c.fillStyle = rk.k ? ROCK_BIG : ROCK_SMALL;
    c.globalAlpha = 0.78 + 0.22 * f;
    c.fill();
    c.globalAlpha = 1;
    c.clip();
    if (dmg > 0.10) {
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.lineWidth = Math.max(0.0014, rk.r * 0.10);
      for (let q = 0; q < 3; q++) {
        const ca = rk.bite[q] * 6.2832 + q * 2.1;
        const ln = rk.r * 0.90 * Math.min(1, dmg * 1.4);
        c.beginPath();
        c.moveTo(Math.cos(ca) * rk.r * 0.10, Math.sin(ca) * rk.r * 0.10);
        c.lineTo(Math.cos(ca + 0.42) * ln, Math.sin(ca + 0.42) * ln);
        c.stroke();
      }
    }
    c.restore();
  }

  /* ── the shots ───────────────────────────────────────────────────────────
   * One thin bright stroke per discharge, from the muzzle to where it landed.
   * They fade rather than travel: at CYCLE 0.42 s there are only ever a handful
   * alive, and a travelling projectile would have to be simulated for a hit
   * that is already resolved. */
  c.lineCap = 'round';
  for (const s of S.shots) {
    const al = 1 - s.t / SHOT_FADE_S;
    c.strokeStyle = wedgeA((0.85 * al).toFixed(2));
    c.lineWidth = 0.0026;
    c.beginPath();
    c.moveTo(SHIP.x, SHIP.y - 0.006);
    c.lineTo(s.x, s.y);
    c.stroke();
  }
  c.lineCap = 'butt';

  /* ── particles ───────────────────────────────────────────────────────────*/
  c.fillStyle = ROOM.ink3;
  for (const pt of S.parts) {
    c.globalAlpha = (1 - pt.t / pt.life) * 0.8;
    c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, 6.2832); c.fill();
  }
  c.globalAlpha = 1;

  /* ── floating money ──────────────────────────────────────────────────────
   * THE ONE PLACE THE TRANSFORM IS UNWOUND. Type is authored in px — a font
   * size expressed in design units would be 0.020, and Canvas would round it to
   * zero before the transform ever scaled it up. So the scale is inverted and
   * the coordinates are pushed through by hand, which lands a 0.020 du cap
   * either way. */
  const DPU = ppm * K;                      // device px per design unit
  c.font = '600 ' + (0.020 * DPU).toFixed(1) + 'px ' +
           "'Inter','Segoe UI',system-ui,-apple-system,sans-serif";
  c.textAlign = 'center';
  c.fillStyle = ROOM.phos;
  c.save();
  c.scale(1 / DPU, 1 / DPU);
  for (const fl of S.floats) {
    c.globalAlpha = clamp01((FLOAT_LIFE_S - fl.t) / FLOAT_FADE_S);
    c.fillText(fl.txt, fl.x * DPU, fl.y * DPU);
  }
  c.restore();
  c.globalAlpha = 1;
  c.textAlign = 'left';

  c.restore();

  /* Nothing above went through a Panel method, so the kit's own dirty flag was
   * never set. commit() uploads unconditionally and does not read it, so this
   * changes no behaviour today — it is set so that `panel.dirty` does not lie
   * about BV to anything that inspects it later. */
  p.dirty = true;
}

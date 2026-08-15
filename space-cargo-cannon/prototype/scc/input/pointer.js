/* input/pointer.js — raycast -> panel metres -> region dispatch, and the camera
 * look that everything else falls through to.
 *
 * LAYER: input. Imports core/ only, plus the DOM. See ARCHITECTURE.md L.6 —
 * input/ may not import from render/ or audio/.
 *
 * ───────────────────────────────────────────────────────────────────────────────
 * THE INJECTION CONTRACT.  app/boot.js is written against this; it is the whole
 * public surface of this file. Raycasting needs three.js and three.js lives in
 * render/, which L.6 puts out of reach, so everything that touches a mesh or a
 * camera arrives as an argument. boot is the one module allowed to see both
 * layers, so boot supplies them.
 *
 *   createPointer({ el, regions, raycast, view, markDirty, camera })
 *
 *   el         the DOM element that receives pointer and wheel events (the
 *              renderer's canvas, or the div wrapping it). Pointer capture and
 *              the cursor are set on this element.
 *
 *   regions    Map<panelId, Region[]> — exactly what input/regions.js
 *              createRegions() returns. Not read until a hit lands, so boot may
 *              build it before the meshes exist.
 *
 *   raycast    (clientX, clientY) -> hit | null
 *              boot's job, because it is the only THREE call in the loop. It
 *              must intersect EVERY candidate together and return the NEAREST
 *              one, in one of three forms:
 *
 *                null                          nothing was hit
 *                { panel: <id>, uv:{x,y},      the nearest hit is a panel; uv is
 *                  size:{w,h} }                the intersection's texture uv and
 *                                              size is that panel's metre extent
 *                { panel: null }               the nearest hit is something else
 *                                              — a fixture, a mount, the chair
 *
 *              The third form is how OCCLUSION works: a fixture standing in
 *              front of a panel is the nearest hit, so it reports `panel: null`
 *              and this file returns no region. Nothing here maintains a
 *              registry of occluders. The source declared a `HITMESH` array,
 *              exported it, and tested every hit against it — but never pushed
 *              anything into it, so the entire occlusion path was dead code and
 *              the claim it made was untestable. It is not carried forward. If
 *              boot's raycast intersects only the panel meshes, occlusion simply
 *              does not happen, and there is no dormant machinery pretending
 *              otherwise.
 *
 *   view       the panel host's view object. This file WRITES two fields on it
 *              and reads neither:
 *                view.hover    null | { panel, id, reg, cursor, px, py }
 *                view.gesture  null | { reg, x0, y0, dx, dy, v0, moved, detent }
 *              render/panels/host.js's hoverIs(view,panel,id) reads
 *              `view.hover.panel` / `.id`, and draggingIs reads
 *              `view.gesture.reg.panel` / `.reg.id`. Those four accesses are the
 *              whole coupling; the shapes above satisfy them.
 *
 *   markDirty  (panelId) => void. The host's dirty-scheduler entry point. Called
 *              when a hover arrives, when a hover leaves, and after every drag —
 *              a control's own affordance is the one thing that changes without
 *              the simulation changing, so nothing else would repaint it.
 *
 *   camera     a mutable record { yaw, pitch, fov, aim() }, angles in radians,
 *              fov in degrees. This file writes yaw/pitch/fov and then calls
 *              aim(); it never touches a THREE camera. Limits are applied HERE
 *              rather than inside aim() so that the clamp and the gain that
 *              feeds it stay in the same place.
 * ───────────────────────────────────────────────────────────────────────────────
 */

import { clamp } from '../core/math.js';

/* ── Pointer ergonomics. This layer's own numbers; they exist nowhere else. ── */

/* A CLICK IS A PRESS THAT DID NOT TRAVEL. 4 px, carried across from the source.
 * Above it the press was a drag, and a drag must not also fire the click — a
 * latch that triggers at the end of a knob-adjacent slip is a mis-hit the player
 * cannot see coming. */
const CLICK_PX = 4;

/* Hover resolve rate. A raycast per pointermove at trackpad rates is dozens of
 * intersects a frame for a result that only ever feeds a highlight. 33 ms is
 * ~30 Hz, the same tier the panel host repaints at. */
const HOVER_MS = 33;

/* Camera look. Radians per CSS pixel; drag right turns the view right. The pitch
 * clamp stops just short of vertical: past ~1.15 rad the horizon leaves the
 * frame entirely and there is nothing in the room above it to look at. */
const LOOK_GAIN = 0.0042;
const PITCH_LIMIT = 1.15;

/* Wheel zoom, in degrees of field of view per notch. Sign only — a wheel's
 * deltaY magnitude is a different number on every platform and on some of them
 * a different number per gesture, so reading it makes zoom speed a property of
 * the mouse driver. */
const FOV_STEP = 3;
const FOV_MIN = 40, FOV_MAX = 100;

export function createPointer({ el, regions, raycast, view, markDirty, camera }) {
  /* Camera-look state. `look` is true between a press that hit nothing grabbable
   * and its release. */
  let look = false, lx = 0, ly = 0;
  let lastHover = 0;
  let capturedId = null;

  view.hover = null;
  view.gesture = null;
  let hoverKey = null;

  /* ── Resolve a screen position to a LIVE region, or null ───────────────────
   * UV -> PANEL METRES WITH NO FLIP: px = uv.x * w, py = uv.y * h. The drawing
   * kit's contract is origin bottom-left with +y up, and a texture's uv origin
   * is also bottom-left, so the two already agree. That agreement is the entire
   * reason regions can be authored in the same numbers as the draw calls, and
   * inserting a `1 - uv.y` here to "correct" it is the one change that would
   * break every rectangle in input/regions.js at once. */
  function resolveHit(clientX, clientY) {
    const hit = raycast(clientX, clientY);
    if (!hit || !hit.panel || !hit.uv) return null;

    const px = hit.uv.x * hit.size.w;
    const py = hit.uv.y * hit.size.h;

    const list = regions.get(hit.panel);
    if (!list) return null;

    for (const rg of list) {
      if (px < rg.x0 || px > rg.x1 || py < rg.y0 || py > rg.y1) continue;
      /* Not `continue` — the first region whose rectangle contains the point
       * consumes the point whether or not it is live. Regions on a panel do not
       * overlap, so this is only ever the region the player is pointing at, and
       * falling through to a second one underneath a dead control would let a
       * disabled button leak presses to whatever happened to be behind it. */
      if (rg.live && !rg.live()) return null;
      return { reg: rg, panel: rg.panel, id: rg.id, cursor: rg.cursor, px, py };
    }
    return null;
  }

  /* ── Press ────────────────────────────────────────────────────────────────── */
  function onDown(e) {
    const h = resolveHit(e.clientX, e.clientY);
    if (h && (h.reg.onDrag || h.reg.onClick)) {
      view.gesture = {
        reg: h.reg,
        x0: e.clientX, y0: e.clientY,
        dx: 0, dy: 0,
        v0: h.reg.valueAt ? h.reg.valueAt() : 0,
        moved: 0,
        detent: undefined,
      };
      capture(e.pointerId);
      el.style.cursor = h.reg.cursor || 'grabbing';
      markDirty(h.reg.panel);
      return;
    }
    /* Nothing grabbable under the pointer — fall through to camera look. This is
     * what makes an absent control cheaper than a disabled one: the press does
     * something instead of being eaten. */
    look = true; lx = e.clientX; ly = e.clientY;
    el.style.cursor = 'grabbing';
    capture(e.pointerId);
  }

  /* ── Move ─────────────────────────────────────────────────────────────────── */
  function onMove(e) {
    const g = view.gesture;
    if (g) {
      g.dx = e.clientX - g.x0;
      g.dy = e.clientY - g.y0;
      /* the HIGH-WATER travel, not the current distance: a drag that wanders out
       * and comes back to the press point is still a drag, not a click. */
      g.moved = Math.max(g.moved, Math.hypot(g.dx, g.dy));
      if (g.reg.onDrag) { g.reg.onDrag(g); markDirty(g.reg.panel); }
      return;
    }

    if (look) {
      camera.yaw += (e.clientX - lx) * LOOK_GAIN;
      camera.pitch -= (e.clientY - ly) * LOOK_GAIN;
      camera.pitch = clamp(camera.pitch, -PITCH_LIMIT, PITCH_LIMIT);
      lx = e.clientX; ly = e.clientY;
      camera.aim();
      return;
    }

    const now = performance.now();
    if (now - lastHover < HOVER_MS) return;
    lastHover = now;

    const h = resolveHit(e.clientX, e.clientY);
    const key = h ? h.panel + ':' + h.id : null;
    if (key === hoverKey) return;

    /* BOTH panels are marked, the one being left and the one being entered.
     * Marking only the new one leaves the old panel's affordance lit on a
     * texture that has no further reason to be re-uploaded, and it stays lit
     * until something unrelated happens to dirty it. */
    const before = view.hover;
    view.hover = h; hoverKey = key;
    if (before) markDirty(before.panel);
    if (h) markDirty(h.panel);

    /* The cursor says only THAT a target exists, never WHICH. */
    el.style.cursor = h ? (h.cursor || '') : '';
  }

  /* ── Release ──────────────────────────────────────────────────────────────── */
  function onUp(e) {
    const g = view.gesture;
    if (g) {
      if (g.moved < CLICK_PX && g.reg.onClick) g.reg.onClick(g);
      markDirty(g.reg.panel);
      view.gesture = null;
    }
    look = false;
    el.style.cursor = '';
    release(e && e.pointerId);
  }

  /* Capture so a gesture that leaves the canvas keeps delivering. The browser
   * releases implicitly on pointerup, but not on every path out of a gesture
   * (a lost capture, a disposed listener set), so it is released explicitly. */
  function capture(id) {
    try { el.setPointerCapture(id); capturedId = id; } catch { /* unsupported */ }
  }
  function release(id) {
    const target = id != null ? id : capturedId;
    if (target == null) return;
    try { el.releasePointerCapture(target); } catch { /* already released */ }
    capturedId = null;
  }

  /* ── Wheel ────────────────────────────────────────────────────────────────── */
  function onWheel(e) {
    /* passive:false plus preventDefault, or the page scrolls under the canvas on
     * every zoom. The listener option and the call are a pair; neither works
     * alone. */
    e.preventDefault();
    camera.fov = clamp(camera.fov + Math.sign(e.deltaY) * FOV_STEP, FOV_MIN, FOV_MAX);
    camera.aim();
  }

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false });

  return {
    /* Drop every listener and end any gesture in flight. For a teardown or a
     * hot reload; the prototype never calls it, but a listener set with no way
     * off an element is how a reload ends up with two of everything. */
    dispose() {
      onUp(null);
      view.hover = null; hoverKey = null;
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('wheel', onWheel);
    },
  };
}

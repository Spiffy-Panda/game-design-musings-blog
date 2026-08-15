/* app/boot.js — wiring and the frame loop.
 *
 * LAYER: app. The ONLY file allowed to see every other layer at once. That is
 * what it is for: render/, audio/ and input/ are forbidden from importing each
 * other (ARCHITECTURE.md L.6), so the place they meet has to be somewhere, and
 * this is it. Everything here is either construction or the loop — no game
 * rules, no geometry, no synthesis. If logic starts accumulating in this file
 * it belongs in a layer.
 *
 * THE LOOP IS CONTRACT C.4 and its shape is not negotiable:
 *
 *   accumulate real dt, clamped
 *   while (acc >= FIXED_DT) step(S, FIXED_DT, bus)
 *   drain the bus
 *   update view from S
 *   draw dirty panels
 *   render
 *
 * The simulation runs at a FIXED step and the renderer at a variable one. The
 * old build stepped the sim inside the render callback at whatever dt the frame
 * happened to take, which made the shot cycle quantise to the frame rate (~4%
 * jitter at 60 Hz on a 0.42 s cycle) and made particle drag frame-rate
 * dependent. Both are gone by construction here, and determinism — the property
 * the seeded RNG exists to provide — is only true because of this.
 */

import * as A from '../render/adapter.js';
import { createRoom } from '../render/room.js';
import { createFixtures } from '../render/fixtures.js';
import { createPanelHost } from '../render/panels/host.js';
import { KNOB, EXCH } from '../render/panels/draw-c.js';
import { PATCH_BTN } from '../render/panels/draw-a.js';

import { createRegions } from '../input/regions.js';
import { createPointer } from '../input/pointer.js';

import { createAudio } from '../audio/cues.js';

import { createBus } from '../core/events.js';
import { createState } from '../core/sim/state.js';
import { step } from '../core/sim/step.js';
import { setTrickle } from '../core/sim/servicing.js';
import { seedFromTime } from '../core/rng.js';
import { FIXED_DT, MAX_FRAME_DT } from '../core/tuning.js';
import { intensity, TRANSIT_S } from '../core/lane.js';
import { CAMERA, EYE } from '../core/units.js';

import { phasesFor } from './mech-driver.js';

/* Which mechanisms to load, and from where. A static table rather than a
 * directory scan: the set is small, the order is the isolate order, and a
 * missing file should be a named failure rather than a silently shorter list. */
const MECHS = ['breech', 'carousel', 'trickle', 'welder'];

export async function boot({ stage }) {
  if (!stage) throw new Error('boot: no stage element');

  /* ── The world ─────────────────────────────────────────────────────────── */
  const scene = A.createScene();
  const renderer = A.createRenderer();
  /* The adapter builds a renderer but does not place it — it has no opinion
   * about the page. Attaching it is the wiring layer's job. */
  stage.appendChild(renderer.domElement);

  const rect0 = stage.getBoundingClientRect();
  const camera = A.createCamera((rect0.width || 16) / (rect0.height || 10));

  const room = createRoom(A);
  A.add(scene, room.root);
  for (const l of Object.values(room.lights)) A.add(scene, l);
  /* The mounts hang off the scene, not the room: they are frames of reference
   * for instruments, and parenting them to the hull would move the console if
   * the hull ever moved. */
  for (const m of Object.values(room.mounts)) A.add(scene, m);

  const fixtures = createFixtures(A, room);

  /* createPanelHost parents each panel to its own mount as it builds it — it is
   * given `mounts` for exactly that. Nothing to add here. */
  const host = createPanelHost({
    A, renderer, mounts: room.mounts,
    view: { caps: true, lampLvl: 0.62, hover: null, gesture: null },
  });

  /* ── The mechanisms ────────────────────────────────────────────────────────
   * Loaded with PER-MECHANISM error isolation. A mechanism that fails to import
   * or throws while building must not take the room down with it — the room is
   * still worth looking at without a welder in it, and a build that goes black
   * because one geometry file has a typo is a build nobody can debug. Failures
   * are collected and surfaced, not swallowed. */
  const mechs = [];
  const mechFailed = [];
  for (const id of MECHS) {
    try {
      const core = await import(`../core/mech/${id}.js`);
      const view = await import(`../render/mech/${id}.js`);
      const built = view.build(A, { gravity: 'thrust' });
      A.add(room.root, built.root);
      mechs.push({ id, core, built });
    } catch (e) {
      mechFailed.push({ id, message: e && (e.message || String(e)) });
      console.error(`[boot] mechanism '${id}' failed to load`, e);
    }
  }
  if (mechFailed.length) {
    console.warn('[boot] mechanisms unavailable:',
      mechFailed.map((f) => `${f.id} (${f.message})`).join('; '));
  }

  /* ── The simulation ────────────────────────────────────────────────────── */
  const bus = createBus();
  const seed = seedFromTime(Date.now());
  let S = createState({ seed });
  console.info(`[boot] transit seed ${seed} — reproduce with createState({ seed: ${seed} })`);

  /* The seated feed defaults ON and pointed at PD-1. It is the mechanism the
   * whole servicing line exists to justify, and starting it off would hide it
   * behind a control the player has not been told about yet. */
  setTrickle(S, true, 0);

  /* ── Audio ─────────────────────────────────────────────────────────────────
   * Constructed now, silent until a gesture. No AudioContext exists until
   * start() — browsers block it, and a context created at load is a context
   * stuck in 'suspended' forever. */
  const audio = createAudio(bus);

  /* ── Camera ────────────────────────────────────────────────────────────────
   * A plain record the pointer writes into. It never sees the three.js camera —
   * that is L.6, and it is also why the pointer is testable without a scene. */
  const cam = {
    yaw: 0, pitch: 0, fov: CAMERA.fov,
    aim() { A.aimCamera(camera, { yaw: cam.yaw, pitch: cam.pitch, fov: cam.fov }); },
  };
  A.setCameraPos(camera, EYE.x, EYE.y, EYE.z);
  cam.aim();

  /* ── Input ─────────────────────────────────────────────────────────────────
   * Regions are DERIVED from the panels' own exported geometry, never retyped.
   * The picker lives in the adapter so Raycaster stays inside the render seam. */
  const pick = A.createPicker(camera, { panels: host.panels, occluders: [] });
  const regions = createRegions({ geom: { KNOB, EXCH, PATCH_BTN }, getS: () => S, bus });
  const pointer = createPointer({
    el: stage,
    regions,
    raycast: (x, y) => pick(x, y, stage.getBoundingClientRect()),
    view: host.view,
    markDirty: (id) => host.markDirty(id),
    camera: cam,
  });

  /* ── Dock ──────────────────────────────────────────────────────────────── */
  let playing = true;
  const $ = (id) => document.getElementById(id);
  const press = (el, on) => el && el.setAttribute('aria-pressed', on ? 'true' : 'false');

  $('bPlay').onclick = () => {
    playing = !playing;
    $('bPlay').textContent = playing ? 'pause' : 'play';
    press($('bPlay'), playing);
  };
  $('bRestart').onclick = () => {
    /* Time is being rebuilt, so the bus is muted across the rebuild and the
     * audio layer is resynced afterwards — otherwise a restart replays every
     * sound the discarded run passed through. */
    bus.setMuted(true);
    S = createState({ seed: seedFromTime(Date.now()) });
    setTrickle(S, true, 0);
    bus.setMuted(false);
    audio.resync(S.t);
    host.redrawAll(S);
  };
  $('bAudio').onclick = async () => {
    const ok = await audio.start();
    $('bAudio').textContent = ok ? 'live' : 'unavailable';
    press($('bAudio'), !!ok);
  };
  $('rLamp').oninput = (e) => {
    const v = +e.target.value;
    host.setView({ lampLvl: v });
    fixtures.setDimmer(v);
    bus.emit('ui.detent', { control: 'lamp', index: Math.round(v * 8), t: S.t });
  };
  $('bCaps').onclick = () => {
    const on = !host.view.caps;
    host.setView({ caps: on }); press($('bCaps'), on); host.redrawAll(S);
  };
  $('bGrid').onclick = () => {
    const on = !room.grid.visible;
    room.setGridVisible(on); press($('bGrid'), on);
  };
  $('bMech').onclick = () => {
    const on = !mechs.every((m) => m.built.root.visible);
    for (const m of mechs) m.built.root.visible = on;
    press($('bMech'), on);
  };

  fixtures.setDimmer(host.view.lampLvl);

  /* ── Resize ────────────────────────────────────────────────────────────── */
  const resize = () => {
    const r = stage.getBoundingClientRect();
    A.resizeRenderer(renderer, camera, r.width, r.height);
  };
  new ResizeObserver(resize).observe(stage);
  resize();

  /* ── Bus subscriptions that belong to the view ─────────────────────────────
   * Audio subscribes itself inside createAudio. These are the render-side
   * reactions: things that flash, shake or recolour. */
  bus.on('gun.fire', ({ pd }) => fixtures.setPdLamp(pd, true));
  bus.on('hull.strike', ({ facet }) => room.setFacetDamage(facet, 'holed'));
  bus.on('hull.breach', ({ facet }) => room.setFacetDamage(facet, 'breach'));
  bus.on('hull.patched', ({ facet }) => room.setFacetDamage(facet, 'sound'));

  /* ── The loop (C.4) ────────────────────────────────────────────────────── */
  const ovClock = $('ovClock'), ovStats = $('ovStats');
  let prev = performance.now();
  let acc = 0;
  let steps = 0, frames = 0, since = prev;

  /* ONE frame. The animation loop calls this and so does __scc.tick(), so the
   * hand-driven path cannot drift away from the real one — if this body is
   * wrong, both are wrong together, which is the only useful guarantee. */
  function frameOnce(frameDt, now = performance.now()) {
    if (playing) {
      acc += frameDt;
      while (acc >= FIXED_DT) { step(S, FIXED_DT, bus); acc -= FIXED_DT; steps++; }
    }

    /* Drained AFTER every step for this frame, so a consumer sees the whole
     * batch at once and can schedule against each event's own `t`. */
    bus.drain();

    /* View follows state. */
    for (const m of mechs) {
      try {
        m.built.applyPose(m.core.pose(phasesFor(m.id, m.core, S, S.t), { gravity: 'thrust' }));
      } catch (e) {
        console.error(`[boot] pose failed for '${m.id}', disabling it`, e);
        m.built.applyPose = () => {};
      }
    }
    for (const pl of fixtures.handles.pdLamps) {
      fixtures.setPdLamp(pl.k, (S.pds[pl.k] ? S.pds[pl.k].flash : 0) > 0);
    }
    fixtures.setMugG(1, S.t);
    const eyeY = EYE.y + S.jolt * Math.sin(S.t * 112);
    A.setCameraPos(camera, EYE.x, eyeY, EYE.z);

    host.update(S, frameDt);
    host.flush(S);

    /* The listener wants a UNIT FORWARD VECTOR, not the yaw/pitch the camera is
     * steered by — audio/cues.js frame() documents `{x, y, z}` and Web Audio
     * throws on a non-finite float, so passing the angles straight through
     * yields three undefineds and kills the frame.
     *
     * The decomposition encodes three.js's forward = -Z (PORTING.md P.7): yaw 0
     * looks down -z, which is forward in this room. Unity flips that sign;
     * Godot does not.
     *
     * The eye follows the JOLTED camera, so a hull strike shakes what you hear
     * as well as what you see — the shake is a physical event, and a listener
     * pinned to the nominal eye while the picture moves reads as the sound
     * being detached from the room. */
    const cp = Math.cos(cam.pitch);
    audio.frame({
      t: S.t,
      eye: { x: EYE.x, y: eyeY, z: EYE.z },
      forward: {
        x: Math.sin(cam.yaw) * cp,
        y: Math.sin(cam.pitch),
        z: -Math.cos(cam.yaw) * cp,
      },
      field: intensity(S.t),
      playing,
    });

    A.render(renderer, scene, camera);

    /* Readouts. Throttled to once a second — writing textContent every frame is
     * a layout invalidation for information nobody reads at 60 Hz. */
    frames++;
    if (now - since > 1000) {
      const secs = Math.floor(S.t);
      ovClock.textContent =
        `t ${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`
        + ` / ${TRANSIT_S}s   seed ${seed}`;
      ovStats.textContent =
        `${frames} fps · ${steps} steps · ${S.rocks.length} rocks · `
        + `${S.credits} cr · ${S.platesLost} plates`;
      frames = 0; steps = 0; since = now;
    }
    return frameDt;
  }

  renderer.setAnimationLoop(() => {
    const now = performance.now();
    /* Clamped so a tab that has been backgrounded does not try to catch up
     * thousands of steps in one frame and lock the page. Dropped time is
     * dropped, deliberately — the run is not a recording. */
    const frameDt = Math.min(MAX_FRAME_DT, (now - prev) / 1000);
    prev = now;
    frameOnce(frameDt, now);
  });

  /* One escape hatch for a console, and it is named so it is greppable.
   *
   * `tick(dt)` runs exactly one frame of the loop by hand. It exists because
   * rAF does not fire in a hidden tab — headless and embedded browsers report
   * visibilityState 'hidden' and throttle it to nothing — so without this there
   * is no way to prove the loop works anywhere the page is not literally on
   * screen. It is the same body the animation loop runs, not a reimplementation
   * of it: see frameOnce below. */
  window.__scc = {
    get S() { return S; },
    bus, room, fixtures, host, mechs, mechFailed, audio, cam, pointer,
    scene, camera, renderer, A,
    tick: (dt = FIXED_DT * 8) => frameOnce(dt),
  };

  return window.__scc;
}

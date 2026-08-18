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
import { KNOB, ARC_FIELD, FEED_CELLS } from '../render/panels/draw-c.js';
import { PATCH_BTN } from '../render/panels/draw-a.js';

import { listLayout, AUDITION_BTN, SOLO_BTN } from '../render/panels/draw-workshop.js';

import { createRegions } from '../input/regions.js';
import { createPointer } from '../input/pointer.js';

import { createAudio } from '../audio/cues.js';
/* THE WORKSHOP CATALOGUE, AND THIS IS THE ONLY LINE THAT MAY IMPORT IT. It is
 * audio-layer data describing the audio layer, and the two consumers — the
 * panels that draw it and the regions that make its rows clickable — are in
 * render/ and input/, which L.6 forbids from importing audio/. So it comes in
 * here and goes out by injection, exactly as the draw files' geometry does on
 * its way to input/regions.js. */
import { AUDIO_SOURCES } from '../audio/workshop.js';

import { createBus } from '../core/events.js';
import { createState } from '../core/sim/state.js';
import { step } from '../core/sim/step.js';
import { setTrickle, emptyStations } from '../core/sim/servicing.js';
/* ALSO AS A NAMESPACE, and only so `window.__scc` can hand the whole module to a
 * console (_R.1). Deleting the exchange latch left core/sim/servicing.js
 * `startClip` with no caller in the build; it is still exported and still
 * correct, and this line is what keeps the breech/carousel animation path
 * reachable by hand — `__scc.sim.startClip(__scc.S, 0, __scc.bus)` — instead of
 * being dead code nobody can run. Not used anywhere else in this file. */
import * as servicing from '../core/sim/servicing.js';
import { seedFromTime } from '../core/rng.js';
import { FIXED_DT, MAX_FRAME_DT, TRICKLE_CAPACITY } from '../core/tuning.js';
import { intensity, TRANSIT_S } from '../core/lane.js';
import { CAMERA, EYE } from '../core/units.js';

import { phasesFor } from './mech-driver.js';

/* Which mechanisms to load, and from where. A static table rather than a
 * directory scan: the set is small, the order is the isolate order, and a
 * missing file should be a named failure rather than a silently shorter list. */
const MECHS = ['breech', 'carousel', 'trickle', 'welder'];

/**
 * @param {object}   opts
 * @param {Element}  opts.stage       the element the renderer is attached to
 * @param {function} [opts.onProgress] (frac 0..1, label) — the load screen's
 *   feed. THE WEIGHTS LIVE HERE, not in app.html, because this is the file that
 *   knows which step is the slow one: the mechanism imports and the once-only
 *   line-of-sight sweep are most of the wall-clock, and a progress bar whose
 *   steps are evenly spaced is a progress bar that lies twice.
 */
export async function boot({ stage, onProgress }) {
  if (!stage) throw new Error('boot: no stage element');

  const say = (frac, label) => { if (onProgress) onProgress(frac, label); };

  /* ── The world ─────────────────────────────────────────────────────────── */
  say(0.12, 'building the room');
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

  say(0.24, 'fixtures and instrument faces');
  const fixtures = createFixtures(A, room);

  /* createPanelHost parents each panel to its own mount as it builds it — it is
   * given `mounts` for exactly that. Nothing to add here. */
  const host = createPanelHost({
    A, renderer, mounts: room.mounts,
    view: { caps: true, lampLvl: 0.62, hover: null, gesture: null, mode: 'game' },
  });

  /* ── The simulation ────────────────────────────────────────────────────────
   * BUILT BEFORE THE MECHANISMS, and that ordering is load-bearing now: the
   * mechanism opts carry live ammunition state (see mechOpts below), so a
   * mechanism cannot be built before there is a state to read it from. It used
   * to be constructed after them, when opts was the constant `{gravity}`. */
  const bus = createBus();
  const seed = seedFromTime(Date.now());
  let S = createState({ seed });
  console.info(`[boot] transit seed ${seed} — reproduce with createState({ seed: ${seed} })`);

  /* The seated feed defaults ON. It is the mechanism the whole servicing line
   * exists to justify, and starting it off would hide it behind a control the
   * player has not been told about yet.
   *
   * ~~setTrickle(S, true, 0) — "...and pointed at PD-1".~~ There is nothing to
   * point any more: one trunk, a fork, and a leg per gun (_R.8). */
  setTrickle(S, true);

  /* ── The C.3 opts record ───────────────────────────────────────────────────
   * `gravity` is the room-wide answer three of the four mechanisms branch on.
   * `trickle` is the trickle's non-phase input: a COUNT cannot cross as a phase
   * (C.3 fixes every phase at 0..1), and opts is the contract's pass-through, so
   * the tube's fill rides here. Built fresh per call from S — mechanisms are
   * handed values, never the state object, so a pose() cannot reach into the
   * simulation.
   *
   * IT IS USED IN TWO PLACES and both need the fill: the build call below and
   * the per-frame applyPose in the loop. Two hard-coded `{gravity:'thrust'}`
   * literals used to sit in those two spots and they are one function now, so
   * they cannot drift apart. */
  const mechOpts = () => {
    /* ONE TRUNK, TWO LEGS (_R.8). `legs` is index k is gun k, and every leg is
     * live at once — the geometry draws BOTH branches occupied and the trunk
     * carrying whatever backs up behind them.
     *
     * ✅ `pd` AND `resident` ARE GONE, as the note that stood here said they
     * should be "once the mechanism reads `legs`". core/mech/trickle.js pose()
     * now reads `legs` and nothing else, so the two compatibility fields — `pd`
     * = the fullest leg, `resident` = its depth — have no reader left. Nothing
     * else in the build ever set or read them; they existed for one function.
     *
     * The route being OFF is reported as legs at zero rather than as a flag:
     * the chute is a pipe and an unpowered pipe with rounds standing in it looks
     * exactly like a powered one, so "off" has to reach the geometry as an
     * empty column or it does not reach it at all. */
    const legs = S.trickle.legs.map((L, k) => ({
      pd: k,
      resident: S.trickle.on ? L.resident : 0,
    }));
    return {
      gravity: 'thrust',
      trickle: { capacity: TRICKLE_CAPACITY, legs },

      /* ⚠ THE RACK MODEL REQUIRES MODEL 'A' AND IT IS NOT A PREFERENCE.
       * core/mech/carousel.js opts.empties picks between Fig 3.3's two answers
       * for where a spent clip goes: A keeps it at its station, B throws it into
       * a bin. core/sim/state.js is explicit that a clip NEVER LEAVES ITS SLOT
       * and an emptied one stays in the rack at 0 rounds — that is model A, and
       * _R.6's popped tab depends on it, because a tab that says WHICH clip is
       * empty needs the empty clip to still have a location. Under B there would
       * be nothing at the station to pop a tab on. 'A' is already the default;
       * it is passed EXPLICITLY here so the dependency is visible at the seam
       * rather than inferred from a default two files away. Do not switch it. */
      empties: 'A',

      /* _R.6, THE PHYSICAL HALF. Stations whose clips are spent, so the carousel
       * pops a tab on each — the object says WHICH, while the panel is
       * deliberately allowed to say only THAT one is empty. Both readings come
       * from core/sim/servicing.js so they cannot disagree about the fact. */
      rack: { emptyStations: emptyStations(S) },
    };
  };

  /* ── The mechanisms ────────────────────────────────────────────────────────
   * Loaded with PER-MECHANISM error isolation. A mechanism that fails to import
   * or throws while building must not take the room down with it — the room is
   * still worth looking at without a welder in it, and a build that goes black
   * because one geometry file has a typo is a build nobody can debug. Failures
   * are collected and surfaced, not swallowed. */
  const mechs = [];
  const mechFailed = [];
  for (const id of MECHS) {
    say(0.34 + (mechs.length + mechFailed.length) / MECHS.length * 0.26, `mechanism · ${id}`);
    try {
      const core = await import(`../core/mech/${id}.js`);
      const view = await import(`../render/mech/${id}.js`);
      const built = view.build(A, mechOpts());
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

  /* ── Place the hull damage scars, now that there is a room to occlude them ──
   * render/room.js builds the scars but is constructed FIRST, before the
   * fixtures, the nine panels and the four mechanisms — so it cannot know what
   * stands in front of a facet. This is the one moment the scene is whole and
   * nothing is moving, so it is where the line-of-sight sweep runs.
   *
   * It matters: the port and starboard walls each carry a 1.90 x 1.10 panel that
   * covers the entire wall chord from z -1.00 to +0.90, and a fixed slot table
   * put every scar on those two facets behind one. Two of the seven facets a
   * rock can reach had damage geometry that could never be seen.
   *
   * ONCE, AT BOOT. A few hundred raycasts against the whole scene; it must not
   * move into the frame loop. The report is logged rather than swallowed,
   * because "the room hid your damage" is exactly the kind of thing that is
   * invisible until someone goes looking for it. */
  {
    say(0.64, 'placing hull damage in line of sight');
    const seen = room.placeScars(A.createVisibility(scene, EYE, room.scarRoot));
    const blind = Object.entries(seen).filter(([, n]) => n === 0).map(([id]) => id);
    console.info('[boot] hull scars visible from the seated eye:',
      Object.entries(seen).map(([id, n]) => `${id}:${n}`).join(' '));
    /* H1 in this list is expected and not a fault: the deck is under the
     * walkway, the desk and the deck kit, and core/sim/hull.js cannot direct a
     * strike there anyway. Any OTHER facet appearing here is damage the player
     * will never see. */
    if (blind.length) {
      console.warn('[boot] no clear line of sight to any scar slot on:', blind.join(', '),
        '(H1, the deck, is expected — it is furnished over and unreachable by a strike)');
    }
  }

  /* ── Audio ─────────────────────────────────────────────────────────────────
   * Constructed now, silent until a gesture. No AudioContext exists until
   * start() — browsers block it, and a context created at load is a context
   * stuck in 'suspended' forever. */
  say(0.78, 'audio graph (silent until a gesture)');
  const audio = createAudio(bus);

  /* ── The audio workshop ────────────────────────────────────────────────────
   * A DEV MODE, not gameplay. It swaps what the three forward faces draw — the
   * source list on A, the signal path on BV, the parameters and their links on
   * C — and leaves the desk band, the walls, the overhead strip, the room, the
   * mechanisms and the simulation exactly as they are. The sim keeps running on
   * purpose: half the interesting rows on panel C are links to live quantities
   * (the lane phase, the field intensity, the lamp dial), and those read as
   * nothing at all against a frozen room.
   *
   * `work` is ONE OBJECT WITH A STABLE IDENTITY, mutated in place. host.view
   * holds a reference to it and the panel signatures read through that
   * reference, so replacing it per frame would be a new object for the
   * signatures to chase and a fresh allocation sixty times a second. */
  const work = {
    sources: AUDIO_SOURCES,
    sel: AUDIO_SOURCES.length ? AUDIO_SOURCES[0].id : null,
    live: audio.snapshot(),
  };
  host.setView({ work });

  const workSrc = () => AUDIO_SOURCES.find((s) => s.id === work.sel) || null;
  /* All three forward faces, because a selection changes all three: the list
   * marks the new row, the diagram is a different graph, the sheet is different
   * parameters. */
  const workDirty = () => host.markDirty('A', 'BV', 'C');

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
  say(0.88, 'controls and hit regions');
  const pick = A.createPicker(camera, { panels: host.panels, occluders: [] });
  const regions = createRegions({
    geom: { KNOB, ARC_FIELD, FEED_CELLS, PATCH_BTN }, getS: () => S, bus,
    /* The workshop's regions need geometry from render/ and verbs from audio/,
     * and input/ may import neither. Both arrive here. */
    work: {
      getMode: () => host.view.mode,
      sources: AUDIO_SOURCES,
      layout: listLayout,
      rowsRect: { AUD: AUDITION_BTN, SOLO: SOLO_BTN },
      getSel: () => work.sel,
      select: (id) => { work.sel = id; workDirty(); },
      canAudition: (s) => !!s.event && audio.live,
      audition: (s) => { audio.audition(s.event); },
      canSolo: (s) => !!s.layer && audio.live,
      toggleSolo: (s) => {
        const next = (work.live.solo === s.layer) ? null : s.layer;
        audio.setSolo(next);
        work.live = audio.snapshot();
        workDirty();
      },
    },
  });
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
    setTrickle(S, true);
    bus.setMuted(false);
    audio.resync(S.t);
    /* The hull is state the view accumulated from events, and the events for
     * the discarded run were just muted away — so it has to be reset by hand or
     * last run's holes stay in this run's hull. */
    room.setHullDamage(null);
    room.setHullScars(null);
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
  /* ── The mode latch ────────────────────────────────────────────────────────
   * SCREEN-SPACE, not a control in the room, and deliberately: the workshop is
   * about the room rather than in it, and putting its switch on a panel would
   * make it a thing the crew can reach — which would be a claim about the
   * fiction that this build has not earned.
   *
   * A SOLO IS CLEARED ON THE WAY OUT. Leaving one set would drop seven bed
   * layers on a player who never saw the control, with nothing on screen in game
   * mode that could tell them why the room went quiet. */
  $('bWork').onclick = () => {
    const on = host.view.mode !== 'workshop';
    if (!on && work.live.solo) { audio.setSolo(null); }
    host.setMode(on ? 'workshop' : 'game', S);
    press($('bWork'), on);
    $('ovHint').textContent = on
      ? 'audio workshop · pick a source on the left · drag anywhere to look'
      : 'drag the knobs on the starboard console · drag elsewhere to look · wheel to zoom';
    work.live = audio.snapshot();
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

  /* The tint is the whole-facet wash render/room.js deliberately keeps quiet;
   * the scars are the geometry that actually shows you where the hole is. Both
   * take the SAME `lost` count off the payload, so the two channels cannot
   * disagree about a facet.
   *
   * `hull.patched` no longer paints 'sound' unconditionally — it used to, which
   * meant patching one plate off a facet that had three left told the room the
   * facet was intact. It is only sound when the counter reaches zero. */
  bus.on('hull.strike', ({ facet, lost }) => {
    room.setFacetDamage(facet, 'holed');
    room.setFacetScars(facet, lost);
  });
  bus.on('hull.breach', ({ facet, lost }) => {
    room.setFacetDamage(facet, 'breach');
    room.setFacetScars(facet, lost);
  });
  bus.on('hull.patched', ({ facet, lost }) => {
    room.setFacetDamage(facet, lost > 0 ? 'holed' : 'sound');
    room.setFacetScars(facet, lost);
  });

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
        m.built.applyPose(m.core.pose(phasesFor(m.id, m.core, S, S.t), mechOpts()));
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

    /* ONLY IN WORKSHOP MODE. `snapshot()` is eight gain reads and a 1024-sample
     * RMS, which is cheap but not free, and in game mode nothing draws it — so
     * it would be a per-frame allocation feeding a panel that is not on screen.
     * The panel signatures quantise what comes out of here; see host.js MODES. */
    if (host.view.mode === 'workshop') work.live = audio.snapshot();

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

  /* ── ONE FRAME BY HAND, BEFORE THE LOOP STARTS ─────────────────────────────
   * The load screen is faded out by app.html the moment boot() resolves, and
   * requestAnimationFrame has not run at that point — so without this the fade
   * would reveal the same black canvas it was put there to hide, for however
   * long the first rAF takes to arrive. dt 0, so no simulation step runs and
   * nothing is advanced: this draws the world at t = 0 and renders it. It is the
   * same `frameOnce` the loop calls, not a shortened copy of it. */
  say(0.96, 'first frame');
  frameOnce(0);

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
    bus, room, fixtures, host, mechs, mechFailed, audio, cam, pointer, regions,
    scene, camera, renderer, A,
    /* The servicing module, whole. It is here for one reason and the reason is
     * written down at the import: `startClip` lost its only caller when the
     * exchange latch came off panel C (_R.1), and with it went the only producer
     * of `S.act.kind === 'clip'` — so the ceiling breech and the carousel drum
     * have nothing driving them. This makes that path runnable from a console:
     *   __scc.sim.startClip(__scc.S, 0, __scc.bus)
     * and `__scc.sim.canExchange(__scc.S, 0)` says whether it will take. */
    sim: servicing,
    tick: (dt = FIXED_DT * 8) => frameOnce(dt),
    /* The workshop's own state, so a console can drive the dev mode without
     * clicking: __scc.work.sel = 'cue.hull.strike'; __scc.audio.audition('hull.strike') */
    work,
  };

  return window.__scc;
}

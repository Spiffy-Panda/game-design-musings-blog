/* audio/cues.js — event to sound, and the audio layer's one entry point.
 *
 * LAYER: audio. THIS IS THE ONLY FILE IN audio/ THAT IMPORTS core/events.js.
 * stage.js, voices.js and bed.js do not know what a shot is, and that is what
 * lets the whole synthesis half be re-voiced, re-tuned or ported without ever
 * reading the catalogue. Nothing here imports render/ or input/ (L.6).
 *
 * WIRING. app/boot.js does two things and no more:
 *
 *     const audio = createAudio(bus);              // at boot; builds nothing
 *     ...on the first user gesture:  audio.start();
 *     ...once per rendered frame, after bus.drain():
 *          audio.frame({ t, eye, forward, field, playing });
 *
 * The subscriptions are live from `createAudio`, before any context exists;
 * every handler no-ops until `start()` succeeds. That way a build with sound
 * refused, blocked or unsupported takes exactly the same path as one with it.
 *
 * ── TIMING, which is the whole reason this file is careful ──────────────────
 *
 * The bus is drained once per rendered frame, after every fixed sim step for
 * that frame has run (C.4). One drain therefore carries events from several
 * sim steps, each stamped with its own `t` in sim seconds. Scheduling them all
 * at "now" collapses a two-round volley into one thud — the failure PORTING.md
 * P.6 warns about, and the one thing in the soundstage that was easy to lose.
 *
 * The conversion is an ANCHOR PER DRAIN. `ctx.currentTime` does not advance
 * inside a synchronous callback, so the first event of a batch sees a
 * currentTime it has not seen before and re-anchors: it lands at now + LEAD,
 * and every later event in the same batch lands at now + LEAD + (its t minus
 * the anchor's t). Relative spacing inside a batch is exact. Across batches
 * each drain re-anchors, which is correct because the frames themselves are
 * what separates them.
 *
 * LEAD is 50 ms. It is the slack between "we decided to make a sound" and "the
 * audio thread renders that block"; below about 20 ms a busy frame schedules
 * into the past and the node is silently dropped. Keep it.
 */

import { EVENTS } from '../core/events.js';
import { phaseAt, intensity } from '../core/lane.js';
import { clamp01 } from '../core/math.js';
import { createStage, startStage } from './stage.js';
import { createBed, PUMP_LEAD } from './bed.js';
import { RNG } from './voices.js';

/* Scheduling lead, seconds of audio clock. See the header. */
export const LEAD = 0.05;

/* Ceiling on how far into a batch an event may be pushed. A frame that
 * catches up half a second of simulation is a hitch, not a burst, and
 * spreading its sounds over the next half second means the room is still
 * replaying the hitch long after the picture recovered. Clamp and let them
 * pile up instead — a hitch should sound like one. */
const MAX_BATCH_SPREAD = 0.5;

/* ── Which side ──────────────────────────────────────────────────────────────
 * RESOLVED, was an assumption. `pd` in every event payload is the ZERO-BASED
 * index into S.pds — core/sim/guns.js emits `{ pd: i }` straight from the loop
 * counter, and servicing.js emits the same `k`. So:
 *
 *   pd 0  =  "PD-1"  =  PORT      (core/tuning.js SIDE(0) = -1, and -x is port)
 *   pd 1  =  "PD-2"  =  STARBOARD
 *
 * EVEN IS PORT. This was written the other way round first, on the reasonable
 * reading of units.js's "PD-1 port, PD-2 stbd" as 1-based names — which they
 * are, but the payload carries the index, not the name. The result was a
 * perfectly mirrored room: every shot from the port gun arriving at the
 * starboard ear. Not silent, and not obviously wrong unless you are listening
 * for it, which is why it is spelled out here rather than left as a ternary.
 */
const sideOf = (S, pd) => (((pd | 0) % 2) === 0 ? S.spots.tubesPort : S.spots.tubesStbd);

/* ── Which facet ─────────────────────────────────────────────────────────────
 * The catalogue locates hull damage by facet (H1..H8, core/units.js) and the
 * room has nine panner spots, none of which is a facet. This maps a facet onto
 * the nearest spot that already exists rather than adding a tenth: a strike on
 * the starboard wall arrives at the plant, one on the port wall at the desk's
 * port end, everything else at the aft bulkhead — which is where the hull skin
 * layer lives and therefore where the ear already expects the hull to speak.
 * An approximation, and a deliberate one: eight more panners to localise an
 * event that also shakes the whole can is not a trade worth making.
 */
function facetSpot(S, facet) {
  switch (facet) {
    case 'H3': return S.spots.plant;    // starboard wall
    case 'H7': return S.spots.knob;     // port wall
    case 'H5': return S.spots.tubesStbd; // ceiling — the breech row is up there
    default: return S.spots.aft;
  }
}

/* ── THE CUE TABLE ───────────────────────────────────────────────────────────
 * type -> (S, data, when). `when` is already absolute on the audio clock.
 * S is { stage, bed, v, spots, rng, setPhase }.
 *
 * Provenance is marked per entry:
 *   [soundstage]  carried over unchanged from the bench, same voice same numbers
 *   [remapped]    the bench's voice, on a trigger that now means something else
 *   [INVENTED]    no bench original; built from the room's existing vocabulary
 */
export const CUES = {

  /* [INVENTED] The annunciator acknowledging a live run. Two beeps and
   * nothing else — the bed coming up under it is the actual "we are away". */
  [EVENTS.RUN_START]: (S, d, w) => {
    S.v.beep(w, 2);
  },

  /* [INVENTED] The berth settling the bill. The closure tape prints it: six
   * rows on the tape spot, then three beeps. This is the printV voice doing
   * the job it was built for rather than filling ambience, and it is the only
   * place in the run where the tape is the loudest thing in the room. */
  [EVENTS.RUN_END]: (S, d, w) => {
    S.v.printV(w, S.spots.tapeB.in, { n: 6, step: 0.030, f: 2100, amp: 0.55, rng: S.rng });
    S.v.beep(w + 0.42, 3);
  },

  /* [soundstage] Bed levels cross to the new phase over 1.4 s, and one quiet
   * boundary beep — suppressed when the phase change came from a resync
   * rather than from the transit actually crossing it. */
  [EVENTS.LANE_PHASE]: (S, d, w) => {
    S.setPhase(d.to, w);
  },

  /* [soundstage] THE STAR: thunk... thunk, 320-480 ms apart, at the firing
   * head. The gap is the two-tube volley's own cadence and it is what makes a
   * burst read as a burst; the RNG draw inside it is why no two volleys are
   * the same length.
   *
   * `rounds` beyond three is capped: past three impacts in a second the room
   * cannot resolve them, the body bus saturates, and the limiter turns the
   * whole mix down to pay for it. A long burst should sound like a long burst,
   * not like a fault. */
  [EVENTS.GUN_FIRE]: (S, d, w) => {
    const dest = sideOf(S, d.pd).in;
    const n = Math.max(1, Math.min(3, (d.rounds | 0) || 2));
    let t = w;
    for (let i = 0; i < n; i++) {
      S.v.thunk(t, dest, S.rng);
      t += 0.32 + S.rng.u() * 0.16;
    }
  },

  /* [remapped] The bench's bare `fault` voice: one relay tick on the desk
   * strip, 10 ms, amp 0.05, no fanfare. Its `faultCue` partner — the two-stage
   * lead that snapped a relay two seconds before the strip lit — is NOT
   * carried over (core/events.js): nothing in this build knows two seconds
   * early that a gun is about to run dry, and inventing a prediction to
   * justify a sound would be inventing a mechanic. Running a gun empty
   * deserves a tick. */
  [EVENTS.GUN_DRY]: (S, d, w) => {
    S.v.nzV(w, S.spots.ann.in, { f: 3000, q: 4, d: 0.010, amp: 0.05 });
  },

  /* [remapped] The bench's `reseat` fired when a drum ran empty and reseated
   * itself; here it is a clip exchange COMPLETING. Same moment, same sound: a
   * latch closing, then the mass of the clip settling 240 ms later. The delay
   * is the sound of something heavy arriving after the mechanism that moved
   * it, and removing it makes the exchange feel weightless. */
  [EVENTS.GUN_RESEAT]: (S, d, w) => {
    const dest = sideOf(S, d.pd).in;
    S.v.clackV(w, dest, { f: 1500, ring: 340, amp: 0.26, second: 0.09, body: 0.3 });
    S.v.thumpV(w + 0.24, dest, { f: 96, f2: 40, d: 0.18, amp: 0.24, body: 0.4 });
  },

  /* [INVENTED] A kill happens outside a sealed hull, so what reaches the ear
   * is not an explosion — it is the skin being pushed. A short dull pink burst
   * with a small body send, one third the level of a strike, and no transient
   * above 1 kHz. Deliberately close to the "big" hull tick in bed.js, because
   * they are the same class of event and the room should not have two
   * unrelated vocabularies for things hitting it from outside.
   *
   * Kept quiet on purpose: kills are the most frequent thing in FIELDS, and a
   * satisfying kill sound becomes a machine gun of satisfaction in ten seconds.
   * The payload's x/y are unused — the room has no exterior panner and the
   * hull skin is the aft bulkhead's voice. */
  [EVENTS.ROCK_KILLED]: (S, d, w) => {
    const big = (d && d.value > 1) ? 1.25 : 1;
    S.v.nzV(w, S.spots.aft.in, { f: 760, q: 1.3, d: 0.055, amp: 0.10 * big, kind: 'pink', body: 0.16 });
    S.v.ringV(w + 0.004, S.spots.aft.in, { f: 300, amp: 0.035 * big, parts: [[1, 1, 0.07], [2.4, 0.35, 0.03]] });
  },

  /* [INVENTED] A divert is a glance, not a hit: brighter, shorter, no body
   * send at all. The absence of the can answering is the whole tell — it did
   * not touch us. */
  [EVENTS.ROCK_DIVERTED]: (S, d, w) => {
    S.v.nzV(w, S.spots.aft.in, { f: 1500, f2: 2400, q: 3, d: 0.045, amp: 0.06 });
  },

  /* [soundstage] The bench's `strike`, on hull.strike. Sub thump into the body
   * bus at 0.9 — the hardest send anything makes — a pink smash, a groan of
   * loaded structure, and excite() at full energy to shake loose parts all
   * over the room. A small strike drops the groan and two thirds of the level;
   * the groan is what makes a hit feel structural, so spending it on every
   * pebble spends it. */
  [EVENTS.HULL_STRIKE]: (S, d, w) => {
    const spot = facetSpot(S, d && d.facet).in;
    const big = !!(d && d.big);
    const k = big ? 1 : 0.62;
    S.v.thumpV(w, spot, { f: 88, f2: 30, d: 0.30, amp: 0.5 * k, body: 0.9 * k });
    S.v.nzV(w, spot, { f: 900, q: 1.2, d: 0.06, amp: 0.22 * k, kind: 'pink', body: 0.4 * k });
    if (big) S.v.groanV(w + 0.12, spot, { dur: 1.6, amp: 0.15 });
    S.v.excite(w, big ? 1.0 : 0.55, S.rng);
  },

  /* [soundstage] The strike above already carried the bang. THIS IS THE LOSS:
   * a slow bandpassed white hiss falling 1900 -> 1400 Hz over three seconds —
   * air leaving — and three beeps half a second in, once the strip has caught
   * up. The hiss starts 150 ms AFTER the event because the plate has to fail
   * before it can leak. */
  [EVENTS.HULL_BREACH]: (S, d, w) => {
    S.v.hissV(w + 0.15, facetSpot(S, d && d.facet).in, {
      f: 1900, f2: 1400, q: 2, a: 0.3, s: 1.6, d: 1.2, amp: 0.11, kind: 'white',
    });
    S.v.beep(w + 0.5, 3);
  },

  /* [INVENTED] The patch taking. The welder head parks against the plate
   * (clack, into the body — the plate is part of the can again), a short
   * falling hiss as the arc dies, and one beep. One beep and not three: a
   * breach is news, a repair is a receipt. */
  [EVENTS.HULL_PATCHED]: (S, d, w) => {
    const spot = facetSpot(S, d && d.facet).in;
    S.v.clackV(w, spot, { f: 1400, ring: 380, amp: 0.18, body: 0.35 });
    S.v.hissV(w + 0.02, spot, { f: 2100, f2: 900, q: 3, a: 0.02, s: 0.08, d: 0.28, amp: 0.05, kind: 'white' });
    S.v.beep(w + 0.36, 1);
  },

  /* [INVENTED] The clip exchange beginning — the latch releasing. The same
   * clackV family as the reseat that closes it, but lighter, brighter and with
   * no settling mass, so the pair reads as open-then-shut rather than as two
   * of the same event. */
  [EVENTS.SERV_CLIP_START]: (S, d, w) => {
    S.v.clackV(w, sideOf(S, d.pd).in, { f: 1750, ring: 520, amp: 0.16, second: 0.07, body: 0.18 });
  },

  /* [INVENTED] The welder striking its arc. A bandpassed white hiss that holds
   * for half a second and a contact clack in front of it — the same
   * relay-tick-then-tone construction the annunciator uses, because it is the
   * same physical fact: a contact closing before current flows. */
  [EVENTS.SERV_PATCH_START]: (S, d, w) => {
    const spot = facetSpot(S, d && d.facet).in;
    S.v.nzV(w, spot, { f: 2600, q: 3, d: 0.012, amp: 0.08 });
    S.v.hissV(w + 0.03, spot, { f: 2400, f2: 2000, q: 2.5, a: 0.10, s: 0.45, d: 0.30, amp: 0.07, kind: 'white' });
  },

  /* [INVENTED] A round arriving up the seated chute. THIS FIRES ROUGHLY EVERY
   * 0.70 s FOR AS LONG AS THE TRICKLE IS FEEDING, which makes it the most
   * frequent cue in the build by a wide margin, and the level is set by that
   * fact and nothing else: one 8 ms tick at amp 0.05 with a token body send,
   * quieter than the hull ticks it plays against. It is meant to be noticed
   * when it STOPS. Anything with a transient, a ring or a pitch would be a
   * metronome inside thirty seconds. */
  [EVENTS.SERV_TRICKLE_FEED]: (S, d, w) => {
    S.v.nzV(w, sideOf(S, d.pd).in, {
      f: 1750 * (0.90 + S.rng.u() * 0.20), q: 7, d: 0.008, amp: 0.05, body: 0.05,
    });
  },

  /* [INVENTED, from the bench's detent] The drum stepping 60 degrees. A
   * detent IS this sound — a spring-loaded ball dropping into the next notch —
   * so it is the knob's voice moved to the breech and pitched down a little
   * for the larger mechanism. Same family, different object. */
  [EVENTS.SERV_CAROUSEL_INDEX]: (S, d, w) => {
    S.v.detent(w, sideOf(S, d.pd === undefined ? 1 : d.pd).in, { f: 1750, ring: 430, amp: 0.85 });
  },

  /* [soundstage] The console knobs. The bench drove this straight off the lamp
   * slider; here it is an event, and the lamp knob additionally sets the can's
   * character — the coziness mapping in stage.js. Nine detents, index 0..8,
   * which is what the knob is drawn with.
   *
   * The bench's settle beep (one beep 280 ms after the hand stops turning) is
   * NOT here: it needs a wall-clock debounce, which cannot live in a table
   * that also has to render deterministically offline. createAudio() adds it. */
  [EVENTS.UI_DETENT]: (S, d, w) => {
    S.v.detent(w, S.spots.knob.in);
    if (d && d.control === 'lamp' && Number.isFinite(d.index)) {
      S.stage.setCharacter(clamp01(d.index / 8));
    }
  },
};

/* Events in the catalogue that are deliberately silent. Listed so that "is
 * this missing or is this a decision?" has an answer in the file.
 *   rock.passed — the ledger's business. A rock going by untouched is the
 *     absence of an event, and giving it a sound would make doing nothing
 *     louder than doing something. */
export const SILENT_EVENTS = [EVENTS.ROCK_PASSED];

/* Every event this file voices. Handy for asserting catalogue coverage. */
export const CUE_EVENTS = Object.keys(CUES);

/* ── The façade ──────────────────────────────────────────────────────────── */

export function createAudio(bus, opts = {}) {
  let stage = null, bed = null, S = null;
  let curPhase = -1, skipBeep = true, simT = 0;
  let master = (opts.master === undefined ? 0.30 : opts.master);
  let character = (opts.character === undefined ? 0.62 : opts.character);
  let muted = false;
  let settleTimer = null;
  const unsubs = [];

  /* The per-drain anchor. `audio` is the ctx.currentTime the current batch was
   * delivered at; a different value means a new drain and a fresh anchor. */
  const anchor = { audio: -1, sim: 0 };

  function schedTime(evT) {
    const now = stage.ctx.currentTime;
    const t = Number.isFinite(evT) ? evT : null;
    if (now !== anchor.audio) { anchor.audio = now; anchor.sim = (t === null ? 0 : t); }
    if (t === null) return now + LEAD;           // an emit with no `t`: treat as head of batch
    if (t < anchor.sim) anchor.sim = t;          // out-of-order emit; re-anchor rather than fold
    return now + LEAD + Math.min(t - anchor.sim, MAX_BATCH_SPREAD);
  }

  /* Cross to a phase. `secs` defaults to the 1.4 s musical crossfade; a resync
   * passes 0.08 because it is a cut, not a transition. */
  function applyPhase(pi, when, secs) {
    bed.setPhase(pi, when, secs === undefined ? 1.4 : secs);
    if (!skipBeep) stage.v.beep(when + 0.05, 1);
    curPhase = pi;
    skipBeep = false;
  }

  /* HARD RESYNC — time has been rebuilt (a seek, a restart, a reset).
   *
   * Three things have to happen together or the room lies about where it is:
   *   1. kill every scheduled one-shot. Web Audio will otherwise faithfully
   *      play the next 350 ms of a timeline that no longer exists.
   *   2. snap the bed to the phase we are actually at, over 80 ms, and drop
   *      the pump horizon so the event layers refill from here.
   *   3. suppress the boundary beep the phase change would otherwise produce.
   *      A seek crosses phases; it does not announce them.
   *
   * The BUS side is the caller's: `bus.setMuted(true)` while stepping time
   * forward silently, then `bus.setMuted(false)` and `audio.resync(t)`. This
   * file does not call `bus.clear()` — the queue is shared with render/, and
   * emptying it here would silently drop that layer's cues too.
   */
  function resync(t) {
    if (Number.isFinite(t)) simT = t;
    anchor.audio = -1;
    if (!stage) return;
    const now = stage.ctx.currentTime;
    stage.kill(now);
    const pi = phaseAt(simT);
    bed.setPhase(pi, now, 0.08);
    bed.resetHorizon(now);
    curPhase = pi;
    skipBeep = true;
  }

  /* Subscribe now, before any context exists. Ordering inside a type matters
   * exactly once: RUN_START must resync BEFORE the cue table schedules its
   * beep, or kill() removes the beep it just made. The bus delivers in
   * subscription order, so this registration goes first. */
  unsubs.push(bus.on(EVENTS.RUN_START, (d) => resync(d && d.t)));

  for (const type of Object.keys(CUES)) {
    const fn = CUES[type];
    unsubs.push(bus.on(type, (d) => {
      if (!stage) return;
      fn(S, d || {}, schedTime(d && d.t));
    }));
  }

  /* The lamp knob's settle beep: one beep 280 ms after the hand stops turning.
   * A wall-clock debounce, deliberately outside the cue table — see UI_DETENT. */
  unsubs.push(bus.on(EVENTS.UI_DETENT, (d) => {
    if (!stage || !d || d.control !== 'lamp') return;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (stage) stage.v.beep(stage.ctx.currentTime + 0.02, 1);
    }, 280);
  }));

  const api = {
    get live() { return !!stage; },
    get stage() { return stage; },
    get bed() { return bed; },
    get phase() { return curPhase; },

    /* THE START GATE. Call from a user gesture. Idempotent, resumes a
     * suspended context, and returns false rather than throwing when Web Audio
     * is missing — a silent build is a working build. */
    start() {
      if (stage) { startStage(); return true; }
      stage = startStage();
      if (!stage) return false;
      bed = createBed(stage);
      S = { stage, bed, v: stage.v, spots: stage.spots, rng: stage.rng, setPhase: applyPhase };
      stage.setCharacter(character);
      stage.setMaster(muted ? 0 : master);
      resync(simT);
      return true;
    },

    /* Once per RENDERED frame, after bus.drain(). All five polled quantities
     * arrive here; three of them still exist.
     *
     *   view.t        sim seconds. Drives the phase and, absent a field value,
     *                 the intensity.
     *   view.eye      { x, y, z } listener position — the camera.
     *   view.forward  { x, y, z } unit forward vector.
     *   view.field    0..1 how much is out there. Optional: defaults to
     *                 lane.intensity(t), which is the honest stand-in — the
     *                 bench polled a dust count this build does not keep.
     *   view.playing  false pauses the event layers without letting the pump
     *                 horizon fall behind.
     *
     * The bench also polled a TUBE TEMPERATURE, for the charge hum's sour
     * tell. There is no thermal model in this build and none is faked here;
     * see `setSour` below and bed.js.
     */
    frame(view) {
      if (!stage) return;
      const now = stage.ctx.currentTime;
      if (view) {
        if (Number.isFinite(view.t)) simT = view.t;
        if (view.eye && view.forward) stage.setListener(view.eye, view.forward);
      }
      /* Phase is cross-checked against the clock as well as taken from the
       * lane.phase event. The event is authoritative for the crossfade and the
       * beep; this catches the case where it never arrived, which is real —
       * the bus drops events above its queue ceiling and a boundary crossed
       * during a stall would otherwise leave the bed on the wrong levels for
       * the rest of the run. */
      const pi = phaseAt(simT);
      if (pi !== curPhase) applyPhase(pi, now, curPhase < 0 ? 0.1 : 1.4);

      const field = (view && Number.isFinite(view.field)) ? clamp01(view.field) : intensity(simT);
      const active = !(view && view.playing === false);
      bed.pumpTo(now + PUMP_LEAD, stage.rng, { field }, pi, active);
      stage.prune(now);
    },

    resync,

    setMaster(v) { master = v; if (stage) stage.setMaster(muted ? 0 : master); },
    setMuted(v) { muted = !!v; if (stage) stage.setMaster(muted ? 0 : master); },
    get muted() { return muted; },

    /* The coziness dial, 0..1. Also arrives as a ui.detent with control
     * 'lamp'; this is the direct path for a slider that has no detents. */
    setCharacter(v) { character = clamp01(v); if (stage) stage.setCharacter(character); },

    /* PARKED. The charge hum's flat-and-sour heat tell, 0..1.
     *
     * The bench drove it from the hottest tube's temperature. This build has no
     * thermal model — the gun has no temperature, and there is no other
     * quantity in the catalogue that means "a coil is running hot". It is left
     * at zero rather than wired to something adjacent (dryness, rate of fire,
     * hull damage) that happens to rise at roughly the right moments: a tell
     * that fires for the wrong reason is worse than one that never fires,
     * because the player learns it and then it lies. The control survives so
     * that adding a thermal model is one call, here. */
    setSour(v) { if (bed) bed.setSour(clamp01(v)); },

    /* Dev chrome. rms() is linear; the readout wants 20*log10 of it. */
    rms() { return stage ? stage.rms() : 0; },
    setPanningModel(hrtf) { if (stage) stage.setPanningModel(hrtf); },

    /* Detach from the bus and silence the graph. The AudioContext itself is
     * NOT closed: there is one per page by design (stage.js) and a closed one
     * cannot be reopened. */
    dispose() {
      clearTimeout(settleTimer);
      for (const off of unsubs) off();
      unsubs.length = 0;
      if (stage) {
        const now = stage.ctx.currentTime;
        stage.kill(now);
        if (bed) bed.stop(now);
        stage.setMaster(0);
      }
    },
  };

  return api;
}

/* ── Offline self-test ───────────────────────────────────────────────────────
 * Renders the bed plus one of nearly every cue through an OfflineAudioContext
 * and asserts non-silence, non-clipping and no exceptions. It needs no user
 * gesture, no window and no assets, because the IR and the noise are generated
 * (stage.js) — which is most of why they are generated.
 *
 * It exercises the CUE TABLE, not the voices directly, so a cue wired to a
 * voice that does not exist fails here rather than in the room.
 *
 * `pass` requires peak above 0.0015 (something happened) and below 0.999 (the
 * limiter held). Both bounds have caught real regressions: a mis-signed
 * envelope renders exactly zero, and dropping the compressor renders a
 * square wave.
 */
const SELFTEST_SCRIPT = [
  [0.30, EVENTS.RUN_START, {}],
  [0.90, EVENTS.SERV_CLIP_START, { pd: 1 }],
  [1.30, EVENTS.SERV_TRICKLE_FEED, { pd: 1 }],
  [1.55, EVENTS.SERV_CAROUSEL_INDEX, { pd: 1, station: 2 }],
  [1.90, EVENTS.GUN_RESEAT, { pd: 1 }],
  [2.40, EVENTS.GUN_FIRE, { pd: 1, rounds: 2, bearing: 0.2 }],
  [3.30, EVENTS.ROCK_KILLED, { kind: 'peb', value: 1, x: 3, y: 1 }],
  [3.60, EVENTS.ROCK_DIVERTED, { kind: 'peb' }],
  [3.90, EVENTS.GUN_FIRE, { pd: 2, rounds: 1 }],
  [4.40, EVENTS.HULL_STRIKE, { facet: 'H3', plates: 2, big: 1 }],
  [5.20, EVENTS.HULL_BREACH, { facet: 'H3' }],
  [6.20, EVENTS.SERV_PATCH_START, { facet: 'H3' }],
  [7.00, EVENTS.HULL_PATCHED, { facet: 'H3' }],
  [7.60, EVENTS.UI_DETENT, { control: 'lamp', index: 5 }],
  [7.90, EVENTS.GUN_DRY, { pd: 2 }],
  [8.30, EVENTS.LANE_PHASE, { from: 2, to: 3 }],
  [8.80, EVENTS.RUN_END, { credits: 120, platesLost: 1 }],
];

export async function selfTest(opts = {}) {
  const OAC = (typeof globalThis !== 'undefined')
    ? (globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext)
    : null;
  if (!OAC) {
    return { pass: false, ran: false, reason: 'OfflineAudioContext is not available in this host' };
  }
  const sr = opts.sampleRate || 44100;
  const seconds = opts.seconds || 10;
  try {
    const oc = new OAC(2, Math.ceil(sr * seconds), sr);
    const stage = createStage(oc);
    const bed = createBed(stage);
    stage.setMaster(0.35);
    const rng = RNG('selftest');
    const S = {
      stage, bed, v: stage.v, spots: stage.spots, rng,
      setPhase: (pi, when) => bed.setPhase(pi, when, 1.4),
    };
    bed.setPhase(2, 0, 0.05);                                   // FIELDS
    bed.pumpTo(seconds, rng, { field: 0.6 }, 2, true);
    let fired = 0;
    for (const [when, type, data] of SELFTEST_SCRIPT) {
      const fn = CUES[type];
      if (!fn) throw new Error(`no cue for ${type}`);
      fn(S, data, when);
      fired++;
    }
    const buf = await oc.startRendering();
    const d = buf.getChannelData(0);
    let peak = 0, sum = 0;
    for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; sum += d[i] * d[i]; }
    const rms = Math.sqrt(sum / d.length);
    const pass = peak > 0.0015 && peak < 0.999;
    return { pass, ran: true, peak, rms, seconds, sampleRate: sr, cues: fired, layers: bed.names.length };
  } catch (err) {
    return { pass: false, ran: true, error: String(err && err.stack ? err.stack : err) };
  }
}

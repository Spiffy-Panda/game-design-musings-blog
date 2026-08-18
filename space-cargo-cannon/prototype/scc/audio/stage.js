/* audio/stage.js — the context lifecycle, the master chain, the can body, and
 * the seventeen panner positions.
 *
 * LAYER: audio. This is the only file that constructs an AudioContext
 * (ARCHITECTURE.md L.5). It imports core/units.js for room coordinates and
 * nothing from render/ or input/ (L.6). It does not know the event catalogue —
 * cues.js does.
 *
 * WHAT IS IN HERE, and why each piece sits where it does:
 *
 *   dry ──────────────────────────────────┐
 *   spots (17 panners) ─► dry + wetIn     ├─► masterG ─► compressor ─► analyser ─► out
 *   bodyOut ──────────► dry + wetIn ──► convolver ──► wet ─┘
 *
 * · THE CONVOLVER IR IS GENERATED, not loaded. The room is 2.4 x 3.1 x 2.0 m of
 *   hard box (core/units.js) — 200 ms of decaying noise with ten explicit early
 *   reflection taps IS that room, to the accuracy anyone can hear through a
 *   mono-ish cabin mix. Loading a real IR would cost a network fetch, a decode,
 *   a fallback path for when it fails, and a licence question, to sound the
 *   same. It also means the offline self-test needs no assets.
 * · THE COMPRESSOR IS A LIMITER AND SITS LAST, after the master gain. Nine
 *   panners plus eight bed layers plus an unbounded number of one-shots have no
 *   collective headroom budget: a bad frame is a hull strike during a two-round
 *   volley with the tape printing, and that sums past 1.0. -10 dB threshold,
 *   10:1, 4 ms attack. It sits after masterG so lowering the volume does not
 *   change how hard it works, which is why the mix does not audibly change
 *   character with the volume slider.
 * · THE ANALYSER IS AFTER THE COMPRESSOR so `rms()` reports what actually left
 *   the graph. It is a dev readout and a proof-of-signal for the self-test, not
 *   part of the sound.
 */

import { RNG, noiseBuffers, makeNodeKit, createVoices } from './voices.js';
import {
  W, L, H, SECT, FACET_IDS, BREECH_AXIS_X, BREECH_FACE_Y, BREECH_AXIS_Z,
} from '../core/units.js';

/* ── The cabin impulse response ──────────────────────────────────────────────
 * 200 ms, stereo, two parts:
 *   · a noise tail under a 26 ms exponential — the diffuse field of a small
 *     hard box with plywood and foam in it;
 *   · ten explicit taps at 0-22 ms, which are the early reflections. These are
 *     what carry the size. Without them the tail alone sounds like a plate.
 * The right channel's taps are offset 0.7 ms so the two ears do not receive
 * identical reflections, which is the difference between "a room" and "reverb".
 * The one-pole smoother at the end takes the fizz off the top; an unsmoothed
 * noise tail convolved with a click is a hiss, not a room.
 */
function makeIR(ctx) {
  const sr = ctx.sampleRate, len = Math.floor(0.20 * sr), b = ctx.createBuffer(2, len, sr);
  const g = RNG('cabin-ir');
  const taps = [0.0000, 0.0041, 0.0058, 0.0071, 0.0093, 0.0118, 0.0142, 0.0163, 0.0191, 0.0224];
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (g.u() * 2 - 1) * Math.exp(-(i / sr) / 0.026) * 0.32;
    for (let k = 0; k < taps.length; k++) {
      const idx = Math.floor((taps[k] + (ch ? 0.0007 : 0)) * sr);
      if (idx < len) d[idx] += (k === 0 ? 1 : (0.62 / (1 + k * 0.7))) * (g.u() > 0.5 ? 1 : -1);
    }
    let prev = 0;
    for (let i = 0; i < len; i++) { prev = prev + 0.42 * (d[i] - prev); d[i] = prev; }
  }
  return b;
}

/* tanh transfer curve for the body saturator, normalised so unity in is unity
 * out. Soft, not distortion: it only bites on the peaks of a hard impact, which
 * is what a thin panel does when you hit it. */
function satCurve(k) {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  return c;
}

/* ── THE EIGHT FACET SPOTS ───────────────────────────────────────────────────
 * One panner per hull facet, at the facet's own chord, derived from SECT and
 * FACET_IDS — the same two constants render/room.js builds the facet meshes
 * from (R.8: nothing redeclares a room constant, and deriving the audio spot
 * from the geometry's own source is the point).
 *
 * ⚠ THIS REVERSES A DECISION. cues.js used to fold all eight facets onto three
 * of the spots below and said so: "eight more panners to localise an event that
 * also shakes the whole can is not a trade worth making." Panda asked for the
 * damage sound to be genuinely 3-D anchored, so the trade was re-taken and went
 * the other way. It is an overturned decision, not an oversight — the old
 * reasoning is preserved at facetSpot() in cues.js with the reversal noted.
 *
 * WHY FIXED PANNERS RATHER THAN A MOVING ONE. Three shapes were possible:
 *   · a transient panner per strike — a PannerNode built and thrown away inside
 *     an event handler, which is allocation churn in the one code path that
 *     already fires during the busiest frames in the game;
 *   · ONE shared "damage" panner moved to the facet before each cue — cheapest,
 *     and wrong twice. Setting `.value` applies at the current time, not at the
 *     cue's scheduled time, so two strikes in the same drain batch would both
 *     come from the second facet; and automating position with setValueAtTime
 *     instead drags the previous strike's 0.30 s thump and the breach's 3 s
 *     hiss along with it as they ring down;
 *   · eight fixed panners — chosen.
 * The CPU argument the old comment made is about HRTF, and these are
 * `equalpower`: a couple of gain multiplies per sample per source, no
 * convolution, no per-frame JS. Against the convolver and eight ambient layers
 * already in this graph, eight more equalpower panners do not show up. What
 * they buy is that the spots stay DATA — PORTING.md P.6's claim that the table
 * moves to AudioStreamPlayer3D nodes unchanged survives, and it would not
 * survive a panner whose position is automated on the sample clock.
 *
 * INSET, so the source is not welded to the wall: 0.18 m along the facet's
 * inward normal. The listener sits ~1.1 m from a wall spot and 0.75 m from the
 * ceiling one; at refDistance 0.7 that is louder than the aft bulkhead the
 * strike used to arrive at (~1.80 m), which is the trim below.
 *
 * Z = 0 IS THE HONEST ANSWER, not a placeholder. core/sim/hull.js is explicit
 * that a strike carries exactly one positional fact — lateral offset — and no
 * fore-aft information at all, so the spot sits at the facet's mid-length,
 * which is also where render/room.js's three damage scars average out.
 */
const FACET_INSET = 0.18;

/* ── The can-body modes ──────────────────────────────────────────────────────
 * [frequency Hz, Q, level]. Hoisted out of createStage so audio/workshop.js can
 * print them without keeping a second copy — the same reason bed.js's phase
 * tables moved to module scope. NOT harmonic (96, 148, 233, 342, 497) and the Qs
 * fall with frequency, which is how a real panel's higher modes behave; the
 * coziness dial scales every Q by 0.8 + 0.4 * lvl. */
export const BODY_MODES = [
  [96, 14, 0.30], [148, 16, 0.26], [233, 12, 0.20], [342, 10, 0.15], [497, 8, 0.10],
];

/* Level trim on the facet spots. DERIVED, not dialled: the strike cue used to
 * land at `aft` (0.00, 1.05, +1.45), 1.80 m from the seated eye — inverse
 * rolloff 1.1 at refDistance 0.7 puts that at 0.37 of unity. The eight facet
 * spots sit 0.75-1.15 m out, averaging about 0.70. 0.37 / 0.70 = 0.53, so the
 * cue keeps roughly the loudness it had while the DIFFERENCES between facets
 * become real. Round up slightly: a hull strike may be the loudest thing in the
 * room and the limiter is there for exactly that. */
const FACET_TRIM = 0.55;

function facetSpotTable() {
  const t = {};
  FACET_IDS.forEach((id, i) => {
    const a = SECT[i], b = SECT[(i + 1) % 8];        // facet i spans SECT[i] -> SECT[i+1]
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;             // CCW outline: left normal is inward
    t['facet' + id] = [
      (a[0] + b[0]) / 2 + nx * FACET_INSET,
      (a[1] + b[1]) / 2 + ny * FACET_INSET,
      0,
    ];
  });
  return t;
}

/* ── The nine fixed spots ────────────────────────────────────────────────────
 * Room coordinates in metres, +x starboard, +y up, +z aft (core/units.js).
 * These are DATA — a table of world positions — which is why PORTING.md P.6 can
 * claim they move to AudioStreamPlayer3D nodes unchanged. The eight facet spots
 * above join them; seventeen panners in total.
 *
 * Anything with an anchor in core/units.js derives from it (R.8: nothing
 * redeclares a room constant). The rest are the soundstage's measured positions
 * carried over, and are marked.
 *
 * CHANGED FROM THE SOUNDSTAGE: its breech spots sat at (+/-0.90, 1.66, -0.24),
 * on the chamfers of a room whose breech heads were somewhere else. This build's
 * heads are at |x| = BREECH_AXIS_X = 0.44, z = +0.30, face at y = 1.80
 * (core/units.js). The spots follow the heads. The heads are therefore closer
 * together and slightly behind the seated eye rather than ahead of it, so the
 * two-tube volley reads as narrower and more overhead than it did on the bench.
 * That is the room being right, not the mix being wrong.
 */
function spotTable() {
  return {
    tubesPort: [-BREECH_AXIS_X, BREECH_FACE_Y - 0.14, BREECH_AXIS_Z],  // PD-1 breech head
    tubesStbd: [BREECH_AXIS_X, BREECH_FACE_Y - 0.14, BREECH_AXIS_Z],   // PD-2 breech head
    knob: [-0.92, 0.70, -L + 0.30],   // measured: coziness dial, port end of the desk
    plant: [W - 0.14, 0.62, -0.33],   // measured: pump + scrubber against the stbd wall
    ann: [0.15, 0.68, -L + 0.25],     // measured: desk-shelf annunciator / relay strip
    tapeB: [-0.11, 1.28, -L + 0.05],  // measured: the closure tape at cluster B
    aft: [0.00, 1.05, L - 0.10],      // the aft bulkhead — hull skin, ticks, groans
    duct: [W - 0.26, H - 0.37, 0.55], // measured: the air handler's authored duct run
    busSrc: [0.00, 1.30, -L + 0.10],  // the bus, behind the console
  };
}

/* createStage(ctx) -> stage
 *
 * Builds the whole graph on ANY BaseAudioContext. Unchanged, it runs on an
 * OfflineAudioContext, which is how the self-test in cues.js renders exactly
 * the code the live page runs rather than an approximation of it. Nothing here
 * touches `document`, a timer, or ctx.currentTime during construction.
 */
export function createStage(ctx) {
  const rng = RNG('sndStage|1138');
  const bufs = noiseBuffers(ctx);
  const kit = makeNodeKit(ctx, bufs, rng);
  const { G, F } = kit;

  /* ── One-shot registry ─────────────────────────────────────────────────────
   * Every scheduled source registers here so a seek can hard-kill the future.
   * Web Audio has no "cancel everything" — a node scheduled to start in 300 ms
   * WILL start unless something stops it, and after a seek those 300 ms belong
   * to a timeline that no longer exists. `prune` keeps the array from growing
   * without bound across a long run; it only trims when it is already large,
   * because filtering a short array every frame costs more than it saves. */
  let reg = [];
  const track = (node, until) => { reg.push({ node, until }); return node; };
  const kill = (now) => { for (const r of reg) { try { r.node.stop(now); } catch (e) { /* already stopped */ } } reg = []; };
  const prune = (now) => { if (reg.length > 200) reg = reg.filter((r) => r.until > now - 0.2); };

  /* ── Master chain ───────────────────────────────────────────────────────── */
  const masterG = G(0.30);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.knee.value = 8; comp.ratio.value = 10;
  comp.attack.value = 0.004; comp.release.value = 0.2;
  const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  const aBuf = new Float32Array(analyser.fftSize);
  const dry = G(0.85), wetIn = G(1), wet = G(0.28), conv = ctx.createConvolver();
  conv.buffer = makeIR(ctx);
  dry.connect(masterG); wetIn.connect(conv); conv.connect(wet); wet.connect(masterG);
  masterG.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);

  /* ── THE CAN BODY ──────────────────────────────────────────────────────────
   * The shared resonator bus that makes every impact "of the can". Five
   * bandpasses at plausible panel modes, summed into a soft saturator.
   * Everything impulsive sends into it, and its ring-down IS the hull
   * answering — one shared body means two different impacts an hour apart are
   * recognisably the same object being hit.
   *
   * IT HAS NO PANNER, and that is deliberate: the body of the can you are
   * sitting inside is not at a position in the room, it is the room. Putting
   * the resonance on a panner localises the can to a point, and the illusion
   * dies instantly. It feeds dry and wet directly.
   *
   * The mode frequencies are not harmonic (96, 148, 233, 342, 497) and the Qs
   * fall with frequency, which is how a real panel's higher modes behave — they
   * are damped harder by the same material.
   */
  const bodyIn = G(1), bodyMix = G(1);
  const bodyFilters = BODY_MODES.map(([fq, q, lvl]) => {
    const bp = F('bandpass', fq, q), mg = G(lvl);
    bodyIn.connect(bp); bp.connect(mg); mg.connect(bodyMix); return bp;
  });
  const bodySat = ctx.createWaveShaper(); bodySat.curve = satCurve(1.6); bodySat.oversample = '2x';
  const bodyOut = G(0.8);
  bodyMix.connect(bodySat); bodySat.connect(bodyOut);
  bodyOut.connect(dry); bodyOut.connect(wetIn);
  const toBody = (node, amt) => { const bs = G(amt); node.connect(bs); bs.connect(bodyIn); };

  /* THE COZINESS MAPPING. The lamp dial damps the can: at full dim the
   * resonator Qs and the loose-part rattle drop ~20%, at full bright they open
   * ~20% over nominal. A felt-lined room at night against a bright rattly
   * workshop. Subtle on purpose — it is a character control, not an effect.
   * setTargetAtTime rather than a ramp because the dial is turned by hand and
   * an exponential approach is what a physical damping change sounds like. */
  const CHAR = { loose: 1, last: -1 };
  function setCharacter(lvl) {
    if (Math.abs(lvl - CHAR.last) < 0.01) return;
    CHAR.last = lvl;
    const s = 0.8 + 0.4 * lvl;
    const now = ctx.currentTime;
    bodyFilters.forEach((bp, i) => bp.Q.setTargetAtTime(BODY_MODES[i][1] * s, now, 0.15));
    CHAR.loose = s;
  }

  /* ── Spatial sources ───────────────────────────────────────────────────────
   * equalpower by default, not HRTF: seventeen HRTF panners cost real CPU next to a
   * three.js scene, and the room is a 2.4 m box where interaural time is worth
   * less than distance rolloff. setPanningModel() flips all nine for anyone who
   * wants to hear the difference.
   *
   * refDistance 0.7 m is roughly head-to-console, so the panels sit at unity
   * and everything further attenuates from there; maxDistance 12 exceeds the
   * room's diagonal, so nothing ever hits the clamp.
   *
   * Each spot exposes `.in`, a gain in front of the panner. Voices connect to
   * `.in` and never to the panner, so a spot's level can be trimmed in one
   * place and a voice never has to know it is being panned at all.
   */
  const panners = [];
  function spk(x, y, z, trim = 1) {
    const p = ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse';
    p.refDistance = 0.7; p.rolloffFactor = 1.1; p.maxDistance = 12;
    /* AudioParam positions are the modern form; setPosition() is the deprecated
     * one Safari needed. Both are kept because the fallback costs two lines. */
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
    else p.setPosition(x, y, z);
    p.connect(dry); p.connect(wetIn); panners.push(p);
    const inG = G(trim); inG.connect(p);
    return { in: inG, p, pos: [x, y, z] };
  }
  const spots = {};
  for (const [name, [x, y, z]] of Object.entries(spotTable())) spots[name] = spk(x, y, z);
  for (const [name, [x, y, z]] of Object.entries(facetSpotTable())) {
    spots[name] = spk(x, y, z, FACET_TRIM);
  }

  /* ── The listener ──────────────────────────────────────────────────────────
   * Polled every rendered frame from the camera, not event-driven: head
   * movement is continuous and there is no event that could carry it. Forward
   * is a unit vector, up is world up — the camera's cant (core/units.js CAMERA)
   * is deliberately NOT applied, because rolling the listener with the camera
   * tips the whole room and reads as a fault in the mix rather than as a lean.
   */
  /* Guarded, and the guard earns its keep. Web Audio rejects a non-finite
   * AudioParam with "The provided float value is non-finite" — which names
   * neither the field nor the caller, and which is thrown from inside the
   * render loop, so it takes the whole frame down with it. A listener update is
   * the least important thing happening in that frame; it must not be able to
   * stop the room from drawing.
   *
   * This is exactly how the yaw/pitch-instead-of-vector bug presented: the
   * page died on the first frame after AUDIO START with a message pointing at
   * a float, twelve stack frames from the object literal that was actually
   * wrong. Reported once, by field name, then skipped. */
  let listenerWarned = false;
  const finite3 = (v) => !!v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

  function setListener(pos, fwd) {
    if (!finite3(pos) || !finite3(fwd)) {
      if (!listenerWarned) {
        listenerWarned = true;
        console.error(
          '[audio] setListener got a non-finite pose and is ignoring it for the rest of ' +
          'the session. Both arguments must be { x, y, z } of finite numbers — a forward ' +
          'ANGLE pair ({ yaw, pitch }) is the usual mistake and must be decomposed first.',
          { pos, fwd });
      }
      return;
    }
    const l = ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }
  }

  const stage = {
    ctx, rng, bufs, kit, spots, panners, analyser, aBuf,
    dry, wetIn, masterG, bodyIn, bodyOut,
    track, kill, prune, toBody,
    looseness: () => CHAR.loose,
    /* The dial position the character mapping was last set from, 0..1, or -1 if
     * it has never been set. A readout for audio/workshop.js; `looseness()` is
     * the derived multiplier, this is the input that produced it. */
    character: () => CHAR.last,
    setCharacter,
    setListener,
    setMaster(v) { masterG.gain.setTargetAtTime(v, ctx.currentTime, 0.03); },
    setPanningModel(hrtf) { panners.forEach((p) => { p.panningModel = hrtf ? 'HRTF' : 'equalpower'; }); },
    /* Proof of signal, and the only reason the analyser exists. Returns linear
     * RMS over the last 1024 samples; callers convert to dB if they want it. */
    rms() {
      analyser.getFloatTimeDomainData(aBuf);
      let s = 0;
      for (let i = 0; i < aBuf.length; i++) s += aBuf[i] * aBuf[i];
      return Math.sqrt(s / aBuf.length);
    },
  };
  stage.v = createVoices(stage);
  return stage;
}

/* ── The start gate ──────────────────────────────────────────────────────────
 * NO AudioContext IS CONSTRUCTED AT IMPORT TIME. Every browser blocks or
 * suspends a context created without a user gesture, and a suspended context
 * whose graph is already running is worse than no context: it accumulates
 * scheduled events against a clock that is not moving, and they all fire at
 * once when it resumes.
 *
 * `startStage()` is therefore idempotent and called from a click handler. It
 * also resumes an already-live context, because a context can be suspended
 * again later — by the tab going to the background, or by an OS audio device
 * change — and the second press of the audio button must revive it.
 *
 * ONE CONTEXT PER PAGE, held at module scope. Browsers cap contexts at around
 * six per tab and never reclaim them on their own, and two live stages would
 * double the DSP for nothing. If Web Audio is missing entirely this returns
 * null and the caller plays silent; the game must not need sound to run.
 */
let liveStage = null;

export function startStage() {
  if (liveStage) {
    if (liveStage.ctx.state === 'suspended' && liveStage.ctx.resume) liveStage.ctx.resume();
    return liveStage;
  }
  const AC = (typeof globalThis !== 'undefined')
    ? (globalThis.AudioContext || globalThis.webkitAudioContext)
    : null;
  if (!AC) return null;
  try {
    liveStage = createStage(new AC());
  } catch (err) {
    /* Contexts can also fail on a machine with no output device at all. That is
     * not a reason to take the game down. */
    console.warn('[audio] no stage:', err);
    return null;
  }
  if (liveStage.ctx.state === 'suspended' && liveStage.ctx.resume) liveStage.ctx.resume();
  return liveStage;
}

/* The live stage, or null if start has not been called or was refused. */
export function getStage() { return liveStage; }

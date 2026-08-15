/* audio/voices.js — the synthesis primitives.
 *
 * LAYER: audio. Web Audio node construction is legal here and nowhere outside
 * audio/ (ARCHITECTURE.md L.5). This file imports nothing from render/ or
 * input/ (L.6), and nothing from core/ either — deliberately. A voice is a
 * shape in air. It does not know what happened in the game to cause it; that
 * knowledge lives in cues.js, the only file in audio/ that reads the event
 * catalogue. If a voice ever needs to ask "was that a shot or a strike?", the
 * branch belongs in cues.js and the voice needs another parameter.
 *
 * `when` IS ALWAYS ABSOLUTE, on the audio clock, and is never "now". Every
 * voice takes it as its first argument for exactly that reason: a batch of
 * events drained in one frame spans several sim steps, and scheduling them all
 * at "now" collapses a burst of shots into one thud. cues.js does the sim-time
 * to audio-time conversion; voices only obey it. See PORTING.md P.6.
 *
 * PROVENANCE. The generators, the PRNG and the voice grammar are the
 * soundstage's, which took them from the house soundboard. The voicing is the
 * soundstage's pass and is kept: low, dull, felt-lined — nothing bright leads.
 */

/* ── The audio PRNG ──────────────────────────────────────────────────────────
 * audio/ has its own generator rather than drawing from core/rng.js, and the
 * separation is load-bearing in both directions:
 *   · the sim stream must stay a pure function of the seed (R.6). A sound
 *     drawing from it would make "how many rocks spawned" depend on how many
 *     shots were audible, which is the bug the two-stream split exists to
 *     prevent — and the `look` stream is no better, since it would couple sound
 *     to particle counts.
 *   · the noise buffers are seeded BY NAME, not by the run seed, so they are
 *     byte-identical between runs and can be cached per sample rate. Seeding
 *     them from the run would rebuild three seconds of pink noise per restart.
 * FNV-1a over the seed string, then the soundboard's integer mixer.
 */
export function hashSeed(s) {
  let h = 2166136261 >>> 0;
  s = String(s);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

export function RNG(seed) {
  let a = hashSeed(seed);
  const u = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let x = a;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  return {
    u,
    /* exponential with mean m — the inter-arrival time of a Poisson process,
     * which is what every event layer's pump actually wants. Uniform spacing
     * with jitter reads as a metronome no matter how much jitter you add. */
    exp: (m) => -Math.log(1 - u() * 0.999999) * m,
    /* approximately normal, sigma ~1, by summing six uniforms. */
    n: () => (u() + u() + u() + u() + u() + u() - 3) / 1.5,
  };
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* ── Generated noise ─────────────────────────────────────────────────────────
 * Three buffers, generated rather than loaded: a noise file is 500 kB of
 * network for something a hundred lines of arithmetic produce identically, and
 * a generated buffer is the same on every host, which a decoded MP3 is not.
 *
 * The lengths are mutually incommensurate on purpose. Three loops of 3.11,
 * 5.13 and 4.27 s only realign every ~68 s, so the bed never develops an
 * audible period. Round numbers here produce a pulse you cannot un-hear.
 */
const NLEN = { white: 3.11, pink: 5.13, brown: 4.27 };
const NOISE_CACHE = {};

export function noiseData(kind, sr) {
  const key = kind + '@' + sr;
  if (NOISE_CACHE[key]) return NOISE_CACHE[key];
  const n = Math.floor(NLEN[kind] * sr), d = new Float32Array(n), g = RNG('noise|' + kind);
  let w;
  if (kind === 'white') {
    for (let i = 0; i < n; i++) d[i] = g.u() * 2 - 1;
  } else if (kind === 'pink') {
    /* Voss-McCartney via Paul Kellett's filter bank: seven one-poles whose
     * corner frequencies are spaced an octave apart, summed. Accurate to about
     * ±0.05 dB over the audible band, which is far better than the room needs
     * and costs seven multiplies a sample once, at load. */
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      w = g.u() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.115;
      b6 = w * 0.115926;
    }
  } else {
    /* brown: leaky integration of white. The 0.9985 leak is what stops the
     * random walk drifting to a DC offset that eats the headroom. */
    let last = 0;
    for (let i = 0; i < n; i++) { w = g.u() * 2 - 1; last = (last + 0.017 * w) * 0.9985; d[i] = last * 8.5; }
  }
  /* Peak-normalise. The three kinds have wildly different natural amplitudes
   * and every voice below assumes a unit-peak source when it picks an amp. */
  let pk = 0;
  for (let i = 0; i < n; i++) { const a2 = Math.abs(d[i]); if (a2 > pk) pk = a2; }
  if (pk > 0) for (let i = 0; i < n; i++) d[i] /= pk;
  NOISE_CACHE[key] = d;
  return d;
}

/* The three buffers, realised on one context. Cheap: the Float32Arrays are
 * shared through NOISE_CACHE, only the AudioBuffer wrappers are per-context. */
export function noiseBuffers(ctx) {
  const bufs = {};
  for (const k of ['white', 'pink', 'brown']) {
    const d = noiseData(k, ctx.sampleRate);
    const b = ctx.createBuffer(1, d.length, ctx.sampleRate);
    if (b.copyToChannel) b.copyToChannel(d, 0); else b.getChannelData(0).set(d);
    bufs[k] = b;
  }
  return bufs;
}

/* ── The node kit ────────────────────────────────────────────────────────────
 * Terse constructors. Every voice below is four to twelve nodes and reads as
 * arithmetic once the boilerplate is gone; with the boilerplate in it reads as
 * nothing at all. stage.js uses the same kit for the master chain so there is
 * one place that knows the defaults.
 */
export function makeNodeKit(ctx, bufs, rng) {
  const G = (v) => { const n = ctx.createGain(); n.gain.value = (v === undefined ? 1 : v); return n; };
  const F = (type, f, q) => {
    const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f;
    if (q !== undefined) n.Q.value = q; return n;
  };
  const O = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const NZ = (kind, rate) => {
    const s = ctx.createBufferSource(); s.buffer = bufs[kind || 'white'];
    if (rate) s.playbackRate.value = rate; return s;
  };
  /* A random read offset into the noise buffer. Two ticks starting at the same
   * sample of the same buffer are the same tick, and the ear catches it. */
  const nOff = (kind) => rng.u() * bufs[kind || 'white'].duration * 0.5;
  /* Attack-decay on a gain. Exponential ramps cannot reach or leave zero, hence
   * the 1e-4 floor everywhere; a linear ramp from true zero gives a click on
   * the first sample, which on a percussive voice is worse than the floor. */
  const ad = (param, t0, a, d, peak) => {
    param.setValueAtTime(0.0001, t0);
    param.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + a);
    param.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  };
  /* A free-running LFO onto any AudioParam. Started at 0 and never stopped —
   * these are bed furniture, not one-shots, and are not tracked for kill(). */
  const drift = (target, hz, depth) => {
    const o = O('sine', hz), g = G(depth);
    o.connect(g); g.connect(target); o.start(0);
    return o;
  };
  return { G, F, O, NZ, nOff, ad, drift };
}

/* ── The voice library ───────────────────────────────────────────────────────
 * `createVoices(stage)` binds the library to one stage: it needs the stage's
 * node kit, its one-shot registry (so a resync can hard-kill everything
 * scheduled), the can-body send, the seventeen panner spots, and the looseness the
 * coziness dial sets.
 *
 * Every voice takes (when, dest, params). `dest` is an AudioNode — normally
 * `stage.spots.<name>.in`, which is the input gain of a PannerNode at a real
 * room coordinate.
 */
export function createVoices(stage) {
  const { kit, rng, spots, track, toBody } = stage;
  const { G, F, O, NZ, nOff, ad, drift } = kit;

  /* nzV — filtered noise burst. The workhorse: every tick, clack, click and
   * hit in the room is one or two of these. `f2` sweeps the filter, which is
   * what makes a burst read as an object moving rather than a sample. */
  function nzV(when, dest, p) {
    const s = NZ(p.kind || 'white', p.rate),
          f = F(p.type || 'bandpass', p.f, p.q === undefined ? 4 : p.q),
          g = G(0.0001);
    s.connect(f); f.connect(g); g.connect(dest);
    const a = p.a || 0.0015, d = p.d || 0.05;
    ad(g.gain, when, a, d, p.amp === undefined ? 0.3 : p.amp);
    if (p.f2) {
      f.frequency.setValueAtTime(p.f, when);
      f.frequency.exponentialRampToValueAtTime(p.f2, when + a + d);
    }
    s.start(when, nOff(p.kind), a + d + 0.08);
    track(s, when + a + d + 0.1);
    if (p.body) toBody(g, p.body);
  }

  /* hissV — sustained filtered noise with an explicit hold. Escaping air:
   * a breach, a welder's arc, the hull skin flexing. Looped source, so `s`
   * length is independent of the envelope. */
  function hissV(when, dest, p) {
    const s = NZ(p.kind || 'white', p.rate), f = F('bandpass', p.f, p.q === undefined ? 8 : p.q), g = G(0.0001);
    s.loop = true; s.connect(f); f.connect(g); g.connect(dest);
    const a = p.a || 0.05, sus = p.s || 0.3, d = p.d || 0.2, pk = p.amp === undefined ? 0.15 : p.amp;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(pk, when + a);
    g.gain.setValueAtTime(pk, when + a + sus);
    g.gain.exponentialRampToValueAtTime(0.0001, when + a + sus + d);
    if (p.f2) {
      f.frequency.setValueAtTime(p.f, when);
      f.frequency.linearRampToValueAtTime(p.f2, when + a + sus + d);
    }
    s.start(when, nOff(p.kind)); s.stop(when + a + sus + d + 0.06);
    track(s, when + a + sus + d + 0.06);
  }

  /* thumpV — a falling sine. The sub transient under every impact. The pitch
   * fall (f -> f2, default 0.4f) is the whole voice: a sine at a fixed low
   * frequency is a tone, and the same sine falling a fifth is a hit. */
  function thumpV(when, dest, p) {
    const o = O('sine', p.f), g = G(0.0001);
    o.connect(g); g.connect(dest);
    o.frequency.setValueAtTime(p.f, when);
    o.frequency.exponentialRampToValueAtTime(p.f2 || p.f * 0.4, when + (p.d || 0.3));
    ad(g.gain, when, p.a || 0.006, p.d || 0.3, p.amp === undefined ? 0.4 : p.amp);
    o.start(when); o.stop(when + (p.a || 0.006) + (p.d || 0.3) + 0.06);
    track(o, when + (p.d || 0.3) + 0.1);
    if (p.body) toBody(g, p.body);
  }

  /* ringV — an inharmonic partial stack. `parts` is [ratio, level, decay]
   * triples. The ratios are deliberately not integers (2.71, 5.1, 2.62): a
   * harmonic stack is a musical note and a plate is not musical. Shorter
   * decays on the higher partials is what makes it metal rather than glass. */
  function ringV(when, dest, p) {
    for (const pr of (p.parts || [[1, 1, 0.08]])) {
      const o = O('sine', p.f * pr[0]), g = G(0.0001);
      o.connect(g); g.connect(dest);
      ad(g.gain, when, p.a || 0.004, pr[2], (p.amp === undefined ? 0.2 : p.amp) * pr[1]);
      o.start(when); o.stop(when + (p.a || 0.004) + pr[2] + 0.03);
      track(o, when + pr[2] + 0.1);
    }
  }

  /* groanV — brown noise under a slowly opening lowpass, one to two seconds.
   * Structure taking load and complaining about it. The lowpass RISES over the
   * groan: the sound gets brighter as the strain increases, which is what
   * bending metal actually does and is the opposite of a decay. */
  function groanV(when, dest, p) {
    const dur = p.dur || 1.8, s = NZ('brown', 0.7), lp = F('lowpass', p.f || 120, 1.2), g = G(0.0001);
    s.loop = true; s.connect(lp); lp.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(p.amp || 0.2, when + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    lp.frequency.setValueAtTime(p.f || 120, when);
    lp.frequency.linearRampToValueAtTime((p.f || 120) * 1.5, when + dur);
    s.start(when, nOff('brown')); s.stop(when + dur + 0.05);
    track(s, when + dur + 0.05);
  }

  /* clackV — noise transient plus a short ring: a mechanical latch. `second`
   * schedules the return half of a two-part mechanism (a lever thrown and
   * caught) at that offset, darker than the first because the return carries
   * less energy. */
  function clackV(when, dest, p) {
    nzV(when, dest, { f: p.f || 1900, q: 5, d: 0.022, amp: p.amp || 0.3, body: p.body });
    ringV(when, dest, {
      f: p.ring || 720, amp: (p.amp || 0.3) * 0.5,
      parts: [[1, 1, 0.10], [2.71, 0.4, 0.06], [5.1, 0.2, 0.03]],
    });
    if (p.second) {
      nzV(when + p.second, dest, { f: (p.f || 1900) * 0.8, q: 6, d: 0.018, amp: (p.amp || 0.3) * 0.6 });
    }
  }

  /* printV — n impact clicks 26 ms apart with a per-click pitch scatter, then
   * one paper-advance whoosh. A dot-matrix row. The scatter is drawn from the
   * caller's RNG (`p.rng`) so the tape layer's pump stays reproducible from its
   * own stream rather than from the shared stage stream. */
  function printV(when, dest, p) {
    const r = p.rng || rng, n = p.n || 1;
    let last = when;
    for (let i = 0; i < n; i++) {
      last = when + i * (p.step || 0.026);
      nzV(last, dest, { f: (p.f || 2100) * (0.92 + r.u() * 0.16), q: 9, d: 0.009, amp: p.amp || 0.4 });
    }
    nzV(last + 0.012, dest, { f: 3600, f2: 2200, q: 1.1, d: 0.045, amp: (p.amp || 0.4) * 0.45, kind: 'white' });
  }

  /* excite — the loose-parts generator. Impulse energy in; zero, one or two
   * sparse ticks from a NEIGHBOURING surface out, at a random small delay.
   * This is the single cheapest thing in the file and it does more for "you
   * are inside an object" than the convolver does: a hit that only sounds
   * where it happened reads as a sample, and a hit that shakes something
   * across the room reads as a room. Scaled by the coziness dial's looseness —
   * a felt-damped cabin rattles less. */
  function excite(when, energy, r) {
    const loose = stage.looseness();
    let n2 = energy > 0.7 ? 2 : (r.u() < energy * loose * 0.9 ? 1 : 0);
    const arr = [spots.ann, spots.plant, spots.aft];
    while (n2-- > 0) {
      nzV(when + 0.02 + r.u() * 0.10, arr[Math.floor(r.u() * 3)].in, {
        f: 1300 + r.u() * 2100, q: 9, d: 0.018 + r.u() * 0.03,
        amp: (0.035 + energy * 0.09) * loose,
      });
    }
  }

  /* thunk — THE FIRE. Sub transient falling from 58-80 Hz to ~40% of that, a
   * breech clack at 1.25 kHz, a 170 Hz plate ring, and a short muffled
   * electromagnetic swell (sawtooth at 84 Hz behind a 210 Hz lowpass, up over
   * 70 ms and gone in 300).
   *
   * Explicitly NOT a gun crack: nothing above ~2 kHz leads, because a rail
   * launcher inside a sealed can is a body blow, not a report — the crack
   * would happen outside the hull where nobody is listening. The strong body
   * send (0.55) is what makes the can answer the shot; without it the thunk is
   * a thud in a field. */
  function thunk(when, dest, r) {
    const f0 = 58 + r.u() * 22;
    thumpV(when, dest, { f: f0, f2: f0 * 0.42, a: 0.005, d: 0.24, amp: 0.5, body: 0.55 });
    nzV(when + 0.006, dest, { f: 1250, q: 3.5, d: 0.020, amp: 0.15, body: 0.30 });
    ringV(when + 0.008, dest, { f: 170, amp: 0.05, parts: [[1, 1, 0.10], [2.6, 0.4, 0.05]] });
    const o = O('sawtooth', 84), lp = F('lowpass', 210, 2), g = G(0.0001);
    o.connect(lp); lp.connect(g); g.connect(dest);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.055, when + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.30);
    o.start(when); o.stop(when + 0.34); track(o, when + 0.34);
    excite(when, 0.8, r);
  }

  /* detent — one click of a detented control: a mechanical click that is OF
   * the can. Lands on the body bus and shakes a loose part now and then.
   * `dest` defaults to the coziness dial at the port end of the desk; the
   * carousel's 60-degree index uses the same voice at the breech instead,
   * because it is the same mechanism — a spring-loaded ball in a notch. */
  function detent(when, dest, p) {
    const d = dest || spots.knob.in, amp = (p && p.amp) || 1;
    nzV(when, d, { f: (p && p.f) || 2100, q: 5, d: 0.014, amp: 0.20 * amp, body: 0.40 });
    ringV(when + 0.004, d, {
      f: (p && p.ring) || 540, amp: 0.10 * amp,
      parts: [[1, 1, 0.05], [2.62, 0.45, 0.028]],
    });
    excite(when, 0.4 * amp, rng);
  }

  /* beep — the desk-shelf annunciator. A relay-fed beeper: the relay tick at
   * 3.4 kHz is deliberately half the sound, because a pure tone from nowhere
   * is a UI sound and a tone with a contact click in front of it is a device.
   * 840 Hz triangle through a narrow bandpass, 150 ms apart. Quiet. */
  function beep(when, n, dest) {
    const d = dest || spots.ann.in;
    for (let k = 0; k < n; k++) {
      const tw = when + k * 0.15;
      nzV(tw, d, { f: 3400, q: 2, d: 0.006, amp: 0.06 });
      const o = O('triangle', 840), bp = F('bandpass', 900, 5), g = G(0.0001);
      o.connect(bp); bp.connect(g); g.connect(d);
      ad(g.gain, tw + 0.008, 0.006, 0.075, 0.05);
      o.start(tw); o.stop(tw + 0.14); track(o, tw + 0.14);
    }
  }

  return { nzV, hissV, thumpV, ringV, groanV, clackV, printV, excite, thunk, detent, beep, drift, clamp01 };
}

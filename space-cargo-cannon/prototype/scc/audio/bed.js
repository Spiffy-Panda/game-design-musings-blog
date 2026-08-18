/* audio/bed.js — the ambient bed: eight layers that are the room itself.
 *
 * LAYER: audio. Imports core/lane.js for the phase list and nothing from
 * render/ or input/ (L.6). It does not read the event catalogue — the bed is
 * driven by polled state (which phase, how dusty), not by things happening.
 *
 * EVERY LAYER'S LEVEL IS A FOUR-ELEMENT ARRAY indexed by lane phase:
 *   [BOOST, COAST, FIELDS, ARRESTOR]                       (core/lane.js)
 * That indexing is why core/lane.js kept the soundstage's phase fractions
 * exactly (R.4): these thirty-two numbers were tuned against those boundaries,
 * and moving a boundary silently re-times every one of them.
 *
 * The shape of the run, read off the arrays: BOOST is loud and structural,
 * COAST is the cozy part and is where the bed is quietest, FIELDS is busy but
 * not loud, ARRESTOR brings the hull back with the structural load on it.
 *
 * THREE LAYERS SCHEDULE THEIR OWN EVENTS (hullskin, tape, ticks). They are not
 * continuous sources — they are sparse one-shots at a rate — so they cannot be
 * a gain on a loop. Each keeps a `nextT` cursor and a `pump(from, until, ...)`
 * that fills the interval, called ahead of the audio clock. See `pumpTo`.
 *
 * Each layer sits on its own panner, so the room tone has a geography: the fan
 * is against the starboard wall, the duct run is overhead and aft of it, and
 * the hull skin is behind you. Mono ambience in a spatial mix is the single
 * fastest way to make a room sound like a menu screen.
 */

import { PHASE_IDS } from '../core/lane.js';

/* Look-ahead for the event layers, in seconds of audio clock. Long enough that
 * a dropped frame does not open a hole in the bed, short enough that a seek
 * only has to throw away a third of a second of scheduled ticks. */
export const PUMP_LEAD = 0.35;

/* Ceiling on how much the pump will fill in one call. The audio clock keeps
 * running when requestAnimationFrame does not — a backgrounded tab, a long
 * stall, a breakpoint — and the first frame back would otherwise ask the event
 * layers to fill however many seconds went by, all at once. At the FIELDS tick
 * rate that is dozens of ticks inside a single quantum: a burst of gravel, and
 * then a scheduling backlog the limiter spends the next second paying off.
 * Past this gap the horizon jumps rather than fills. Nothing is lost that the
 * player was there to hear. */
const PUMP_MAX_CATCHUP = 1.0;

/* ── THE PHASE TABLES, HOISTED OUT OF THE CLOSURES ───────────────────────────
 * These thirty-two numbers were literals inside the eight layer closures, one
 * array per `setPhase`. They are lifted here for one reason: audio/workshop.js
 * displays them, and a displayed number that is a SECOND COPY of the number the
 * code runs is a readout that will eventually lie. The layers below index these
 * tables directly, so the workshop and the mix cannot disagree.
 *
 * Indexed by lane phase: [BOOST, COAST, FIELDS, ARRESTOR] (core/lane.js). The
 * length assertion at the bottom of createBed still guards them.
 *
 * NOTHING ELSE MOVED. The values are unchanged, the drift LFOs, the filter Qs
 * and the voice parameters all stay where they are used — only the four-element
 * arrays that a reader would want to compare across layers are here. */
export const BED_LEVELS = {
  hullskin: [0.34,   0.05,  0.075, 0.30 ],
  air:      [0.05,   0.115, 0.10,  0.06 ],
  fan:      [0.05,   0.08,  0.075, 0.055],
  pump:     [0.05,   0.09,  0.08,  0.06 ],
  bus:      [0.05,   0.055, 0.06,  0.05 ],
  tape:     [0.012,  0.05,  0.055, 0.05 ],
  ticks:    [0.06,   0.10,  0.16,  0.12 ],
  charge:   [0.0001, 0.02,  0.06,  0.008],
};

/** Hull-skin lowpass corner per phase, Hz. Ramped alongside the level. */
export const HULLSKIN_LP = [58, 112, 100, 52];

/** Event-layer rates, in EVENTS PER SECOND, per phase. `hullskin` is written as
 *  a period in-file (one every 3 s under boost); it is a rate here so the two
 *  event layers are comparable at a glance. */
export const BED_RATES = {
  hullskin: [1 / 3, 1 / 45, 1 / 30, 1 / 2.6],
  ticks:    [0.5, 0.22, 1.2, 1.1],
};

/* The field terms. THESE ARE THE ONLY PLACE A BED LAYER IS DRIVEN BY SOMETHING
 * OTHER THAN THE PHASE, which is exactly what the workshop's "linked to" column
 * exists to show, so they are named rather than buried in an array literal.
 * Both apply in FIELDS (phase 2) and nowhere else. */
export const FIELDS_PHASE = 2;
export const TICK_FIELD_RATE = 5;      // ticks/s added at field 1.0
export const TICK_FIELD_BIG = 0.14;    // added to the 0.05 "big tick" chance
export const TAPE_FIELD_MARKS = 5;     // extra print marks per row at field 1.0

export function createBed(stage) {
  const { ctx, spots, kit, v } = stage;
  const { G, F, O, NZ, drift } = kit;
  const { nzV, hissV, ringV, printV } = v;

  const layers = [];
  const layer = (h) => { layers.push(h); return h; };

  /* Level moves are ramps, not steps, and always from wherever the gain
   * actually is — cancelScheduledValues plus setValueAtTime(current) is the
   * idiom that stops a phase change mid-ramp from jumping. */
  const ramp = (g, val, when, secs) => {
    g.gain.cancelScheduledValues(when);
    g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), when);
    g.gain.linearRampToValueAtTime(val, when + secs);
  };

  /* ── HULL SKIN — aft. Brown noise under a slow lowpass: BOOST rumble and
   * ARRESTOR structure, near-silent through coast, which is the point of coast.
   * The pump adds sparse pink hisses — the skin flexing against the frame — at
   * one every 3 s under boost and one every 45 s in coast. */
  layer((() => {
    const s = NZ('brown', 0.62), lp = F('lowpass', 110, 1.1), g = G(0.0001);
    s.loop = true; s.connect(lp); lp.connect(g); g.connect(spots.aft.in); s.start(0);
    drift(lp.frequency, 0.041, 30);
    let nextT = 0;
    return {
      name: 'hullskin', g,
      setPhase(pi, when, secs) {
        ramp(g, BED_LEVELS.hullskin[pi], when, secs);
        lp.frequency.linearRampToValueAtTime(HULLSKIN_LP[pi], when + secs);
      },
      pump(from, until, r, st, pi) {
        const rate = BED_RATES.hullskin[pi];
        if (nextT < from) nextT = from + 0.05;
        while (nextT < until) {
          const cf = 260 + r.u() * 700;
          hissV(nextT, g, {
            f: cf, f2: cf * (1.25 + r.u() * 0.7), q: 18 + r.u() * 10,
            a: 0.04 + r.u() * 0.06, s: 0.03, d: 0.15 + r.u() * 0.25,
            amp: 0.30 + r.u() * 0.3, kind: 'pink',
          });
          nextT += r.exp(1 / rate);
        }
      },
      reset() { nextT = 0; },
      stop(when) { try { s.stop(when); } catch (e) { /* not started */ } },
    };
  })());

  /* ── AIR HANDLER — the duct run. Dark pink noise plus a faint 43 Hz motor.
   * This is the base coat: it is the layer that means "habitable", and it is
   * the one whose absence you notice rather than its presence. The 0.0071 Hz
   * drift on the lowpass is a two-and-a-half minute cycle — slower than the
   * transit's own phases, so the room never sounds like it is repeating. */
  layer((() => {
    const s = NZ('pink', 0.85), lp = F('lowpass', 250, 0.7), g = G(0.0001);
    s.loop = true; s.connect(lp); lp.connect(g); g.connect(spots.duct.in); s.start(0);
    const motor = O('triangle', 43), mg = G(0.016);
    motor.connect(mg); mg.connect(g); motor.start(0);
    drift(lp.frequency, 0.0071, 40);
    return {
      name: 'air', g,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.air[pi], when, secs); },
      stop(when) { try { s.stop(when); motor.stop(when); } catch (e) { /* not started */ } },
    };
  })());

  /* ── SCRUBBER FAN — the plant, starboard wall. A 460 Hz band with an 84 Hz
   * blade rate: soft and low, a fan you could sleep next to. Bright fan noise
   * is the fastest way to make a small room exhausting. */
  layer((() => {
    const s = NZ('pink', 1), bp = F('bandpass', 460, 0.9), g = G(0.0001);
    s.loop = true; s.connect(bp); bp.connect(g); g.connect(spots.plant.in); s.start(0);
    const blade = O('triangle', 84), bg = G(0.022);
    blade.connect(bg); bg.connect(g); blade.start(0);
    drift(bp.frequency, 0.0117, 60); drift(blade.detune, 0.037, 10);
    return {
      name: 'fan', g,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.fan[pi], when, secs); },
      stop(when) { try { s.stop(when); blade.stop(when); } catch (e) { /* not started */ } },
    };
  })());

  /* ── PUMP — the plant. A 62 Hz triangle stack pulsing at ~0.9 Hz: the room's
   * heartbeat, and the only layer with a rhythm. Deliberately just below a
   * resting pulse, which reads as calm rather than as urgency. */
  layer((() => {
    const g = G(0.0001), pulse = G(1), oscs = [];
    for (const [m, lv] of [[1, 1], [2, 0.36], [3, 0.15]]) {
      const o = O('triangle', 62 * m), og = G(lv * 0.42);
      o.connect(og); og.connect(pulse); o.start(0); oscs.push(o);
    }
    pulse.connect(g); g.connect(spots.plant.in);
    drift(pulse.gain, 0.92, 0.12); drift(oscs[0].detune, 0.023, 4);
    return {
      name: 'pump', g,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.pump[pi], when, secs); },
      stop(when) { oscs.forEach((o) => { try { o.stop(when); } catch (e) { /* not started */ } }); },
    };
  })());

  /* ── BUS HUM — behind the console. 50 Hz and two partials under a lowpass.
   * Kept audible even though it is the least "designed" sound here: an
   * electrical room with no mains hum has nothing for an electrical event to
   * interrupt, and every fault sound in the vocabulary depends on the contrast
   * with a floor that is already there. */
  layer((() => {
    const g = G(0.0001), lp = F('lowpass', 380, 0.8), oscs = [];
    for (const [m, lv] of [[1, 1], [2, 0.3], [3, 0.11]]) {
      const o = O('triangle', 50 * m), og = G(lv * 0.3);
      o.connect(og); og.connect(lp); o.start(0); oscs.push(o);
    }
    lp.connect(g); g.connect(spots.busSrc.in);
    return {
      name: 'bus', g,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.bus[pi], when, secs); },
      stop(when) { oscs.forEach((o) => { try { o.stop(when); } catch (e) { /* not started */ } }); },
    };
  })());

  /* ── CLOSURE TAPE — cluster B. One quiet printed row a second; in FIELDS the
   * row gets longer with the field density, so the paperwork visibly (audibly)
   * keeps up with the work. The 1.0 s interval carries a 3% normal jitter
   * rather than being exact — a printer that is exactly periodic is a clock. */
  layer((() => {
    const g = G(0.0001); g.connect(spots.tapeB.in);
    let nextT = 0;
    return {
      name: 'tape', g,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.tape[pi], when, secs); },
      pump(from, until, r, st, pi) {
        if (nextT < from) nextT = from + 0.05;
        while (nextT < until) {
          const marks = pi === FIELDS_PHASE
            ? (1 + Math.floor(st.field * TAPE_FIELD_MARKS + r.u() * 2)) : 1;
          printV(nextT, g, { n: marks, step: 0.026, f: 2100, amp: 0.5, rng: r });
          nextT += 1.0 + r.n() * 0.03;
        }
      },
      reset() { nextT = 0; },
      stop() { /* no continuous source */ },
    };
  })());

  /* ── HULL TICKS — aft. Micrometeoroid ticks whose rate follows the field:
   * one every two seconds at rest, up to six a second at full density. The
   * ~5-19% that are "big" are darker, ring a little, and send into the can
   * body — which is what ties the ambient layer to the impact vocabulary, so a
   * hull strike sounds like a very large one of these rather than like a
   * different game. */
  layer((() => {
    const g = G(0.0001); g.connect(spots.aft.in);
    let nextT = 0;
    return {
      name: 'ticks', g,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.ticks[pi], when, secs); },
      pump(from, until, r, st, pi) {
        const rate = BED_RATES.ticks[pi]
          + (pi === FIELDS_PHASE ? st.field * TICK_FIELD_RATE : 0);
        if (nextT < from) nextT = from + 0.05;
        while (nextT < until) {
          const big = r.u() < (0.05 + st.field * TICK_FIELD_BIG);
          nzV(nextT, g, {
            f: (big ? 1400 : 2600) * (0.7 + r.u() * 0.7), q: big ? 4 : 8,
            d: 0.010 + r.u() * 0.020, amp: (big ? 0.5 : 0.28) * (0.4 + r.u() * 0.8),
            body: big ? 0.15 : 0,
          });
          if (big) ringV(nextT, g, { f: 700 + r.u() * 600, amp: 0.08, parts: [[1, 1, 0.06], [2.4, 0.4, 0.03]] });
          nextT += r.exp(1 / rate);
        }
      },
      reset() { nextT = 0; },
      stop() { /* no continuous source */ },
    };
  })());

  /* ── CHARGE HUM — both breech heads. The demoted charge tell: a quiet,
   * low-passed magnetostriction hum, felt more than heard, and the only bed
   * layer that is about the guns rather than about the room. It is near-silent
   * in BOOST (nothing is charged yet) and loudest in FIELDS.
   *
   * setSour(0..1) bends it FLAT AND SOUR — the second partial detuned down 38
   * cents, the inharmonic 2.71 partial brought up, the lowpass opened. It is
   * the soundstage's heat tell and it is currently PARKED AT ZERO: this build
   * has no thermal model, the guns have no temperature, and there is no honest
   * signal to drive it with. The control is kept because it is four lines and
   * because a thermal model is one `setSour(clamp01(...))` away; it is NOT
   * driven off some other quantity that happens to be in range, which would be
   * a lie about what the room is telling you. See cues.js.
   */
  const charge = (() => {
    const g = G(0.0001), lp = F('lowpass', 260, 1.2);
    const o1 = O('triangle', 71), g1 = G(0.5);
    const o2 = O('triangle', 142), g2 = G(0.24);
    const o3 = O('sine', 71 * 2.71), g3 = G(0.06);
    o1.connect(g1); g1.connect(lp); o2.connect(g2); g2.connect(lp); o3.connect(g3); g3.connect(lp);
    lp.connect(g);
    /* One source, both heads: the two breeches share a charge bus in the
     * fiction and sharing the node here is also half the oscillators. */
    g.connect(spots.tubesPort.in); g.connect(spots.tubesStbd.in);
    o1.start(0); o2.start(0); o3.start(0);
    drift(g.gain, 0.4, 0.008); drift(o1.detune, 0.031, 3);
    const h = {
      name: 'charge', g, sour: 0,
      setPhase(pi, when, secs) { ramp(g, BED_LEVELS.charge[pi], when, secs); },
      setSour(val) {
        if (Math.abs(val - h.sour) < 0.02) return;
        h.sour = val;
        const now = ctx.currentTime;
        o2.detune.setTargetAtTime(-38 * val, now, 0.3);       // flat
        g3.gain.setTargetAtTime(0.06 + 0.11 * val, now, 0.3); // and sour
        lp.frequency.setTargetAtTime(260 + 90 * val, now, 0.3);
      },
      stop(when) { [o1, o2, o3].forEach((o) => { try { o.stop(when); } catch (e) { /* not started */ } }); },
    };
    return h;
  })();
  layer(charge);

  /* Every level array above must have one entry per lane phase. A phase added
   * to core/lane.js without touching this file would index undefined and set a
   * gain to NaN, which in Web Audio is silence for the rest of the run with no
   * error anywhere. Fail loudly at construction instead. */
  if (PHASE_IDS.length !== 4) {
    throw new Error(`audio/bed.js: level arrays are 4 long, core/lane.js has ${PHASE_IDS.length} phases`);
  }

  /* The look-ahead cursor for the three event layers. */
  let horizon = 0;

  /* ── SOLO ────────────────────────────────────────────────────────────────────
   * A DEV CONTROL, for audio/workshop.js: hold one layer at its phase level and
   * duck the other seven to silence, so a single layer can be heard on its own
   * without stopping the room.
   *
   * IT IS STICKY THROUGH A PHASE CHANGE, and that is the whole reason it lives
   * here rather than in the caller. A solo implemented by zeroing seven gains
   * from outside would be silently undone by the next `setPhase` — a boundary
   * crossing mid-audition would bring the whole bed back and the tester would
   * hear their layer plus everything else, with nothing to tell them why. So
   * setPhase respects the solo, and clearing it is the only way back.
   *
   * The ducked layers are still PUMPED. Their one-shots schedule into a gain at
   * 0.0001, which is inaudible, and the alternative — skipping their pumps —
   * would leave their `nextT` cursors to catch up in a burst on un-solo. */
  let soloName = null;

  const api = {
    layers,
    names: layers.map((l) => l.name),

    setPhase(pi, when, secs) {
      for (const l of layers) {
        if (soloName && l.name !== soloName) { ramp(l.g, 0.0001, when, Math.min(secs, 0.08)); continue; }
        l.setPhase(pi, when, secs);
      }
    },

    /** name to solo, or null/'' to clear. `pi` is the phase to restore to. */
    setSolo(name, when, pi) {
      soloName = name || null;
      api.setPhase(pi, when, 0.08);
    },
    get solo() { return soloName; },

    /* Fill the event layers out to `until` on the audio clock.
     *
     * `active` false (paused, or the run has not started) skips the scheduling
     * but STILL ADVANCES THE HORIZON. Letting it fall behind means that on
     * resume the pump has to fill however long the pause was, all at once, and
     * the room empties an hour of ticks into a quarter of a second. */
    pumpTo(until, rng, st, pi, active) {
      /* Skip the gap before filling; see PUMP_MAX_CATCHUP. The layers' own
       * `nextT` cursors follow, because each pump moves a cursor that is behind
       * `from` up to `from` before it schedules anything. */
      if (until - horizon > PUMP_MAX_CATCHUP) horizon = until - PUMP_LEAD;
      if (active && horizon < until) {
        for (const l of layers) if (l.pump) l.pump(horizon, until, rng, st, pi);
      }
      if (until > horizon) horizon = until;
    },

    /* Drop the look-ahead and every layer's cursor. Called on a resync, after
     * stage.kill() has removed what was already scheduled past this point. */
    resetHorizon(now) {
      horizon = now + 0.05;
      for (const l of layers) if (l.reset) l.reset();
    },

    setSour(val) { charge.setSour(val); },
    get sour() { return charge.sour; },

    /** Every layer's CURRENT gain, as plain numbers. A readout, nothing else —
     *  audio/workshop.js's live column. Reads `.value`, so it reports where an
     *  in-flight ramp has actually got to rather than where it is heading. */
    gains() {
      const out = {};
      for (const l of layers) out[l.name] = l.g.gain.value;
      return out;
    },

    stop(when) { for (const l of layers) if (l.stop) l.stop(when); },
  };

  return api;
}

/* app/mech-driver.js — sim state -> mechanism phases.
 *
 * LAYER: app. Allowed to see core/ and render/ (it is the wiring).
 *
 * WHAT THIS IS FOR. The servicing mechanisms were built on a bench with a
 * scrub bar: one clock, and every channel phase read straight off it. That is
 * the right instrument for judging a mechanism and the wrong one for a game,
 * where a breech should open because a clip is being exchanged, not because
 * 1.2 seconds have gone by.
 *
 * So this file is the whole of the bench-to-game conversion: it reads the
 * simulation and returns, per mechanism, the phase record `pose()` wants. It is
 * the only place that knows both what a channel is called and what makes it
 * move. Adding a mechanism means adding a case here, and nothing else changes.
 *
 * TWO KINDS OF CHANNEL, and the distinction is the reason this is not a clock:
 *
 *   DRIVEN   phase is a position within an action the sim is running. The
 *            breech opening is exactly "how far through the exchange are we".
 *            These are the ones that matter — they make the room agree with
 *            the readout.
 *   FREE     phase is a loop that runs whenever the mechanism is doing its job
 *            and has no single sim event to hang off: the welder's arc
 *            flicker, the trickle's metering sprockets. These take a wall
 *            clock, and it is passed in rather than read, so the driver stays
 *            a pure function of (state, time).
 *
 * A channel a mechanism does not declare is never written — `phasesFor` filters
 * against the module's own CHANNELS, so a mechanism can drop a channel without
 * this file knowing.
 */

import { EXCHANGE_S, PATCH_S, TRICKLE_S, CAROUSEL_INDEX_S } from '../core/tuning.js';
import { clamp01 } from '../core/math.js';

/* A phase in 0..1 for a countdown action. `act.t` counts DOWN to zero from
 * `act.total`, so progress is the complement. Guarded against total 0, which
 * would be a divide-by-zero the moment an action duration is tuned to nothing. */
const progressOf = (act) =>
  act && act.total > 0 ? clamp01(1 - act.t / act.total) : 0;

/* A free-running loop phase. Wrapped here rather than by the caller so every
 * channel wraps the same way. */
const loop = (t, dur) => (dur > 0 ? (t / dur) % 1 : 0);

/* ── Per-mechanism phase computation ───────────────────────────────────────── */
/* Each returns the phases it would like. `phasesFor` drops any the mechanism
 * does not actually declare, so these may be generous. */

function breechPhases(S, t) {
  /* The ceiling breech is the STANDING reload route. It works when a clip
   * exchange is running, and it is the exchange's own progress that opens it.
   *
   *   open   0 shut, 1 fully open. Follows the exchange straight through.
   *   eject  the spent clip leaving. Only meaningful during an exchange, so it
   *          is driven off the same progress rather than free-running — a
   *          breech idly ejecting nothing is worse than a still one.
   */
  const act = S.act && S.act.kind === 'clip' ? S.act : null;
  const u = progressOf(act);
  return {
    open: u,
    /* The eject stroke happens in the FIRST THIRD of the exchange — the spent
     * clip is out before the fresh one goes in, which is the order the plates
     * draw it in and the order the sound assumes. */
    eject: clamp01(u * 3),
  };
}

function carouselPhases(S, t) {
  /* The magazine drum. It indexes 60 degrees each time a clip is drawn, and the
   * sim counts those in S.drum.clipsDrawn.
   *
   * The phase is deliberately NOT a free loop: the drum should sit still
   * between draws. It steps when the count changes and then holds. Since the
   * sim owns the count and not the animation, the step is timed from the
   * exchange that caused it. */
  const act = S.act && S.act.kind === 'clip' ? S.act : null;
  /* An exchange takes EXCHANGE_S; the index takes CAROUSEL_INDEX_S and happens
   * at the START of it, because the clip has to be presented before it can be
   * carried to the breech. */
  const elapsed = act ? act.total - act.t : Infinity;
  const u = clamp01(elapsed / CAROUSEL_INDEX_S);
  return { index: u, load: u };
}

function tricklePhases(S, t) {
  /* The seated feed route. Unlike the other three this one is genuinely
   * continuous — it runs whenever the chute is engaged — so its channels are
   * free-running, but only WHILE ENGAGED. A trickle animating with the feed off
   * would say the gun is being fed when it is not.
   *
   *   insert  a clip being broken into the chute head. Driven off the sim's
   *           own feed timer so a round visibly enters as one arrives.
   *   feed    the column advancing.
   *   meter   the metering sprockets.
   */
  const tr = S.trickle;
  if (!tr || !tr.on) return { insert: 0, feed: 0, meter: 0 };

  /* feedT counts DOWN to the next advance, so the phase is its complement
   * across one TRICKLE_S interval. This makes the sprockets turn in step with
   * the rounds actually being delivered rather than merely near them. */
  const u = clamp01(1 - tr.feedT / TRICKLE_S);
  return {
    insert: tr.loose > 0 ? u : 0,
    feed: u,
    meter: u,
  };
}

function welderPhases(S, t) {
  /* Patching a hull plate IS running the welder along a crack. The bead's
   * progress is the patch action's progress, which is what makes the weld
   * length agree with the time the panel is counting down.
   *
   *   bead  0 unwelded, 1 sealed. Driven.
   *   arc   the flicker. Free-running, because an arc flickers at its own rate
   *         and not at the rate the seam is advancing — but only while welding.
   */
  const act = S.act && S.act.kind === 'patch' ? S.act : null;
  const welding = !!act;
  return {
    bead: progressOf(act),
    arc: welding ? loop(t, 0.5) : 0,
  };
}

const COMPUTE = {
  breech: breechPhases,
  carousel: carouselPhases,
  trickle: tricklePhases,
  welder: welderPhases,
};

/* ── The public call ───────────────────────────────────────────────────────── */

/**
 * phasesFor(id, def, S, t) -> { channelName: 0..1 }
 *
 * `def` is the core/mech module (it supplies CHANNELS). Channels the mechanism
 * does not declare are dropped, and channels it declares that this file has no
 * opinion about default to 0 — a mechanism is never handed a phase record with
 * a hole in it, because `pose()` reading `undefined` yields NaN transforms and
 * a part that silently vanishes.
 */
export function phasesFor(id, def, S, t) {
  const declared = Array.isArray(def?.CHANNELS) ? def.CHANNELS : [];
  const wanted = COMPUTE[id] ? COMPUTE[id](S, t) : {};
  const out = {};
  for (const ch of declared) {
    const v = wanted[ch.name];
    out[ch.name] = Number.isFinite(v) ? v : 0;
  }
  return out;
}

/** Which mechanisms this driver knows how to move. */
export const DRIVEN = Object.keys(COMPUTE);

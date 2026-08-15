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

import { EXCHANGE_S, PATCH_S, TRICKLE_S, CAROUSEL_INDEX_S, CLIP } from '../core/tuning.js';
import { clamp01 } from '../core/math.js';
import { trickleStalled } from '../core/sim/servicing.js';

/* A channel's own declared duration, from the mechanism's CHANNELS (C.3), with
 * a fallback so a mechanism that drops a channel cannot divide by undefined.
 * Read rather than restated: a duration that lives in two files is a duration
 * that will disagree with itself, and the driver is the file that would keep
 * the stale copy. */
const durOf = (def, name, fallback) => {
  const ch = (def && Array.isArray(def.CHANNELS)) ? def.CHANNELS.find((c) => c.name === name) : null;
  return (ch && ch.dur > 0) ? ch.dur : fallback;
};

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
   *
   * ⚠ FLAGGED, NOT FIXED — BOTH HEADS MOVE TOGETHER. core/mech/breech.js poses
   * `pd1.*` and `pd2.*` from this one pair of channels (its PARTS are HEADS
   * crossed with HEAD_PARTS, and pose() writes both from the same phase), so
   * exchanging PD-1's clip also opens PD-2's breech. `S.act.k` says which gun it
   * is and this file knows it; there is simply no channel to put it on. Fixing
   * it is a C.3 change to the mechanism — either per-head channels, or a head
   * selector in `opts` — and belongs in core/mech/breech.js, not here. It is a
   * matched-pair bench artefact: on the bench both heads were meant to
   * demonstrate the same motion at once.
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
   * carried to the breech.
   *
   * REST IS 0, AND IT USED TO BE 1. `elapsed` fell back to Infinity when there
   * was no exchange, so the idle phase was clamp01(Infinity / CAROUSEL_INDEX_S)
   * = 1 — the END of the cycle, held indefinitely. The drum's own `index`
   * channel survives that (60 degrees on a six-fold drum is the same picture,
   * which is probably why nobody caught it), but `load` does not: at load = 1
   * core/mech/carousel.js poses st0.clip at x 0.44000 instead of 0.28000 and
   * shows clipSpent instead of clipFull. So the drum spent the entire run —
   * every second the player was not mid-exchange — with A SPENT CLIP STANDING
   * 160 mm OUT OF THE PRESENTATION PORT, and snapped it back in the instant an
   * exchange began. Held poses read as animation loops, because the eye cannot
   * tell a mechanism frozen mid-stroke from one about to move.
   *
   * At rest the drum should be what a loaded magazine is: stepped home, a full
   * clip seated at the port, waiting. That is phase 0. Verified part by part in
   * utils/js/scc_mech_rest_pose.mjs.
   *
   * KNOWN REMAINING ARTEFACT, and it is NOT in this file: carousel.js's
   * `outSlide` is monotonic in `load` and never retracts, so from load 0.62
   * (P_BACK1, where the spent clip has been pushed back into the station) to
   * load 1 the station's clip is still drawn at the fully-withdrawn radius. The
   * exchange runs 2.4 s and the cycle 1.333 s, so that pose is now on screen for
   * the last ~1.07 s of every exchange. Fixing it means making that one term a
   * bump() rather than a smoother() in core/mech/carousel.js — a mechanism
   * change, deliberately not made from here. */
  const elapsed = act ? act.total - act.t : 0;
  const u = clamp01(elapsed / CAROUSEL_INDEX_S);
  return { index: u, load: u };
}

function tricklePhases(S, t, def) {
  /* The seated feed route. Unlike the other three this one is genuinely
   * continuous — it runs whenever the chute is engaged — so its channels are
   * free-running, but only WHILE ENGAGED. A trickle animating with the feed off
   * would say the gun is being fed when it is not.
   *
   *   insert  a clip being broken into the chute head. ONE-SHOT (loop:false,
   *           1.4 s in core/mech/trickle.js), and it is a whole CLIP going in.
   *   feed    the column advancing. Loops, once per round.
   *   meter   the metering sprockets. Loops, one tooth per round.
   */
  const tr = S.trickle;
  if (!tr || !tr.on) return { insert: 0, feed: 0, meter: 0 };

  /* feedT counts DOWN to the next advance, so the phase is its complement
   * across one TRICKLE_S interval. This makes the sprockets turn in step with
   * the rounds actually being delivered rather than merely near them.
   *
   * A STALLED COLUMN RESTS AT 0, NOT AT 1. core/sim/servicing.js tickTrickle
   * parks `feedT` at exactly zero when an advance fails — locker dry, or the
   * COLUMN itself full at TRICKLE_CAPACITY (that second gate used to be "the
   * breech is full at CLIP"; under the two-pool model the chute no longer feeds
   * the breech at all, so the back-pressure is the column's own depth) — so it
   * can retest cheaply each step. The test is `trickleStalled(S)`, exported by
   * servicing.js — the sim owns what "stalled" means and this reads it rather
   * than keeping a second copy of the two stall rules. Read
   * straight, `feedT` parks the phase at 1: the END of the stroke, held. For
   * `feed` and `meter` that is nearly harmless (the column and the sprockets
   * are periodic and a full stroke lands back on itself), but the chute is
   * push-fed and a stalled chute has NOT moved, so resting it at the far end of
   * a stroke it did not take is a lie in the direction of "still working". It
   * matters most on the primed-and-waiting case, which is the steady state the
   * whole mechanism was designed for. */
  const u = trickleStalled(S) ? 0 : clamp01(1 - tr.feedT / TRICKLE_S);

  /* THE CLIP GOING IN — a one-shot per CLIP, not a wiggle per round.
   *
   * This was `tr.loose > 0 ? u : 0`, which is the same class of mistake as
   * gun.fire's `rounds`: at the sim `tr.loose > 0` means "the clip that is
   * ALREADY in the port still has rounds left in it", and it was being read as
   * "a clip is going in right now". So the 1.4 s one-shot of a whole clip being
   * lifted off the rack and pushed home was retriggered on 59 of every 60 round
   * advances — once every 0.70 s, forever. That is a loop, and it is the loop
   * that is most visible from the chair.
   *
   * What it should be: the clip appears at the port over the insert channel's
   * own duration when a clip is drawn, then STAYS (the channel is loop:false
   * and clamps at 1 — a clip resident in the port is the steady state), and
   * disappears when its last round leaves. Time since the draw comes out of the
   * ammo model exactly: servicing.js advance() sets `loose = CLIP` then
   * immediately decrements it and refills feedT, so
   *     elapsed = (CLIP - loose) * TRICKLE_S - feedT
   * is 0 on the advance that drew the clip and grows by TRICKLE_S per round.
   *
   * ⚠ SEAM — THIS READS THE AMMO MODEL. `tr.loose`, `CLIP` and the "a draw
   * refills loose to a whole CLIP" rule are all core/sim/servicing.js's, and
   * that file is being reworked. If `loose` stops being clip-quantised this
   * expression stops firing and the fly clip silently never appears — a
   * disappearance, not an error. The honest fix at that point is for the sim to
   * carry the thing this is reconstructing: a "seconds since the last clip was
   * drawn into the chute" timer, which is one field and removes the guesswork.
   * Do not extend the reconstruction; replace it. */
  const insertS = durOf(def, 'insert', 1.4);
  const sinceDraw = (CLIP - tr.loose) * TRICKLE_S - tr.feedT;
  const insert = tr.loose > 0 ? clamp01(sinceDraw / insertS) : 0;

  return { insert, feed: u, meter: u };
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
  /* `def` is passed through so a compute function can read a channel's own
   * declared duration instead of keeping a second copy of it (see durOf). */
  const wanted = COMPUTE[id] ? COMPUTE[id](S, t, def) : {};
  const out = {};
  for (const ch of declared) {
    const v = wanted[ch.name];
    out[ch.name] = Number.isFinite(v) ? v : 0;
  }
  return out;
}

/** Which mechanisms this driver knows how to move. */
export const DRIVEN = Object.keys(COMPUTE);

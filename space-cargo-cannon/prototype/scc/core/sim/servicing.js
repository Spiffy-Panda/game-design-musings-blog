/* core/sim/servicing.js — clips, the hands-lock, and the trickle column.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * TWO POOLS, NOT ONE, and the whole file exists so the two routes that fill
 * them can be compared rather than ranked:
 *
 *   THE TUBE            `S.trickle.legs[k].resident` — the rounds standing in
 *   (seated)            gun k's leg of the chute. WAS `S.trickle.resident`, one
 *                       column for one gun; see the second reversal below.
 *
 *   ⚠ THE PER-GUN ARITHMETIC IN THE NEXT TWO PARAGRAPHS PREDATES THE FORK AND
 *   IS NOT RE-DERIVED HERE. It was written when the whole 1/TRICKLE_S went to
 *   one gun; the trunk now splits that between two legs, so every ratio below is
 *   stale for a two-gun run. It is left exactly as written because re-deriving
 *   it is balance work and balance work is off the table by standing order — the
 *   numbers are not wrong so much as answering a question the mechanism no
 *   longer asks. Do not trust them; re-measure when balance is back on.
 *
 * ~~ THE TUBE            `S.trickle.resident` — the rounds standing in the chute.
 *  (seated)            This IS the ready ammunition for the PD the chute is
 *                       pointed at: the gun eats it directly and firing
 *                       decrements it, so the column visibly shortens as the PD
 *                       works. Refilled at TRICKLE_S = 0.70 s per round,
 *                       forever, and it never touches `S.act`. 1.43 rounds a
 *                       second against a gun cycling at CYCLE = 0.42 (2.38/s),
 *                       so it CANNOT keep up with a gun firing continuously —
 *                       it recovers about 60 % of sustained fire. You stay on
 *                       the knobs and you slowly fall behind. Depth
 *                       TRICKLE_CAPACITY = 44. ~~
 *
 *   THE INTERNAL        `S.pds[k].mag` — the gun's own uninterrupted supply,
 *   MAGAZINE            CLIP = 60 rounds. DRAIN-ONLY: nothing tops it up during
 *   (standing)          a fight. It is refilled ONLY by the standing clip
 *                       exchange below — EXCHANGE_S = 2.4 s, 25 rounds a second
 *                       while it lasts, and it costs the PLAYER'S HANDS:
 *                       `S.act` is non-null for the duration and every console
 *                       control is out of reach, because it is the same pair of
 *                       hands. That gun is also down while its clip is out.
 *
 * The firing order is ~~in core/sim/guns.js and it is one line of design: tube
 * first, magazine second, `gun.dry` third~~ NOW A PER-GUN POLICY THIS FILE OWNS
 * (`sourceFor`, bottom of file). tube-then-magazine is what a run STARTS with,
 * not a law. What is unchanged: a well-fed leg means the magazine is never
 * touched, and a starved one silently eats the reserve until a standing exchange
 * becomes unavoidable. THAT DRAIN IS THE PRESSURE THE WHOLE MECHANISM EXISTS TO
 * CREATE. Nothing here may hide it — and a player who sets MAG to `high` is now
 * choosing to spend the reserve, which is a different thing from not noticing.
 *
 * ══ REVERSAL, 2026-08-15 — THE PRIME GATE IS GONE ═══════════════════════════
 * This header used to argue the opposite model and the argument is kept here,
 * struck, because code that contradicts a still-standing rationale reads as
 * broken code rather than as a decision:
 *
 *   ~~"A round pushed in at the head does not arrive at the breech; it advances
 *   the column by one and the round at the BOTTOM arrives. So from cold the
 *   first round takes 44 * 0.70 = 30.8 s to appear — a sixth of the transit —
 *   and the sensible play is to prime the column during COAST and spend the
 *   transit merely keeping it fed. A primed column is also a 44-round buffer
 *   that empties at the gun's rate, not the chute's: prime it, then dump it,
 *   and for ~18 s the seated route matches a standing exchange without costing
 *   the hands."~~
 *
 * Panda's direction: the tube IS the ready ammunition, from the first round.
 * `advance()` no longer distinguishes a priming column from a full one, the gun
 * eats whatever is standing in the chute, and the ~30 s cold start
 * (HANDOFF.md §7.11, accepted there as a cost) IS DELIBERATELY DROPPED. What
 * survives the reversal is the second half of the old argument — the column is
 * still a buffer that empties at the gun's rate — except that its depth is now
 * the interesting quantity outright rather than a reward for priming: 44 rounds
 * is how long you can keep firing before the reserve starts going down.
 *
 * ══ SECOND REVERSAL, SAME DAY — ONE TRUNK, TWO LEGS (_R.8) ══════════════════
 * The paragraph above and the header above it both argue ONE CHUTE SERVING ONE
 * GUN, and that is Panda's own decision from earlier today. It is overturned,
 * and the argument is kept struck rather than deleted for exactly the reason the
 * first reversal was:
 *
 *   ~~"ONE CHUTE, ONE GUN: the chute is pointed at a gun, `S.trickle.pd` says
 *   which, and the other PD runs on its internal magazine and will need standing
 *   exchanges through the run. Switching the feed to the other gun is cheap and
 *   re-priming is not — that is what makes 'which gun is the chute on' a
 *   decision with a memory. Splitting the feed to cover both guns would delete
 *   the decision."~~
 *
 * Panda: THERE ARE NOT TWO TRICKLES BUT ONE WITH TWO OUTPUTS. So:
 *
 *   THE TRUNK   one shared run from the rack up to a fork. One clock
 *               (`S.trickle.feedT`), one clip broken into it (`S.trickle.clip`),
 *               one round every TRICKLE_S. THE TRUNK'S RATE DID NOT CHANGE —
 *               it still delivers 1/TRICKLE_S rounds a second in total. Two legs
 *               do not make it faster; they make it split.
 *   THE FORK    hands each round to the next leg in rotation, SKIPPING any leg
 *               already at TRICKLE_CAPACITY, and holding if every leg is full
 *               (_R.9). The cursor is in state so it is deterministic.
 *   THE LEGS    one per gun, `S.trickle.legs[k]` for `S.pds[k]`. Each holds its
 *               own `resident` and that is gun k's tube ammunition.
 *
 * What the decision "which gun is the chute on" has become: the PER-GUN FEED
 * POLICY at the bottom of this file (_R.2). You no longer aim the chute; you say
 * which of a gun's two sources it prefers, and off/low/high on TUBE and MAG
 * gives a strictly richer version of the same choice.
 *
 * ══ AND THE RACK IS SHARED (_R.5, _R.7) ═════════════════════════════════════
 * A single trunk cannot draw from `pds[k].spares`, a per-gun integer. `S.rack`
 * is one array of individually-counted clips that BOTH routes draw from — which
 * was already the stated intent here ("Both routes draw from it"), only the data
 * was per-gun. Per-clip counts are also what make _R.7 expressible at all: when
 * the trunk's clip empties it takes a PARTIALLY-USED clip in preference to a
 * fresh one, and "partially used" is not a question you can ask an integer.
 */

import {
  CLIP, CYCLE, EXCHANGE_S, PATCH_S, TRICKLE_S, TRICKLE_CAPACITY,
} from '../tuning.js';
import { EVENTS } from '../events.js';
import { worstFacet, patch } from './hull.js';

/* One pair of hands: any manual action locks every console control. */
export const handsFree = (S) => !S.act;

/* ══ THE CLIP RACK ═══════════════════════════════════════════════════════════
 * `S.rack.clips[]` — one entry per clip aboard, each `{ station, rounds }`.
 * A clip NEVER leaves its slot; the index is its identity for the whole run and
 * only `rounds` moves. Both routes draw from it, so presenting a clip is the
 * single place a clip leaves the locker — which keeps `serv.carouselIndex` at
 * exactly one event per clip drawn, from either route, as it always was.
 *
 * CAROUSEL_INDEX_S is 4/3 s and is NOT modelled as a delay here. It fits inside
 * the 2.4 s exchange it serves, so the drum has always presented the clip before
 * the exchange needs it; and for the trickle it turns while the column is still
 * advancing, so nothing waits on it. If the exchange ever drops below 4/3 s this
 * assumption stops holding and the index has to become a real gate.
 *
 * ⚠ `S.rack.station` NO LONGER JUST INCREMENTS. It used to be
 * `(station + 1) % CAROUSEL_STATIONS` — a counter that pretended clips were
 * consumed in station order. It is now READ OFF THE CLIP BEING DRAWN, so it says
 * which station is genuinely at the port. The payload field `station` on
 * `serv.carouselIndex` means the same thing it always did; what changed is that
 * its value sequence is no longer guaranteed to be +1 each time, because _R.7
 * lets the trunk skip past clips.
 */
function presentClip(S, idx, bus) {
  const clip = S.rack.clips[idx];
  S.rack.station = clip.station;
  S.rack.clipsDrawn++;
  bus.emit(EVENTS.SERV_CAROUSEL_INDEX, { station: S.rack.station, t: S.t });
  return clip;
}

/* ── Which clip gets taken, and by whom ──────────────────────────────────────
 * TWO PICKERS, DELIBERATELY OPPOSITE, and both are total orders over the rack so
 * neither can depend on iteration order or on where a scan happened to start.
 *
 * pickTrunkClip — _R.7. PARTIALS BEFORE FRESH ONES. A partially-used clip
 *   (0 < rounds < CLIP) is preferred over a fresh one (rounds === CLIP), because
 *   Panda's reason is "so the player can keep the trickle uninterrupted": there
 *   is no sense breaking the seal on a fresh clip while an open one is sitting
 *   there. AMONG PARTIALS, THE FULLEST WINS, ties to the lowest index. That
 *   sub-order is a choice and the other one was available: taking the EMPTIEST
 *   partial first would use up scraps but would re-draw more often, which is the
 *   interruption the rule exists to avoid. Fullest-partial-first, therefore.
 *
 * pickExchangeClip — the standing exchange wants the OPPOSITE: the FULLEST clip
 *   in the rack, ties to the lowest index. You stand up to put a full magazine
 *   in the gun; taking a scrap would waste the 2.4 s and the hands.
 *   It EXCLUDES the clip currently broken into the trunk — that clip is
 *   physically in the feed port, not in the rack, and letting the exchange grab
 *   it would empty the trunk from under the trickle.
 *
 * Both return -1 when the rack has nothing to give. */
function pickTrunkClip(S) {
  const clips = S.rack.clips;
  let partial = -1, fresh = -1;
  for (let i = 0; i < clips.length; i++) {
    const r = clips[i].rounds;
    if (r <= 0) continue;
    if (r < CLIP) {
      if (partial < 0 || r > clips[partial].rounds) partial = i;
    } else if (fresh < 0) {
      fresh = i;
    }
  }
  return partial >= 0 ? partial : fresh;
}

function pickExchangeClip(S) {
  const clips = S.rack.clips;
  let best = -1;
  for (let i = 0; i < clips.length; i++) {
    if (i === S.trickle.clip) continue;          // that one is in the feed port
    const r = clips[i].rounds;
    if (r <= 0) continue;
    if (best < 0 || r > clips[best].rounds) best = i;
  }
  return best;
}

/* ── The two hands-locking actions ─────────────────────────────────────────── */

/* Can PD k's clip be exchanged right now? ONE gate, exported, so the sim, the
 * panel and the hit region cannot drift apart — they had three copies of it. */
export const canExchange = (S, k) =>
  handsFree(S) && S.pds[k].mag < CLIP && pickExchangeClip(S) >= 0;

/* Start a standing clip exchange on PD k. Returns whether it started — the
 * caller is the input layer and wants to know whether to click.
 *
 * THE CLIP IS CHOSEN AT START AND RECORDED ON THE ACTION (`act.clip`), for the
 * same reason startPatch chooses its facet at start: the exchange takes 2.4 s,
 * the rack can change underneath it, and an action that re-decides at completion
 * is an action whose event announced something that did not happen. Nothing is
 * moved until completion, so an interrupted exchange (there is no interrupt
 * today; a jolt cancel is the obvious next feature) still eats nothing. The rack
 * presents on START because presenting the clip is the first thing that happens.
 */
export function startClip(S, k, bus) {
  /* The gate is on the INTERNAL MAGAZINE, not on the tube. A gun whose magazine
   * is full has nothing to exchange even if its leg is empty — a leg is not
   * filled by hand. */
  if (!canExchange(S, k)) return false;
  const idx = pickExchangeClip(S);
  S.act = { kind: 'clip', k, clip: idx, t: EXCHANGE_S, total: EXCHANGE_S };
  presentClip(S, idx, bus);
  bus.emit(EVENTS.SERV_CLIP_START, { pd: k, t: S.t });
  return true;
}

/* Start a patch. The FACET IS CHOSEN AT START, not at completion, so the event
 * that opens the action can name it and the welder mechanism can be posed at the
 * right facet for the whole four seconds. Worst-damaged facet, ties to the
 * lowest index — see hull.worstFacet. */
export function startPatch(S, bus) {
  if (!handsFree(S) || S.patches <= 0 || S.platesLost <= 0) return false;
  const facet = worstFacet(S);
  if (!facet) return false;
  S.act = { kind: 'patch', k: -1, facet, t: PATCH_S, total: PATCH_S };
  bus.emit(EVENTS.SERV_PATCH_START, { facet, t: S.t });
  return true;
}

/* Count the action down and apply it when it lands. Runs BEFORE the guns in the
 * step so a clip that completes this step is available to fire this step. */
export function tickAction(S, dt, bus) {
  if (!S.act) return;
  S.act.t -= dt;
  if (S.act.t > 0) return;

  const act = S.act;
  S.act = null;   // cleared first: the completion effects may want handsFree

  if (act.kind === 'clip') {
    const pd = S.pds[act.k];
    const clip = S.rack.clips[act.clip];
    /* THE ONLY THING THAT REFILLS THE INTERNAL MAGAZINE. The trunk does not
     * touch `mag` at all — it fills the legs, and a leg is a separate pool.
     *
     * ⚠ IT IS A SWAP NOW, NOT A REFILL, AND THAT HAS A BALANCE CONSEQUENCE.
     * The old line was `pd.spares--; pd.mag = CLIP` — the clip coming OUT of the
     * gun evaporated and the one going in was always worth a full 60 regardless
     * of what the rack actually held. Neither survives per-clip counts: the gun
     * gets what the chosen clip has, and the partly-used magazine that was in
     * the gun goes back into the slot the fresh one came from, because that is
     * where a hand physically puts it.
     *
     * CONSEQUENCE, STATED RATHER THAN ABSORBED: exchanging at 50/60 used to
     * destroy 50 rounds and now returns them to the rack, so ammunition is
     * strictly more plentiful than before at the same constants. NO CONSTANT WAS
     * CHANGED TO COMPENSATE — that is a balance call and it is Panda's. The
     * returned clip is also where _R.7's partials come from: without the swap,
     * the trunk is the only thing that can partly use a clip and the
     * partial-preference rule would have nothing to choose between. */
    if (clip) {
      const taken = clip.rounds;
      clip.rounds = pd.mag;
      pd.mag = taken;
    }
    /* `gun.reseat` inherits the soundstage's drum-reseat voice: the same sound
     * serving the same moment, a clip seating home. */
    bus.emit(EVENTS.GUN_RESEAT, { pd: act.k, t: S.t });
  } else if (act.kind === 'patch') {
    patch(S, act.facet, bus);
  }
}

/* ── The trunk, the fork, and the two legs ─────────────────────────────────── */

/* Engage or disengage the seated route. ONE SWITCH FOR THE WHOLE MECHANISM,
 * because there is one trunk.
 *
 * ~~setTrickle(S, on, k) — the third argument named which gun the single chute
 * was pointed at, and switching it was the decision the mechanism existed to
 * create.~~ There is no such argument now: the trunk feeds both legs. The
 * decision moved to `setFeedMode` at the bottom of this file, which is a
 * strictly richer version of it — the old switch could say "feed this gun and
 * starve the other", and off/low/high on two sources per gun can say that and
 * four other things.
 *
 * DISENGAGING DOES NOT DRAIN THE LEGS. The rounds stay standing in them, so
 * turning the route off and on again is cheap. That property is unchanged and it
 * is still what makes the legs a buffer rather than a pipe. */
export function setTrickle(S, on) {
  S.trickle.on = !!on;
  if (S.trickle.on && S.trickle.feedT <= 0) S.trickle.feedT = TRICKLE_S;
}

/* ── THE FORK (_R.9) ─────────────────────────────────────────────────────────
 * Which leg gets the next round. Round-robin from `cursor`, SKIPPING any leg
 * already at TRICKLE_CAPACITY, and -1 — hold — when every leg is full.
 *
 * WHY THE CURSOR IS IN STATE and not a local: a fork that restarted its rotation
 * on every advance would hand every round to leg 0 until leg 0 filled, which is
 * not a fork, it is a queue with a fallback. The cursor has to survive a step
 * boundary for the alternation to exist at all, and putting it in `S` also makes
 * it snapshot- and replay-safe, which is C.1.
 *
 * IT IS A `for` OVER AN INDEX, NOT AN ITERATION OVER A SET. C.1 requires the
 * event sequence to be a function of (S, dt); a fork that depended on set or
 * object-key iteration order would satisfy that today and stop satisfying it the
 * first time a leg was added or removed at a different point in construction.
 *
 * THE CURSOR ADVANCES ONLY ON A DELIVERY. A hold — every leg full, or the rack
 * dry — leaves it where it was, so the leg that was next is still next when
 * supply returns. A cursor that advanced on a hold would silently rotate while
 * nothing moved. */
function forkTarget(S) {
  const legs = S.trickle.legs;
  for (let n = 0; n < legs.length; n++) {
    const k = (S.trickle.cursor + n) % legs.length;
    if (legs[k].resident < TRICKLE_CAPACITY) return k;
  }
  return -1;
}

/* The clip broken into the TRUNK head, drawing a new one if the current one is
 * spent or absent. Returns null when the rack has nothing left to give.
 *
 * A spent clip is NOT cleared out of `tr.clip` here — it is left pointing at the
 * empty clip until a replacement is actually found, so `_R.6`'s "which station
 * has the empty clip" has an answer for as long as the empty clip is the one in
 * the port. `tr.clip` only becomes -1 when the rack is genuinely dry. */
function trunkClip(S, bus) {
  const tr = S.trickle;
  if (tr.clip >= 0 && S.rack.clips[tr.clip].rounds > 0) return S.rack.clips[tr.clip];
  const idx = pickTrunkClip(S);
  if (idx < 0) { tr.clip = -1; return null; }
  tr.clip = idx;
  tr.sinceDraw = 0;
  return presentClip(S, idx, bus);
}

/* One advance of the TRUNK: one round leaves the rack, crosses the fork, and
 * joins one leg. Returns false if it could not advance, in which case the whole
 * mechanism simply holds — it is push-fed, so nothing moves when nothing is
 * pushed. Three ways to stall now, and the first is new:
 *
 *   EVERY LEG FULL   the fork has nowhere to put the round. This is the
 *                    back-pressure, and it is checked FIRST because it is the
 *                    cheap test and because a full ship should not break the
 *                    seal on a clip it cannot use. A SINGLE full leg is not a
 *                    stall — that is precisely the skip _R.9 asks for.
 *
 *   RACK DRY         no clip anywhere with a round in it. The rounds already
 *                    standing in the legs stay in them; they do not dribble out.
 *
 *   ROUTE OFF        handled by the caller, not here.
 *
 * There is no "arrives at the breech" step, because a leg IS the breech's
 * supply. A round pushed in is immediately available to fire.
 */
function advance(S, bus) {
  const tr = S.trickle;

  const leg = forkTarget(S);
  if (leg < 0) return false;                     // every leg full — the fork holds

  const clip = trunkClip(S, bus);
  if (!clip) return false;                       // rack dry

  clip.rounds--;
  tr.legs[leg].resident++;
  tr.legs[leg].delivered++;

  /* `delivered` IS DEFINED AS: lifetime rounds the seated route has put into the
   * legs, over the whole run. Not "rounds that reached the gun" — under the two-
   * pool model there is no second hop to count, and a round in a leg is ready
   * ammunition whether or not it is ever fired. It is a supply total, so it may
   * exceed what the guns consumed; the difference is what is still standing in
   * the legs plus whatever was in them at the end. The panel that reads it must
   * label it as supplied, not as fired. The per-leg `legs[k].delivered` has the
   * same meaning, scoped to one leg, and the legs sum to the trunk. */
  tr.delivered++;

  /* Rotate PAST the leg just served, so the next advance tries the other one
   * first. This one line is the whole of "the fork alternates". */
  tr.cursor = (leg + 1) % tr.legs.length;

  /* `pd` on this event has ALWAYS meant "the gun this round is for", and it
   * still does — it is now the LEG index, which is the same number because
   * legs[k] belongs to pds[k]. What changed is that consecutive feeds no longer
   * carry the same `pd`: they alternate. A consumer that assumed a steady `pd`
   * between route switches will now hear it flip every 0.70 s. */
  bus.emit(EVENTS.SERV_TRICKLE_FEED, { pd: leg, t: S.t });
  return true;
}

/* The trunk's clock. A stall parks `feedT` at exactly zero rather than letting
 * it run negative, so a stalled trunk retests once per step and resumes the
 * instant a leg drains or a clip appears. It gives up at most one step of phase
 * doing that, which at the fixed step is 8.3 ms — below anything that matters
 * against a 0.70 s interval.
 *
 * ONE CLOCK FOR ONE TRUNK. The legs have no clocks of their own: the fork splits
 * a single stream rather than running two. That is the difference between "one
 * trickle with two outputs" and "two trickles", and it is the whole of _R.8 in
 * the time domain. */
export function tickTrickle(S, dt, bus) {
  const tr = S.trickle;
  if (!tr.on) return;
  /* Ages the clip in the port, for app/mech-driver.js's `insert` one-shot. It
   * counts only while a clip is actually in there. */
  if (tr.clip >= 0) tr.sinceDraw += dt;
  tr.feedT -= dt;
  while (tr.feedT <= 0) {
    if (!advance(S, bus)) { tr.feedT = 0; break; }
    tr.feedT += TRICKLE_S;
  }
}

/* ══ PER-GUN FEED POLICY (_R.2) ══════════════════════════════════════════════
 * Each gun has two ammunition sources and each source has a mode. This
 * SUPERSEDES the hard-coded tube-then-magazine fall-through that lived in
 * core/sim/guns.js resolveShots; that order is now this file's DEFAULT
 * (core/sim/state.js `feed: {tube:'high', mag:'low'}`) rather than a law.
 *
 * ~~"The order is the design and not an optimisation. Reversing the order would
 * drain the reserve first and make the chute a top-up again, which is the model
 * this replaced."~~ — guns.js, superseded. Reversing the order is now something
 * the player may choose, and the thing that made reversal bad (draining the
 * reserve unnoticed) is precisely why it should be a visible control rather than
 * a hidden rule.
 *
 * THE SOURCE NAMES ARE NOT INTERCHANGEABLE, and the collision has bitten before:
 *   TUBE  this gun's TRICKLE LEG — `S.trickle.legs[k].resident`. Filled by the
 *         trunk, at no cost to the hands.
 *   MAG   this gun's INTERNAL MAGAZINE — `S.pds[k].mag`. Drain-only, refilled
 *         only by a standing exchange. A CLIP is a magazine sitting in the rack;
 *         MAG is the one inside the gun. Different objects, different words. */
export const FEED_OFF = 'off';
export const FEED_LOW = 'low';
export const FEED_HIGH = 'high';

/* Cycle order for a UI that steps a control. Off -> low -> high -> off, so a
 * control that is pressed repeatedly returns to where it started. */
export const FEED_MODES = [FEED_OFF, FEED_LOW, FEED_HIGH];

/* The two sources, IN TIE-BREAK ORDER. This array literal IS the tie-break:
 * when two sources sit at the same level, the earlier one here wins. TUBE first,
 * because that reproduces the superseded hard-coded order exactly, so the
 * default policy is bit-for-bit the old behaviour. */
export const FEED_SOURCES = ['tube', 'mag'];

export const feedModeOf = (S, k, src) => S.pds[k].feed[src];

/* Set one source's mode. Silently ignores an unknown source or mode rather than
 * writing garbage into the state — this is called from the input layer, and a
 * typo'd mode string that got stored would make `sourceFor` fall through to dry
 * forever with nothing to show for it. */
export function setFeedMode(S, k, src, mode) {
  if (!FEED_SOURCES.includes(src) || !FEED_MODES.includes(mode)) return false;
  S.pds[k].feed[src] = mode;
  return true;
}

/* Step one source to its next mode. The setter a button wants. */
export function cycleFeedMode(S, k, src) {
  if (!FEED_SOURCES.includes(src)) return false;
  const cur = FEED_MODES.indexOf(S.pds[k].feed[src]);
  S.pds[k].feed[src] = FEED_MODES[(cur + 1) % FEED_MODES.length];
  return true;
}

/* How many rounds source `src` can offer gun k right now. The tube offers
 * nothing while the whole seated route is off — that is the master switch, and
 * it is a different question from the source's own mode. */
export function feedAvailable(S, k, src) {
  if (src === 'tube') return S.trickle.on ? S.trickle.legs[k].resident : 0;
  if (src === 'mag') return S.pds[k].mag;
  return 0;
}

/* WHICH SOURCE FEEDS THE NEXT SHOT — 'tube', 'mag', or null for dry.
 * core/sim/guns.js asks this once per shot and does not decide anything itself.
 *
 * The rule, in full:
 *   1  a source whose mode is 'off' is never considered;
 *   2  every 'high' source is considered before every 'low' one;
 *   3  within a level, FEED_SOURCES order decides — TUBE before MAG;
 *   4  a source with no rounds is SKIPPED, not blocking: an empty high source
 *      falls through to a low one, which is the old behaviour generalised;
 *   5  nothing left at any enabled level is `gun.dry`.
 *
 * Both loops are over fixed arrays, so the answer is a pure function of the
 * state with no iteration-order dependency (C.1). */
export function sourceFor(S, k) {
  for (const level of [FEED_HIGH, FEED_LOW]) {
    for (const src of FEED_SOURCES) {
      if (S.pds[k].feed[src] !== level) continue;
      if (feedAvailable(S, k, src) > 0) return src;
    }
  }
  return null;
}

/* ── Queries every other layer asks ────────────────────────────────────────── */

/* Is the tube the ready-ammunition source for PD k?
 *
 * ~~ONE CHUTE, ONE GUN: the other PD runs on its internal magazine and will need
 * standing exchanges through the run. That is the design, and splitting the feed
 * to cover both guns would delete the decision.~~ Superseded by _R.8 — both guns
 * have a leg now. This is also no longer a rule, only a reading: the answer is
 * whatever `sourceFor` says, so the policy cannot be bypassed by asking this
 * instead. */
export const tubeFeeds = (S, k) => sourceFor(S, k) === 'tube';

/* Is the trunk stalled — engaged but unable to advance? `tickTrickle` parks
 * `feedT` at exactly zero on a stall and never leaves it there otherwise, so
 * this is a read of an existing signal rather than a second copy of the stall
 * rules. app/mech-driver.js uses it to rest the mechanism instead of
 * free-running it: a chute animating while nothing moves says the guns are being
 * fed when they are not. IT IS ABOUT THE TRUNK, not about a leg — one full leg
 * does not stall anything, because the fork skips it. */
export const trickleStalled = (S) => !S.trickle.on || S.trickle.feedT <= 0;

/* Rounds still in the clip broken into the trunk head — the trunk's loose
 * supply. Replaces the old `S.trickle.loose` field: the count lives on the clip
 * itself now, because two counters for one quantity is how they drift. */
export const trunkLoose = (S) =>
  S.trickle.clip >= 0 ? S.rack.clips[S.trickle.clip].rounds : 0;

/* ── The rack, read (_R.5, _R.6) ───────────────────────────────────────────── */

/* Clips with anything left in them. THE DIRECT REPLACEMENT FOR `pds[k].spares`,
 * except that it is not per-gun — there is one rack and both guns eat from it,
 * so a panel showing this twice is showing the same number twice. */
export const clipsLeft = (S) => S.rack.clips.reduce((n, c) => n + (c.rounds > 0 ? 1 : 0), 0);

/* Every round still in the rack, across all clips. Not the same as
 * clipsLeft * CLIP once partials exist, which is the point of having it. */
export const rackRounds = (S) => S.rack.clips.reduce((n, c) => n + c.rounds, 0);

/* Clips that have been used up and are still sitting in the rack (MODEL A, see
 * core/mech/carousel.js: the drum holds spent clips). */
export const spentClips = (S) => S.rack.clips.reduce((n, c) => n + (c.rounds > 0 ? 0 : 1), 0);

/* _R.6, THE STATE HALF, AND IT IS ONE READING SERVING TWO PRESENTATIONS.
 * The monitor is to say only THAT a clip is empty; the physical popped tab is to
 * say WHICH. Both readings come from here so they cannot disagree about the
 * fact while disagreeing about the detail — which is exactly the split the
 * design wants and exactly the drift it would otherwise invite.
 *
 *   anyClipEmpty   the monitor's reading. A bare boolean, deliberately: the
 *                  monitor is not allowed to know which one.
 *   emptyClips     the tab's reading. Indices into S.rack.clips, ASCENDING, so
 *                  the order is a property of the rack and not of the scan.
 *   emptyStations  the same, projected onto carousel stations, deduped and
 *                  ascending. Two clips share a station (see state.js), so a
 *                  station appears once however many of its clips are spent. */
export const anyClipEmpty = (S) => S.rack.clips.some((c) => c.rounds <= 0);

export const emptyClips = (S) => {
  const out = [];
  for (let i = 0; i < S.rack.clips.length; i++) if (S.rack.clips[i].rounds <= 0) out.push(i);
  return out;
};

export const emptyStations = (S) => {
  const seen = [];
  for (const i of emptyClips(S)) {
    const st = S.rack.clips[i].station;
    if (!seen.includes(st)) seen.push(st);
  }
  return seen.sort((a, b) => a - b);
};

/* ── Readouts the panels want. ALL PER LEG NOW — pass the gun index. ────────── */

/* How full leg k is, 0..1. The panel draws this as a bar, and render/mech/
 * trickle.js draws it as the rounds themselves. */
export const trickleFill = (S, k) => S.trickle.legs[k].resident / TRICKLE_CAPACITY;

/* Seconds of continuous fire leg k alone covers, at the gun's own cycle.
 *
 * REPLACES `trickleLatency`, which reported the cold-start delay before the
 * first round reached the breech. There is no such delay any more (see the
 * header's reversal), so the question the panel wants answered has changed from
 * "how long until this is useful" to "how long can I keep firing before the
 * reserve starts going down". */
export const trickleSustainS = (S, k) => S.trickle.legs[k].resident * CYCLE;

/* Seconds for the trunk to fill the rest of leg k from where it is.
 * ⚠ ASSUMES THE TRUNK IS DEDICATED TO THIS LEG, WHICH IT IS NOT ANY MORE. With
 * the other leg also drawing from the fork the real figure is longer, and by how
 * much depends on the other leg's drain — which is a balance question, so this
 * is left as the single-leg lower bound rather than guessed at. A panel printing
 * it must not call it an ETA. */
export const trickleFillS = (S, k) =>
  Math.max(0, TRICKLE_CAPACITY - S.trickle.legs[k].resident) * TRICKLE_S;

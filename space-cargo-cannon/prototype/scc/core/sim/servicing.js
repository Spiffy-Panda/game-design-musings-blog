/* core/sim/servicing.js — clips, the hands-lock, and the trickle column.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * TWO POOLS, NOT ONE, and the whole file exists so the two routes that fill
 * them can be compared rather than ranked:
 *
 *   THE TUBE            `S.trickle.resident` — the rounds standing in the chute.
 *   (seated)            This IS the ready ammunition for the PD the chute is
 *                       pointed at: the gun eats it directly and firing
 *                       decrements it, so the column visibly shortens as the PD
 *                       works. Refilled at TRICKLE_S = 0.70 s per round,
 *                       forever, and it never touches `S.act`. 1.43 rounds a
 *                       second against a gun cycling at CYCLE = 0.42 (2.38/s),
 *                       so it CANNOT keep up with a gun firing continuously —
 *                       it recovers about 60 % of sustained fire. You stay on
 *                       the knobs and you slowly fall behind. Depth
 *                       TRICKLE_CAPACITY = 44.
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
 * The firing order is in core/sim/guns.js and it is one line of design: tube
 * first, magazine second, `gun.dry` third. A well-fed chute means the magazine
 * is never touched. A starved one — the player forgot to reload it, or sustained
 * fire outran the 1.43 rounds/s the chute delivers — silently eats the reserve
 * until a standing exchange becomes unavoidable. THAT DRAIN IS THE PRESSURE THE
 * WHOLE MECHANISM EXISTS TO CREATE. Nothing here may hide it.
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
 */

import {
  CLIP, CYCLE, EXCHANGE_S, PATCH_S, TRICKLE_S, TRICKLE_CAPACITY,
  CAROUSEL_STATIONS,
} from '../tuning.js';
import { EVENTS } from '../events.js';
import { worstFacet, patch } from './hull.js';

/* One pair of hands: any manual action locks every console control. */
export const handsFree = (S) => !S.act;

/* ── The magazine drum ─────────────────────────────────────────────────────────
 * One station per clip. Both routes draw from it, so indexing it is the single
 * place a clip leaves the locker — which makes `serv.carouselIndex` exactly one
 * event per clip consumed, from either route.
 *
 * CAROUSEL_INDEX_S is 4/3 s and is NOT modelled as a delay here. It fits inside
 * the 2.4 s exchange it serves, so the drum has always presented the clip before
 * the exchange needs it; and for the trickle it turns while the column is still
 * advancing, so nothing waits on it. If the exchange ever drops below 4/3 s this
 * assumption stops holding and the index has to become a real gate.
 */
function drawClip(S, bus) {
  S.drum.station = (S.drum.station + 1) % CAROUSEL_STATIONS;
  S.drum.clipsDrawn++;
  bus.emit(EVENTS.SERV_CAROUSEL_INDEX, { station: S.drum.station, t: S.t });
}

/* ── The two hands-locking actions ─────────────────────────────────────────── */

/* Start a standing clip exchange on PD k. Returns whether it started — the
 * caller is the input layer and wants to know whether to click.
 *
 * The spare is decremented on COMPLETION, not on start, so an interrupted
 * exchange (there is no interrupt today, but a jolt cancel is the obvious next
 * feature) does not eat the clip. The drum indexes on START because presenting
 * the clip is the first thing that happens. */
export function startClip(S, k, bus) {
  const pd = S.pds[k];
  /* The gate is on the INTERNAL MAGAZINE, not on the tube. A gun whose magazine
   * is full has nothing to exchange even if its chute is empty — the chute is
   * not filled by hand. */
  if (!handsFree(S) || pd.spares <= 0 || pd.mag >= CLIP) return false;
  S.act = { kind: 'clip', k, t: EXCHANGE_S, total: EXCHANGE_S };
  drawClip(S, bus);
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
    /* THE ONLY THING THAT REFILLS THE INTERNAL MAGAZINE. The chute does not
     * touch `mag` at all any more — it fills the tube, and the tube is a
     * separate pool the gun prefers. */
    if (pd.spares > 0) { pd.spares--; pd.mag = CLIP; }
    /* `gun.reseat` inherits the soundstage's drum-reseat voice: the same sound
     * serving the same moment, a clip seating home. */
    bus.emit(EVENTS.GUN_RESEAT, { pd: act.k, t: S.t });
  } else if (act.kind === 'patch') {
    patch(S, act.facet, bus);
  }
}

/* ── The trickle column ────────────────────────────────────────────────────── */

/* Engage or disengage the seated route on PD k.
 *
 * DISENGAGING DOES NOT DRAIN THE COLUMN. The rounds stay standing in it, so
 * switching the feed to the other gun is cheap and re-priming is not. That is
 * what makes "which gun is the chute on" a decision with a memory. */
export function setTrickle(S, on, k = S.trickle.pd) {
  S.trickle.on = !!on;
  S.trickle.pd = k;
  if (S.trickle.on && S.trickle.feedT <= 0) S.trickle.feedT = TRICKLE_S;
}

/* One advance of the column: one round leaves the locker and joins the tube.
 * Returns false if it could not advance, in which case the column simply holds
 * — it is push-fed, so nothing moves when nothing is pushed. Two ways to stall,
 * and BOTH are now unconditional; the priming/at-capacity distinction the old
 * version keyed everything off is gone with the prime gate (see the reversal in
 * the header):
 *
 *   COLUMN FULL  `resident` is at TRICKLE_CAPACITY. This is the back-pressure,
 *                and it replaces the old "breech full" gate outright — the gun's
 *                internal magazine is not being topped up at all now, so how
 *                full it is has no bearing on whether the chute may advance.
 *
 *   LOCKER DRY   no loose rounds and no spares left. The rounds already in the
 *                column stay in it; they do not dribble out. A push-fed column
 *                with nothing behind it does not move, and a chute that emptied
 *                itself would quietly destroy the buffer the gun is eating from.
 *
 * There is no "arrives at the breech" step any more, because the tube IS the
 * breech's supply. A round pushed in is immediately available to fire — the gun
 * draws from `resident`, and the arrival at the bottom that the old model
 * simulated with a 44-round delay is now the same event as the push.
 */
function advance(S, bus) {
  const tr = S.trickle;
  const pd = S.pds[tr.pd];

  if (tr.resident >= TRICKLE_CAPACITY) return false;        // column full

  if (tr.loose <= 0) {
    if (pd.spares <= 0) return false;                       // locker dry
    pd.spares--;
    tr.loose = CLIP;
    drawClip(S, bus);
  }
  tr.loose--;
  tr.resident++;

  /* `delivered` IS DEFINED AS: lifetime rounds the seated route has put into the
   * tube, over the whole run. Not "rounds that reached the gun" — under the two-
   * pool model there is no second hop to count, and a round in the tube is ready
   * ammunition whether or not it is ever fired. It is a supply total, so it may
   * exceed what the gun consumed; the difference is what is still standing in
   * the column plus whatever was in it at the end. The panel that reads it must
   * label it as supplied, not as fired. */
  tr.delivered++;
  bus.emit(EVENTS.SERV_TRICKLE_FEED, { pd: tr.pd, t: S.t });
  return true;
}

/* The column's clock. A stall parks `feedT` at exactly zero rather than letting
 * it run negative, so a stalled chute retests the locker once per step and
 * resumes the instant a spare appears. It gives up at most one step of phase
 * doing that, which at the fixed step is 8.3 ms — below anything that matters
 * against a 0.70 s interval. */
export function tickTrickle(S, dt, bus) {
  const tr = S.trickle;
  if (!tr.on) return;
  tr.feedT -= dt;
  while (tr.feedT <= 0) {
    if (!advance(S, bus)) { tr.feedT = 0; break; }
    tr.feedT += TRICKLE_S;
  }
}

/* ── Queries every other layer asks ────────────────────────────────────────── */

/* Is the chute the ready-ammunition source for PD k? guns.js asks this before
 * every shot, and it is the whole of rule _AM.3's first line. ONE CHUTE, ONE
 * GUN: the other PD runs on its internal magazine and will need standing
 * exchanges through the run. That is the design — see setTrickle above — and
 * splitting the feed to cover both guns would delete the decision. */
export const tubeFeeds = (S, k) =>
  S.trickle.on && S.trickle.pd === k && S.trickle.resident > 0;

/* Is the column stalled — engaged but unable to advance? `tickTrickle` parks
 * `feedT` at exactly zero on a stall and never leaves it there otherwise, so
 * this is a read of an existing signal rather than a second copy of the two
 * stall rules. app/mech-driver.js uses it to rest the mechanism instead of
 * free-running it: a chute animating while nothing moves says the gun is being
 * fed when it is not. */
export const trickleStalled = (S) => !S.trickle.on || S.trickle.feedT <= 0;

/* ── Readouts the panels want ──────────────────────────────────────────────── */

/* How full the column is, 0..1. The panel draws this as a bar, and render/mech/
 * trickle.js draws it as the rounds themselves — this is now a readout of ready
 * ammunition rather than of progress toward being useful. */
export const trickleFill = (S) => S.trickle.resident / TRICKLE_CAPACITY;

/* Seconds of continuous fire the tube alone covers, at the gun's own cycle.
 *
 * REPLACES `trickleLatency`, which reported the cold-start delay before the
 * first round reached the breech. There is no such delay any more (see the
 * header's reversal), so the question the panel wants answered has changed from
 * "how long until this is useful" to "how long can I keep firing before the
 * reserve starts going down". */
export const trickleSustainS = (S) => S.trickle.resident * CYCLE;

/* Seconds for the chute to fill the rest of the column from where it is. */
export const trickleFillS = (S) =>
  Math.max(0, TRICKLE_CAPACITY - S.trickle.resident) * TRICKLE_S;

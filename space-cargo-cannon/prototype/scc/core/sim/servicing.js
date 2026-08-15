/* core/sim/servicing.js — clips, the hands-lock, and the trickle column.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * TWO ROUTES TO THE SAME BREECH, and the whole file exists so they can be
 * compared rather than ranked:
 *
 *   STANDING EXCHANGE   EXCHANGE_S = 2.4 s for CLIP = 60 rounds. 25 rounds a
 *                       second while it lasts — nothing else comes close. It
 *                       costs the PLAYER'S HANDS: `S.act` is non-null for the
 *                       duration and every console control is out of reach,
 *                       because it is the same pair of hands. That gun is also
 *                       down while its clip is out.
 *
 *   SEATED TRICKLE      TRICKLE_S = 0.70 s per round, forever, and it never
 *                       touches `S.act`. 1.43 rounds a second against a gun
 *                       cycling at CYCLE = 0.42 (2.38/s), so it CANNOT keep up
 *                       with a gun that is firing continuously — it recovers
 *                       about 60% of sustained fire. You stay on the knobs and
 *                       you slowly fall behind.
 *
 * THE CHUTE IS ITSELF A MAGAZINE, and this is the part that makes the choice
 * interesting rather than a straight rate comparison. TRICKLE_CAPACITY = 44
 * rounds stand in the column. A round pushed in at the head does not arrive at
 * the breech; it advances the column by one and the round at the BOTTOM arrives.
 * So from cold the first round takes 44 * 0.70 = 30.8 s to appear — a sixth of
 * the transit — and the sensible play is to prime the column during COAST, when
 * nothing is being shot at, and spend the transit merely keeping it fed.
 *
 * A primed column is also a 44-round buffer that empties at the gun's rate, not
 * the chute's: prime it, then dump it, and for ~18 s the seated route matches a
 * standing exchange without costing the hands. That is the mechanism's real
 * argument and it is why the capacity is worth modelling.
 */

import {
  CLIP, EXCHANGE_S, PATCH_S, TRICKLE_S, TRICKLE_CAPACITY,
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
  if (!handsFree(S) || pd.spares <= 0 || pd.rounds >= CLIP) return false;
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
    if (pd.spares > 0) { pd.spares--; pd.rounds = CLIP; }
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

/* One advance of the column. Returns false if it could not advance, in which
 * case the column simply holds — it is push-fed, so nothing moves when nothing
 * is pushed. Two ways to stall:
 *
 *   LOCKER DRY   no loose rounds and no spares left. The rounds already in the
 *                column stay in it; they do not dribble out. A push-fed column
 *                with nothing behind it does not move, and a chute that emptied
 *                itself would quietly destroy the buffer the player paid 30 s to
 *                build.
 *
 *   BREECH FULL  the target gun is at CLIP. This gate applies ONLY once the
 *                column is at capacity — while priming, the column fills
 *                regardless of how full the gun is, which is what lets the
 *                player prime during COAST with a full gun. Without that
 *                distinction the chute could never be primed in advance and the
 *                capacity would be decoration.
 */
function advance(S, bus) {
  const tr = S.trickle;
  const priming = tr.resident < TRICKLE_CAPACITY;
  const pd = S.pds[tr.pd];

  if (!priming && pd.rounds >= CLIP) return false;          // breech full

  if (tr.loose <= 0) {
    if (pd.spares <= 0) return false;                       // locker dry
    pd.spares--;
    tr.loose = CLIP;
    drawClip(S, bus);
  }
  tr.loose--;

  if (priming) { tr.resident++; return true; }              // nothing out yet

  /* At capacity: one in at the head, one out at the bottom. */
  pd.rounds = Math.min(CLIP, pd.rounds + 1);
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

/* ── Readouts the panels want ──────────────────────────────────────────────── */

/* How full the column is, 0..1. The panel draws this as a standing bar and it
 * is the only feedback the player has that priming is working, since nothing
 * arrives at the breech until it reaches 1. */
export const trickleFill = (S) => S.trickle.resident / TRICKLE_CAPACITY;

/* Seconds until the first round arrives from cold, at the current fill. */
export const trickleLatency = (S) =>
  Math.max(0, TRICKLE_CAPACITY - S.trickle.resident) * TRICKLE_S;

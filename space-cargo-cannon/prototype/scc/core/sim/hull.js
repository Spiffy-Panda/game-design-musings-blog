/* core/sim/hull.js — the hull as eight addressable facets.
 *
 * LAYER: core. Imports only core/. See ARCHITECTURE.md L.1-L.3.
 *
 * RECONCILIATION R.2. The point-defence build tracked one cumulative integer,
 * `platesLost`, and threw the location away. The soundstage sourced its `strike`
 * and `breach` cues off facet handles the game no longer had, which is why two
 * of its six voices had nothing to fire them. Damage is keyed on FACET_IDS from
 * core/units.js here, so a strike can be LOCATED — and `hull.breach`, a second
 * hit on a facet that is already open, finally has a source.
 *
 * `platesLost` is not replaced. It is the sum of the per-facet counters and is
 * carried as a field because the bill and three panel faces read it every frame.
 * It stays uncapped past HULL_PLATES on purpose: the station bills for all of
 * it, which is what makes "no fail state" cost something.
 */

import { FACET_IDS, FACET_NAMES } from '../units.js';
import { HULL_PLATES } from '../tuning.js';
import { EVENTS } from '../events.js';
import { clamp } from '../math.js';

/* ── WHERE A STRIKE LANDS — INVENTED, and the reasoning is the whole of it ────
 *
 * The source had no answer: it added 1 or 3 to a counter and stopped. The game
 * field is a flat 2D lane where screen y is distance ahead and screen x is
 * lateral offset, so a strike carries exactly ONE positional fact — how far off
 * the pod's centreline the rock was when it arrived. That is not enough to
 * distinguish up from down, and pretending otherwise would be fiction.
 *
 * So the mapping uses what there is. Lateral offset is normalised against the
 * POD'S OWN HALF-WIDTH — not against the field width, which would be wrong by
 * about 5x: the collision box is +-0.049 design units at its widest against a
 * field half-width of 0.225, so normalising on the field would put every strike
 * within a hair of centre and the ceiling would take all the damage.
 *
 * Normalised u in [-1, +1] then walks the section's SEVEN UPPER FACETS, port to
 * starboard, in the order they appear going round the octagon:
 *
 *      u = -1  ──────────────────────────────────────────►  u = +1
 *      H8      H7      H6      H5      H4      H3      H2
 *   port ch.  port   port ch. ceiling stbd ch. stbd   stbd ch.
 *     low     wall    high             high    wall    low
 *
 * Seven equal bands. A dead-centre hit takes the ceiling; a grazing hit — one
 * that only just caught the pod — takes a low chamfer, which is the right shape
 * of answer, because a rock far enough off-centre to graze arrives almost
 * tangentially and rakes the flank rather than the crown.
 *
 * H1, THE DECK, IS UNREACHABLE and that is deliberate. The pod's mass sits on
 * it; nothing coming down the lane gets under. It stays in the array so the id
 * set matches units.js and so a later mechanism (a mine, an arrestor overload)
 * can damage it without renumbering anything.
 *
 * Because the band index runs port-to-starboard while FACET_IDS runs
 * counter-clockwise from the deck, the two are related by a single subtraction:
 * facet index = 8 - band. Kept as arithmetic rather than a lookup table so it
 * cannot drift out of step with FACET_IDS.
 */
const UPPER_BANDS = 7;   // H8..H2; H1 excluded, see above

export function facetForOffset(dx, halfWidth) {
  const u = clamp(dx / (halfWidth || 1), -1, 1);
  const band = clamp(Math.floor(((u + 1) / 2) * UPPER_BANDS), 0, UPPER_BANDS - 1);
  return FACET_IDS[FACET_IDS.length - 1 - band];
}

/* ── Queries ───────────────────────────────────────────────────────────────── */

export const facetOf = (S, id) => S.hull.facets.find((f) => f.id === id);
export const facetName = (id) => FACET_NAMES[FACET_IDS.indexOf(id)];

/* Intact plates remaining, floored at zero. The bill keeps counting past this. */
export const hullLeft = (S) => Math.max(0, HULL_PLATES - S.platesLost);

/* Is this facet already open? One lost plate is a hole; there is no partial
 * state, because the panel has one lamp per facet and no way to draw a half. */
export const isHoled = (S, id) => facetOf(S, id).lost > 0;

/* The facet a patch should go to: most plates lost, ties to the lowest index so
 * the choice is deterministic rather than dependent on array order. Returns null
 * when nothing is damaged. */
export function worstFacet(S) {
  let best = null;
  for (const f of S.hull.facets) if (f.lost > 0 && (!best || f.lost > best.lost)) best = f;
  return best ? best.id : null;
}

/* ── Mutations ─────────────────────────────────────────────────────────────── */

/* A rock reached the pod. `dx` is its lateral offset from the pod centreline at
 * impact and `halfWidth` the collision box's half-width for that rock, both in
 * design units; the pair is what locates the strike.
 *
 * ORDER MATTERS INSIDE THIS FUNCTION: breach is tested BEFORE the plates are
 * added, so `hull.breach` means "this facet was already open when the rock
 * arrived" rather than "this facet is open now", which would be true of every
 * strike and would make the event worthless.
 */
export function strike(S, dx, halfWidth, plates, big, bus) {
  const id = facetForOffset(dx, halfWidth);
  const f = facetOf(S, id);
  const already = isHoled(S, id);

  f.lost += plates;
  S.platesLost += plates;

  /* `lost` is the facet's counter AFTER this strike, not the delta — `plates`
   * already carries the delta. The view needs the absolute, because it draws
   * one scar per lost plate and a SET converges where an increment drifts: the
   * bus drops events above its ceiling (core/events.js MAX_QUEUED) and an
   * increment that never arrived is a hole the hull keeps forever. */
  bus.emit(EVENTS.HULL_STRIKE, { facet: id, plates, big, lost: f.lost, t: S.t });
  if (already) bus.emit(EVENTS.HULL_BREACH, { facet: id, lost: f.lost, t: S.t });
  return id;
}

/* One plate goes back on. Called by servicing.js when a patch action completes,
 * never directly by anything outside sim/ — the action is what costs time, and
 * this is only its effect. */
export function patch(S, id, bus) {
  const f = facetOf(S, id);
  if (!f || f.lost <= 0 || S.patches <= 0 || S.platesLost <= 0) return false;
  f.lost -= 1;
  S.platesLost -= 1;
  S.patches -= 1;
  bus.emit(EVENTS.HULL_PATCHED, { facet: id, lost: f.lost, t: S.t });
  return true;
}

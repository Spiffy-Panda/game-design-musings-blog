// core/piles.js — every group of cards on the table, and the only one there is.
//
// A PILE IS FREE-FORM. It has no shape of its own and no centre that cards orbit.
// Each card keeps the PLACE it was dropped at — its own x, z and yaw — and a pile is
// simply the set of cards that touch each other. Drop a card so it overlaps a pile and
// it joins that pile without moving a millimetre; the pile's extent grows to include
// it. A pile can therefore be a neat brick, a long smear, an L, or a table-wide
// sprawl, and none of those are special cases.
//
// This replaced a pose-plus-jitter model where every card was scattered around one
// anchor. That model could only ever make blobs, and it MOVED a card when it joined —
// both wrong, and Panda said so: a card should plop down, then realise it is part of a
// pile.
//
// HEIGHT IS LOCAL, NOT ORDINAL. A card's height is `level * pitch`, where its level is
// one more than the highest card it actually overlaps. That is the honest reading of
// "how many cards am I resting on", and it is what makes a sprawling pile lie flat
// instead of ramping up to its ordinal count. It is computed ONCE, when the card is
// placed — never per frame.
//
// It also makes z-fighting structurally impossible, and for a better reason than the
// scheme it replaced: two cards that overlap ALWAYS get different levels, because the
// level is derived from the overlap. Two cards that share a level never overlap, so
// they never share a pixel. No epsilon, no ladder of sub-heights, no tuning.
//
// ORDINALS ARE STILL THE LIST. A pile's `cards` array is dense and gap-free, and it is
// what "no empty slots" is about. In a squared-up deck ordinal and level coincide. In a
// sprawl they do not, and that is not a contradiction: the ordinal is where a card is
// in the list, the level is how high it sits.
//
// Layer law: no three.js, no DOM, and every random number comes from core/rng.js.

import { makeRng, hashSeed } from "./rng.js";

/**
 * @param id    stable identity
 * @param kind  'pile' (on the table) or 'hand' (held, laid out in camera space)
 */
export function makePile(id, kind, opts = {}) {
  /** Ordinal 0 is the BOTTOM of the list. index === ordinal, always, with no holes. */
  const cards = [];

  function assertDense() {
    const seen = new Set();
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (c === undefined || c === null) {
        throw new Error(`pile ${id}: hole at ordinal ${i} — the one thing that must never happen`);
      }
      if (seen.has(c)) throw new Error(`pile ${id}: ${c} appears twice`);
      seen.add(c);
    }
    if (cards.length !== seen.size) throw new Error(`pile ${id}: length disagrees with membership`);
    return true;
  }

  /**
   * Put a card in at an ordinal. Everything at or above shifts up by one; nothing is
   * displaced out and no gap opens anywhere. `ordinal` clamps to [0, size].
   */
  function insert(cardId, ordinal) {
    if (cards.includes(cardId)) throw new Error(`pile ${id}: ${cardId} is already in it`);
    const k = Math.max(0, Math.min(cards.length, Math.round(ordinal)));
    cards.splice(k, 0, cardId);
    assertDense();
    return k;
  }

  function push(cardId) { return insert(cardId, cards.length); }

  /** Take a card out. The pile closes behind it. Returns its ordinal, or -1. */
  function remove(cardId) {
    const k = cards.indexOf(cardId);
    if (k < 0) return -1;
    cards.splice(k, 1);
    assertDense();
    return k;
  }

  function takeAt(ordinal) {
    if (ordinal < 0 || ordinal >= cards.length) return null;
    const cardId = cards[ordinal];
    cards.splice(ordinal, 1);
    assertDense();
    return cardId;
  }

  return {
    id, kind,
    cards,
    /**
     * The pile's extent in XZ, as a plain box over its members' places. Not a shape —
     * a cheap reject for "could this card be touching this pile". Recomputed by the
     * world whenever membership or a place changes.
     */
    bounds: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
    /** Hand only. */
    fanAxis: opts.fanAxis || "across",
    spread: 0,
    spreadTarget: 0,
    windowStart: 0,
    get size() { return cards.length; },
    get top() { return cards.length ? cards[cards.length - 1] : null; },
    get bottom() { return cards.length ? cards[0] : null; },
    ordinalOf: (cardId) => cards.indexOf(cardId),
    has: (cardId) => cards.includes(cardId),
    at: (ordinal) => (ordinal >= 0 && ordinal < cards.length ? cards[ordinal] : null),
    insert, push, remove, takeAt, assertDense,
    clear() { cards.length = 0; },
  };
}

/**
 * Do two card footprints overlap? Oriented rectangles in XZ, exact by SAT.
 *
 * A bounding circle would be far cheaper and is what an earlier draft used, but it is
 * too generous by a lot: a 63x88 card's half-diagonal is 54 mm, so two cards 10 cm
 * apart would "overlap" and stack. On a crowded lattice that turns a flat spread into
 * a ramp forty cards tall. Exactness matters here because the answer decides a card's
 * height.
 *
 * Local X is (cos yaw, sin yaw) in world (x, z); local Z is (-sin yaw, cos yaw). The
 * renderer negates the yaw when it builds its matrix; nothing in core does.
 */
export function overlapsXZ(a, b, hw, hh) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const rr = 2 * Math.hypot(hw, hh);
  if (dx * dx + dz * dz > rr * rr) return false;
  return axisGap(a, b, dx, dz, hw, hh) && axisGap(b, a, -dx, -dz, hw, hh);
}

function axisGap(p, q, dx, dz, hw, hh) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const qc = Math.cos(q.yaw), qs = Math.sin(q.yaw);

  const dX = dx * c + dz * s;
  if (Math.abs(dX) > hw + Math.abs(hw * (qc * c + qs * s)) + Math.abs(hh * (-qs * c + qc * s))) return false;

  const dZ = -dx * s + dz * c;
  if (Math.abs(dZ) > hh + Math.abs(hw * (-qc * s + qs * c)) + Math.abs(hh * (qs * s + qc * c))) return false;

  return true;
}

/** A seeded scatter for dealing and messing up. Seeded on the CARD, so it is stable. */
export function jitterFor(cardId, amount, yawAmount, salt = "") {
  const r = makeRng(hashSeed(`jit:${salt}:${cardId}`));
  return {
    dx: r.range(-1, 1) * amount,
    dz: r.range(-1, 1) * amount,
    dyaw: r.range(-1, 1) * yawAmount,
  };
}

/**
 * The hand's layout along its fan axis: one offset per ordinal, in metres.
 *
 * A hand of forty cannot be forty readable cards. So a WINDOW of `windowSize` ordinals
 * gets the full pitch and everything outside it bunches at `bunch` of that pitch — the
 * cards before the window pile up at one end, the cards after at the other. Scrolling
 * moves the window, not the hand, so the hand keeps its size on screen no matter how
 * many cards it holds. Collapsed (`spread` 0) every card sits on the same offset: the
 * top-only view.
 *
 * Offsets START AT ZERO and grow one way — they are NOT centred. The hand is anchored
 * at the bottom-LEFT of the screen, so ordinal 0 belongs at the anchor and the fan
 * belongs to the right of it. Centring instead puts half the hand off the left edge of
 * the canvas, and a card that is off-canvas cannot be clicked, scrolled over or
 * dropped on.
 *
 * `openAt` reserves an empty slot at that ordinal without inserting anything: the hand
 * opens a gap where a carried card would land, and the gap closes when it does. This
 * is the ONLY place an insertion ordinal is chosen — table piles do not take cards at
 * an ordinal at all, they take them where they land.
 *
 * @returns { offsets:number[], slotAt:number, span, windowStart, windowEnd }
 */
export function handOffsets(size, geom, spread = 1, windowStart = 0, openAt = -1) {
  const offsets = new Array(size);
  if (size === 0 && openAt < 0) return { offsets, span: 0, slotAt: -1, windowStart: 0, windowEnd: 0 };

  const open = openAt >= 0 ? Math.max(0, Math.min(size, Math.round(openAt))) : -1;
  const slots = size + (open >= 0 ? 1 : 0);

  const full = geom.fanStep * spread;
  const bunched = full * geom.bunch;
  const w0 = Math.max(0, Math.min(windowStart, Math.max(0, slots - geom.windowSize)));
  const w1 = Math.min(slots, w0 + geom.windowSize);

  const at = new Array(slots);
  let x = 0;
  for (let k = 0; k < slots; k += 1) {
    at[k] = x;
    x += (k >= w0 && k < w1 - 1) ? full : bunched;
  }
  for (let k = 0; k < size; k += 1) offsets[k] = at[open >= 0 && k >= open ? k + 1 : k];
  return {
    offsets,
    slotAt: open >= 0 ? at[open] : -1,
    span: at[slots - 1],
    windowStart: w0,
    windowEnd: w1,
  };
}

/** How far the window may scroll before it runs off the end of the hand. */
export function maxWindowStart(size, geom) {
  return Math.max(0, size - geom.windowSize);
}

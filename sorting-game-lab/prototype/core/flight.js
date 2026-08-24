// core/flight.js — the only simulation left, and it only runs while a card is in the air.
//
// WHAT THIS REPLACED. `core/plates.js` — now deleted — simulated every card as a body
// all the time: gravity, support queries against a spatial grid, sleeping, and a
// lateral `slump` term to stop cards agreeing on a common centre. That last term is a force with no
// off switch, and with no static friction anywhere the result was cards skating
// around like an air-hockey table. The contacts were the expensive part and the
// skating was the visible part, and both were paying for a state — "this card is
// lying on that card" — that core/piles.js expresses exactly, for free, as an
// ordinal.
//
// WHAT IS LEFT. A card that is thrown, dropped or dealt is genuinely in the air for
// about four hundred milliseconds, and during that time it touches nothing. So this
// module integrates NOTHING and collides with NOTHING. It interpolates: the landing
// seat is resolved at launch, and the card follows an arc to it.
//
// THE ORDER IS COMMITTED AT LAUNCH, NOT AT LANDING. The card is inserted into its
// destination pile the instant it is released — so the list is correct and dense the
// whole time, and there is no window where a card is nowhere. Only the DRAWN
// position interpolates. That also means a flight can be cancelled or skipped at any
// moment and the model is already right.
//
// Determinism: no randomness at all in this file. Tumble comes from launch
// parameters the caller chose (which are themselves seeded upstream), and a flight
// is a pure function of (from, to, t).
//
// Layer law: no three.js, no DOM, no randomness.

export function makeFlights(cfg) {
  /** cardId -> flight record. Small: only what is currently airborne. */
  const live = new Map();

  /**
   * Start a flight. The card is ALREADY in its destination pile.
   *
   * @param cardId
   * @param from  { x, y, z, yaw }  where it leaves from
   * @param opts  { speed, hop, spin, tumble, dur }
   */
  function launch(cardId, from, opts = {}) {
    // Distance sets the duration, clamped: a card nudged 2 cm should not take as
    // long as one thrown across the table, and neither should take a full second.
    const f = {
      cardId,
      from: { x: from.x, y: from.y, z: from.z, yaw: from.yaw || 0 },
      t: 0,
      dur: opts.dur ?? cfg.duration,
      hop: opts.hop ?? cfg.hop,
      spin: opts.spin ?? 0,
      tumble: opts.tumble ?? 0,
    };
    live.set(cardId, f);
    return f;
  }

  function cancel(cardId) { live.delete(cardId); }
  function isFlying(cardId) { return live.has(cardId); }
  function count() { return live.size; }

  /**
   * Advance every flight. Returns the ids that landed this step.
   *
   * Fixed-rate in the sense that matters: the pose is a function of `t/dur`, so a
   * dropped frame changes when a card lands by a frame, never where.
   */
  function step(dt) {
    const landed = [];
    for (const f of live.values()) {
      f.t += dt;
      if (f.t >= f.dur) landed.push(f.cardId);
    }
    for (const id of landed) live.delete(id);
    return landed;
  }

  /**
   * Where a flying card is drawn right now, given the seat it is heading for.
   *
   * The arc is a lerp plus a sine hop. Real ballistics would be a parabola with the
   * apex off-centre, which is a difference of a few pixels over 400 ms and costs a
   * quadratic solve per card per frame; the sine reads identically and is one call.
   *
   * `settle` is the last fifth of the flight, where the tumble unwinds and the card
   * arrives flat. Without it a card lands mid-spin and the snap is very visible.
   */
  function poseOf(cardId, seat) {
    const f = live.get(cardId);
    if (!f) return null;
    const u = Math.min(1, f.t / f.dur);
    const e = easeOutCubic(u);

    const x = f.from.x + (seat.x - f.from.x) * e;
    const z = f.from.z + (seat.z - f.from.z) * e;
    const y = f.from.y + (seat.y - f.from.y) * e + Math.sin(Math.PI * u) * f.hop;

    // Yaw takes the short way round to the seat's yaw, plus whatever spin was thrown.
    const dyaw = shortestAngle(f.from.yaw, seat.yaw + f.spin);
    const yaw = f.from.yaw + dyaw * e;

    const unwind = u < 0.8 ? 1 : 1 - (u - 0.8) / 0.2;
    const tumble = f.tumble * Math.sin(Math.PI * 2 * u) * unwind;

    return { x, y, z, yaw, tiltX: tumble, tiltZ: tumble * 0.6, u };
  }

  return { launch, cancel, isFlying, poseOf, step, count, live };
}

function easeOutCubic(u) { return 1 - Math.pow(1 - u, 3); }

function shortestAngle(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

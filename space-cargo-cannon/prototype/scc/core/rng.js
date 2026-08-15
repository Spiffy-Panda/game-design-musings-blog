/* core/rng.js — seeded pseudo-randomness.
 *
 * LAYER: core. No imports. No THREE. See ARCHITECTURE.md L.1-L.3.
 *
 * WHY THIS EXISTS. The source game called Math.random() at thirteen sites. Six
 * of them fed the simulation (rock kind, spawn position, spawn velocity, spawn
 * interval) and seven were cosmetic (silhouette vertices, chew order, particle
 * bursts, stars). With one shared unseeded source, two things were impossible:
 * replaying a run, and changing anything visual without moving the simulation
 * underneath it.
 *
 * TWO STREAMS, and the split is the point:
 *   sim  — anything that changes what happens. Deterministic from the seed.
 *   look — anything that only changes what it looks like.
 * Adding a particle, or giving a rock one more silhouette vertex, draws from
 * `look` and therefore cannot perturb the sequence of rocks. That property is
 * what makes a visual change safe to review.
 *
 * ALGORITHM. sfc32, seeded through splitmix32. Chosen because it is four lines,
 * has no multiply-high or 64-bit requirement, and passes PractRand far past any
 * length this will ever draw — which matters only in that nobody should ever
 * have to think about it again. It is trivially portable: the same integer ops
 * exist in GDScript and C#. See PORTING.md P.4 for the one caveat.
 */

/* splitmix32 — turns one integer seed into a well-distributed sequence, used to
 * fill sfc32's four words so that seeds 1, 2, 3 give unrelated streams. */
function splitmix32(a) {
  return function () {
    a |= 0; a = (a + 0x9e3779b9) | 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97);
    return ((t = t ^ (t >>> 15)) >>> 0);
  };
}

/* sfc32 — the generator proper. Returns a float in [0, 1). */
function sfc32(a, b, c, d) {
  return function () {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

/* One stream. `next()` is the raw float; the rest are conveniences that exist
 * so call sites read as intent rather than as arithmetic. */
function makeStream(seed) {
  const sm = splitmix32(seed | 0);
  const next = sfc32(sm(), sm(), sm(), sm());
  return {
    next,
    /* uniform in [lo, hi) */
    range: (lo, hi) => lo + (hi - lo) * next(),
    /* uniform in [-m, +m) — the "jitter" idiom, which was written as
     * (rand - 0.5) * 2 * m at four different call sites */
    sym: (m) => (next() * 2 - 1) * m,
    /* integer in [0, n) */
    int: (n) => Math.floor(next() * n) % n,
    /* true with probability p */
    chance: (p) => next() < p,
    /* uniform element of an array */
    pick: (arr) => arr[Math.floor(next() * arr.length) % arr.length],
    /* in-place Fisher-Yates. Returns the array. */
    shuffle: (arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    },
  };
}

/* createRng(seed) -> { seed, sim, look }
 *
 * The two streams are derived from the one seed by offsetting it, so a run is
 * reproduced by its seed alone. They advance independently: drawing from `look`
 * never moves `sim`.
 */
export function createRng(seed = 1) {
  const s = seed | 0;
  return {
    seed: s,
    sim: makeStream(s),
    look: makeStream((s ^ 0x5bf03635) | 0),
  };
}

/* A seed worth using when the caller has not got one. NOT called inside core/ —
 * app/boot.js calls it and passes the result in, so that core stays free of
 * Date.now() per L.3 and so the seed is visible and repeatable. */
export const seedFromTime = (nowMs) => (nowMs | 0) ^ 0x9e3779b9;

// core/rng.js — the only randomness in the prototype, and it is seeded.
//
// A lab's whole claim is "same inputs, same run". Math.random() anywhere in core/
// would break that silently, so it appears nowhere: every scatter, every resting
// face, every jitter comes through one of these streams.
//
// mulberry32 — 32-bit state, fast, good enough for scatter and face choice. Not
// cryptographic; nothing here needs it to be.
//
// Layer law: core/ imports no three.js, touches no DOM.

export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    /** Uniform in [lo, hi). */
    range: (lo, hi) => lo + next() * (hi - lo),
    /** Integer in [0, n). */
    int: (n) => Math.floor(next() * n),
    /** One element, or undefined for an empty array. */
    pick: (arr) => (arr.length ? arr[Math.floor(next() * arr.length)] : undefined),
    /** A fresh independent stream, derived deterministically from this one. */
    fork: () => makeRng(Math.floor(next() * 0xffffffff)),
  };
}

/**
 * A stable 32-bit hash of a string, for deriving a per-entity seed from its id.
 * Lets an entity's randomness depend on WHO it is rather than on the order it
 * happened to be created in — so inserting a die at the front of a list does not
 * reshuffle every other die's resting face.
 */
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

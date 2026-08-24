// core/il.js — load an IL and turn it into addressable items.
//
// The IL is the contract (see ../../SORTING-GAME-LAB.md): `item-sets` plus
// `collections[] -> series[] -> items{set|list}`, strictly nested, one parent
// each. Nothing below this file knows how the IL was produced — generated from a
// crossed description or typed by hand, it loads identically. That is the point.
//
// The addressing this file establishes is the whole reason the taxonomy got built
// before the game: every item has ONE address, and the three orders (items in a
// series, series in a collection, collections in the world) are just array order.
//
// Layer law: no three.js, no DOM, no unseeded randomness.

/**
 * Flatten an IL into items with resolved addresses.
 *
 * Each item carries:
 *   id          stable, unique, and readable — "1C/Ruby/d8"
 *   ci, si, ii  collection index, series index, slot index within the series
 *   ordinal     the flat index over the whole world, from the three orders
 *
 * `ordinal` is what makes "misplaced" a distance rather than a boolean: two items
 * that belong next to each other differ by one, so a scoring pass can ask how far
 * the room is from sorted without any extra bookkeeping.
 */
export function loadIL(il) {
  const sets = il["item-sets"] || {};
  const collections = [];
  const items = [];
  let ordinal = 0;

  (il.collections || []).forEach((c, ci) => {
    const series = [];
    (c.series || []).forEach((s, si) => {
      const names = resolveItems(s.items, sets);
      if (!names.length) throw new Error(`series "${s.title}" in "${c.name}" resolves to no items`);
      const first = ordinal;
      names.forEach((name, ii) => {
        items.push({
          id: `${c.id}/${s.title}/${name}`,
          name,
          ci, si, ii,
          ordinal: ordinal++,
          collectionId: c.id,
          seriesKey: `${c.id}/${s.title}`,
          seriesTitle: s.title,
        });
      });
      series.push({
        key: `${c.id}/${s.title}`,
        title: s.title,
        collectionId: c.id,
        index: si,
        length: names.length,   // the run a placement has to reserve
        itemNames: names,
        firstOrdinal: first,
      });
    });
    if (!series.length) throw new Error(`collection "${c.name}" has no series`);
    collections.push({ id: c.id, name: c.name, index: ci, series });
  });

  if (!collections.length) throw new Error("the IL has no collections");

  return {
    sets,
    collections,
    items,
    byId: new Map(items.map((it) => [it.id, it])),
    seriesByKey: new Map(collections.flatMap((c) => c.series).map((s) => [s.key, s])),
    collectionById: new Map(collections.map((c) => [c.id, c])),
  };
}

function resolveItems(spec, sets) {
  if (!spec) return [];
  if (Array.isArray(spec.list)) return spec.list.slice();
  if (typeof spec.set === "string") {
    const named = sets[spec.set];
    if (!named) throw new Error(`items.set "${spec.set}" is not a declared item-set`);
    return named.slice();
  }
  throw new Error('items must be {"set":"id"} or {"list":[...]}');
}

/**
 * How ambiguous is a held item about its own series length?
 *
 * A series claims a CONTIGUOUS run, so a player holding one item has to infer how
 * many slots to reserve. That inference is ambiguous exactly when the item's name
 * appears in more than one item-set in play within the same collection. Returned
 * per collection so a room can be measured before it is built.
 *
 * With a single item-set (the round-one dice scene) every count is 1 and there is
 * nothing to guess — which is a fact about the SUBJECT, not about the rules.
 */
export function setSizeAmbiguity(world) {
  const out = new Map();
  for (const c of world.collections) {
    const sizes = new Map(); // item name -> set of candidate run lengths
    for (const s of c.series) {
      for (const name of s.itemNames) {
        if (!sizes.has(name)) sizes.set(name, new Set());
        sizes.get(name).add(s.length);
      }
    }
    out.set(c.id, new Map([...sizes].map(([k, v]) => [k, [...v].sort((a, b) => a - b)])));
  }
  return out;
}

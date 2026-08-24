// core/binders.js — the destinations. A binder is where a sorted card goes to stop
// being chaos.
//
// A BINDER IS A SET OF BINS, NOT ONE FIXTURE. This is the 2026-08-20 rewrite and it is
// the whole point of the module now. Before, a binder was a single dense gap-free list
// with a page size: pocket k WAS ordinal k, pulling a card out of the middle shuffled
// every later card back one pocket, and a hole was not representable. That is a
// FIXTURE — Room 01's word for a thing with ordered slots — and it was the wrong shape
// for a binder twice over:
//
//   1. It ordered things that are not ordered. Panda's rule is "each playset of four is
//      allowed ANYWHERE in the binder of its colour". Nothing about pocket 3 makes it
//      earlier than pocket 40. An ordered list forces an answer to a question the game
//      does not ask, and then punishes you for it: taking one card out re-flowed every
//      page after it, so a binder you had read once was a different binder afterwards.
//   2. It held single cards. The deck is 100 faces x 4 copies. The unit a person files
//      is the PLAYSET, and four copies of one face in four separate pockets is four
//      times the pockets and none of the meaning.
//
// So: a binder is a **set of BINS** (Room 01's word for a thing with UNORDERED slots),
// laid out as pages of a `cols x rows` grid. Each bin holds one PLAYSET — up to
// `playset` copies of a single key, unordered among themselves. Slot k on page
// `floor(k/perPage)` may be EMPTY, and stays empty when its playset is pulled: nothing
// slides. Holes are not just representable now, they are the normal state of a binder
// that is half full.
//
// PLAYSETS DO NOT SPLIT. `place()` looks up the key first: if this binder already has a
// bin holding that face with room in it, the card goes THERE, wherever there is, and the
// pocket you aimed at is ignored. That is not a convenience — it is the model refusing
// to represent a split playset, the same way a pile refuses to represent a hole. The
// aimed slot only decides where a face that is NEW to this binder starts a bin.
//
// If the aimed slot is taken by a different face, the card takes the first free bin
// instead of being refused. The page already draws a corner tick on that bin ("the next
// one that will fill"), so the fallback is something you can see before you commit, and
// a destination that refuses cards measures nothing.
//
// THE BUCKET IS STILL THE ONLY RULE. Each binder claims one colour bucket (W, U, B, R,
// G, multi, colourless) and a card has one. `verdict()` compares them and says `home` or
// `wrong`. It does not refuse the card: filing a playset in the wrong binder has to be a
// mistake the player can actually make, or the play log has nothing to measure. Room 01
// made the same call with its twin Ruby.
//
// Layer law: no three.js, no DOM, no randomness.

export function makeBinder(id, spec, grid) {
  const cols = grid.cols;
  const rows = grid.rows;
  const perPage = cols * rows;
  /** How many copies of one face a bin holds. The playset size. */
  const playset = Math.max(1, grid.playset || 4);

  /** slot index -> { key, cards: [cardId] }. Sparse on purpose: a gap is a real state. */
  const bins = new Map();
  /** cardId -> slot index. */
  const slotOfCard = new Map();
  /** key -> Set of slot indices holding that face. Normally one; see `homeFor`. */
  const keySlots = new Map();
  let lastSlot = -1;
  let count = 0;

  function recomputeLast() {
    lastSlot = -1;
    for (const k of bins.keys()) if (k > lastSlot) lastSlot = k;
  }

  /**
   * A bin of this face with room in it, or -1.
   *
   * A Set rather than a single slot because a face CAN legitimately occupy two bins:
   * fill a playset, then acquire a fifth copy. That does not happen in the 100x4 deck,
   * but a model that would have to be rewritten the first time it does is not a model.
   */
  function homeFor(key) {
    const set = keySlots.get(key);
    if (!set) return -1;
    for (const k of set) {
      const bin = bins.get(k);
      if (bin && bin.cards.length < playset) return k;
    }
    return -1;
  }

  /** The lowest slot with nothing in it, scanning up from `from`. Always finds one. */
  function firstFree(from = 0) {
    let k = Math.max(0, from | 0);
    while (bins.has(k)) k += 1;
    return k;
  }

  /** Slot -> which page, which cell on it. Pure arithmetic, never stored. */
  function pocketAt(slot) {
    const page = Math.floor(slot / perPage);
    const k = slot - page * perPage;
    return { page, row: Math.floor(k / cols), col: k % cols, slot };
  }

  function assertBins() {
    const seen = new Set();
    for (const [k, bin] of bins) {
      if (!bin || bin.cards.length === 0) throw new Error(`binder ${id}: empty bin kept at slot ${k}`);
      if (bin.cards.length > playset) throw new Error(`binder ${id}: slot ${k} holds ${bin.cards.length} > ${playset}`);
      for (const cid of bin.cards) {
        if (seen.has(cid)) throw new Error(`binder ${id}: ${cid} appears twice`);
        seen.add(cid);
        if (slotOfCard.get(cid) !== k) throw new Error(`binder ${id}: ${cid} indexed at ${slotOfCard.get(cid)}, lives at ${k}`);
      }
      const set = keySlots.get(bin.key);
      if (!set || !set.has(k)) throw new Error(`binder ${id}: slot ${k} holds ${bin.key} but the key index disagrees`);
    }
    if (seen.size !== slotOfCard.size) throw new Error(`binder ${id}: ${slotOfCard.size} indexed, ${seen.size} in bins`);
    if (seen.size !== count) throw new Error(`binder ${id}: size says ${count}, bins hold ${seen.size}`);
    return true;
  }

  /**
   * Where would this face go if it were filed at `slot`?
   *
   * Pure — it mutates nothing — so the carry marker and the HUD can ask it every frame
   * and get exactly the answer `place()` will produce. Reporting an aim that the commit
   * then overrides is the bug this exists to make impossible.
   */
  function previewSlot(key, slot) {
    const home = homeFor(key);
    if (home >= 0) {
      return { slot: home, depth: bins.get(home).cards.length, joined: true, bumped: false };
    }
    const want = (slot === undefined || slot === null || slot < 0) ? firstFree(0) : slot;
    if (!bins.has(want)) return { slot: want, depth: 0, joined: false, bumped: false };
    return { slot: firstFree(0), depth: 0, joined: false, bumped: true };
  }

  function place(cardId, key, slot) {
    if (slotOfCard.has(cardId)) throw new Error(`binder ${id}: ${cardId} is already in it`);
    const t = previewSlot(key, slot);
    let bin = bins.get(t.slot);
    if (!bin) {
      bin = { key, cards: [] };
      bins.set(t.slot, bin);
      if (!keySlots.has(key)) keySlots.set(key, new Set());
      keySlots.get(key).add(t.slot);
      if (t.slot > lastSlot) lastSlot = t.slot;
    }
    bin.cards.push(cardId);
    slotOfCard.set(cardId, t.slot);
    count += 1;
    assertBins();
    return { slot: t.slot, depth: bin.cards.length - 1, joined: t.joined, bumped: t.bumped, bin };
  }

  function remove(cardId) {
    const k = slotOfCard.get(cardId);
    if (k === undefined) return null;
    const bin = bins.get(k);
    const depth = bin.cards.indexOf(cardId);
    bin.cards.splice(depth, 1);
    slotOfCard.delete(cardId);
    count -= 1;
    const emptied = bin.cards.length === 0;
    if (emptied) {
      // The bin goes; the SLOT stays empty exactly where it was. Nothing slides. This is
      // the whole difference from the list this module used to be.
      bins.delete(k);
      const set = keySlots.get(bin.key);
      if (set) { set.delete(k); if (set.size === 0) keySlots.delete(bin.key); }
      if (k === lastSlot) recomputeLast();
    }
    assertBins();
    return { slot: k, depth, key: bin.key, emptied, left: bin.cards.length };
  }

  return {
    id,
    kind: "binder",
    bucket: spec.bucket,
    label: spec.label,
    colour: spec.colour,
    cols, rows, perPage, playset,
    bins,
    /** Which page is turned to. Clamped by the world whenever membership changes. */
    view: 0,
    /** Cards, not bins. `binCount` is the other number and both get shown. */
    get size() { return count; },
    get binCount() { return bins.size; },
    /** Bins holding a full playset — the thing the player is actually completing. */
    get complete() {
      let n = 0;
      for (const bin of bins.values()) if (bin.cards.length >= playset) n += 1;
      return n;
    },
    /**
     * Always at least one page, and always at least one free bin somewhere: if the last
     * page is solid, a blank one opens behind it. Otherwise a full binder would have
     * nowhere to put the next face and `firstFree` would run off the end of the paper.
     */
    get pages() {
      let p = Math.max(1, Math.ceil((lastSlot + 1) / perPage));
      if (bins.size >= p * perPage) p += 1;
      return p;
    },
    /** The bins on the page currently turned to, as a dense `perPage` array of bin|null. */
    get onView() {
      const from = this.view * perPage;
      const out = new Array(perPage);
      for (let i = 0; i < perPage; i += 1) out[i] = bins.get(from + i) || null;
      return out;
    },
    has: (cardId) => slotOfCard.has(cardId),
    slotOf: (cardId) => (slotOfCard.has(cardId) ? slotOfCard.get(cardId) : -1),
    binOf(cardId) {
      const k = slotOfCard.get(cardId);
      return k === undefined ? null : bins.get(k);
    },
    /** How deep in its stack a card sits. 0 is the far/top card, `playset-1` the nearest. */
    depthOf(cardId) {
      const k = slotOfCard.get(cardId);
      if (k === undefined) return -1;
      return bins.get(k).cards.indexOf(cardId);
    },
    binAt: (slot) => bins.get(slot) || null,
    keyAt(slot) {
      const bin = bins.get(slot);
      return bin ? bin.key : null;
    },
    homeFor,
    firstFree,
    pocketAt,
    pocketOf(cardId) {
      const k = slotOfCard.get(cardId);
      if (k === undefined) return null;
      const p = pocketAt(k);
      p.depth = bins.get(k).cards.indexOf(cardId);
      return p;
    },
    /** The slot a given cell on a given page addresses. No clamping: cells are absolute. */
    slotForPocket(page, row, col) {
      return Math.max(0, page * perPage + row * cols + col);
    },
    previewSlot,
    place,
    /** File at the end: whatever the first free bin is. What a header hit means. */
    push(cardId, key) { return place(cardId, key, -1); },
    remove,
    assertBins,
    clear() {
      bins.clear(); slotOfCard.clear(); keySlots.clear();
      lastSlot = -1; count = 0; this.view = 0;
    },
  };
}

/**
 * Does this card belong here?
 *
 * `home` if the buckets agree, `wrong` otherwise. Two words, not a score — the play log
 * wants the raw fact and can count it later. The feedback DIAL (Room 01, `SGL`) belongs
 * on top of this, not inside it.
 */
export function verdict(binder, bucket) {
  return binder.bucket === bucket ? "home" : "wrong";
}

/**
 * Where a binder's bins are in the world.
 *
 * The binders sit in a row on a shelf behind the table. Page geometry is derived, not
 * authored: a bin is one card wide, and as deep as a whole PLAYSET FANNED — the four
 * copies step toward the player by a title band each, so every copy's name is readable
 * and only the front one shows its picture. Authoring the pocket positions instead would
 * mean the numbers stop agreeing the moment the card aspect or the playset size changes,
 * and the card aspect comes from the atlas.
 *
 * `titleFrac` is that step as a fraction of card height — the name band of a trading
 * card is about an eighth of it. A bin is therefore `1 + (playset-1) * titleFrac` cards
 * deep, which at 4 x 0.13 is 1.39: a page is noticeably taller than it used to be, and
 * that is the shape of the thing being drawn.
 *
 * Returns metres, in the same world frame as everything else. +Z is toward the player,
 * so the shelf's z is negative.
 */
export function binderLayout(binders, rail, card) {
  const titleFrac = rail.titleFrac ?? 0.13;
  const out = new Map();
  const n = binders.length;
  const step = n > 1 ? rail.spanX / n : 0;
  const x0 = -rail.spanX / 2 + step / 2;
  for (let i = 0; i < n; i += 1) {
    const b = binders[i];
    const titleStep = card.h * titleFrac;
    const stackD = card.h + (b.playset - 1) * titleStep;
    const pw = card.w + rail.padX;
    const ph = stackD + rail.padZ;
    // The header band, in metres, as a fraction of one bin. It lives HERE and not in the
    // renderer because it is part of the binder's hit region, not just its picture — see
    // `pocketUnder`. It is a fraction of a bin, and a bin just got deeper, so the raw
    // fraction is scaled back by the stack's own growth to keep the band the size it was.
    const headD = ph * (rail.header ?? 0.34) * (card.h / stackD);
    out.set(b.id, {
      cx: rail.cx + (n > 1 ? x0 + i * step : 0),
      cz: rail.cz,
      y: rail.y,
      pageW: b.cols * pw,
      pageD: b.rows * ph,
      headD,
      pocketW: pw,
      pocketD: ph,
      titleStep,
      stackD,
      cardH: card.h,
      cardT: card.t,
    });
  }
  return out;
}

/** The world position of one bin's centre on a binder's current page. */
export function pocketPose(place, binder, row, col) {
  return {
    x: place.cx + (col - (binder.cols - 1) / 2) * place.pocketW,
    z: place.cz + (row - (binder.rows - 1) / 2) * place.pocketD,
    y: place.y,
  };
}

/**
 * The seat of the `depth`-th card of the playset in one bin.
 *
 * The stack is anchored at the FAR edge of the bin and grows toward the player, one
 * title band per copy, each copy a card-thickness higher than the one behind it. Two
 * consequences, both wanted:
 *
 *   - Adding a copy never moves the copies already there. The bin reserves the whole
 *     playset's depth from the moment it opens, so a growing stack does not creep.
 *   - Copy `d` covers copy `d-1` from its title band down, so every copy in the bin
 *     shows its name and the front one shows its picture. That is the readout Panda
 *     asked for: a filled bin says "this face, four of them" at a glance.
 *
 * The far edge is -Z, which is also where the card's own name band sits once the atlas
 * UVs are applied, so the exposed strip is genuinely the title and not the flavour text.
 */
export function binSeat(place, binder, row, col, depth) {
  const p = pocketPose(place, binder, row, col);
  const z0 = p.z - place.stackD / 2;
  return {
    x: p.x,
    z: z0 + place.cardH / 2 + depth * place.titleStep,
    y: p.y + place.cardT * 2 * (depth + 1),
    yaw: 0,
    level: depth,
  };
}

/**
 * Which binder — and which of its bins — a world point falls on.
 *
 * THE HEADER BAND COUNTS AS THE BINDER. The page a player sees is the bin grid plus a
 * colour band with the binder's name on it, and that band is the most obvious thing to
 * point at: it is the part that says which binder this is. The first version tested only
 * the grid, so aiming at a binder's own label and pressing Q reported "no pocket" and
 * threw the card back on the table — a silent, repeatable way to undo your own work.
 * Pointing at a binder is an unambiguous statement of intent; there is no reading where
 * it means "put this on the table".
 *
 * So a hit on the header returns the binder with `row`/`col` of -1 and a `slot` of -1 —
 * "wherever it goes", which `previewSlot` resolves to the face's own bin or the first
 * free one. Callers must test `!== null`, never `slot >= 0`.
 *
 * Axis-aligned; binders do not rotate.
 */
export function pocketUnder(x, z, binders, layout) {
  for (const b of binders) {
    const p = layout.get(b.id);
    if (!p) continue;
    const dx = x - p.cx, dz = z - p.cz;
    if (Math.abs(dx) > p.pageW / 2) continue;
    // The header sits on the FAR side of the bins (-Z), matching the drawn page.
    const head = p.headD || 0;
    if (dz > p.pageD / 2 || dz < -(p.pageD / 2 + head)) continue;
    if (dz < -p.pageD / 2) {
      return { binder: b, row: -1, col: -1, header: true, slot: -1 };
    }
    const col = Math.max(0, Math.min(b.cols - 1, Math.floor((dx + p.pageW / 2) / p.pocketW)));
    const row = Math.max(0, Math.min(b.rows - 1, Math.floor((dz + p.pageD / 2) / p.pocketD)));
    return { binder: b, row, col, header: false, slot: b.slotForPocket(b.view, row, col) };
  }
  return null;
}

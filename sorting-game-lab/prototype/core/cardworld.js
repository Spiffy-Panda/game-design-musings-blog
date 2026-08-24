// core/cardworld.js — Room 02's state and its verbs. Engine-free.
//
// THE MODEL.
//
// Every card on the table has a PLACE — its own x, z, yaw — and a LEVEL, which is how
// many cards it is resting on. A PILE is just the set of cards that touch each other.
// Drop a card so it overlaps a pile and it joins without moving: its place is where
// you let go of it, and the pile's extent grows to include it. Piles are therefore
// free-form. There is no anchor, no blob, and no shape they are limited to.
//
// A card at rest is NOT simulated. Its level is computed once, when it is placed, as
// one more than the highest card it actually overlaps — the honest reading of "what am
// I lying on". That is also what makes z-fighting impossible, and for a better reason
// than any epsilon: two cards that overlap always get different levels, and two cards
// on the same level never overlap.
//
// Motion is real but bounded: a card that is dropped, thrown or dealt is in the air
// for about a third of a second (core/flight.js) and touches nothing while it is
// there. The card is committed to its pile at LAUNCH, so the model is correct
// throughout the flight; only the drawn position interpolates.
//
// ORDINALS ARE THE LIST, AND ONLY THE HAND PLACES BY THEM. A pile's card array is
// dense and gap-free — that is what "no empty slots" means — but you cannot choose an
// insertion ordinal on the table. Drop onto a pile and the card lands where it lands.
// Only the hand takes a card at a chosen ordinal, because the table is meant to feel
// like slowly sorting chaos and being asked for an index every time you put something
// down is the opposite of that.
//
// A THIRD PLACE A CARD CAN BE. Until now a card was on the table or in the hand, and
// both were piles. There are now BINDERS (core/binders.js) — one per colour bucket,
// each a SET OF BINS read as pages. A bin holds a PLAYSET: up to four copies of one
// face, stacked so every copy's title shows. A filed card leaves the table entirely: it
// has no place, no level and no pile, exactly as a slotted die leaves Room 01's
// simulation. `assertOnePlace()` is the invariant that keeps the two membership indexes
// from drifting apart.
//
// A binder bin is the one thing in Room 02 that is UNORDERED, and that is deliberate.
// Piles and the hand are ordered lists whose ordinals mean something. A playset's four
// copies are interchangeable, and any playset may sit in any bin of the right colour, so
// there is no ordinal to address and no shuffling-down when one is pulled out.
//
// The verbs, complete:
//   grab / carry / release      pick a card up, move it near the table, let go
//   toHand                      the hand, which is a pile laid out in camera space
//   fileIn / unfile / turnPage  the binders — the only thing here with a right answer
//   dropTop / dropHandAsPile    put the hand down, one card or all of it
//   tidy / mess / spill         square a pile up · re-scatter it · burst it apart
//   flip                        turn a card over
//   deal / gather               scene shaping, for the play run and the measured runs
//
// Layer law: no three.js, no DOM, and every random number comes from core/rng.js.

import { makeRng, hashSeed } from "./rng.js";
import { makeFlights } from "./flight.js";
import { makePile, overlapsXZ, jitterFor, handOffsets, maxWindowStart } from "./piles.js";
import { makeBinder, verdict, binderLayout, pocketPose, binSeat, pocketUnder } from "./binders.js";

/**
 * @param data    data/table.json
 * @param corpus  { keys:string[], bucketOf(key):string, matched(key):boolean } from the
 *                loader. Keys and colours are corpus data and arrive at runtime;
 *                nothing about them is authored into a tracked file. Without an index
 *                every key is unmatched and colourless, and the room still runs.
 * @param onEvent optional (type, fields) sink for the play log. core/ does not know
 *                what telemetry is; it just says what it did.
 */
export function createCardWorld(data, corpus, onEvent) {
  const keys = Array.isArray(corpus) ? corpus : corpus.keys;
  const bucketOf = (Array.isArray(corpus) || !corpus.bucketOf)
    ? () => "colourless"
    : corpus.bucketOf;
  const matchedKey = (Array.isArray(corpus) || !corpus.matched)
    ? () => false
    : corpus.matched;

  const room = data.room;
  const card = data.card;
  const feel = { ...data.feel };
  const look = { ...data.piles };
  const flightCfg = { ...data.flight };
  const chaos = { ...(data.chaos || { clusters: 15, sigma: 0.07, stray: 0.18, yaw: Math.PI }) };
  const handCfg = { ...(data.hand || {}) };

  const emit = typeof onEvent === "function" ? onEvent : () => {};

  const HW = card.w / 2, HH = card.h / 2;
  const flights = makeFlights(flightCfg);

  // `keys` are atlas entry names, supplied by the loader from the LOCAL manifest.
  // Nothing about the corpus is authored into this repo: no card name, no card text,
  // no image reaches a tracked file. See PROTOTYPE.md.
  const cards = [];
  const byId = new Map();

  /** cardId -> { x, z, yaw, level }. A card's own place on the table. */
  const places = new Map();
  const piles = new Map();
  /** cardId -> pile. Maintained on every mutation; never rebuilt by scanning. */
  const where = new Map();

  const hand = makePile("hand", "hand", { fanAxis: "across" });
  hand.spread = 1; hand.spreadTarget = 1;
  piles.set(hand.id, hand);

  let nextPileNo = 1;

  const carry = {
    cardId: null,
    x: 0, z: 0, cx: 0, cz: 0,
    vx: 0, vz: 0,
    yaw: 0, tiltX: 0, tiltZ: 0,
    from: null,
    overPile: null,      // the hand, or the table pile the card would join
    overOrdinal: -1,     // an insertion ordinal for the hand; the size for a pile
    handAim: -1,
  };

  const journal = [];

  // ————————————————————————— the table, derived —————————————————————————
  //
  // `room.table.d` is the PLAYABLE depth. `nearBreathingCards` adds that many card
  // lengths of table on the player's side (+Z is toward the player) which the deal
  // never touches: a place to put things down and lay a playset out without shoving a
  // heap aside first. The real table is deeper than the authored figure and its centre
  // moves toward the player by half the added strip, so the FAR edge — and the binder
  // shelf sitting just behind it — do not move when the breathing room changes.
  const breathing = (room.table.nearBreathingCards || 0) * card.h;
  const table = {
    w: room.table.w,
    d: room.table.d + breathing,
    top: room.table.top,
    thickness: room.table.thickness,
    cx: room.table.cx,
    cz: room.table.cz + breathing / 2,
    breathing,
  };

  const tableMinX = table.cx - table.w / 2, tableMaxX = table.cx + table.w / 2;
  const tableMinZ = table.cz - table.d / 2, tableMaxZ = table.cz + table.d / 2;

  /** Where cards may be dealt: the whole table minus the near breathing strip. */
  const dealZone = {
    minX: tableMinX, maxX: tableMaxX,
    minZ: tableMinZ, maxZ: tableMaxZ - breathing,
  };

  /** The table top inside its footprint, the floor past its edge. */
  function groundY(x, z) {
    const on = x >= tableMinX && x <= tableMaxX && z >= tableMinZ && z <= tableMaxZ;
    return on ? table.top : room.floor;
  }

  // ————————————————————————— the binders —————————————————————————
  const binderCfg = data.binders || { cols: 3, rows: 3, rail: {}, buckets: [] };
  // The playset size is a BINDER fact, not a deck fact: it is how many copies one bin
  // holds. The presets choose how many copies the deck actually contains, and the two
  // are allowed to disagree — a deck of 2-ofs leaves every bin half full, which is a
  // legible state and not an error.
  const playsetSize = Math.max(1, binderCfg.playset || 4);
  const binders = (binderCfg.buckets || []).map((spec, i) =>
    makeBinder(`binder-${spec.bucket}`, spec,
      { cols: binderCfg.cols, rows: binderCfg.rows, playset: playsetSize }));
  const binderById = new Map(binders.map((b) => [b.id, b]));
  /** Where each binder's page sits in the world. Recomputed only if the rail changes. */
  let binderPlaces = binderLayout(binders, { ...binderCfg.rail }, card);
  /** cardId -> binder. The binder half of `where`; a card is in a pile or a binder, never both. */
  const filed = new Map();

  function binderOf(cardId) { return filed.get(cardId) || null; }
  function placeOfBinder(b) { return binderPlaces.get(b.id); }

  /**
   * The world seat of a card that is filed: its place in the stack in its bin.
   *
   * Not the bin's centre — its DEPTH inside the bin. Copy 0 sits at the far edge and each
   * later copy steps a title band toward the player and a card thickness up, so the four
   * copies of a playset read as a fanned stack with every name showing.
   */
  function binderSeatOf(cardId) {
    const b = filed.get(cardId);
    if (!b) return null;
    const p = b.pocketOf(cardId);
    const place = binderPlaces.get(b.id);
    if (!p || !place) return null;
    // A card on a page the binder is not turned to is not drawn at all.
    if (p.page !== b.view) return { hidden: true, binder: b, pocket: p };
    const w = binSeat(place, b, p.row, p.col, p.depth);
    return { x: w.x, z: w.z, y: w.y, yaw: 0, level: p.depth, binder: b, pocket: p };
  }

  /**
   * Resolve "this card, aimed at this bin of this binder" into where it would land.
   *
   * One function so the carry marker, the Q-key aim and the commit cannot disagree. It
   * carries the resolved page too, because a playset the card is joining may live on a
   * page the binder is not turned to — in which case there is nothing to draw a marker
   * on, and the HUD says which page instead of the renderer lying about it.
   */
  function binderAimFor(b, cardId, slot) {
    const c = byId.get(cardId);
    const t = b.previewSlot(c ? c.key : "", slot);
    const at = b.pocketAt(t.slot);
    return {
      binderId: b.id, slot: t.slot, row: at.row, col: at.col, page: at.page,
      depth: t.depth, joined: t.joined, bumped: t.bumped,
      onView: at.page === b.view,
    };
  }

  const pitch = () => card.t + look.gap;

  function geomFor() {
    return {
      thickness: card.t,
      gap: look.gap,
      fanStep: look.handFanStep,
      bunch: look.handBunch,
      windowSize: look.handWindow,
    };
  }

  // ————————————————————————— places and levels —————————————————————————

  function placeOf(cardId) { return places.get(cardId) || null; }

  /**
   * How high a card at (x, z, yaw) sits: one above the highest card it OVERLAPS.
   *
   * This is the support query, done once at placement instead of every frame by a
   * solver. `skip` is the card being placed, so it does not see itself.
   *
   * O(cards on the table). A 361-card deal is 361 of these, which is a one-off; there
   * is no per-frame cost at all. If that ever stops being true the answer is a grid,
   * not a solver.
   */
  function levelAt(x, z, yaw, skip) {
    const me = { x, z, yaw };
    let top = -1;
    for (const [id, p] of places) {
      if (id === skip) continue;
      if (p.level <= top) continue;                 // cannot raise the answer
      if (!overlapsXZ(me, p, HW, HH)) continue;
      top = p.level;
    }
    return top + 1;
  }

  function setPlace(cardId, x, z, yaw, level) {
    const next = level === undefined ? levelAt(x, z, yaw, cardId) : level;
    const p = places.get(cardId);
    if (p) { p.x = x; p.z = z; p.yaw = yaw; p.level = next; }
    else places.set(cardId, { x, z, yaw, level: next });
    return places.get(cardId);
  }

  function clearPlace(cardId) { places.delete(cardId); }

  /**
   * Where a card is drawn: its own place, raised by its level — or, if it has been
   * filed, its pocket. A filed card has no `place` at all; it left the table the same
   * way a slotted die leaves Room 01's simulation.
   */
  function seatOf(cardId) {
    if (filed.has(cardId)) return binderSeatOf(cardId);
    const p = places.get(cardId);
    if (!p) return null;
    return {
      x: p.x, z: p.z, yaw: p.yaw,
      y: groundY(p.x, p.z) + (p.level + 1) * pitch(),
      level: p.level,
    };
  }

  // ————————————————————————— membership —————————————————————————

  function pileOf(cardId) { return where.get(cardId) || null; }

  function refreshBounds(p) {
    if (p.kind === "hand" || p.size === 0) return;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const id of p.cards) {
      const q = places.get(id);
      if (!q) continue;
      if (q.x < minX) minX = q.x;
      if (q.x > maxX) maxX = q.x;
      if (q.z < minZ) minZ = q.z;
      if (q.z > maxZ) maxZ = q.z;
    }
    p.bounds = { minX, maxX, minZ, maxZ };
  }

  function putIn(pile, cardId, ordinal) {
    const k = pile.insert(cardId, ordinal);
    where.set(cardId, pile);
    refreshBounds(pile);
    return k;
  }

  function takeOut(cardId) {
    const p = where.get(cardId);
    if (!p) return -1;
    const k = p.remove(cardId);
    where.delete(cardId);
    // A pile that has emptied is gone. The hand persists even when empty, because it
    // is a place rather than a thing.
    if (p.kind !== "hand" && p.size === 0) piles.delete(p.id);
    else refreshBounds(p);
    return k;
  }

  function newPile() {
    const id = `pile-${nextPileNo}`;
    nextPileNo += 1;
    const p = makePile(id, "pile");
    piles.set(id, p);
    return p;
  }

  /** Fold `other` into `target`, keeping both orders. `other` ceases to exist. */
  function mergeInto(target, other) {
    if (target === other) return target;
    for (const id of [...other.cards]) {
      other.remove(id);
      target.push(id);
      where.set(id, target);
    }
    piles.delete(other.id);
    refreshBounds(target);
    return target;
  }

  /** Every table pile holding a card whose footprint a card at (x, z, yaw) touches. */
  function pilesTouching(x, z, yaw, skip) {
    const me = { x, z, yaw };
    const reach = Math.hypot(HW, HH) * 2;
    const out = [];
    for (const p of piles.values()) {
      if (p.kind === "hand" || p.size === 0) continue;
      const b = p.bounds;
      if (x < b.minX - reach || x > b.maxX + reach || z < b.minZ - reach || z > b.maxZ + reach) continue;
      for (const id of p.cards) {
        if (id === skip) continue;
        const q = places.get(id);
        if (q && overlapsXZ(me, q, HW, HH)) { out.push(p); break; }
      }
    }
    return out;
  }

  /**
   * Land a card at a place: it joins whatever it touches there, and merges anything it
   * bridges. Returns the pile it ended up in.
   *
   * The card does NOT move to join, and no pile moves to meet it. That is the whole
   * point — it plops down where you let go, and then discovers it is part of a pile.
   */
  function landAt(cardId, x, z, yaw) {
    setPlace(cardId, x, z, yaw);
    const touching = pilesTouching(x, z, yaw, cardId);
    let host;
    if (touching.length === 0) {
      host = newPile();
    } else {
      host = touching[0];
      for (let i = 1; i < touching.length; i += 1) mergeInto(host, touching[i]);
    }
    putIn(host, cardId, host.size);
    return host;
  }

  /**
   * Rebuild every table pile from the places alone, by connected overlap.
   *
   * Used after any operation that moves many cards at once (deal, gather, spill),
   * where incremental joining would be both slower and wrong. Levels are left alone:
   * they were assigned as the cards were laid down, and a pile's membership does not
   * decide its heights.
   */
  function rebuildPiles() {
    for (const p of [...piles.values()]) if (p.kind !== "hand") piles.delete(p.id);
    for (const c of cards) if (!hand.has(c.id)) where.delete(c.id);

    const loose = cards.filter((c) => !hand.has(c.id) && places.has(c.id)).map((c) => c.id);
    const seen = new Set();
    for (const seed of loose) {
      if (seen.has(seed)) continue;
      const p = newPile();
      const queue = [seed];
      seen.add(seed);
      while (queue.length) {
        const id = queue.shift();
        putIn(p, id, p.size);
        const a = places.get(id);
        for (const other of loose) {
          if (seen.has(other)) continue;
          if (!overlapsXZ(a, places.get(other), HW, HH)) continue;
          seen.add(other);
          queue.push(other);
        }
      }
    }
    return piles.size - 1;
  }

  // ————————————————————————— building the deck —————————————————————————

  /**
   * Build the deck: `distinct` different faces, `copies` of each.
   *
   * PLAYSETS. Four copies of a hundred cards is not the same problem as four hundred
   * different cards, and it is the one a person sorting a collection actually has.
   * Copies of the same face are identical in every way that shows — same key, same
   * colour, same picture — and differ only by id, which is invisible. So "have I
   * already filed this one" stops being answerable by looking at the card, which is
   * where the interesting part of sorting lives.
   *
   * The faces are drawn seeded from the corpus, preferring keys the colour index
   * actually matched: an unmatched key reads as colourless, and sixteen cards that are
   * colourless because nobody knows would quietly poison the one measurement the
   * binders exist to make.
   */
  function makeCards(distinct, copies = 1) {
    cards.length = 0;
    byId.clear();
    places.clear();
    where.clear();
    filed.clear();
    piles.clear();
    hand.clear();
    piles.set(hand.id, hand);
    for (const b of binders) b.clear();
    nextPileNo = 1;
    clearCarry();

    const wanted = Math.max(0, Math.min(distinct, keys.length));
    const pool = pickFaces(wanted);

    const n = pool.length * Math.max(1, copies);
    let i = 0;
    for (const key of pool) {
      for (let c = 0; c < Math.max(1, copies); c += 1) {
        const id = `c${String(i).padStart(4, "0")}`;
        const entry = {
          id, index: i, key,
          bucket: bucketOf(key) || "colourless",
          copy: c,
          faceUp: true,
        };
        cards.push(entry);
        byId.set(id, entry);
        i += 1;
      }
    }
    emit("deck", { cards: n, distinct: pool.length, copies: Math.max(1, copies), buckets: bucketCensus() });
    return n;
  }

  /** A seeded, matched-first selection of `wanted` faces out of the corpus. */
  function pickFaces(wanted) {
    if (wanted >= keys.length) return [...keys];
    const known = keys.filter((k) => matchedKey(k));
    const src = known.length >= wanted ? known : [...keys];
    const r = makeRng(hashSeed(`faces:${wanted}:${room.seed}`));
    const bag = [...src];
    for (let i = bag.length - 1; i > 0; i -= 1) {
      const j = Math.floor(r.next() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    return bag.slice(0, wanted);
  }

  function bucketCensus() {
    const out = {};
    for (const c of cards) out[c.bucket] = (out[c.bucket] || 0) + 1;
    return out;
  }

  /**
   * Deal every card onto the playable strip. Two modes.
   *
   * GRID is the original, kept because the measurement runs are calibrated against it.
   * The lattice spacing is not tuned — it falls out of the count. At 40 cards the
   * spacing is about 130 mm and nothing touches, so the table is forty piles of one.
   * At 361 it is about 44 mm on a 63x88 card, so everything touches everything and the
   * whole table is ONE pile.
   *
   * CHAOS is what a play run gets, and it exists because a jittered lattice is not a
   * mess. Every card the same distance from its neighbours and every heap the same
   * size is a grid with a wobble; you can sort it by sweeping left to right and never
   * have to decide anything. This drops `clusters` heap centres at random, sends each
   * card to one of them with a gaussian falloff, gives it a FULL turn of yaw instead of
   * a sixth of a radian, and leaves `stray` of the deck loose across the whole strip.
   * The result is heaps of genuinely different sizes with singles between them.
   *
   * Neither mode ever deals into the near breathing strip. That is the whole reason it
   * is there.
   */
  function deal(opts = {}) {
    for (const p of [...piles.values()]) if (p.kind !== "hand") piles.delete(p.id);
    hand.clear();
    where.clear();
    places.clear();
    filed.clear();
    for (const b of binders) b.clear();
    clearCarry();

    const mode = opts.mode || "grid";
    const r = makeRng(hashSeed(`deal:${mode}:${cards.length}:${room.seed}`));
    const laid = [];

    if (mode === "chaos") dealChaos(r, laid);
    else dealGrid(r, laid, opts.spread ?? 0.86);

    const n = rebuildPiles();

    if (!opts.instant) {
      for (const id of laid) {
        const seat = seatOf(id);
        flights.launch(id, { x: seat.x, y: seat.y + feel.dealHeight, z: seat.z, yaw: seat.yaw },
          { dur: flightCfg.duration * r.range(0.8, 1.4), hop: 0, tumble: r.range(-0.5, 0.5) });
      }
    }
    note(`dealt ${cards.length} (${mode}) into ${n} pile${n === 1 ? "" : "s"}`);
    emit("deal", { mode, cards: cards.length, piles: n, deepest: census().deepest });
  }

  function dealGrid(r, laid, spread) {
    const spreadX = (table.w - card.h) * spread;
    const spreadZ = ((dealZone.maxZ - dealZone.minZ) - card.h) * spread;
    const midZ = (dealZone.minZ + dealZone.maxZ) / 2;
    const cols = Math.max(1, Math.ceil(Math.sqrt(cards.length * (spreadX / Math.max(0.001, spreadZ)))));
    const rows = Math.max(1, Math.ceil(cards.length / cols));

    let i = 0;
    for (const c of cards) {
      c.faceUp = true;
      const col = i % cols, row = Math.floor(i / cols);
      const j = jitterFor(c.id, look.jitterXZ, look.dealYaw, "deal");
      const x = table.cx + (col / Math.max(1, cols - 1) - 0.5) * spreadX + j.dx;
      const z = midZ + (row / Math.max(1, rows - 1) - 0.5) * spreadZ + j.dz;
      // Levels are assigned in deal order, so each card lands on whatever was already
      // down — exactly as if they had been dealt one at a time, because they were.
      setPlace(c.id, x, z, j.dyaw);
      laid.push(c.id);
      i += 1;
    }
  }

  function dealChaos(r, laid) {
    const inset = HH;                                   // keep a whole card on the table
    const x0 = dealZone.minX + inset, x1 = dealZone.maxX - inset;
    const z0 = dealZone.minZ + inset, z1 = dealZone.maxZ - inset;

    const heaps = [];
    for (let i = 0; i < Math.max(1, chaos.clusters); i += 1) {
      // Weight, not just position: heaps of one size are still a pattern. Squaring a
      // uniform draw gives a few fat heaps and a lot of small ones, which is what a
      // tipped-out box does.
      heaps.push({ x: r.range(x0, x1), z: r.range(z0, z1), w: 0.15 + Math.pow(r.next(), 2) * 2.4 });
    }
    const total = heaps.reduce((s, h) => s + h.w, 0);

    for (const c of cards) {
      c.faceUp = true;
      let x, z;
      if (r.next() < chaos.stray) {
        x = r.range(x0, x1);
        z = r.range(z0, z1);
      } else {
        let pick = r.next() * total, h = heaps[0];
        for (const cand of heaps) { pick -= cand.w; h = cand; if (pick <= 0) break; }
        x = h.x + gauss(r) * chaos.sigma;
        z = h.z + gauss(r) * chaos.sigma;
      }
      setPlace(c.id, clamp(x, x0, x1), clamp(z, z0, z1), r.range(-chaos.yaw, chaos.yaw));
      laid.push(c.id);
    }
  }

  /** Box–Muller, one half of it. Seeded like everything else in core/. */
  function gauss(r) {
    const u = Math.max(1e-9, r.next());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r.next());
  }

  /** Sweep every table card toward the middle. They end up as one pile, by overlap. */
  function gather() {
    const r = makeRng(hashSeed(`gather:${room.seed}:${journal.length}`));
    const loose = cards.filter((c) => !hand.has(c.id) && places.has(c.id));
    const froms = new Map();
    for (const c of loose) froms.set(c.id, seatOf(c.id));
    for (const c of loose) {
      const j = jitterFor(c.id, look.jitterXZ * 2.2, look.dealYaw, `gather${journal.length}`);
      setPlace(c.id, table.cx + j.dx, table.cz + j.dz, j.dyaw);
    }
    const n = rebuildPiles();
    for (const c of loose) {
      flights.launch(c.id, froms.get(c.id), {
        dur: flightCfg.duration * r.range(0.7, 1.3), tumble: r.range(-0.4, 0.4) });
    }
    note(`gathered into ${n} pile${n === 1 ? "" : "s"}`);
    return [...piles.values()].find((p) => p.kind !== "hand");
  }

  /**
   * Square a pile up into a deck: every card takes the same place, and its level
   * becomes its ordinal. This is the one operation that MOVES cards, and it is the one
   * the player asks for by name.
   */
  function tidy(pileId) {
    const p = piles.get(pileId);
    if (!p || p.kind === "hand" || p.size === 0) return { ok: false };
    let sx = 0, sz = 0, syaw = 0;
    for (const id of p.cards) {
      const q = places.get(id);
      sx += q.x; sz += q.z; syaw += q.yaw;
    }
    const cx = sx / p.size, cz = sz / p.size, cyaw = syaw / p.size;
    for (let k = 0; k < p.size; k += 1) {
      const id = p.cards[k];
      const seat = seatOf(id);
      setPlace(id, cx, cz, cyaw, k);
      flights.launch(id, seat, { dur: flightCfg.minDuration * 1.4, hop: flightCfg.hop * 0.4 });
    }
    refreshBounds(p);
    note(`squared ${p.id} up — ${p.size} cards, ordinals 0..${p.size - 1}, no holes`);
    return { ok: true, pile: p };
  }

  /** Re-scatter a pile's cards around where it stands. The inverse of tidy. */
  function mess(pileId) {
    const p = piles.get(pileId);
    if (!p || p.kind === "hand" || p.size === 0) return { ok: false };
    let sx = 0, sz = 0;
    for (const id of p.cards) { const q = places.get(id); sx += q.x; sz += q.z; }
    const cx = sx / p.size, cz = sz / p.size;
    const salt = `mess${journal.length}`;
    for (let k = 0; k < p.size; k += 1) {
      const id = p.cards[k];
      const seat = seatOf(id);
      const j = jitterFor(id, look.jitterXZ * 2.4, look.dealYaw, salt);
      setPlace(id, cx + j.dx, cz + j.dz, j.dyaw, k);
      flights.launch(id, seat, { dur: flightCfg.minDuration * 1.6, hop: flightCfg.hop * 0.5 });
    }
    refreshBounds(p);
    note(`messed ${p.id} up`);
    return { ok: true, pile: p };
  }

  /** Burst a pile apart, then rebuild piles from wherever the cards landed. */
  function spill(pileId) {
    const p = piles.get(pileId);
    if (!p || p.kind === "hand" || p.size === 0) return { ok: false };
    const r = makeRng(hashSeed(`spill:${pileId}:${p.size}`));
    const members = [...p.cards];
    const froms = new Map();
    for (const id of members) froms.set(id, seatOf(id));

    for (const id of members) {
      const q = places.get(id);
      const ang = r.range(0, Math.PI * 2);
      const dist = feel.spillRadius * Math.sqrt(r.next());
      setPlace(id,
        clamp(q.x + Math.cos(ang) * dist, tableMinX + HH, tableMaxX - HH),
        clamp(q.z + Math.sin(ang) * dist, tableMinZ + HH, tableMaxZ - HH),
        r.range(-Math.PI, Math.PI));
    }
    const n = rebuildPiles();
    for (const id of members) {
      flights.launch(id, froms.get(id), {
        dur: flightCfg.duration * r.range(0.8, 1.5), hop: flightCfg.hop * 1.5, tumble: r.range(-1, 1) });
    }
    note(`spilled ${pileId} — ${members.length} cards into ${n} pile${n === 1 ? "" : "s"}`);
    return { ok: true, count: members.length, piles: n };
  }

  // ————————————————————————— carry —————————————————————————

  function grab(cardId) {
    if (carry.cardId) return { ok: false, why: "already carrying" };
    const c = byId.get(cardId);
    if (!c) return { ok: false, why: "no such card" };

    const seat = seatOf(cardId);
    const at = seat ? { x: seat.x, z: seat.z, yaw: seat.yaw } : { x: carry.x, z: carry.z, yaw: 0 };

    const book = filed.get(cardId);
    const host = pileOf(cardId);
    if (book) {
      const r = unfile(cardId);
      carry.from = { kind: "binder", binderId: book.id, slot: r.slot, depth: r.depth };
      note(r.emptied
        ? `pulled the last of that playset — bin ${r.slot} of ${book.label} is empty now`
        : `pulled one of ${r.left + 1} from bin ${r.slot} of ${book.label} — ${r.left} left`);
    } else if (host) {
      const ordinal = takeOut(cardId);
      carry.from = { kind: host.kind, pileId: host.id, ordinal };
      note(`took ordinal ${ordinal} out of ${host.id} — it closed to ${host.size}`);
    } else {
      carry.from = { kind: "table" };
    }
    clearPlace(cardId);
    flights.cancel(cardId);

    carry.overPile = null; carry.overOrdinal = -1; carry.handAim = -1; carry.binderAim = null;
    carry.cardId = cardId;
    carry.x = at.x; carry.z = at.z;
    carry.cx = at.x; carry.cz = at.z;
    carry.yaw = at.yaw;
    carry.vx = 0; carry.vz = 0;
    carry.tiltX = 0; carry.tiltZ = 0;
    return { ok: true, card: c };
  }

  function carryTo(x, z) { carry.x = x; carry.z = z; }

  /** The app's one hint: the hand ordinal under the pointer, or -1 for "not the hand". */
  function aimAtHand(ordinal) { carry.handAim = ordinal === null || ordinal === undefined ? -1 : ordinal; }

  /**
   * Advance the carry. This is the FEEL, and it is these four numbers:
   *
   *   height   how far above the table the card rides. Panda's brief was "close to
   *            the table", so the default is about a centimetre.
   *   follow   exponential smoothing toward the cursor. 1 rigid, 0 soup.
   *   bank     how much carry velocity becomes lean — what makes it feel like an
   *            object with mass rather than a cursor decoration.
   *   maxBank  the clamp, so a fast flick does not stand the card on its edge.
   */
  function updateCarry(dt) {
    if (!carry.cardId) return;
    const a = 1 - Math.pow(1 - clamp01(feel.follow), dt * 60);
    const px = carry.cx, pz = carry.cz;
    carry.cx += (carry.x - carry.cx) * a;
    carry.cz += (carry.z - carry.cz) * a;

    // Velocity is measured from the CARD, not the cursor: the lag is the feel, and
    // banking off the raw cursor would make a laggy card lean the wrong way.
    const inst = dt > 0 ? { x: (carry.cx - px) / dt, z: (carry.cz - pz) / dt } : { x: 0, z: 0 };
    const s = 1 - Math.pow(0.001, dt * 7.5);
    carry.vx += (inst.x - carry.vx) * s;
    carry.vz += (inst.z - carry.vz) * s;

    const m = feel.maxBank;
    carry.tiltX = clamp(carry.vz * feel.bank, -m, m);
    carry.tiltZ = clamp(-carry.vx * feel.bank, -m, m);

    updateCarryTarget();
  }

  /** Where the carried card is drawn. */
  function carryPose() {
    if (!carry.cardId) return null;
    return {
      x: carry.cx, y: table.top + feel.carryHeight, z: carry.cz,
      yaw: carry.yaw, tiltX: carry.tiltX, tiltZ: carry.tiltZ,
    };
  }

  /**
   * What the carry would land in.
   *
   * The hand is laid out in CAMERA space, so "am I over it" is a screen question core
   * cannot answer; the app resolves it by raycast and calls aimAtHand. That hint is
   * NOT cleared per frame — an earlier version did, on the theory that the app
   * re-asserts it on every pointermove, which is true right up until the pointer stops
   * moving. Hold still over the hand for two frames and the aim evaporated, so
   * releasing there quietly started a table pile instead of inserting.
   *
   * For the table there is no ordinal to choose. This only names the pile the card
   * would join, which the HUD reports so a join is never a surprise.
   */
  function updateCarryTarget() {
    carry.overPile = null;
    carry.overOrdinal = -1;
    if (!carry.cardId) return;

    if (carry.handAim >= 0) {
      carry.overPile = hand.id;
      carry.overOrdinal = handFull() && !hand.has(carry.cardId)
        ? -1                                    // aimed at a full hand: nothing to file into
        : Math.max(0, Math.min(hand.size, carry.handAim));
      return;
    }
    // A binder pocket wins over a table pile, and it is resolved from the carried
    // card's own position rather than the pointer's, because the card is what has to
    // end up in the pocket.
    const pocket = pocketUnder(carry.cx, carry.cz, binders, binderPlaces);
    if (pocket) {
      // The aim is RESOLVED here, through the same pure `previewSlot` the commit uses,
      // so the marker stands on the bin the card will actually land in — which is not
      // the bin under the pointer when the face already has a playset open elsewhere.
      // A marker that points somewhere the commit then overrides is worse than none.
      carry.binderAim = binderAimFor(pocket.binder, carry.cardId, pocket.slot);
      carry.overPile = pocket.binder.id;
      carry.overOrdinal = carry.binderAim.slot;
      carry.overVerdict = verdict(pocket.binder, byId.get(carry.cardId)?.bucket);
      return;
    }
    carry.binderAim = null;
    carry.overVerdict = null;
    const touching = pilesTouching(carry.cx, carry.cz, carry.yaw, carry.cardId);
    if (touching.length) {
      carry.overPile = touching[0].id;
      carry.overOrdinal = touching[0].size;
      carry.overMerges = touching.length;
    } else {
      carry.overMerges = 0;
    }
  }

  /**
   * Let go.
   *
   * Over the hand it files at the previewed ordinal. Otherwise the card lands where
   * the throw carries it and joins whatever it touches there — it is not moved to a
   * pile's centre, and no pile moves to meet it.
   */
  function release() {
    if (!carry.cardId) return { ok: false };
    const id = carry.cardId;
    const from = carryPose();

    if (carry.handAim >= 0) {
      if (handFull() && !hand.has(id)) {
        // A full hand does not swallow the card and it does not drop it on the floor
        // either: the carry simply continues, so the player is holding what they
        // thought they were holding and can put it somewhere else.
        note(`hand is full at ${hand.size} — still carrying`);
        emit("hand-full", { cardId: id, limit: handLimit() });
        return { ok: false, why: "hand full", stillCarrying: true };
      }
      const k = putIn(hand, id, Math.max(0, Math.min(hand.size, carry.handAim)));
      clearPlace(id);
      scrollHandTo(k);
      clearCarry();
      note(`filed into the hand at ordinal ${k} of ${hand.size}`);
      emit("to-hand", { cardId: id, key: byId.get(id)?.key, bucket: byId.get(id)?.bucket,
        ordinal: k, hand: hand.size });
      return { ok: true, filed: hand.id, ordinal: k };
    }

    if (carry.binderAim) {
      const aim = carry.binderAim;
      clearCarry();
      const r = fileIn(aim.binderId, id, aim.slot);
      if (!r.ok) return { ok: false };
      const seat = seatOf(id);
      if (seat && !seat.hidden) {
        const dist = Math.hypot(seat.x - from.x, seat.z - from.z);
        flights.launch(id, from, {
          dur: clamp(flightCfg.duration * (0.5 + dist * 2.2), flightCfg.minDuration, flightCfg.maxDuration),
          hop: flightCfg.hop * clamp(dist * 4, 0.15, 1.6),
        });
      }
      return { ok: true, filed: r.binder.id, slot: r.slot, depth: r.depth,
        joined: r.joined, complete: r.complete, verdict: r.verdict, binder: r.binder };
    }

    const reach = feel.throwScale;
    const lx = clamp(carry.cx + carry.vx * reach, tableMinX - 0.25, tableMaxX + 0.25);
    const lz = clamp(carry.cz + carry.vz * reach, tableMinZ - 0.25, tableMaxZ + 0.25);
    const lyaw = carry.yaw + clamp(-carry.vx * feel.dropSpin, -1.2, 1.2);

    const host = landAt(id, lx, lz, lyaw);
    const seat = seatOf(id);
    const dist = Math.hypot(seat.x - from.x, seat.z - from.z);
    flights.launch(id, from, {
      dur: clamp(flightCfg.duration * (0.5 + dist * 2.2), flightCfg.minDuration, flightCfg.maxDuration),
      hop: flightCfg.hop * clamp(dist * 4, 0.15, 1.6),
      tumble: clamp(Math.hypot(carry.vx, carry.vz) * 0.25, 0, 0.9),
    });
    clearCarry();
    note(`dropped into ${host.id} — ${host.size} card${host.size === 1 ? "" : "s"}`);
    emit("drop", { cardId: id, key: byId.get(id)?.key, bucket: byId.get(id)?.bucket,
      pile: host.id, size: host.size, joined: host.size > 1 });
    return { ok: true, filed: null, pile: host.id, joined: host.size > 1 };
  }

  function clearCarry() {
    carry.cardId = null;
    carry.from = null;
    carry.overPile = null;
    carry.overOrdinal = -1;
    carry.overMerges = 0;
    carry.overVerdict = null;
    carry.handAim = -1;
    carry.binderAim = null;
    carry.vx = 0; carry.vz = 0;
  }

  // ————————————————————————— the hand —————————————————————————

  /**
   * THE HAND IS CAPPED, and the cap is the point of it.
   *
   * A hand you can pour the whole table into is not a hand — it is a second table you
   * carry around, and it makes every "which of these do I deal with now" question go
   * away. Ten is Panda's figure. The eleventh card is refused rather than pushing the
   * bottom one out, because silently losing a card you thought you had picked up is the
   * worse of the two failures. The refusal is logged: a player who keeps hitting the
   * cap is telling you something about the size of the sorting problem.
   */
  const handLimit = () => (handCfg.limit > 0 ? handCfg.limit : Infinity);
  function handFull() { return hand.size >= handLimit(); }

  function toHand(cardId, ordinal) {
    if (handFull() && !hand.has(cardId)) {
      note(`hand is full at ${hand.size}`);
      emit("hand-full", { cardId, limit: handLimit() });
      return { ok: false, why: "hand full", size: hand.size, limit: handLimit() };
    }
    if (carry.cardId === cardId) clearCarry();
    flights.cancel(cardId);
    unfile(cardId);
    takeOut(cardId);
    clearPlace(cardId);
    const k = putIn(hand, cardId, ordinal ?? hand.size);
    scrollHandTo(k);
    note(`to hand at ordinal ${k} of ${hand.size}`);
    emit("to-hand", { cardId, key: byId.get(cardId)?.key, bucket: byId.get(cardId)?.bucket,
      ordinal: k, hand: hand.size });
    return { ok: true, ordinal: k, size: hand.size };
  }

  // ————————————————————————— the binders —————————————————————————

  /**
   * File a card into a binder, aiming at a bin.
   *
   * `slot` is an AIM, not a destination. The binder resolves it: a face that already has
   * a bin here joins that bin wherever it is, because a playset does not split; a face
   * that is new to this binder opens the aimed bin, or the first free one if the aimed
   * bin is someone else's. So the result's `slot` is the answer and the argument was the
   * question — callers must read `r.slot`, never assume it is what they passed.
   *
   * The binder does NOT refuse a card that does not belong in it. `verdict` says `home`
   * or `wrong` and the play log keeps it; the card goes in either way. A destination
   * that only accepts correct answers cannot measure anything, and Room 01 already
   * settled this with its twin Ruby.
   */
  function fileIn(binderId, cardId, slot) {
    const b = binderById.get(binderId);
    const c = byId.get(cardId);
    if (!b || !c) return { ok: false, why: "no such binder or card" };
    if (carry.cardId === cardId) clearCarry();
    flights.cancel(cardId);
    unfile(cardId);
    takeOut(cardId);
    clearPlace(cardId);

    const r = b.place(cardId, c.key, slot ?? -1);
    filed.set(cardId, b);
    b.view = Math.min(b.view, b.pages - 1);
    const v = verdict(b, c.bucket);
    const at = b.pocketAt(r.slot);
    const full = r.depth + 1 >= b.playset;
    note(r.joined
      ? `joined its playset in ${b.label}, bin ${r.slot} — ${r.depth + 1}/${b.playset}, ${v}`
      : `opened bin ${r.slot} of ${b.label} — ${v}`);
    emit("file", {
      cardId, key: c.key, bucket: c.bucket,
      binder: b.bucket, slot: r.slot, depth: r.depth, joined: r.joined, bumped: r.bumped,
      inBin: r.depth + 1, playset: b.playset, complete: full,
      size: b.size, bins: b.binCount, page: at.page, verdict: v,
    });
    return { ok: true, binder: b, slot: r.slot, depth: r.depth, joined: r.joined,
      bumped: r.bumped, complete: full, verdict: v };
  }

  /**
   * Take a card back out of whatever binder holds it.
   *
   * Nothing shuffles. The card leaves its bin, the rest of that playset stay exactly
   * where they were, and if it was the last one the bin CLOSES and its slot is simply
   * empty — a hole, in the middle of the page, that stays there. That is the difference
   * between a set of bins and the ordered list this used to be, and it is what makes a
   * binder you have read once still be the same binder after you pull a card from it.
   */
  function unfile(cardId) {
    const b = filed.get(cardId);
    if (!b) return null;
    const r = b.remove(cardId);
    filed.delete(cardId);
    b.view = Math.min(b.view, b.pages - 1);
    emit("unfile", { cardId, binder: b.bucket, slot: r.slot, depth: r.depth,
      emptied: r.emptied, left: r.left, size: b.size, bins: b.binCount });
    return r;
  }

  function turnPage(binderId, delta) {
    const b = binderById.get(binderId);
    if (!b) return null;
    b.view = Math.max(0, Math.min(b.view + delta, b.pages - 1));
    emit("page", { binder: b.bucket, page: b.view, pages: b.pages });
    return b.view;
  }

  /**
   * How the sort is going: per binder, how many cards are home and how many are not,
   * plus the two numbers the bin model added — how many bins are open, and how many of
   * those hold a COMPLETE playset. Cards filed is the effort; playsets completed is the
   * progress, and they are not the same curve.
   */
  function binderCensus() {
    const out = [];
    let home = 0, wrong = 0, bins = 0, complete = 0;
    for (const b of binders) {
      let h = 0;
      for (const bin of b.bins.values()) {
        for (const id of bin.cards) if (byId.get(id)?.bucket === b.bucket) h += 1;
      }
      home += h; wrong += b.size - h;
      bins += b.binCount; complete += b.complete;
      out.push({ bucket: b.bucket, size: b.size, home: h, wrong: b.size - h,
        bins: b.binCount, complete: b.complete, playset: b.playset,
        pages: b.pages, view: b.view });
    }
    return { binders: out, filed: filed.size, home, wrong, bins, complete };
  }

  // —————————————————————— putting the hand down ——————————————————————
  //
  // Two keys, and they are the two things you actually want to do with a full hand.
  //
  //   dropTop        the top card goes wherever the pointer is aiming — into a binder
  //                  pocket if it is over one, onto the table if it is not. This is the
  //                  filing verb, and it is one keystroke because it is the one you
  //                  press four hundred times.
  //   dropHandAsPile the whole hand comes down at once, in order, as a pile. For when
  //                  you picked up a fistful, decided none of it is what you wanted,
  //                  and need the hand back rather than a decision about each card.
  //
  // Both take an aim from the app rather than reading one, because "where is the
  // pointer" is a screen question core cannot answer.

  function dropTop(aim) {
    const id = hand.top;
    if (!id) return { ok: false, why: "hand is empty" };
    const c = byId.get(id);
    if (aim && aim.binderId) {
      const r = fileIn(aim.binderId, id, aim.slot ?? -1);
      if (r.ok) emit("drop-top", { cardId: id, to: `binder:${r.binder.bucket}`,
        verdict: r.verdict, slot: r.slot, inBin: r.depth + 1, complete: r.complete, hand: hand.size });
      return r;
    }
    takeOut(id);
    const from = { x: aim?.x ?? table.cx, y: table.top + feel.carryHeight + 0.06, z: aim?.z ?? table.cz, yaw: 0 };
    const at = landingSpot(aim, id);
    const host = landAt(id, at.x, at.z, at.yaw);
    flights.launch(id, from, { dur: flightCfg.duration, hop: flightCfg.hop, tumble: 0.3 });
    note(`dropped the top card into ${host.id}`);
    emit("drop-top", { cardId: id, key: c?.key, bucket: c?.bucket, to: `pile:${host.id}`, hand: hand.size });
    return { ok: true, pile: host };
  }

  /**
   * Put the whole hand down as one pile, bottom ordinal first, so the pile's order is
   * the hand's order. They land on the same spot, which means each one overlaps the
   * last and takes the next level up — a squared deck, by construction rather than by
   * being told to be one.
   */
  function dropHandAsPile(aim) {
    if (hand.size === 0) return { ok: false, why: "hand is empty" };
    const members = [...hand.cards];
    const at = landingSpot(aim, members[0]);
    const from = { x: at.x, y: table.top + feel.carryHeight + 0.09, z: at.z, yaw: at.yaw };
    let host = null;
    for (const id of members) {
      takeOut(id);
      host = landAt(id, at.x, at.z, at.yaw);
      flights.launch(id, from, { dur: flightCfg.minDuration * 1.5, hop: flightCfg.hop * 0.5 });
    }
    note(`put the hand down as a pile of ${members.length}`);
    emit("drop-hand", { cards: members.length, pile: host ? host.id : null, size: host ? host.size : 0 });
    return { ok: true, count: members.length, pile: host };
  }

  /** Where an aimed drop lands: the pointer if it is on the table, the near strip if not. */
  function landingSpot(aim, cardId) {
    const j = jitterFor(cardId, look.jitterXZ, look.dealYaw, `drop${journal.length}`);
    const x = aim && Number.isFinite(aim.x) ? aim.x : table.cx;
    const z = aim && Number.isFinite(aim.z) ? aim.z : tableMaxZ - breathing / 2;
    return {
      x: clamp(x, tableMinX + HH, tableMaxX - HH),
      z: clamp(z, tableMinZ + HH, tableMaxZ - HH),
      yaw: j.dyaw,
    };
  }

  function scrollHandTo(ordinal) {
    const g = geomFor();
    const maxStart = maxWindowStart(hand.size, g);
    if (ordinal < hand.windowStart) hand.windowStart = ordinal;
    else if (ordinal >= hand.windowStart + g.windowSize) hand.windowStart = ordinal - g.windowSize + 1;
    hand.windowStart = Math.max(0, Math.min(hand.windowStart, maxStart));
  }

  function scrollHand(delta) {
    const g = geomFor();
    hand.windowStart = Math.max(0, Math.min(hand.windowStart + delta, maxWindowStart(hand.size, g)));
    return hand.windowStart;
  }

  function toggleHandSpread() {
    hand.spreadTarget = hand.spreadTarget > 0.5 ? 0 : 1;
    return hand.spreadTarget > 0.5;
  }

  function handLayout(openAt = -1) {
    return handOffsets(hand.size, geomFor(), hand.spread, hand.windowStart, openAt);
  }

  // ————————————————————————— odds and ends —————————————————————————

  function flip(cardId) {
    const c = byId.get(cardId);
    if (c) c.faceUp = !c.faceUp;
  }

  function step(dt) {
    hand.spread += (hand.spreadTarget - hand.spread) * (1 - Math.pow(0.001, dt * 4));
    updateCarry(dt);
    return flights.step(dt);
  }

  function note(text) {
    journal.push(text);
    if (journal.length > 200) journal.shift();
  }

  function census() {
    let nPiles = 0, biggest = 0, deepest = 0, widest = 0;   // NOT `table` — that name is the room
    for (const p of piles.values()) {
      if (p.kind === "hand") continue;
      nPiles += 1;
      if (p.size > biggest) biggest = p.size;
      const w = Math.max(p.bounds.maxX - p.bounds.minX, p.bounds.maxZ - p.bounds.minZ);
      if (Number.isFinite(w) && w > widest) widest = w;
    }
    for (const p of places.values()) if (p.level + 1 > deepest) deepest = p.level + 1;
    const bc = binderCensus();
    return {
      cards: cards.length,
      piles: nPiles,
      biggestPile: biggest,
      deepest,
      widestPile: +widest.toFixed(3),
      hand: hand.size,
      handLimit: handLimit(),
      flying: flights.count(),
      carrying: carry.cardId,
      loose: cards.length - filed.size - hand.size,
      filed: bc.filed,
      home: bc.home,
      wrong: bc.wrong,
      bins: bc.bins,
      playsets: bc.complete,
      playsetSize,
      binders: bc.binders,
    };
  }

  function assertNoHoles() {
    for (const p of piles.values()) p.assertDense();
    let n = 0;
    for (const p of piles.values()) {
      for (const id of p.cards) {
        if (where.get(id) !== p) throw new Error(`index disagrees: ${id} says ${where.get(id)?.id}, is in ${p.id}`);
        n += 1;
      }
    }
    if (n !== where.size) throw new Error(`index has ${where.size} entries for ${n} filed cards`);
    return true;
  }

  /**
   * A card is in exactly ONE place: a table pile, the hand, a binder, or the carry.
   *
   * There are now two membership indexes — `where` for piles and `filed` for binders —
   * and two indexes over the same set is exactly the shape that drifts. This is the
   * check that would have caught it: a card that is filed AND in a pile draws in two
   * places, and a card in neither is simply gone.
   */
  function assertOnePlace() {
    for (const c of cards) {
      let n = 0;
      if (where.has(c.id)) n += 1;
      if (filed.has(c.id)) n += 1;
      if (carry.cardId === c.id) n += 1;
      if (n !== 1) throw new Error(`${c.id} is in ${n} places (pile:${!!where.get(c.id)} ` +
        `binder:${!!filed.get(c.id)} carry:${carry.cardId === c.id})`);
      if (filed.has(c.id) && places.has(c.id)) {
        throw new Error(`${c.id} is filed but still has a place on the table`);
      }
    }
    for (const b of binders) b.assertBins();
    return true;
  }

  /**
   * No two overlapping cards may share a level. This is the z-fighting invariant, and
   * unlike the epsilon schemes it replaced it is a property you can simply check.
   */
  function assertNoCoplanar() {
    const list = [...places.entries()];
    for (let i = 0; i < list.length; i += 1) {
      for (let j = i + 1; j < list.length; j += 1) {
        const a = list[i][1], b = list[j][1];
        if (a.level !== b.level) continue;
        if (groundY(a.x, a.z) !== groundY(b.x, b.z)) continue;
        if (overlapsXZ(a, b, HW, HH)) {
          throw new Error(`${list[i][0]} and ${list[j][0]} overlap and share level ${a.level}`);
        }
      }
    }
    return true;
  }

  return {
    data, room, card, feel, look, flightCfg, chaos, handCfg,
    cards, byId, piles, hand, carry, journal, flights, where, places,
    /** The DERIVED table — deeper than `data.room.table.d` by the breathing strip. */
    table, dealZone, breathing,
    binders, binderById, binderPlaces, filed,
    makeCards, deal, gather, tidy, mess, spill,
    grab, carryTo, release, carryPose, updateCarry, aimAtHand,
    toHand, flip, pileOf, placeOf, setPlace, seatOf, landAt, newPile, putIn, takeOut,
    rebuildPiles, pilesTouching, levelAt, refreshBounds, mergeInto,
    scrollHand, scrollHandTo, toggleHandSpread, handLayout, handFull, handLimit,
    fileIn, unfile, turnPage, binderOf, binderSeatOf, binderCensus, placeOfBinder,
    binderAimFor, playsetSize,
    pocketUnder: (x, z) => pocketUnder(x, z, binders, binderPlaces),
    verdictFor: (binderId, bucket) => {
      const b = binderById.get(binderId);
      return b ? verdict(b, bucket) : null;
    },
    dropTop, dropHandAsPile, bucketCensus,
    pileHeight: (p) => p.size * pitch(),
    geomFor, groundY, step, census, assertNoHoles, assertNoCoplanar, assertOnePlace, note,
    bounds: { tableMinX, tableMaxX, tableMinZ, tableMaxZ },
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function clamp01(v) { return clamp(v, 0, 1); }

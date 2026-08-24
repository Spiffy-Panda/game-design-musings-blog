// core/world.js — the sim: taxonomy + containers + physics, and the two verbs.
//
// Round one has exactly two interactions, PICK and PLACE, plus a drop that returns
// a held item to the table. No throwing, no toolkit, no hand larger than one. That
// is deliberate: the point of this build is to get the room and the rules standing
// up so the toolkit has something to be measured against.
//
// An item is in exactly one of three states:
//   loose    — a physics body on the table (or the floor, if it got pushed off)
//   held     — in hand; out of the simulation, following the cursor
//   slotted  — in a container slot; kinematic, not simulated
//
// Layer law: no three.js, no DOM, no unseeded randomness.

import { loadIL, setSizeAmbiguity } from "./il.js";
import { buildContainers, evaluatePlacement, reportVerdict, findPlaced, tally } from "./containers.js";
import { makeWorldPhysics } from "./physics.js";
import { makeRng, hashSeed } from "./rng.js";

export function createWorld(scene) {
  const il = loadIL(scene.subject);
  il.vocab = {
    collection: scene.subject.vocabulary?.collection || "collection",
    series: scene.subject.vocabulary?.series || "series",
    item: scene.subject.vocabulary?.item || "item",
    items: scene.subject.vocabulary?.item_plural || "items",
  };

  const containers = buildContainers(scene.containers, il);
  const physics = makeWorldPhysics(scene.physics, scene.room);
  const rules = scene.placement;
  const feedback = scene.feedback;

  // Sanity gate on the round-one promise. Not an assertion about all rooms —
  // shelf space is a variable Panda wants to test — but if the scene claims exact
  // fit and does not have it, better to say so at load than to strand items later.
  const slotTotal = containers.reduce((a, c) => a + c.slots.length, 0);
  const fit = { slots: slotTotal, items: il.items.length, exact: slotTotal === il.items.length };

  const held = { id: null };
  const journal = [];   // every placement verdict, in order — the run's record

  /** Spawn every item loose on the table, in a seeded jittered grid. */
  function scatter() {
    const rng = makeRng(scene.room.seed);
    const cfg = scene.dice;
    const t = scene.room.table;
    // Keep the scatter in the near half of the table so the shelves stay readable.
    const areaW = t.w * 0.86, areaD = t.d * 0.5;
    const x0 = t.cx - areaW / 2, z0 = t.cz + t.d * 0.5 - areaD - 0.06;
    const n = il.items.length;
    const cols = Math.ceil(Math.sqrt(n * (areaW / areaD)));
    const rows = Math.ceil(n / cols);

    il.items.forEach((item, i) => {
      const spec = cfg[item.name];
      if (!spec) throw new Error(`no dice geometry declared for item "${item.name}"`);
      const c = i % cols, r = Math.floor(i / cols);
      const seeded = makeRng(hashSeed(item.id));
      const x = x0 + ((c + 0.5) / cols) * areaW + seeded.range(-0.021, 0.021);
      const z = z0 + ((r + 0.5) / rows) * areaD + seeded.range(-0.021, 0.021);
      physics.add({
        id: item.id,
        x, z,
        // Dropped from just above the table so they settle instead of teleporting.
        y: t.top + spec.radius + 0.03 + rng.range(0, 0.05),
        r: spec.radius,
        restFace: seeded.int(64),
        spinAxis: normalise([seeded.range(-1, 1), seeded.range(-1, 1), seeded.range(-1, 1)]),
        spinRate: seeded.range(-7, 7),
      });
    });
  }

  function stateOf(id) {
    if (held.id === id) return "held";
    return findPlaced(containers, id) ? "slotted" : "loose";
  }

  /** Pick an item up, from the table or out of a slot. Hand size is 1. */
  function pick(itemId) {
    if (held.id) return { ok: false, reason: "already holding something" };
    const item = il.byId.get(itemId);
    if (!item) return { ok: false, reason: "no such item" };
    const placed = findPlaced(containers, itemId);
    if (placed) placed.slot.occupant = null;
    else physics.deactivate(itemId);
    held.id = itemId;
    return { ok: true, item, from: placed ? "slot" : "table" };
  }

  /** Place the held item into a slot. Wrong placements are ALLOWED and reported. */
  function placeAt(containerId, slotIndex) {
    if (!held.id) return { ok: false, reason: "nothing in hand" };
    const container = containers.find((c) => c.id === containerId);
    if (!container) return { ok: false, reason: "no such container" };
    const item = il.byId.get(held.id);

    const evaluated = evaluatePlacement(containers, il, rules, item, container, slotIndex);
    if (!evaluated.ok) return { ok: false, reason: evaluated.reason };

    container.slots[slotIndex].occupant = item.id;
    held.id = null;

    const said = reportVerdict(feedback, evaluated.verdict);
    const entry = { itemId: item.id, containerId, slotIndex, truth: evaluated.verdict, said, reason: evaluated.reason };
    journal.push(entry);
    return { ok: true, ...entry, item, container };
  }

  /** Put the held item back on the table at (x, z). Re-enters the simulation. */
  function dropAt(x, z) {
    if (!held.id) return { ok: false, reason: "nothing in hand" };
    const item = il.byId.get(held.id);
    const spec = scene.dice[item.name];
    physics.activate(held.id, x, scene.room.table.top + spec.radius + 0.12, z);
    const b = physics.byId.get(held.id);
    if (b) b.spinRate = 0;   // no throwing: it is released, not flung
    held.id = null;
    return { ok: true, item };
  }

  return {
    scene, il, containers, physics, rules, feedback, fit, journal, held,
    scatter, pick, placeAt, dropAt, stateOf,
    score: () => tally(containers, il, rules),
    ambiguity: () => setSizeAmbiguity(il),
    /** Preview a verdict without committing — what a "find shelf" verb would read. */
    peek: (containerId, slotIndex) => {
      if (!held.id) return null;
      const container = containers.find((c) => c.id === containerId);
      if (!container) return null;
      const e = evaluatePlacement(containers, il, rules, il.byId.get(held.id), container, slotIndex);
      return { ...e, said: reportVerdict(feedback, e.verdict) };
    },
  };
}

function normalise(v) {
  const m = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / m, v[1] / m, v[2] / m];
}

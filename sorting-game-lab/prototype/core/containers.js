// core/containers.js — containers, slots, and the placement rules under test.
//
// VOCABULARY (Panda's, 2026-08-19):
//   fixture   := a thing with ORDERED slots      (the shelves)
//   bin       := a thing with UNORDERED slots    (a crate, a tray)
//   container := union(fixture, bin)
// The table is neither. It is the physics ground; loose items lie on it at real
// positions, not in slots. Nothing in this file assumes a container is a shelf.
//
// Orderedness is the TYPE discriminator, not a flag — so `placement.order` is
// inapplicable to a bin by construction rather than ignored at runtime.
//
// THE RULE (round one, all of it data-driven from scene.json `placement`):
//   unit: series      a series is what claims space, not an item
//   span: contiguous  it takes an unbroken run of slots
//   order: strict     in slot order, so the run's start is implied by what you hold
//   scope: one-container   a series may not be split across containers
//   reserve: full-set the run is the whole series, even the part you haven't found
//
// Layer law: no three.js, no DOM, no unseeded randomness.

/** Every verdict this module can compute, finest first. */
export const VERDICT_LADDER = ["home", "right-container-wrong-slot", "wrong-container"];
/** What a disabled verdict collapses to. Always available; never configurable. */
export const COARSE_VERDICT = "not-home";

export function buildContainers(spec, world) {
  return spec.map((c) => {
    if (c.kind !== "fixture" && c.kind !== "bin") {
      throw new Error(`container "${c.id}" has kind "${c.kind}" — expected "fixture" or "bin"`);
    }
    const layout = c.layout || {};
    const rows = layout.rows || 1;
    const cols = layout.cols || 0;
    const count = c.slotCount != null ? c.slotCount : rows * cols;
    if (!count) throw new Error(`container "${c.id}" declares no slots`);

    const slots = [];
    for (let i = 0; i < count; i += 1) {
      // Row-major is the only order shipped; the field exists so a future
      // boustrophedon or column-major shelf does not need a code change here.
      const row = Math.floor(i / (cols || count));
      const col = i % (cols || count);
      slots.push({ index: i, row, col, occupant: null });
    }
    return {
      id: c.id,
      kind: c.kind,
      ordered: c.kind === "fixture",
      collectionId: c.collection || null,
      reveals: c.reveals || [],
      rows, cols, pose: c.pose || { x: 0, y: 0, z: 0 },
      slots,
      // Resolved once so the renderer can label a shelf without touching the IL.
      collectionName: c.collection ? (world.collectionById.get(c.collection) || {}).name || c.collection : null,
    };
  });
}

/** Where is this item right now? Returns {container, slot} or null. */
export function findPlaced(containers, itemId) {
  for (const c of containers) {
    for (const s of c.slots) if (s.occupant === itemId) return { container: c, slot: s };
  }
  return null;
}

/**
 * The slots a series currently occupies, and the run start they imply.
 *
 * `anchor` is where slot 0 of the series would sit given what is already placed.
 * Once any member is down, the anchor is fixed and every other member has exactly
 * one correct slot — which is the "right place takes into account whether that
 * series already exists elsewhere" rule, expressed as arithmetic rather than a
 * special case.
 */
export function seriesAnchor(containers, world, seriesKey) {
  const series = world.seriesByKey.get(seriesKey);
  if (!series) return null;
  for (const c of containers) {
    for (const s of c.slots) {
      if (!s.occupant) continue;
      const it = world.byId.get(s.occupant);
      if (it && it.seriesKey === seriesKey) {
        return { container: c, anchor: s.index - it.ii, series };
      }
    }
  }
  return null; // nothing of this series is placed; the anchor is still free
}

/**
 * Would placing `item` at (container, slotIndex) be right?
 *
 * Returns { ok, verdict, reason, run } where `run` is the slot range the series
 * would claim. `ok` is only about whether the move is PHYSICALLY possible (a free
 * slot); a wrong move is allowed and told about, because that is how the genre
 * works and how the feedback dial gets something to measure.
 */
export function evaluatePlacement(containers, world, rules, item, container, slotIndex) {
  const slot = container.slots[slotIndex];
  if (!slot) return { ok: false, verdict: null, reason: "no such slot" };
  if (slot.occupant) return { ok: false, verdict: null, reason: "slot is occupied" };

  // A bin has unordered slots, so there is no run and no order to be wrong about.
  // It stows an item without claiming it is home.
  if (!container.ordered) {
    const right = container.collectionId && container.collectionId === item.collectionId;
    return {
      ok: true,
      verdict: right ? "home" : "wrong-container",
      reason: right ? "stowed in an unordered bin of the right collection" : "this bin is not for that collection",
      run: null,
    };
  }

  if (container.collectionId !== item.collectionId) {
    return { ok: true, verdict: "wrong-container", reason: "this container holds a different collection", run: null };
  }

  const series = world.seriesByKey.get(item.seriesKey);
  const runLen = rules.reserve === "full-set" ? series.length : 1;
  const start = rules.order === "strict" ? slotIndex - item.ii : slotIndex;
  const end = start + runLen - 1;
  const run = { start, end };

  if (start < 0 || end >= container.slots.length) {
    return { ok: true, verdict: "right-container-wrong-slot", reason: `the whole run of ${runLen} does not fit from here`, run };
  }

  // If part of the series is already down, its anchor is the only legal one.
  const existing = seriesAnchor(containers, world, item.seriesKey);
  if (existing) {
    if (existing.container.id !== container.id) {
      // scope: one-container — the series lives on the other container now.
      return {
        ok: true,
        verdict: rules.scope === "one-container" ? "wrong-container" : "right-container-wrong-slot",
        reason: `the rest of this ${world.vocab.series} is already on ${existing.container.collectionName || existing.container.id}`,
        run,
      };
    }
    if (existing.anchor !== start) {
      return { ok: true, verdict: "right-container-wrong-slot", reason: "the run is already anchored elsewhere on this container", run };
    }
  }

  // span: contiguous — the whole run must be free of OTHER series.
  if (rules.span === "contiguous") {
    for (let i = start; i <= end; i += 1) {
      const occ = container.slots[i].occupant;
      if (!occ) continue;
      const other = world.byId.get(occ);
      if (!other || other.seriesKey !== item.seriesKey) {
        return { ok: true, verdict: "right-container-wrong-slot", reason: "another run is already sitting across this one", run };
      }
    }
  }

  return { ok: true, verdict: "home", reason: "right container, right slot", run };
}

/**
 * Collapse a computed verdict to what the configured feedback actually says.
 *
 * This is the DIAL. `feedback.verdicts` is not presentation — it substitutes for
 * the "find shelf for top item" verb, so narrowing it makes the room harder to
 * learn without touching the toolkit at all.
 */
export function reportVerdict(feedback, verdict) {
  if (!verdict) return null;
  const enabled = feedback && Array.isArray(feedback.verdicts) ? feedback.verdicts : VERDICT_LADDER;
  return enabled.includes(verdict) ? verdict : COARSE_VERDICT;
}

/** How much of the room is correctly placed. The lab's score, such as it is. */
export function tally(containers, world, rules) {
  let placed = 0, home = 0;
  for (const c of containers) {
    for (const s of c.slots) {
      if (!s.occupant) continue;
      placed += 1;
      const item = world.byId.get(s.occupant);
      if (!item) continue;
      // Re-evaluate against the container with this slot temporarily freed, so an
      // item is not judged as blocking itself.
      s.occupant = null;
      const r = evaluatePlacement(containers, world, rules, item, c, s.index);
      s.occupant = item.id;
      if (r.verdict === "home") home += 1;
    }
  }
  return { placed, home, total: world.items.length };
}

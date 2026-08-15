/* render/room.js — the hull.
 *
 * LAYER: render. Gets three.js through adapter.js only (ARCHITECTURE.md L.4).
 * DIMENSIONS COME FROM core/units.js. The three source prototypes each
 * redeclared W/H/L/CHAM/SECT locally; two mechanisms had drifted values (R.8).
 * Nothing here restates a number units.js carries.
 *
 * WHAT THIS BUILDS
 *   · the eight hull facets, extruded between -L and +L, each with its OWN
 *     material so damage can recolour one without tinting the other seven
 *   · three DAMAGE SCARS per facet — built here, hidden, revealed one per lost
 *     plate. See the block above setFacetScars for why they are pre-built.
 *   · the forward and aft bulkheads
 *   · the seams, as hairlines, so the eight segments stay countable
 *   · the metre grid (off by default — a bench aid, not a game surface)
 *   · exactly two lights plus a low ambient
 *   · the eight mount groups fixtures and panels are authored against
 *
 * WHAT IT DOES NOT BUILD: the room's ring frames, walkway, conduit and grab rail
 * live in fixtures.js — they are furniture bolted to the hull, not the hull. The
 * `chordPlate` helper they need is exported from here because its shape is
 * defined by SECT.
 *
 * R.2 — THE FACET HANDLES ARE BACK. tincan-pd.html dropped the `facets[]` array
 * the soundstage kept; the geometry was byte-identical and only the handles
 * differed, so the loss was invisible until something needed to locate damage
 * rather than count it. core/sim/hull.js keys damage on FACET_IDS, so the eight
 * meshes are addressable here by the same ids.
 */

import {
  W, H, L, SECT, FACET_IDS, FACET_NAMES, EYE, LIGHTS, CAMERA, RIB_Z,
} from '../core/units.js';
import { PLATES_PER_HIT } from '../core/tuning.js';

/* ── facet index ↔ section edge ───────────────────────────────────────────────
 * units.js SECT[0] is the DECK'S PORT CORNER — SECT[0] is [-W+CHAM, 0] and -x
 * is port — and the outline runs counter-clockwise, so:
 *
 *     FACET i SPANS SECT[i] → SECT[(i+1) % 8]
 *
 *     H1 deck              SECT[0] → SECT[1]
 *     H2 stbd chamfer low  SECT[1] → SECT[2]
 *     …
 *     H8 port chamfer low  SECT[7] → SECT[0]
 *
 * ⚠ CORRECTED 2026-08-15, AND IT WAS LIVE. This file previously read
 * `edgeOf = (i) => [SECT[(i + 7) % 8], SECT[i]]` under a header asserting that
 * SECT[0] was the deck's STARBOARD corner. That assertion is false against the
 * array units.js actually ships, so every facet handle was rotated one step:
 * `facets.H1` ("deck") was the port low chamfer, `facets.H5` ("ceiling") was the
 * starboard high chamfer, and so on round the octagon. It was invisible because
 * the octagon still closed and still rendered — the only tells were the dark
 * `deck` tone landing on a chamfer and the "old hull patch" in fixtures.js
 * sitting on the port WALL at y≈1.0 rather than on the port low chamfer its own
 * comment names. Verified against the built geometry in the browser before
 * changing: facets.H1's first quad ran (-1.200, 0.420) → (-0.780, 0.000).
 *
 * This is exactly the failure units.js's own SECT warning predicts, one file
 * downstream of it. If you touch either, check facet H1 against the deck. */
const edgeOf = (i) => [SECT[i], SECT[(i + 1) % 8]];

/* Tone per facet. The deck reads darker because it is walked on and the ceiling
 * lighter-but-flatter because the cabin lamp rakes across it; everything else is
 * plain hull. Indices are units.js's: 0 = deck, 4 = ceiling. */
const baseToneOf = (i) => (i === 0 ? 'deck' : (i === 4 ? 'hull2' : 'hull'));

/* The metre grid steps at 0.5 m and stops INSIDE the hull rather than at it, so
 * the outermost line is not coplanar with a facet and z-fighting it. Derived
 * from W and L rather than written out: at W 1.2 that is x ±1.0, at L 1.55 that
 * is z ±1.5, which is what both prototypes hard-coded. */
const GRID_STEP = 0.5;
const GRID_Y = 0.004;              // just proud of the deck plane

/* The desk shelf's mount. NOT IN core/units.js — units carries the forward panel
 * cluster (PLATE/VIEWPORT) but not the shelf's own plane. -1.05 rad ≈ 60° tipped
 * back toward the chair: a vertical band below canted wings is occluded by them
 * from any seated eye, which is why real consoles put the reading surfaces
 * upright and the writing surface on an angled shelf. */
const DESK_MOUNT = { y: 0.63, z: -1.36, tilt: -1.05 };

/** Build the hull. Nothing executes at import time; the caller adds `root` to a
 *  scene. Returns the handles fixtures.js, the panel pipeline and the sim's
 *  damage view all bind to. */
export function createRoom(A) {
  const root = A.group();                 // everything below hangs off this
  const hull = A.group(root);

  /* ── the eight facets ─────────────────────────────────────────────────────
     Each gets surfUnique(), not surf(). The cached material is the right default
     everywhere else in the build, and exactly wrong here: eight facets sharing
     one MeshLambertMaterial means recolouring a breach tints the whole room. */
  const facetList = FACET_IDS.map((id, i) => {
    const [a, b] = edgeOf(i);
    const baseKey = baseToneOf(i);
    const mat = A.surfUnique(baseKey);
    const mesh = A.quadMesh([a[0], a[1], -L], [b[0], b[1], -L],
                            [b[0], b[1], L], [a[0], a[1], L], mat);
    hull.add(mesh);
    return { id, i, name: FACET_NAMES[i], mesh, mat, baseKey, state: 'sound' };
  });
  const facets = Object.fromEntries(facetList.map((f) => [f.id, f]));

  /* the bulkheads. The forward one takes the barrel load, which is why it is the
     darker tone in both prototypes — it is thicker plate, not a different room. */
  hull.add(A.polyMesh(SECT, -L, A.surf('hull2')));
  hull.add(A.polyMesh(SECT, L, A.surf('hull2')));

  /* the seams, kept as hairlines so the 8 segments are countable */
  {
    const pts = [];
    for (const [x, y] of SECT) pts.push([x, y, -L], [x, y, L]);
    for (const z of [-L, L]) {
      for (let i = 0; i < 8; i++) {
        const [a, b] = edgeOf(i);
        pts.push([a[0], a[1], z], [b[0], b[1], z]);
      }
    }
    hull.add(A.segments(pts, A.lineMat('line2', 0.55)));
  }

  /* ── the metre grid, off by default ───────────────────────────────────────*/
  const grid = A.group(root);
  grid.visible = false;
  {
    const pts = [];
    const nx = Math.floor(W / GRID_STEP);
    const nz = Math.floor(L / GRID_STEP);
    for (let k = -nx; k <= nx; k++) {
      pts.push([k * GRID_STEP, GRID_Y, -L], [k * GRID_STEP, GRID_Y, L]);
    }
    for (let k = -nz; k <= nz; k++) {
      pts.push([-W, GRID_Y, k * GRID_STEP], [W, GRID_Y, k * GRID_STEP]);
    }
    grid.add(A.segments(pts, A.lineMat('ink3', 0.35)));
  }

  /* ── THE TWO LIGHT SOURCES ────────────────────────────────────────────────
     EXACTLY TWO, plus a low ambient — see the note on LIGHTS in core/units.js.
     This is a hard rule of the room's look: everything reads as relief and
     outline. Panels and the PD repeater collars are self-lit by using an unlit
     material (adapter.unlit), which is not a third source. DO NOT ADD A LIGHT.

     cabinLamp's intensity is NOT its LIGHTS value at runtime — the coziness
     dial drives it; fixtures.setDimmer() owns that curve. The value in units.js
     is the nominal full-bright figure. */
  const cabinLamp = A.pointLight(LIGHTS.cabinLamp);
  const backlight = A.pointLight(LIGHTS.backlight);
  const ambient = A.ambientLight(LIGHTS.ambient);
  root.add(cabinLamp); root.add(backlight); root.add(ambient);

  /* ── mounts ───────────────────────────────────────────────────────────────
     A group per surface. Fixtures and panels are authored in local (u, v) on
     that surface with +z pointing INTO the room, so a wall's furniture and the
     readout drawn behind it share one frame instead of being mirrored against
     each other by hand. */
  const mount = (x, y, z, rotY, rotX = 0) => {
    const g = A.group(root);
    g.position.set(x, y, z);
    g.rotation.set(rotX, rotY, 0, 'XYZ');
    return g;
  };
  const CANT = CAMERA.cant;              // ~15° inward cant on the console wings
  const mounts = {
    FWD:  mount(0, 0, -L, 0),
    FA:   mount(0, 0, -L, CANT),         // port wing — cluster A
    FC:   mount(0, 0, -L, -CANT),        // stbd wing — cluster C
    DESK: mount(0, DESK_MOUNT.y, DESK_MOUNT.z, 0, DESK_MOUNT.tilt),
    AFT:  mount(0, 0, L, Math.PI),
    PORT: mount(-W, 0, 0, Math.PI / 2),
    STBD: mount(W, 0, 0, -Math.PI / 2),
    OVHD: mount(0, H, 0, 0, Math.PI / 2),
  };

  /* ── chordPlate ───────────────────────────────────────────────────────────
     A thin plate lying along the chord between two section vertices, at z. The
     room's ring frames, kick strips, coamings and the old hull patch are all
     this shape, and all of them are fixtures — hence the export.
     `ai`/`bi` index units.js SECT (see the off-by-one note at the top). */
  const chordPlate = (ai, bi, z, wide, deep, key = 'hull2', parent) => {
    const a = SECT[ai], b = SECT[bi];
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = A.box(len, wide, deep, mx, my, z, key, parent);
    m.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return m;
  };
  /** The pair of SECT indices spanned by a facet id — so a fixture attached to a
   *  named facet does not hand-copy indices that the off-by-one above eats. */
  const facetEdgeIndices = (id) => {
    const i = FACET_IDS.indexOf(id);
    return [i, (i + 1) % 8];
  };

  /** The facet as a LOCAL FRAME rather than as a mesh: where its chord sits in
   *  the section, which way it runs, and which way is into the room. Everything
   *  attached to a named facet derives from this instead of restating a
   *  coordinate — including the damage scars below, which is the whole reason it
   *  exists. `inward` is the LEFT normal of `dir`, which is the room side
   *  precisely because SECT is wound counter-clockwise. */
  const facetFrame = (id) => {
    const i = FACET_IDS.indexOf(id);
    if (i < 0) return null;
    const [a, b] = edgeOf(i);
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    return {
      id, i, len,
      mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      dir: [ux, uy],
      inward: [-uy, ux],
      angle: Math.atan2(dy, dx),
    };
  };

  /* ── damage appearance ────────────────────────────────────────────────────
     HULL INTEGRITY DELIBERATELY DOES NOT RECOLOUR THE WALL FOR "HOLED BUT
     SEALED". Two reasons, and the first is a design one: the Integrity Board's
     tiles, the notched silhouette and the fault strip's words are the three
     channels the design nominates, and a whole wall turning amber lets colour
     carry the message on its own — while also putting a decorative-looking wash
     on a surface where warm alarm colour is reserved for faults. A patch is a
     local repair and wants a decal, not a repaint.

     The second is mechanical, and it is the one that will bite a re-tune:
     Color.lerp RUNS IN LINEAR WORKING SPACE, so 0.30 toward #ff9a4d landed at
     #9f6f4e — roughly twice the shift it reads as. Any tint here has to be
     picked by eye against the render, not by ratio.

     So: 'sound' and 'holed' both paint the base tone; only 'breach' tints, and
     it tints on the fault flash so the wall pulses with the strip rather than
     sitting amber. Repaint always starts from the base colour — accumulating a
     lerp per frame walks the hull to solid warn in about four seconds, which is
     what "restore rather than accumulate" is guarding against. */
  /* ── DAMAGE PLATES — the thing you can actually see ───────────────────────
     The tint above is a whole-facet wash and the design deliberately keeps it
     nearly silent, which left "which facet is holed" with no geometric answer
     at all. A lost plate is a HOLE IN THE HULL; it should look like one.

     ONE SCAR PER LOST PLATE, and that is the answer to "more plates, a worse
     plate, or a breach state?". `facets[].lost` is literally a plate count and
     `patch()` decrements it one at a time, so a scar per plate makes the
     geometry and the counter the same fact: the player can count what the
     Integrity Board counts, and a completed patch visibly removes exactly one.
     A single escalating "worse" scar would break that correspondence, and a
     breach state is already spoken for — breach means a SECOND hit on an open
     facet, which is a different sentence from "three plates are off this one".

     THE CAP IS DERIVED, NOT PICKED. SCAR_MAX = max(PLATES_PER_HIT) = 3, the
     largest number of plates a single strike can take. So one big rock carries
     a facet from clean to fully torn and the cap is never reached by quiet
     accumulation — if you see three, something big hit you there.

     BUILT ONCE, HIDDEN, THEN REVEALED. 8 facets x 3 scars, all constructed here
     and `visible = false`. Nothing is allocated at strike time and nothing
     redraws per frame: HANDOFF §6's halved frame rate came from a world-space
     surface re-uploading itself every frame, and spawning geometry inside an
     event handler is the same mistake with a different tail. setFacetScars()
     only ever flips `visible`.

     Each scar is three pieces, which is the whole vocabulary this room has:
       · the HOLE — an unlit `void` quad, so it stays black no matter what the
         cabin lamp is doing. A lit dark material still catches the lamp and
         reads as paint; an unlit one reads as absence.
       · the PEEL — a `hull2` flap hinged on the scar's aft edge and lifted into
         the room. This is the relief; from the seated eye across a 3.1 m cabin
         it is the silhouette that says "torn", at any lamp level.
       · the RIM — a hairline rectangle in `warn`. Red is reserved for faults
         (core/units.js) and damage is a fault, so it is spent here — but as an
         OUTLINE, not a wash, which is the same restraint the tint block above
         argues for. A 1 px line is legible across the cabin and costs nothing.
     ─────────────────────────────────────────────────────────────────────── */
  const SCAR_MAX = Math.max(...PLATES_PER_HIT);      // 3

  const SCAR = {
    w: 0.200,      // along the chord
    d: 0.230,      // along room z
    sink: 0.004,   // how far the whole group stands off the facet plane
    tilt: -0.62,   // peel flap, radians about the chord — single axis (P.2)
    sep: 0.26,     // minimum centre-to-centre between two scars on one facet
  };

  /* ── WHERE THE SCARS GO IS MEASURED, NOT ASSERTED ─────────────────────────
     A fixed slot table was written here first and it was wrong in a way that
     would have shipped: the port and starboard WALLS carry a 1.90 x 1.10
     instrument panel each (core/units.js PANELS.PORT / PANELS.STBD), which
     covers the whole wall chord from z -1.00 to +0.90. Every scar on H3 and H7
     sat behind one. Two of the seven facets a rock can actually reach — 2/7 of
     all strikes — had damage geometry that was never once visible, which is the
     "green test hiding a dead feature" failure with a mesh instead of a test.
     A line-of-sight sweep from the seated eye is what found it; reading the
     panel table would not have, because the panels are authored in mount-local
     metres and the collision is only visible in world z.

     So the table below is CANDIDATES, and placeScars() picks from it by asking
     whether each one can actually be seen. The z values are the centres of the
     bays BETWEEN the ring frames (core/units.js RIB_Z and L), so a scar never
     opens inside a rib, and they are ordered nearest-first from the seated eye.
     `u` is a fraction of the free travel left along the chord once the scar's
     own width is taken out, so one list lands correctly on a 1.56 m deck and a
     0.59 m chamfer without a per-facet number.

     THE SWEEP IS THE TOOL, NOT THE ANSWER. Re-run it after moving furniture:
     `room.placeScars(A.createVisibility(scene, EYE, room.scarRoot))` is already
     the call boot.js makes, so the placement re-derives itself every load. */
  const SCAR_Z = (() => {
    const edges = [-L, ...RIB_Z, L];
    const mids = [];
    for (let i = 0; i < edges.length - 1; i++) mids.push((edges[i] + edges[i + 1]) / 2);
    return mids.sort((a, b) => Math.abs(a - EYE.z) - Math.abs(b - EYE.z));
  })();
  const SCAR_U = [0.40, 0.00, -0.40, 0.62, -0.62];

  /** Where a candidate slot puts the scar: `s` metres along the chord from its
   *  midpoint, the group origin, and the probe points the visibility test uses
   *  (four corners of the hole plus its centre, on the room side of the skin). */
  function scarSlot(frame, u, z) {
    const free = Math.max(0, frame.len / 2 - SCAR.w / 2);
    const s = u * free;
    const at = (du, dz, off) => [
      frame.mid[0] + frame.dir[0] * (s + du) + frame.inward[0] * off,
      frame.mid[1] + frame.dir[1] * (s + du) + frame.inward[1] * off,
      z + dz,
    ];
    /* Probes stand 4 mm further into the room than the group does, at the hole's
       own plane — a probe ON the skin is ambiguous against the skin itself. */
    const p = SCAR.sink + 0.004;
    const hw = SCAR.w / 2 - 0.01, hd = SCAR.d / 2 - 0.01;
    return {
      s, z,
      pos: at(0, 0, SCAR.sink),
      probes: [at(0, 0, p), at(-hw, -hd, p), at(hw, -hd, p), at(hw, hd, p), at(-hw, hd, p)],
    };
  }

  /** One scar, hidden, in the facet's own frame. Local axes after the group's
   *  single z-rotation: +x along the chord, +y INTO the room, +z along room z.
   *  Position is provisional — placeScars() moves it. */
  function buildScar(frame) {
    const g = A.group(scarRoot);
    g.rotation.set(0, 0, frame.angle, 'XYZ');
    g.visible = false;

    A.setMaterial(A.box(SCAR.w, 0.006, SCAR.d, 0, 0.001, 0, 'void', g), A.unlit('void'));

    /* The flap is a nested single-axis part rather than a two-axis rotation on
       the group — PORTING.md P.2's own advice, and it means neither node's
       triple has more than one non-zero component. */
    const hinge = A.group(g);
    hinge.position.set(0, 0, SCAR.d / 2 + 0.004);
    hinge.rotation.set(SCAR.tilt, 0, 0, 'XYZ');
    A.edged(A.box(SCAR.w, 0.010, SCAR.d * 0.9, 0, 0.006, SCAR.d * 0.45, 'hull2', hinge));

    const hw = SCAR.w / 2 + 0.010, hd = SCAR.d / 2 + 0.010, ry = 0.005;
    const c = [[-hw, ry, -hd], [hw, ry, -hd], [hw, ry, hd], [-hw, ry, hd]];
    g.add(A.segments([c[0], c[1], c[1], c[2], c[2], c[3], c[3], c[0]],
                     A.lineMat('warn', 0.95)));
    return g;
  }

  /* One subtree for every scar in the room. It exists so the visibility sweep
     can be told to ignore the geometry it is placing — without that, a scar
     already sitting at a candidate position blocks the probe for that position
     and the sweep reports the room as solid. */
  const scarRoot = A.group(hull);

  for (const f of facetList) {
    f.frame = facetFrame(f.id);
    f.scars = Array.from({ length: SCAR_MAX }, () => buildScar(f.frame));
    f.lost = 0;
  }

  /** Move every scar to a slot that can be SEEN, and report what was possible.
   *
   *  `unobstructed(points)` comes from the caller — render/room.js is built
   *  before the fixtures, the panels and the mechanisms that do the occluding,
   *  so it cannot answer this question itself and must be asked again once the
   *  scene is whole. app/boot.js injects render/adapter.js's createVisibility.
   *
   *  SETUP ONLY. This is a few hundred raycasts against the whole scene, run
   *  once. It must never be called from a frame.
   *
   *  Two passes over the same candidate list: the first takes only slots that
   *  are visible, the second fills any shortfall with whatever is left, so a
   *  facet with nowhere clear still shows its damage somewhere rather than
   *  showing none. Called with no argument it just applies the first candidates,
   *  which is what the offline case wants. */
  function placeScars(unobstructed) {
    const report = {};
    for (const f of facetList) {
      const chosen = [];
      const far = (c) => chosen.every((k) => Math.hypot(k.s - c.s, k.z - c.z) >= SCAR.sep);
      outer:
      for (const requireClear of [true, false]) {
        for (const u of SCAR_U) {
          for (const z of SCAR_Z) {
            if (chosen.length >= f.scars.length) break outer;
            const c = scarSlot(f.frame, u, z);
            if (!far(c)) continue;
            if (requireClear && unobstructed && !unobstructed(c.probes)) continue;
            chosen.push({ ...c, clear: requireClear });
          }
        }
      }
      f.scars.forEach((g, k) => {
        const c = chosen[k] || chosen[chosen.length - 1];
        if (c) g.position.set(c.pos[0], c.pos[1], c.z);
      });
      report[f.id] = chosen.filter((c) => c.clear).length;
    }
    return report;
  }

  const DAMAGE_STATES = ['sound', 'holed', 'breach'];
  const normaliseState = (s) => (s === 'breached' ? 'breach' : s);

  function paintFacet(f, flashOn) {
    f.mat.color.set(A.colour(f.baseKey));
    if (f.state === 'breach') {
      f.mat.color.lerp(A.colour('warn'), flashOn ? 0.34 : 0.16);
    }
  }

  /** Repaint all eight from their stored state. `flashOn` is the fault strip's
   *  own square wave, passed in rather than clocked here — render/ does not own
   *  time (C.4). */
  function paintFacets(flashOn = false) {
    for (const f of facetList) paintFacet(f, flashOn);
  }

  /** Set one facet's damage appearance. `state` is 'sound' | 'holed' | 'breach'
   *  ('breached' accepted as an alias — the soundstage wrote both spellings and
   *  its breach tint was consequently dead code for the whole of its life). */
  function setFacetDamage(id, state, flashOn = false) {
    const f = facets[id];
    if (!f) return null;
    const s = normaliseState(state);
    if (!DAMAGE_STATES.includes(s)) return f;
    f.state = s;
    paintFacet(f, flashOn);
    return f;
  }

  /** How many plates are off this facet, as geometry. `lost` is the sim's own
   *  per-facet counter (core/sim/hull.js), passed straight through — this is a
   *  SET, not an increment, so it converges on the truth even if an event is
   *  dropped at the bus ceiling or a batch arrives out of order.
   *
   *  Nothing is built or destroyed here. Past SCAR_MAX the facet is simply
   *  saturated; the raw count is still stored, because `lost` is what the bill
   *  is computed from and a view that quietly clamped it would disagree with
   *  the panel. */
  function setFacetScars(id, lost) {
    const f = facets[id];
    if (!f) return null;
    f.lost = Math.max(0, lost | 0);
    const n = Math.min(SCAR_MAX, f.lost);
    for (let k = 0; k < f.scars.length; k++) f.scars[k].visible = k < n;
    return f;
  }

  /** Bulk apply from a sim-side map { H1:'sound', H4:'breach', … }. Facets the
   *  map omits are reset to 'sound', so the view cannot hold damage the sim has
   *  repaired away. */
  function setHullDamage(map, flashOn = false) {
    for (const f of facetList) f.state = normaliseState(map?.[f.id]) || 'sound';
    paintFacets(flashOn);
  }

  /** The same, for the plate counts: { H4: 2, H5: 1 }. Facets the map omits go
   *  back to intact — a restart must not leave last run's holes in the hull. */
  function setHullScars(map) {
    for (const f of facetList) setFacetScars(f.id, (map && map[f.id]) || 0);
  }

  paintFacets(false);
  placeScars();          // provisional; boot.js re-runs it with the real sweep

  return {
    root, hull, grid, facets, facetList, scarRoot,
    lights: { cabinLamp, backlight, ambient },
    mounts,
    eye: { x: EYE.x, y: EYE.y, z: EYE.z },
    chordPlate, facetEdgeIndices, facetFrame,
    setFacetDamage, setHullDamage, paintFacets,
    setFacetScars, setHullScars, placeScars,
    setGridVisible: (v) => { grid.visible = !!v; },
  };
}

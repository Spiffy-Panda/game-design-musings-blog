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
  W, H, L, SECT, FACET_IDS, FACET_NAMES, EYE, LIGHTS, CAMERA,
} from '../core/units.js';

/* ── facet index ↔ section edge ───────────────────────────────────────────────
 * units.js SECT[0] is the DECK'S STARBOARD CORNER and the loop runs
 * counter-clockwise, so facet i spans SECT[i-1] → SECT[i]:
 *
 *     H1 deck              SECT[7] → SECT[0]
 *     H2 stbd chamfer low  SECT[0] → SECT[1]
 *     …
 *     H8 port chamfer low  SECT[6] → SECT[7]
 *
 * BOTH SOURCE PROTOTYPES USED A SECT ROTATED ONE STEP FROM THIS ONE (theirs
 * started at the deck's PORT corner, so their facet i was SECT[i] → SECT[i+1]).
 * Same eight edges, same geometry, indices off by one. Any index copied out of
 * tincan-pd.html or soundstage.html must be decremented mod 8 — the hull patch
 * in fixtures.js is the one live case. */
const edgeOf = (i) => [SECT[(i + 7) % 8], SECT[i]];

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
    return [(i + 7) % 8, i];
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

  /** Bulk apply from a sim-side map { H1:'sound', H4:'breach', … }. Facets the
   *  map omits are reset to 'sound', so the view cannot hold damage the sim has
   *  repaired away. */
  function setHullDamage(map, flashOn = false) {
    for (const f of facetList) f.state = normaliseState(map?.[f.id]) || 'sound';
    paintFacets(flashOn);
  }

  paintFacets(false);

  return {
    root, hull, grid, facets, facetList,
    lights: { cabinLamp, backlight, ambient },
    mounts,
    eye: { x: EYE.x, y: EYE.y, z: EYE.z },
    chordPlate, facetEdgeIndices,
    setFacetDamage, setHullDamage, paintFacets,
    setGridVisible: (v) => { grid.visible = !!v; },
  };
}

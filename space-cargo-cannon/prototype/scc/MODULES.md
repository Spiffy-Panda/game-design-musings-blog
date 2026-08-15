# MODULES.md — the file index

One row per module: what it is, what it exports, what it depends on. Read
`ARCHITECTURE.md` first for the layer law; this is the map, not the rules.

Kept accurate by hand. If you add a module, add a row — an index that is
sometimes wrong is worse than no index, because it gets trusted.

**Two checks stand behind this file.** Run both before believing a change:

```bash
node space-cargo-cannon/prototype/scc/check-layers.mjs
node space-cargo-cannon/prototype/scc/check-contracts.mjs
```

---

## core/ — no imports outside core/, no engine, no DOM, no ambient randomness

| Module | Exports | Depends on | Role |
|---|---|---|---|
| `core/math.js` | `clamp` `clamp01` `lerp` `unlerp` `remap` `smooth` `smoother` `ramp` `dAng` `angFromUp` `decay` `TAU` `DEG` | — | Scalar helpers. `decay()` replaces the old per-frame `*= 0.94` drag, which was frame-rate dependent. |
| `core/rng.js` | `createRng` `seedFromTime` | — | Seeded PRNG (sfc32 via splitmix32), **two streams**: `sim` decides outcomes, `look` decides appearance. Splitting them is what lets a visual change be safe. |
| `core/units.js` | `W` `H` `L` `CHAM` `EYE` `SECT` `FACET_IDS` `ROOM` `LIGHTS` `CAMERA` `MOUNTS` `PANELS` `BEZELS` `DEPTH` `RIB_W` `RIB_D` `SHOULDER_SEATED` … | — | The room as plain numbers. **Single source for every dimension.** `SECT`'s vertex order decides facet identity — see the warning in-file. |
| `core/tuning.js` | `VW` `VH` `HW` `REACH` `CYCLE` `KIND` `SPAWN` `POD_HALF` `PLATES_PER_HIT` `OUT` `JOLT` `CLIP` `EXCHANGE_S` `TRICKLE_S` `PLATE_PRICE` `FIXED_DT` … | `math` | Every balance number. Derived values are computed, not restated, so tuning a parent drags its children. |
| `core/lane.js` | `PHASES` `TRANSIT_S` `T_START` `progress` `phaseAt` `phaseFraction` `intensity` `handsPinned` | `math` | The transit timeline. Reconciles the soundstage's four phases with the game's intensity ramp into one clock. `phaseAt` returns an **index**. |
| `core/events.js` | `createBus` `EVENTS` | — | The event bus and the catalogue. The catalogue table in its header is the audio layer's requirements document. |
| `core/sim/state.js` | `createState` | `units` `tuning` `lane` `rng` | State factory. **Data only** — no rules, so a state can be built and inspected without running anything. |
| `core/sim/field.js` | rock spawn/integrate/despawn, `SHOT_LIFE` `FLOAT_LIFE` `FLOAT_RISE` | `tuning` `math` `events` | Rocks: spawning, motion, the three non-kill exits, pod collision. |
| `core/sim/guns.js` | `SIDE` `pdLimits` `spreadOf` `setSpread` `priOf` `setPri` `aimPD` `tickCooldowns` `resolveShots` | `tuning` `math` `events` `field` `economy` `servicing` | Arcs, the mirrored knob mapping, targeting, firing, deflection. ~~**Owns the firing order** — tube, then internal magazine, then `gun.dry`.~~ **No longer owns it:** it asks `servicing.sourceFor(S, k)`, which resolves the per-gun feed policy. |
| `core/sim/hull.js` | facet damage, strike location, patching | `units` `tuning` `events` | Eight addressable facets. Restores the damage *location* the game had dropped, which is what sources `hull.breach`. |
| `core/sim/servicing.js` | `handsFree` `canExchange` `startClip` `startPatch` `tickAction` `setTrickle` `tickTrickle` `tubeFeeds` `trickleStalled` `trunkLoose` `trickleFill` `trickleSustainS` `trickleFillS` `clipsLeft` `rackRounds` `spentClips` `anyClipEmpty` `emptyClips` `emptyStations` `FEED_OFF` `FEED_LOW` `FEED_HIGH` `FEED_MODES` `FEED_SOURCES` `feedModeOf` `setFeedMode` `cycleFeedMode` `feedAvailable` `sourceFor` | `tuning` `events` `hull` | Both reload routes, **the shared clip rack** they draw from, and **the two ammunition pools they fill**: the standing exchange swaps the gun's internal magazine (`S.pds[k].mag`, drain-only) against a rack clip, and the seated route is **one trunk feeding a fork feeding one leg per gun** (`S.trickle.legs[k].resident`). Also **owns the per-gun feed policy** — off/low/high per source, `sourceFor()` resolving it, tie-break TUBE-before-MAG. The per-leg readouts take a gun index now. |
| `core/sim/economy.js` | `award` `bill` `net` | `tuning` | Credits and the berth bill. |
| `core/sim/step.js` | `step(S, dt, bus)` | all of `core/sim/` | **Contract `C.1`.** The single entry point; the stage ordering is commented in-file. |
| `core/mech/*.js` | `DIMS` `CHANNELS` `PARTS` `pose(phase, opts)` | `units` `math` | **Contract `C.3`, core half.** Dimensions and kinematics, no geometry. `pose()` must be pure in `phase` **and in `opts`**, and write every part every call. `trickle.js` reads `opts.trickle = {capacity, legs:[{pd,resident}]}` — a round count cannot ride on a `0..1` phase — and draws **one trunk, a fork and a leg per gun** (`TRUNK_RUN`, `LEGS`, `RUNS`), each leg's column front-anchored at its collar and the trunk carrying the back-pressure. Round part ids are scoped by run: `round.trunk.<i>`, `round.leg<k>.<i>`. `carousel.js` reads `opts.rack = {emptyStations:[n]}` and pops a tab on each — it requires `opts.empties: 'A'`. |
| `core/mech/clip.js` | the clip, once | `units` | The three source mechanisms each modelled this same object in a different frame. One model now. |

## render/ — three.js only

| Module | Exports | Role |
|---|---|---|
| `render/adapter.js` | `THREE` (escape hatch) + ~40 named helpers: scene/camera/renderer, material factories, mesh primitives, `applyPose`, `createPicker`, `createVisibility` | **The seam.** The only file importing three.js. A port replaces this file and rebinds the rest. Reaching for the raw `THREE` export is a signal a named helper is missing. `createVisibility` is a **setup-time** line-of-sight test — never call it from a frame. |
| `render/room.js` | `createRoom(A)` → `{root, hull, grid, facets, facetList, scarRoot, mounts, facetFrame, chordPlate, setFacetDamage, setFacetScars, placeScars, …}` | The octagonal hull, seams, grid, the two lights, the eight mounts, and **three damage scars per facet** (pre-built, hidden, one revealed per lost plate). Facet handles are addressable so damage can be shown where it happened. `facet i spans SECT[i] → SECT[i+1]` — this was off by one until 2026-08-15; see the corrected block at the top of the file. `placeScars(unobstructed)` is re-run by `app/boot.js` once the scene is whole, because the room cannot see its own furniture. |
| `render/fixtures.js` | `createFixtures(A, room)` → `{structure, fixtures, handles, setDimmer, setPdLamp, setMugG}` | Chair, desk, rack, plant, restraints, deck kit, PD lamp bar. |
| `render/panels/host.js` | `createPanelHost` `PANELS` `PANEL_THEME` `cap` `signedDeg` `hoverIs` `draggingIs` `BV_HZ` | Canvas → texture, and the **two-tier dirty scheduler**. Texture upload bandwidth is the performance regime here, not triangles — the measurements are in-file. |
| `render/panels/draw-*.js` | one draw function each; `draw-c` also exports `BLOCK_Y` `KNOB` `ARC_FIELD` `ARC_W` `ARC_H` `shipPt` `FEED_ROW` `FEED_CELLS` `CYCLE_PIPS` `KNOB_SWEEP` and re-exports `SIDE` `spreadOf` `priOf`, `draw-a` exports `PATCH_BTN` | The nine instrument faces. The exported geometry is what `input/regions.js` derives its hit regions from, so a control and its hitbox cannot drift apart. ~~`EXCH`~~ went with the exchange latch (_R.1). `KNOB` is the PRIORITY knobs only now; the arc control is `ARC_FIELD`, a **window onto ship space** whose console↔ship correspondence is defined in-file (_R.3). `shipPt` is that mapping, exported so it can be read rather than re-derived. |
| `render/gui-wireframe.js` | `createPanel` `FALLBACK_THEME` | The Canvas2D drawing kit. Renderer-agnostic — **keep three.js out of it**. Its wobble is hashed from coordinates, not random, so redraws are stable. |
| `render/mech/*.js` | `build(A, opts)` → `{root, parts, applyPose}` | **Contract `C.3`, render half.** Geometry construction and part binding. |

## audio/ — Web Audio only

| Module | Exports | Role |
|---|---|---|
| `audio/voices.js` | `createVoices` `noiseBuffers` `makeNodeKit` `RNG` | The synthesis primitives. Knows nothing about the game — a voice takes a time and parameters. |
| `audio/stage.js` | `createStage` `startStage` `getStage` | Master chain, generated convolver IR, the can-body resonator bus, **seventeen** panner spots (nine fixed furniture positions + one per hull facet, computed from `SECT`), listener. **No context exists until `start()`** — browsers block one created at load. |
| `audio/bed.js` | `createBed` `PUMP_LEAD` | The eight ambient layers, each indexed by lane phase. |
| `audio/cues.js` | `createAudio` `CUES` `SILENT_EVENTS` `selfTest` | **The only file that knows both the event catalogue and the voices.** Maps one to the other. Schedules against each event's own `t` with a 50 ms lead. |

## input/

| Module | Exports | Role |
|---|---|---|
| `input/regions.js` | `createRegions` `ARC_PX` `PRI_PX` `DETENTS` | Hit regions in panel metres, **derived** from the draw files' exported geometry. A disabled control is *absent*, not disabled, so the pointer falls through to camera look. Now builds PRI knobs, the two ARC fields and **twelve feed-switch cells** (_R.2), and no exchange latch — so it is no longer the caller of `startClip`, and **nothing else is**; see the note at the bottom of the file. The arc still drags in pixels but its SIGN is reversed: down opens the arc outward, because the wedge descends the depicted field as it opens. |
| `input/pointer.js` | `createPointer` | Pointer state machine: pick, gesture capture, hover, camera-look fallthrough. Takes its three.js capability by **injection** — it may not import `render/`. |

## app/

| Module | Exports | Role |
|---|---|---|
| `app/boot.js` | `boot({stage})` | **Contract `C.4`.** The only file that sees every layer. Construction and the fixed-step loop; no game rules belong here. |
| `app/mech-driver.js` | `phasesFor(id, def, S, t)` `DRIVEN` | Sim state → mechanism phases. The whole bench-to-game conversion: a breech opens because a clip is being exchanged, not because a clock advanced. |
| `app.html` | — | The entry point. Thin on purpose. **ES modules need http** — serve it, do not open from `file://`. |

## Tooling

| Module | Role |
|---|---|
| `check-layers.mjs` | Enforces `L.1`–`L.6`. Strips comments and strings first, so a hit is a real hit. |
| `check-contracts.mjs` | Every named import resolves to a real export; every `S.<field>` in `render/`/`input/` exists on a real state. Catches the two failure modes `node --check` cannot see. |

---

## Running it

```bash
python utils/python/serve_prototype.py
```

Then open `/scc/app.html`. The `scc-prototype` launch config does the same thing
with an auto-assigned port.

# ARCHITECTURE.md — SCC unified prototype

Agent-navigation document. Read this before editing anything under `scc/`.
It defines the layer law, the dependency direction, and the four contracts that
let independent agents work on different files without colliding.

This file describes **code structure**. It does not describe game design; for
design intent see the frozen prototypes in `../` and the musing itself.

---

## 1. What this is

One integrated build merging three previously separate prototypes:

| Source (frozen, still on disk) | What it contributed |
|---|---|
| `../tincan-pd.html` | the room, the nine panels, the point-defence simulation |
| `../servicing-viewer.html` + `../servicing/` | four servicing mechanisms as geometry |
| `../soundstage/soundstage.html` | the spatial Web Audio stage |

The originals are **reference, not dependencies**. Nothing under `scc/` imports
from them. They are kept so behaviour can be compared by eye if a question comes
up; they are not maintained in step and no parity is claimed.

Entry point: `app.html`.

---

## 2. The layer law

Four layers. **Dependencies point one way only — inward to `core/`.**

```
                    ┌──────────────┐
                    │   app/       │  wiring + the frame loop
                    └──────┬───────┘
           ┌───────────┬───┴────┬────────────┐
           ▼           ▼        ▼            ▼
      ┌────────┐  ┌────────┐ ┌──────┐  ┌──────────┐
      │render/ │  │ audio/ │ │input/│  │          │
      │ THREE  │  │WebAudio│ │ DOM  │  │          │
      └────┬───┘  └────┬───┘ └───┬──┘  │          │
           └───────────┴─────────┴─────►  core/   │
                                        │ nothing │
                                        └──────────┘
```

### The rules

| # | Rule |
|---|---|
| `L.1` | `core/` imports **nothing** outside `core/`. |
| `L.2` | `core/` contains no `THREE`, no `document`, no `window`, no `AudioContext`, no canvas. |
| `L.3` | `core/` contains no `Math.random`, no `Date.now`, no `performance.now`. Randomness comes from `core/rng.js`; time is the `dt` argument. |
| `L.4` | three.js is imported **only** by `render/adapter.js`. Every other file in `render/` gets three.js capability through it. |
| `L.5` | `AudioContext` and Web Audio node construction appear **only** in `audio/`. Only `audio/cues.js` may import `core/events.js`. |
| `L.6` | `render/`, `audio/` and `input/` never import each other. They communicate through `core/events.js` and through dependencies injected by `app/boot.js`. |

### How to check them

```bash
node space-cargo-cannon/prototype/scc/check-layers.mjs
```

**Do not check these with bare greps.** They were originally written here as
grep one-liners and every one of them was wrong:

- each rule's own grep matched the sentence *describing* it, so all six "failed"
  on their own documentation;
- `L.5`'s grep fails on a clean tree regardless, because the vendored three.js
  bundle itself contains `AudioContext`;
- `L.4`'s and `L.6`'s greps miss multi-line `import { … } from` statements
  entirely, which is most of the imports in this build.

`check-layers.mjs` strips comments and string literals before matching, skips
`vendor/`, and resolves import specifiers rather than pattern-matching them. A
check that reports false positives gets run once, disbelieved, and never run
again — which is worse than no check, because the rules then look enforced.

### And check the contracts too

```bash
node space-cargo-cannon/prototype/scc/check-contracts.mjs
```

The layer check proves the layers do not reach across each other illegally. It
says nothing about whether the names they legitimately exchange are real. Two
failures of that kind got through in one afternoon: an import of a constant that
had been renamed (a load-time failure `node --check` does not catch, because the
syntax is fine and only the resolution is wrong), and a panel reading `S.money`
where the state calls it `S.credits` (**no error at all** — it drew `$undefined`
and looked like a formatting bug).

`check-contracts.mjs` verifies every named import resolves to a real named
export, and that every `S.<field>` read in `render/` and `input/` exists on a
freshly built state. Run both before believing a change is finished.

> **⚠ Know what it does NOT cover, because it has been oversold twice.** The
> state scan is `/\bS\.([A-Za-z_$][\w$]*)/` — it matches the **top-level key
> only**. `S.pds[i].spares` is seen as `S.pds`, which is a real field, so the
> check passes. **It cannot police a nested rename or removal**, which is most
> renames. It is also scoped to `render/` and `input/`, so `core/`, `app/`,
> `audio/` and `scrap_scripts/` are outside it entirely.
>
> This is not theoretical: `pd.rounds` → `pd.mag` passed both checkers with a
> stale `S.pds[1].rounds` read still live in a test harness, where it evaluated
> `undefined <= 0` — false, forever — and silently disabled that harness's whole
> clip-exchange branch. No throw, no log. **For a nested change, grep the field
> name across the tree and read the hits. Both checkers passing means the
> imports resolve, not that the field reads do.**

**`L.1`–`L.3` are the portability contract.** They are what makes `core/`
transliterable to GDScript or C# rather than rewritable. If a change would break
one of them, the change belongs in a different layer.

---

## 3. The four contracts

Anything an agent needs to bind to lives here. Do not invent a fifth.

### `C.1` — The simulation step

`core/sim/step.js` exports exactly one function:

```js
step(S, dt, bus)   // S: state object from core/sim/state.js
                   // dt: seconds, ALWAYS the fixed step (see C.4)
                   // bus: from core/events.js — the sim emits, never subscribes
```

`step` mutates `S` in place and returns nothing. It is the only function the
app calls to advance the world. It must be:

- **pure in `(S, dt)`** — same state and same step produce the same next state
  and the same event sequence. All randomness draws from `S.rng`.
- **free of view concerns** — it never touches a mesh, a canvas, or a sound.

### `C.2` — The event bus

`core/events.js` exports `createBus()` and the `EVENTS` catalogue. The sim
emits; `render/`, `audio/` and `input/` subscribe. Payloads are plain objects of
numbers and strings — no object references that could pin a mesh.

The bus is **drained once per rendered frame**, after all sim steps for that
frame have run. Events therefore arrive in batches and carry their own
timestamps rather than being assumed to be "now".

### `C.3` — Mechanism pose

Each mechanism is split in two:

| file | contains | layer rules |
|---|---|---|
| `core/mech/<name>.js` | dimensions, and `pose(phase, opts)` | `L.1`–`L.3` apply |
| `render/mech/<name>.js` | geometry construction, and part-id → node binding | may use the adapter |

`core/mech/<name>.js` exports:

```js
export const DIMS = { /* plain numbers, one flat object */ };
export const CHANNELS = [ { name:'open', dur:1.2, loop:false }, ... ];
export const PARTS = [ 'lever', 'cover', ... ];   // stable string ids
export function pose(phase, opts) { ... }         // -> { partId: Transform }
```

where `phase` is `{ channelName: number }` with each value in `0..1`, `opts` is
the pass-through for everything that is **not** a phase, and a `Transform` is:

| `opts` key | value | who reads it |
|---|---|---|
| `gravity` | `'thrust' \| 'micro-g'` | breech, carousel, welder |
| `trickle` | `{ capacity, legs:[{pd,resident}] }` | trickle |
| `empties` | `'A' \| 'B'` — where a spent clip goes | carousel |
| `rack` | `{ emptyStations:[n] }` | carousel |

`trickle` changed shape when the chute became **one trunk with two legs**: there
is no longer a single gun the chute is pointed at, so `legs` carries one live
count per gun and the geometry draws all of them at once. The superseded
`pd`/`resident` compatibility fields are **gone** from both `app/boot.js` and
`core/mech/trickle.js pose()`.

`rack` is the physical half of `_R.6`: the carousel pops a tab on each station
whose clip is spent, so the **object** says *which* one while the panel is
deliberately allowed to say only *that* one is. It depends on `empties: 'A'` —
under `'B'` the spent clip is thrown into a bin and there is nothing at the
station to pop a tab on. `app/boot.js` passes `'A'` explicitly for that reason.

**`opts` is where a non-phase input goes, and that is deliberate.** Every `phase`
value is fixed at `0..1`, so **a count cannot cross as a phase** — the trickle's
`resident` (how many rounds are standing in the chute) is a count, and it decides
which rounds are drawn and which are hidden. `app/boot.js` builds the record from
`S` once per frame and passes values, never the state object: a `pose()` must not
be able to reach into the simulation. Adding a key here is the sanctioned way to
give a mechanism an input; adding a fifth contract is not.

`pose()` must be pure in `opts` exactly as it is in `phase`.

```js
{ pos: [x, y, z], rot: [x, y, z], scale: [x, y, z], visible: true }
```

All four fields optional; omitted fields mean "unchanged from the built pose".
`rot` is **Euler XYZ in radians** — see `PORTING.md` `P.2`, this is a trap.

**`pose()` must be pure in `phase`.** It receives phases in any order, including
backwards, and must write every part it owns on every call. A part whose
transform is only written inside a branch will hold a stale pose. Two of the
four bench mechanisms shipped with exactly this bug; it is not hypothetical.
`pose()` returning a fresh object each call makes the failure structurally
impossible, which is why the contract returns a record rather than mutating
nodes.

### `C.4` — The frame loop and the fixed step

`app/boot.js` owns the only loop. Its shape is fixed:

```
accumulate real dt (clamped)
while (acc >= FIXED_DT) { step(S, FIXED_DT, bus); acc -= FIXED_DT; }
drain bus -> render cues, audio cues
update view from S (interpolating where it matters)
draw panels that are dirty
render
```

The simulation runs at a **fixed step** so it is deterministic and so a port
does not inherit frame-rate coupling. Rendering stays variable. The old build
stepped the sim inside the render callback at variable `dt`; that is not
carried forward.

---

## 3a. The two modes

`view.mode` on the panel host is `'game'` (the default) or `'workshop'`. **It is
not a fifth contract** — it is one field on an object that already existed, and
it changes exactly one thing: which half of a panel's spec `render/panels/host.js`
draws from.

| | game | workshop |
|---|---|---|
| A | the ledger | every source in the mix |
| BV | the play field, on a 30 Hz clock | the selected source's signal path, on a signature |
| C | the console | that source's parameters, and what each is linked to |
| D, PORT, STBD, AFT, OVHD | unchanged | unchanged |

**The workshop is a dev area, not gameplay, and the simulation keeps running
underneath it.** That is deliberate: half of what panel C shows is a *link* to a
live quantity — the lane phase, the field intensity, the lamp dial — and those
read as nothing against a frozen room.

**What it costs the layer law: nothing, and here is why.** The catalogue is
`audio/workshop.js`, which is audio-layer data describing the audio layer. Its
two consumers are `render/panels/draw-workshop.js` and `input/regions.js`, and
`L.6` forbids both of them from importing `audio/`. So `app/boot.js` imports it
and hands it on — the identical arrangement that already gets the draw files'
geometry into the hit-test layer. **`app/boot.js` is the only file in the build
that may import `audio/workshop.js`.**

`audio/workshop.js` may not import `core/events.js` either (`L.5`), so the event
ids in it are plain strings, checked against `CUES` at module load. A renamed
event warns by name at boot rather than leaving a source that auditions silence.

**A number the code uses is imported into the catalogue, never retyped.** This is
why `bed.js`'s per-phase level arrays and `stage.js`'s body-mode table were
hoisted out of their closures to module scope — a workshop that keeps its own
copy of a mix value is a readout that will eventually lie. Values were unchanged
by the hoist; the eight bed gains were measured identical before and after.

---

## 4. Directory map

```
scc/
  ARCHITECTURE.md      this file — the layer law and the four contracts
  PORTING.md           engine-boundary notes for Godot / Unity
  MODULES.md           file index: path, exports, imports, role

  core/                LAYER RULES L.1-L.3 APPLY. Plain numbers only.
    math.js            clamp, lerp, smoothstep, angle helpers
    rng.js             seeded PRNG; two independent streams
    units.js           room geometry — the four constants everything traces to
    tuning.js          game tuning — every balance number, one place
    lane.js            the transit timeline: phases and intensity
    events.js          the bus and the event catalogue
    sim/
      state.js         state factory. Data only, no behaviour.
      field.js         rocks: spawn, integrate, despawn
      guns.js          arcs, priority, targeting, firing, deflection
      hull.js          facets, strikes, patches
      servicing.js     clips, the hands-lock, the trickle column
      economy.js       credits and the berth bill
      step.js          C.1 — the single ordered entry point
    mech/              C.3 core half — dimensions and pose()
      breech.js  carousel.js  trickle.js  welder.js
      clip.js          the clip's dimensions, ONCE (see MODULES.md)

  render/              three.js ONLY. L.4 applies.
    adapter.js         every THREE call in the build passes through here
    room.js            hull octagon, lights, mounts, facet handles
    fixtures.js        chair, rack, plant, desk, deck kit
    mech/              C.3 render half — geometry + part binding
      breech.js  carousel.js  trickle.js  welder.js  clip.js
    panels/
      host.js          panel -> texture, the dirty scheduler, signatures,
                       and the game/workshop mode switch (see 3a)
      draw-*.js        one file per panel face
      draw-workshop.js the three workshop faces (A, BV, C in workshop mode)
    gui-wireframe.js   the Canvas2D drawing kit (single copy)
    vendor/            three.js (single copy)

  audio/               Web Audio ONLY. L.5 applies.
    stage.js           master chain, body bus, convolver, panners
    voices.js          the synthesis primitives
    bed.js             the ambient layers; their phase tables, exported
    cues.js            event -> sound; the only file that knows both
    workshop.js        the audio layer described as DATA — sources, graphs,
                       parameters and their links. Only app/boot.js imports it.

  input/
    regions.js         hit regions, DERIVED from panel geometry
    pointer.js         raycast -> panel metres -> region dispatch

  app/
    boot.js            C.4 — wiring and the frame loop
  app.html             the entry point
```

---

## 5. Reconciliation decisions carried into this build

Where the three prototypes disagreed, this is what was chosen and why. Each is a
structural decision, not a design one.

| # | Divergence | Resolution |
|---|---|---|
| `R.1` | Three byte-identical copies of `gui-wireframe.js`; six of the three.js bundle. | One copy each. Verified identical by hash before collapsing, so no behaviour was chosen between them. |
| `R.2` | `tincan-pd` dropped the `facets[]` handles the soundstage used to source `strike` / `breach`. Geometry was identical; only the handles differed. | Handles restored. The hull is now eight addressable facets in `core/sim/hull.js`, which is what lets damage be located rather than counted. |
| `R.3` | The soundstage's six events came from a deep simulation `tincan-pd` had removed. Four had no source in the current game. | Events re-derived from the wedge game's own state. `shot`→gun fire, `strike`→pod hit, `breach`→hit on an already-holed facet, `reseat`→clip seated. The two fault events map to `gun.dry`, the only fault the current game actually has. |
| `R.4` | Ambient bed levels index four lane phases; the game had only a 180 s intensity ramp. | `core/lane.js` carries both: four phases as fractions of the transit, with intensity derived from phase and progress. The bed keeps its four-element level arrays. |
| `R.5` | The clip was modelled three times in three different local frames (breech, carousel, trickle) at the same real dimensions. | One `clip.js` in each half. Dimensions in `core/mech/clip.js`, geometry in `render/mech/clip.js`, mounted into whichever frame needs it. |
| `R.6` | Thirteen unseeded `Math.random()` sites, six of them feeding the simulation. | `core/rng.js`, two streams. The sim stream is deterministic from the seed; the cosmetic stream is separate so visual variety cannot perturb sim sequence. |
| `R.7` | Frame-rate-dependent particle drag; shot cycle quantised to frame boundaries. | Fixed step (`C.4`) removes both. |
| `R.8` | Bench mechanisms used room constants by redeclaring them; three had drifted values. | `core/units.js` is the single source. Mechanism files import it; none redeclares. |

`R.2`–`R.5` are the substantive reconciliation work; the rest is deduplication.

---

## 6. Where to start, by task

| I need to… | Read, then edit |
|---|---|
| change a balance number | `core/tuning.js` only |
| change room geometry | `core/units.js`, then `render/room.js` |
| add or change a game rule | the relevant `core/sim/*.js`, then `core/sim/step.js` if ordering matters |
| make something make a sound | emit an event in `core/`, map it in `audio/cues.js` |
| change how a mechanism moves | `core/mech/<name>.js` `pose()` — never the render half |
| change how a mechanism looks | `render/mech/<name>.js` — never the core half |
| add a control | `input/regions.js` (derive it, do not hand-copy coordinates) |
| document a sound, or find out what drives one | `audio/workshop.js`, then the workshop mode |
| understand the port cost | `PORTING.md` |

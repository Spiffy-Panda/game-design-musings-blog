# PROTOTYPE.md — Sorting Game Lab, local builds

Internal. **Not published** — `sorting-game-lab/build-musing.py` copies only top-level
`*.html` from the musing folder, and `glob("*.html")` does not descend, so this whole
subfolder is invisible to the site build. Nothing here reaches GitHub Pages.

## Run it

Room 01 only:

```bash
py utils/python/serve_prototype.py --root sorting-game-lab/prototype
```

**Room 02 needs a different root**, because the card atlas it loads lives in
`sorting-game-lab/_local/` — one level ABOVE this folder, and gitignored:

```bash
py utils/python/serve_prototype.py --root sorting-game-lab
```

then open `/prototype/table.html`. Room 01 works from either root, so the second command is
the one to use by default. Room 02 detects the wrong root and says so on screen rather than
failing with a bare 404. The atlas is not copied into `prototype/` deliberately: it is 41 MB
and there is no reason to have two of it, and a copy would go stale silently.

It has to be served either way: the pages import vendored three.js as ES modules and `fetch`
their scene as JSON, and `file://` allows neither.

> **Machine note (2026-08-19):** bare `python` on this workstation resolves to a stale
> 3.6.7 ahead of 3.12, so it fails on `from __future__ import annotations`. Use `py`.
> The `.claude/launch.json` entries invoke `python` and are correct for Linux/Pages —
> the PATH is what needs fixing, not the config.

## Layout

```
prototype/
  index.html          landing: what builds exist
  room.html           Room 01 — the racks scene + its HUD
  table.html          Room 02 — the card table + the lab HUD
  app.js              Room 01 wiring: load, loop, input -> the two verbs
  app-cards.js        Room 02 wiring: load, loop, input, dials, telemetry
  data/scene.json     Room 01, EVERYTHING authored: subject IL, containers, rules, look, physics
  data/table.json     Room 02, EVERYTHING authored: room, card stock, feel, flight, binders, sync
  core/               engine-free. no three.js, no DOM, no unseeded randomness
    rng.js            seeded streams; the only randomness anywhere
    il.js             IL load + item addressing + set-size ambiguity      (Room 01)
    containers.js     fixture/bin model, placement rules, verdicts        (Room 01)
    physics.js        the bounding-SPHERE solver — dice                   (Room 01)
    world.js          state + pick / place / drop                         (Room 01)
    piles.js          the pile: gap-free ordinals, messiness, the fan     (Room 02)
    binders.js        the destinations: a set of BINS, one playset each     (Room 02)
    flight.js         the only sim left — a card while it is in the air   (Room 02)
    cardworld.js      state + grab / carry / file / tidy / spill          (Room 02)
    telemetry.js      the play log: two clocks, a frame index, NDJSON out (Room 02)
  render/             three.js only. may import core/; never the reverse
    dice.js           die geometries + resting poses + materials          (Room 01)
    scene.js          the room, the racks, picking, highlight             (Room 01)
    atlas.js          sprite-atlas load, ink-tight UVs, the mip chain     (Room 02)
    cardroom.js       instanced quads, per-instance UVs, orbit rig, hand  (Room 02)
    vendor/three.*    vendored r180, matching space-cargo-cannon/prototype/vendor/
```

**Layer law:** `render/` may import `core/`; `core/` may not import `render/`. That is what
keeps the sim portable and headlessly checkable — every rule test in this document was run
by calling `core/` directly, with the renderer only used to prove the click path.

---

# Room 01 — table & two racks

## Vocabulary (Panda's, 2026-08-19)

- **fixture** — a thing with **ordered** slots. The two racks.
- **bin** — a thing with **unordered** slots. Supported in `core/containers.js`; not in
  Room 01 yet.
- **container** — union(fixture, bin).
- The **table is neither.** It is the physics ground where unplaced items lie loose at
  real positions. Orderedness is the *type discriminator*, so `placement.order` is
  inapplicable to a bin by construction rather than ignored at runtime.

## The rule under test

From `data/scene.json`, not from code:

```
unit: series          a series is what claims space, not an item
span: contiguous      it takes an unbroken run of slots
order: strict         in slot order, so the run's start is implied by what you hold
scope: one-container  a series may not be split
reserve: full-set     the run is the whole series, including the part not yet found
```

Item order inside a run is enforced; **series order within a collection is free** — a run
may start at any offset that leaves room for the whole thing. Once any member of a series
is down, its anchor is fixed and every other member has exactly one correct slot; that is
"right place accounts for whether the series already exists elsewhere", expressed as
arithmetic rather than a special case (`seriesAnchor` in `core/containers.js`).

## The feedback dial

`feedback.verdicts` is **not presentation**. It substitutes for the *find shelf for top
item* verb — the verb answers "where does this go" before you walk, the verdict answers it
after you try. Untick one in the HUD and any verdict it would have reported collapses to
`not-home`, **including the hover preview**, because the hover is the same information
channel and must not out-report the placement itself.

## What is simulated and what is a proxy

**Real:** dice are physics bodies. Fixed-step integration, gravity, resting contact on the
table top inside its footprint and the floor outside it, sphere-sphere separation so
placing one nudges its neighbours, and sleeping so a settled table stays settled. A die
pushed past the table edge falls to the floor and stays there.

**Proxy:** the collider is a **bounding sphere**, not the die's hull. Orientation is
**kinematic** — a die spins while airborne and snaps to a face-down pose when it sleeps.
The pose is computed from the actual mesh (dedupe triangle normals to the solid's true face
normals, then rotate the chosen one to −Y), so a settled die shows a face that genuinely
exists on that solid; it just did not get there by being solved.

For pick-and-place the difference is not observable. It will be the moment anything is
thrown or a rack is knocked. `core/physics.js` is the seam: replace the module, keep the
interface (`add`/`step`/`advance`/`settled`/`deactivate`/`activate`).

**Determinism** holds under `step()`. `advance()` clamps at `maxSubsteps`, which is a
spiral-of-death guard and the one place frame rate can leak into a result — a measured run
should drive `step()` directly rather than the rAF loop.

## Room 01 — verified 2026-08-19

Rules, by calling `core/` directly:

| case | expected | got |
|---|---|---|
| `1C/Ruby/d4` → shelf-1C[0] | home | home |
| `1C/Ruby/d8` → shelf-1C[5] (anchor is 0) | right-container-wrong-slot | ✓ |
| `1C/Ruby/d8` → shelf-1C[2] | home | home |
| `2C/Ruby/d4` → shelf-1C[8] (same colour, other finish) | wrong-container | ✓ |
| `1C/Cobalt/d4` → shelf-1C[1] (run would cross Ruby's) | right-container-wrong-slot | ✓ |
| `1C/Cobalt/d4` → shelf-1C[7] | home | home |
| dial narrowed to `[home, wrong-container]`, repeat case 2 | not-home | ✓ |

A full correct sort of 17 placements scored 17/17 home with every journal entry `home`.

Render + input, through real `PointerEvent`s and real raycasting: pick a loose die, place
into a slot, right-click to return it to the table — all three work; every one of the seven
die shapes is clickable; face counts dedupe to exactly 4 / 6 / 8 / 10 / 10 / 12 / 20.

## Room 01 — bug found while building (kept, because it will recur)

The hand-built d10/d% **pentagonal trapezohedron was wound inside-out**. With a default
`FrontSide` material that is nearly invisible — the die still draws something die-shaped —
but `Raycaster` misses back-facing triangles entirely, so those two dice were *unclickable*
while looking fine. It survived the first click test only because that test happened to use
a d20, which three.js builds and winds correctly.

Two things came out of it. `assertOutward()` now throws at build time if any triangle of a
convex origin-centred solid faces inward, which is exact and costs nothing. And the fix is
not "reverse the winding" — the **two halves wind opposite ways**, because the bottom apex
mirrors the top, so reversing both together just moves the error downstairs. The assertion
caught exactly that on the first attempt.

## Room 01 — not built yet

- **Bins.** Modelled in `core/containers.js`, absent from Room 01.
- **Shelf space as a variable.** Round one is slots == items exactly, which is the
  *harshest* setting for the contiguous-run rule, not the gentlest: with zero slack a
  single wrong reservation strands items permanently.
- **The guess-the-run-length mechanic.** The scene has one item-set (`ttrpg-7`), so the run
  length is never ambiguous — the HUD reports `0 of 28`. Add a second item-set (a four-die
  starter, say) and it starts biting. This is a fact about the *subject*, not the rules.
- **The toolkit.** No P1–P5, no secondaries, hand size 1.
- **Throwing, and anything that needs a real solver.**

---

# Room 02 — the card table

Built 2026-08-19 at Panda's direction: a test render of the table with the RoboRosewater cards,
**no slots and no fixtures in the scene** — just the table — to answer how it feels to move
cards around, how they land on each other, what a loose pile does, and what controls a stack
needs if it is ordered and cannot have an empty slot.

**Rewritten the same day**, after the first build failed in play. That failure and its diagnosis
are the most useful thing in this section, so they are kept in full below.

## The corpus, and why none of it is in this repo

The card faces are the **Spiral Chaos** cube staged in `sorting-game-lab/_local/` — 361 rendered
PNGs on real trading-card frames, packed into one mipmapped atlas by
`utils/python/build_sprite_atlas.py`. That folder is gitignored (`.gitignore` → `**/_local/`) and
has not passed the Rule 6 public-surface gate, so:

- `data/table.json` names **no card**. It points at the atlas manifest by path and nothing else.
- Card keys reach the code only at load time, out of the local manifest.
- The HUD shows a card name while you carry or preview it. That is a screen, not a file.
- The card **back** is drawn procedurally in `render/cardroom.js` — deliberately generic geometry.

Change the atlas path in `data/table.json` and the room runs on any other image set.

## The one idea: there is only the pile

Every card on the table is in a **pile**: an ordered, gap-free list with a pose. A lone card is a
pile of one. A heap is a pile with `messiness` near 1, which gives every card a seeded few-
millimetre offset and a few degrees of yaw. A squared-up deck is *the same pile* at 0.

The first build had two structures — an emergent physical pile and a data stack — and a cast
between them. There is now one structure and a dial. Tidying is one number moving.

Your hand is a pile too. It differs only in being laid out relative to the camera instead of the
table, which is why "into your hand" and "onto that heap" are the same verb with a different
target.

### No empty slots is unreachable, not enforced

A pile's membership is a dense array whose only two mutations are splice-in and splice-out, so a
hole is not *representable*. `assertDense()` therefore checks something more useful — that
nothing outside the module reached in and broke the representation — and it runs on every
mutation, plus a cross-check that the `cardId -> pile` index agrees with the piles themselves.

This is **not** `core/containers.js`. That models fixtures: a fixed number of ordered slots
standing in the room, which items are placed *into* and which can absolutely be half empty. A
pile has no slot count at all — its length *is* its membership.

## The rewrite: what was wrong, and what replaced it

Panda, after playing the first build: *"modelling the cards as rigid bodies doesn't work. They
skate around like on an air hockey table and z-fight constantly."* Both were real, and neither
needed a better solver.

**The skating was a force with no off switch.** `core/plates.js` had a `slump` term that pushed a
card further off-centre whenever it rested off-centre on another — the term that stopped cards
agreeing on a common centre and building perfect towers. With no static friction anywhere, that
term never stopped pushing. Air hockey is exactly what a table of frictionless bodies under a
constant lateral force looks like.

**The z-fighting was a modelling blunder, not a physics limit.** Each card was a solid box with
its art plane **18 micrometres** above the box's top face. Depth precision at this camera is
around 2 micrometres, so those two surfaces were a coin toss per pixel per frame.

The deeper point is that both were paying for a state — *this card is lying on that card* — that
a list expresses exactly, for free, as an ordinal. So:

| before | after |
|---|---|
| every card a body, always | **no card at rest is simulated at all** |
| height from a contact solver | height is `(k + 1) × pitch`, an exact integer step |
| position from integration | pile pose + a jitter seeded on the card's own id |
| lateral `slump` to spread a pile | `messiness`, a number, applied at draw time |
| spatial grid, SAT, sleeping | deleted |
| a solid box + an art plane 18 µm apart | **two coincident single-sided quads** |

`core/plates.js` and `core/stacks.js` are gone. `core/piles.js` and `core/flight.js` replace them.

**What still moves.** A card that is dropped, thrown or dealt is genuinely in the air for about a
third of a second, and while it is there it touches nothing. `core/flight.js` therefore
integrates nothing and collides with nothing — it interpolates along an arc. The landing seat is
resolved at *release*, and **the card is inserted into its destination pile at that same moment**,
so the ordering is correct and dense throughout the flight; only the drawn position interpolates.
A flight can be cancelled at any instant and the model is already right.

## A card is two coincident single-sided quads

`front` carries the art (normal +Y, per-instance atlas UV); `back` carries the procedural back
(normal −Y) at the *same* height. They are exactly coplanar and that is safe, because each is
single-sided and they face opposite ways — whichever one the camera can see, the other is
back-face culled before it reaches the depth test. There is no third surface to fight with, and
thickness stops being geometry.

Three things a future reader should not undo:

1. **`flipY = false` plus the manifest's `uv` set**, with an `.xw/.zy` swizzle in the patched
   shader: the manifest's v runs top-down while the plane's v runs far-to-near, so the two must be
   crossed or every card lands upside down.
2. **The yaw is NEGATED when the instance matrix is built.** `core/piles.js` uses the mathematical
   convention (local X = `(cos yaw, sin yaw)` in world `(x, z)`); a three.js rotation about +Y
   sends local +X to `(cos, 0, −sin)`. Getting this wrong mirrors every card against its own
   picture.
3. **A card's height is `(level + 1) x pitch`, counting from 1.** The quad is the card's *face*, so ordinal 0's face
   is one card-thickness above the table. Counting from 0 puts it exactly *in* the table's surface
   plane, and the first render after the rewrite showed most of the table shredded into streaks —
   that, and nothing else.

## The cards were cropped, and it was the manifest

Panda: *"double check the cut lines, the cards were quite cropped last time."* Measured rather
than guessed (`utils/python/check_atlas_fit.py`):

- The packer does **not** crop. `fit: contain` puts a 375×523 source into a 176×240 tile as
  172×240, with **2 px of transparent letterbox each side**.
- Manifest **version 1** reported the whole padded tile as the sprite. So the renderer drew those
  bars as part of the card *and* squeezed the art **2.4%** horizontally to fit an aspect-correct
  quad. On screen that reads as the card being cropped and slightly wrong.
- The source images do have tight side edges of their own (edge luminance 48–56 against 11 top
  and bottom), which is a property of the corpus and not something a packer can undo.

Fixed at the source. `build_sprite_atlas.py` now emits manifest **version 2**: `uv` is the
**ink rect**, `uv_tile` keeps the old whole-tile rect, and each entry carries its own `aspect`.
The version was bumped rather than changed quietly, because a couple of per cent looks like a
rendering bug rather than a manifest change. The renderer builds the card quad from the atlas's
**majority aspect** (0.7170) rather than nominal 63×88 stock, so nothing is squeezed at all.

## Controls

> **Click and shift-click swapped 2026-08-20** — see "The plain gesture is the common one" in v5
> below. The table here is current.

| | |
|---|---|
| **click** a card | the card joins the hand, on top |
| **shift-click** a card | open the preview overlay; the card keeps its place and its ordinal |
| **drag** a card | it rides ~1 cm above the table and banks into the motion (shift does nothing) |
| release | drops into a new pile, or files into the pile under it |
| **drop on a pile** | files at the previewed ordinal; nothing is displaced out |
| **right-drag** | pan **in the plane of the table** |
| **right-click** | set the carried card down dead (no throw) |
| **F** | flip the card under the pointer |
| **S / M / X** | square that pile up · mess it up · spill it into singles |
| **G / D / R** | gather into one heap · re-deal · reset the view |
| **Tab** | hand: fanned out, or collapsed to the top card |
| **wheel** | dolly — or, over the hand, scroll which cards are at full pitch |
| **middle-drag** | orbit (left-drag on empty table also orbits) · **shift+middle** pans in the camera plane |

**Click is not a short drag.** The grab starts on the first pointermove past a few pixels while
the button is held, not on pointerdown. So a click never disturbs the card it takes and there is
nothing to undo when the gesture turns out to have been a click. **The right button works the same
way**: it pans only once the pointer has actually moved, so a right *click* is still "set that down
dead" and the two readings of the button never race.

## The hand

Laid out in **camera space** — its cards are placed from the camera's basis every frame, so the
hand holds its position on screen while the table is orbited. It is still the same pile object
with the same ordinals; only where it is drawn differs. Because of that, "is the pointer over the
hand" is a screen question `core/` cannot answer: the app resolves it by raycast and passes a
single frame-scoped hint (`aimAtHand`), cleared every frame so a stale aim cannot survive.

**The window.** A hand of forty cannot be forty readable cards, so `handWindow` ordinals get the
full pitch and everything outside bunches at `handBunch` of it — earlier cards pile up at the left
end, later ones at the right. The wheel scrolls the window, not the hand, so the hand keeps its
size on screen however many cards it holds. Measured on a hand of 14 with a window of 8: seven
cards at 86 px pitch, the rest at 13 px.

**Offsets are not centred.** Ordinal 0 sits at the anchor and the fan grows right. Centring
instead put half the hand off the left edge of the canvas the first time it was tried — and a card
that is off-canvas cannot be clicked, scrolled over, or dropped on, which the headless check
caught as a pick that returned nothing.

## The camera

An orbit rig, unlike Room 01's deliberately fixed camera. The reason is structural: a pile's
height **is** its ordinal count, and no single fixed angle can tell you how many cards are in one.
Orbit, pan, dolly, and `R` to reset.

## Telemetry, before and after the rewrite

Windows desktop, 1248×950 canvas, 60 fps throughout in both builds.

| run | before (bodies) | after (piles) |
|---|---|---|
| 40 cards, settled | model 0.02 ms | 0.03 ms |
| 361 cards, at rest | 0.10 ms (frozen), **0.93 ms awake** | **0.08 ms** — there is no awake |
| 361 filed into one deck | 0.04 ms | 0.02 ms |
| that deck burst apart | 3.30 ms | 0.06 ms (3.4 ms one-off to re-seat 360) |
| draw calls / triangles | 9 / 5.8k | **8 / 1.5k** (10 / 1.7k since the hand got its own pass, v5.2) |

The triangle count fell 4× because the card body box is gone. The 0.93 ms row is the one that
matters: it no longer exists, because "everything awake" is not a state a pile can be in. Gather
of 361 into one pile costs 3.1 ms once; spill of 360 costs 3.4 ms once; neither has a per-frame
cost afterwards.

Two caveats so the numbers are not over-read:

- **`renderer.info.render.calls` excludes the shadow pass** in r180 (`info.reset()` runs after the
  shadow map renders). Verified by toggling shadows: the count does not move.
- **"model" is not a solver.** It is the whole `world.step`: seat arithmetic, fan easing, the
  carry, and whatever is currently in the air.

On the engine question Panda raised: at 361 cards nothing here is under load, and the cost is now
O(cards) matrix writes with no contacts at any count. Playsets (4 × 361 = 1444) would be four
times a number that is currently two hundredths of a millisecond.

## Verified 2026-08-19 (after the rewrite)

Through real `PointerEvent`s and real raycasting against the instanced mesh:

| case | expected | got |
|---|---|---|
| click a card | preview opens; card does not move; nothing carried | ✓, seat byte-identical |
| Esc | preview closes | ✓ |
| drag a card onto another | joins that pile, flight runs, lands | `pile-12`, size 2, flying 1 → 0 |
| `S` then `M` | messiness 0 then back to 1 | ✓ |
| `X` on a pile | bursts into singles; the pile record is gone | ✓, 40 piles again |
| shift-click ×14 | hand of 14, all on canvas, bottom-left | ✓ |
| hand pitch with window 8 | a bunched run then a full-pitch run | 7 × 13 mm then 7 × 86 px |
| wheel over the hand | scrolls the window, does NOT dolly | window 6→5, dist unchanged |
| Tab, Tab | collapse to top card, then re-fan | spread 1 → 0 → 1 |
| drop onto the middle of the hand | inserts at that ordinal | ordinal 9 of 15 |
| middle-drag / wheel / `R` | orbit, dolly, reset | ✓ |
| 361 dealt | 60 fps, 8 calls, 1.5k tris | ✓ |
| gather 361 → square up | one pile, honest deck height | 361 cards, **133.6 mm** |
| pull ordinal 180 out of 360 | 181 → 180, size 360 | ✓ |
| spill 360 | 360 singles | ✓, 3.4 ms |
| `assertNoHoles()` after every case | clean | clean |

## The z-fighting had a second half, and it was the elusive one

Panda, after playing the rewrite: *"what I saw from the end to end verification missed this, it is
elusive, it takes a bit to produce."* It did miss it, and the reason is worth writing down.

Seating cards at `(k + 1) × pitch` orders cards **inside** a pile. It says nothing **across**
piles: every pile's ordinal 0 sits at exactly `baseY + pitch`, so any two piles that overlap in XZ
put two quads in the same plane. Measured on a live table before the fix:

> 27 table piles across **2 distinct heights**; 13 overlapping pairs, of which **13 were exactly
> coplanar**.

A fresh deal spaces piles a card apart, so nothing overlaps and nothing fights. You have to
*move cards near each other* to produce it — which is exactly what "elusive, takes a bit" means,
and exactly what a verification pass that deals and measures will never see. The lesson for this
project: **a scripted check reproduces the state it was written to reach.** The failing state here
was the ordinary consequence of play, and only play found it.

**The fix: piles sit on a ladder of layers, and a layer is chosen against neighbours.** A pile
takes the lowest layer that no pile within a card's reach is using. A global `counter % layers`
is not enough and the measurement said so — with 16 layers, 24 piles crammed into one cluster
still left 2 coplanar pairs, because piles 16 apart in creation order share a layer, and on the
deal lattice a pile's row neighbour is exactly `cols` later in creation order. Choosing against
actual neighbours makes the property exact for up to `layers` piles mutually stacked on one spot.

The step (23 µm) is **decoupled from the layer count** on purpose. Deriving it as `pitch / layers`
means adding layers shrinks each step, and the step is the thing that must stay clear of depth
precision. At 48 layers the tallest lift is 1.1 mm — three card thicknesses, invisible on a table.

`logarithmicDepthBuffer` is on as a second line of defence. The layers are what make coplanarity
impossible; the log buffer makes the remaining margins comfortable rather than merely sufficient,
and costs early-Z against 1.5k triangles.

**Verified after the fix** — zero coplanar pairs in every case, with the closest any two cards come
being exactly one layer step:

| case | overlapping pairs | coplanar | closest gap |
|---|---|---|---|
| 40 dealt | 0 | 0 | — |
| 30 new piles forced onto one spot | 435 | **0** | 23 µm |
| 361 dealt | 1763 | **0** | 23 µm |
| all 361 gathered into one deck | 0 | 0 | — |

**An invariant this rests on:** a layer is only valid for the position it was assigned at. Table
piles never move once created — every verb that relocates cards makes a *new* pile — so it holds.
Reach in and rewrite a pile's pose and you are back to coplanar, which a probe that did exactly
that duly demonstrated (214 coplanar pairs).

## Only the hand takes a card at an ordinal

Panda: *"cards are only supposed to be insertable into your hand, not the scatter piles that are
supposed to feel like slowly sorting chaos."*

So table piles no longer fan on hover and no longer preview an ordinal: drop onto one and the card
lands on **top**. Being asked to choose an insertion index every time you put a card down is the
opposite of what the table is for. The hand keeps the whole mechanism — it opens a real gap at the
ordinal you are over, and the gap closes when the card lands in it.

That also retires the "addressing an ordinal past thirty" problem for table piles: there are no
ordinals to address there. It remains live for the hand, where the window (a slice at full pitch,
the rest bunched at each end) is the answer being tested.

**And a second elusive bug fell out of it.** The hand lives in camera space, so "am I over the
hand" is a screen question core cannot answer; the app resolves it by raycast and passes a hint.
That hint was cleared at the end of every step, on the theory that the app re-asserts it on each
pointermove — true right up until the pointer *stops moving*. Hold still over the hand for two
frames and the aim evaporated, so releasing there quietly started a new table pile instead of
inserting. Same shape as the `carry.overStack` bug in the first build: **a field that is usually
refreshed by the loop is not a field that is correct when it is read.** It is now cleared only by
the event that should end it — a move that lands off the hand.

## The crop was the inset, and it was 32 pixels

Panda, after the letterbox fix shipped: *"the card cut off didn't get addressed at all."* Correct.
Measured, rather than argued:

> `half_texel_inset` = 0.00877 u, 0.00658 v. Against a 3648x4864 atlas that is **32 pixels on every
> side**. The UV rect sampled **108 x 176** of a 172 x 240 card — its own middle **63% x 73%**.

The manifest insets its UV rects by half a texel so bilinear filtering cannot reach a neighbouring
tile. Versions 1 and 2 took that half texel at the **smallest mip level**, on the reasoning that
bleed appears first at the deepest mip. But normalised UVs are shared across every level, so an
inset expressed at the smallest level is enormous at level 0: with a 57x76 deepest level, half a
texel is 1/114 of the whole atlas.

The 2 px of contain-fit letterbox that version 2 fixed was real and it was a rounding error next to
this. **I fixed the small half of the problem and reported it as the problem** — the useful lesson
being that "I found a cause" is not "I found the cause", and the way to tell is to measure the
symptom afterwards rather than the mechanism you just changed.

The gutter is what actually guards against bleed — that is the entire purpose of `--pad`, and it
halves with everything else, so a sample straying off a tile reads a copy of that tile's own border
at every level that still *has* a gutter. Half a texel of level 0 is the correct belt to wear with
those braces. Manifest **version 3**; the UV rect now covers 99.4% x 99.6% of the ink.

One honest caveat: `pad >> level` reaches 0 at level 4 with the default pad of 8, so the deepest
two or three levels have no gutter and a tile there can pick up a neighbour's colour. At those
levels a tile is a handful of pixels and a card is a few pixels on screen.

**And the preview does not use the atlas at all now.** *"It doesn't seem to use level 0 when viewing
the card closely"* — it did; level 0 IS the tile, and the tile is 176x240 against a ~780 px preview,
so the atlas could only ever hand it a 4x upscale. The sources are 375x523, so the overlay loads the
original image and falls back to the atlas bitmap only if that path is missing.

## Piles are free-form

Panda: *"piles should still be free form, you should drop the card on them and it plops down, then
realize its part of a pile and join. The pile should expand its bounding box but not move the card.
Piles shouldn't be limited to just ellipsoid but free form."*

The previous model gave a pile one pose and scattered its cards around it with a seeded jitter. That
can only make blobs, and joining a pile *moved* the card to the blob. Both wrong. Now:

- **Every card owns its place** — its own x, z and yaw, set where you let go of it.
- **A pile is the set of cards that touch each other.** Nothing more. Joining moves nothing, and the
  pile's extent simply grows to include the new card.
- **A card that bridges two piles merges them.** Piles are discovered, not declared.
- Measured on a deliberately awkward table: a diagonal smear of 11 cards is one pile 57.6 x 35.6 cm.
  An L of 9 is another. Neither is expressible as a blob around a centre.

**Height stopped needing a trick.** A card's LEVEL is one more than the highest card it actually
overlaps, computed once when it is placed. That is the honest reading of "what am I lying on", and
it retires the whole ladder-of-sub-heights scheme from the previous pass: **two cards that overlap
always get different levels, and two cards on the same level never overlap.** No epsilon, no layer
count, no stride coprime to anything. `assertNoCoplanar()` checks the property directly rather than
checking that a fudge was large enough — 361 cards, one pile, clean.

It also fixes the thing the layer scheme could not: a sprawling pile no longer ramps up to its
ordinal count. Ordinals order the *list*; levels are physical. In a squared-up deck they coincide.

**The 361-card run is now one pile, and not because it was told to be.** The lattice spacing falls
out of the count: 130 mm at 40 cards, so nothing touches and the table is forty piles of one; 44 mm
at 361 on a 63x88 card, so everything touches everything. Panda predicted exactly this ("should be
a single pile due to how squished they are").

Measured after the rewrite, 60 fps throughout: model **0.00 ms** at 361 cards, draw 0.71 ms, 8 draw
calls, 1.5k triangles. Squaring all 361 up: 0.6 ms, a 133.6 mm deck. Messing it up again: 1.7 ms.
The per-placement level query is O(cards on the table) and runs once per card placed — a 361-card
deal is 361 of them, once, and never again.

## Bugs found while building (kept, because they will recur)

**The CSS bug that looked like a camera bug.** The page is a two-column grid, and the implicit row
was sized `auto` — which means *the tallest child*, and the sidebar is far taller than the
viewport. The canvas therefore stretched to 1248×**1831** in a 950 px window, the camera took an
aspect of 0.68, and the room rendered mostly off-screen. Every instinct said "the camera rig is
wrong". It was `grid-template-rows`. If a three.js scene ever looks mis-framed, print
`canvas.clientHeight` before touching the camera.

**`carry.overStack` was never cleared on release** (first build). Recomputed every frame while
carrying, so it looked self-maintaining — but a release arriving between frames, or after the
named pile was destroyed, read a stale id and threw. Every carry reset now goes through one
`clearCarry()`, and `release()` looks the pile up and checks it rather than trusting the id.

**A keydown guard that looked equivalent and was not** (first build). `if (e.target !==
document.body) return` seems like "ignore keys while typing". Click any HUD button and focus moves
to it, after which every hotkey silently stops working. It now bails only for
`INPUT`/`TEXTAREA`/`SELECT`.

**The 3.6 workaround that needed 3.7** (`utils/python/serve_prototype.py`). The interpreter guard
that re-launches the server under a newer Python used `subprocess.run(capture_output=True)` — added
in 3.7. It died on 3.6 *inside* the 3.6 workaround. Funny exactly once; the block is now annotated
with what it may and may not use.

## Not built yet

- **Multi-card carry.** Hand size is one card. Grabbing a whole pile, or N off the top of a deck,
  is the obvious next verb.
- **Face-down as a state that matters.** Flip works; nothing reads it.
- **Addressing an ordinal past about thirty.** The fan is one answer and a measurably poor one at
  scale: the pitch is a fixed budget divided by the count, so it falls from 26 mm per ordinal at
  12 cards to 0.94 mm at 361. Well-ordered and addressable are different properties. Scrubbing,
  jump-to-ordinal and search are all untried.
- **Any connection to the taxonomy.** Room 02 does not load the IL at all — deliberate, since the
  question was feel rather than sorting. The corpus already carries rarity and a collector number.
- **Cards falling off the table.** A pile's pose past the table edge lands it on the floor, but
  nothing currently puts one there on purpose.

---

# Room 02, v4 — the playtest build (2026-08-19)

Panda's brief: *a test play thru, telemetry logging and a visual sync marker (footage capture
in OBS); select 100 cards and make playsets of 4 of each; "binder pages" split by WUBRG etc.;
a more chaotic pile than the current distro; two extra card lengths of table toward the player
that get no cards; hand size 10, `q` drops the top card, `shift-q` drops the hand as a pile;
bind to key codes not characters, because Dvorak.*

This is the first version of Room 02 with a **goal**. Everything up to v3 was feel — how moving
a card behaves. There is now something to be right about, and therefore something to measure.

## Playsets: 100 faces x 4

`makeCards(distinct, copies)`. Four copies of a hundred faces is a different problem from four
hundred different cards, and it is the one a person sorting a collection actually has: copies are
identical in everything that shows — key, colour, picture — and differ only by id, which is
invisible. "Have I already dealt with this one" stops being answerable by looking at the card.

Faces are drawn seeded from the corpus, **preferring keys the colour index matched**. Sixteen of
the 361 atlas keys have no record in the cube XML; they would read as `colourless` because nobody
knows, not because they are, and mixing those into the one bucket the binders are measured on
would quietly poison the measurement.

## The colour index, and why it is a separate file

The atlas knows a key, a tile and a UV rect. Colour lives in the corpus's Cockatrice XML.
`utils/python/build_card_index.py` joins them and writes `<atlas>-index.json` beside the atlas —
**inside `_local/`, which is gitignored**, and the script refuses `--out` anywhere else.

Measured on the Spiral Chaos corpus: 361 atlas keys, **16 with no XML record**, bucketing
W 49 · U 47 · B 51 · R 51 · G 49 · multi 41 · colourless 73 (the 73 includes those 16).

The index is **optional**. Without it every key is unmatched, every card is colourless, the page
says so in a warning band, and the room still runs with one very busy binder. Making the whole
prototype refuse to start because a Python script had not been run was not worth it; this page
already has one hard local dependency.

## Binder pages

> **Superseded by v5 (below): a binder is now a set of BINS and a bin holds a playset.** The
> paragraph that follows describes the v4 model and is kept because the v5 section is a reply to it.

`core/binders.js`. A binder is a **dense gap-free list with a page size** — that is the entire
model. Pocket *k* is ordinal *k*: page `floor(k/9)`, row `floor((k%9)/3)`, column `(k%9)%3`. Pull
a card out of the middle and everything after it shuffles back one pocket, across page
boundaries, immediately. Same property as a pile, same reason: a hole is not representable.

**A binder is deliberately not a `fixture`.** Room 01's fixture has a fixed slot count and a slot
may be empty, because a rack has a shape whether or not it is full. A binder does not: its page
count is derived from its size, one page minimum.

Seven binders — W, U, B, R, G, multi, colourless — on a shelf behind the table. Pocket geometry
is **derived** from the card size plus pads; authoring pocket positions would stop agreeing with
the cards the moment the atlas aspect changed, and the atlas is where the aspect comes from.

**A binder does not refuse a card that does not belong in it.** `verdict()` says `home` or
`wrong` and the log keeps it; the card goes in either way. A destination that only accepts
correct answers measures nothing. Room 01 settled this already with its twin Ruby.

A card on a page the binder is not turned to is not drawn *and not pickable* — the instance takes
a zero-scale matrix rather than being skipped, because `continue` leaves the last matrix in place
and the card keeps drawing wherever it was last seen.

## The breathing strip

`room.table.d` is now the **playable** depth, and `nearBreathingCards` adds that many card lengths
of table on the player's side that the deal never touches. At 2 cards that is 176 mm, so the table
is 1.15 x 0.976 m rather than 1.15 x 0.80, and its centre moves toward the player by half the
added strip — so the far edge, and the binder shelf behind it, do not move when the breathing room
changes.

Drawn as a slightly different shade, not a border. It is not a boundary you may not cross; it just
starts empty and stays empty unless you make it otherwise.

## Chaos, and why the old deal was not a mess

The v3 deal was a lattice with 7.5 mm of jitter and a sixth of a radian of yaw. That is a grid
with a wobble: every card the same distance from its neighbours, every heap the same size, and
sortable by sweeping left to right without deciding anything.

`deal({mode: "chaos"})` drops 15 heap centres at random on the playable strip, sends each card to
one with a gaussian falloff, gives it a **full turn** of yaw, and leaves 18% loose across the whole
strip. Heap weights are a squared uniform draw, so a few are fat and most are small.

**Measured, 400 cards:** 5 piles, biggest 192, **41 cards deep** at the worst point. The old
lattice at 361 gave one pile because everything touched everything; this gives a handful of
genuinely different heaps with singles between them, which is what a tipped-out box looks like.

## Hand size 10

`hand.limit`. The eleventh card is **refused**, not swapped for the bottom one — silently losing a
card you thought you had picked up is the worse of the two failures — and the refusal is logged,
because a player who keeps hitting the cap is telling you something about the size of the sorting
problem. Releasing a carried card over a full hand does not drop it either: the carry simply
continues.

## Q, and the mouse-aims-keyboard-commits shape

- **`Q`** files the hand's top card wherever the pointer is aiming: a binder pocket if it is over
  one, a spot on the table if not.
- **`shift-Q`** puts the whole hand down as one pile, bottom ordinal first, so the pile's order is
  the hand's order. They land on the same spot, so each overlaps the last and takes the next level
  up — a squared deck by construction rather than by being told to be one.

The mouse chooses the destination and the keyboard commits it. That is what makes filing four
hundred cards one keystroke each instead of a drag each.

## Keys are bound by `event.code`

Panda types Dvorak. `event.key` is what the layout produced; `event.code` is which physical key
was pressed. Every bind in `app-cards.js` is a `code` — `KeyQ`, `KeyS`, `Backslash`, `BracketLeft`.

Verified both directions with synthetic events: `{code: "Quote", key: "q"}` does nothing, and
`{code: "KeyQ", key: "'"}` — which is what the physically-Q key sends under Dvorak — files the
card. The cost is that the HUD legend is a QWERTY drawing of a keyboard; that is the right trade,
since the legend is read a few times and the keys are pressed hundreds.

## The play log

`core/telemetry.js`. Every player action, plus a periodic perf + census sample, as NDJSON.

**Two clocks on purpose.** `t` is milliseconds since the run started, from `performance.now()`:
monotonic, sub-millisecond, immune to the wall clock being adjusted mid-session — this is the one
to align footage against. `wall` is an ISO timestamp: coarse and re-settable, but it is what a
file's mtime and an OBS recording's name are in, so it is what gets you to the right take. Plus
`frame`, the render frame index, because a video is a sequence of frames and that is the only unit
the footage actually has.

**Card names are withheld by default** (Rule 6). Every row carries `cardId` and `bucket`, which is
what the sorting questions need and neither of which identifies a card. A HUD toggle adds `key`;
the button says what it is doing and the note says to keep such a log local.

## The footage sync marker

Two devices, because they answer different questions.

- **The pulse** — a square in the canvas's top-left corner that flips black/white every second,
  stepped from the render loop and *not* from a CSS animation, which would run on its own timeline
  and drift by exactly the amount this exists to measure. A frame counter beside it makes a single
  paused frame self-identifying.
- **The clap** — `\` flashes the whole viewport solid white for exactly three frames (50 ms at
  60 fps: long enough to survive a re-encode, short enough not to read as a scene change) and
  writes a `sync` row. Opaque, no transition — a fade would smear the edge across frames and the
  edge is the entire point.

Both sit inside the canvas wrapper, so an OBS game/window capture picks them up without a second
source.

**A marker row carries two frame numbers and the difference matters.** `frame` is the last frame
that finished before the key was pressed; `flashFrame` is the first one drawn white. A clap fires
from a key handler, which runs *between* frames, so they always differ by one — measured: marker
at 5991, white on 5992–5994. Cutting against `frame` biases every timestamp in the session by
17 ms, which is invisible on its own and systematic across a session.

## Verified 2026-08-19 — a scripted playthrough through the real input path

Every action below went through real `PointerEvent`s and `KeyboardEvent`s on the canvas, and real
raycasting. Nothing was poked into the model directly.

- **Hand cap.** Ten shift-clicks filled the hand; the eleventh and twelfth were refused, both
  logged as `hand-full`, and the HUD said so.
- **A sorting run.** 20 rounds of *fill the hand to 10, then `Q` each card into the binder its
  colour names*, with a deliberate slip every ninth card. **200 cards filed, 0 refused pickups,
  0 missed files**, in 7.7 s of wall clock. Result: 178 home / 22 wrong, binders paged up to
  **6 pages**, and the misfiles landed exactly where the script aimed them.
- **Drag onto a pocket.** The aim resolves ~180 ms after the pointer arrives (the carry follows the
  *card*, not the cursor), the HUD reads `binder pocket 0 — wrong` before release, the ghost marker
  turns red, and the drop files it anyway.
- **Pages.** 22 cards into one binder gives 3 pages; the wheel and `[`/`]` both turn them and both
  clamp at the ends; a card on a hidden page has no seat and **cannot be picked**.
- **The clap.** Flash visible on exactly 3 consecutive frames, `flashFrame` naming the first.
- **The log.** 713 rows, every line parses as one JSON object, **zero rows carrying a card name**
  with the toggle off, and names appear on the very next row once it is on.
- **Invariants after every stage:** `assertOnePlace()`, `assertNoHoles()`, `assertNoCoplanar()`.
- **Frame cost, 400 cards, 200 of them filed** (measured with no harness scanning on the main
  thread): **58.5 fps min, 59.9 median**, model 0.00 ms, draw 0.82 ms, **19 draw calls, 1.7k
  triangles**. Draw calls went 8 -> 19 for the shelf, its legs, the breathing strip and seven binder
  pages; every one is a distinct material, and the card corpus is still one call.

**Caveat on the summary's fps block.** `summary().fps` is computed from the `perf` rows, and those
include any frame where something blocked the main thread — during the scripted run the harness's
own pixel scans dragged the minimum to 1 fps. The figures above are from a separate clean
measurement with nothing else running. Read the summary's `min`/`p05` as "was anything stalling",
not as the room's frame cost.

## Bugs found while building (kept, because they will recur)

**Pointing at a binder's own label threw the card back on the heap.** `pocketUnder` tested only the
pocket grid, so a hit on the colour band with the binder's name on it returned no pocket, and
`currentAim()` — which checked `ordinal >= 0` — fell through to "drop on the table". The header is
the most obvious thing to point at, since it is the part that says which binder this is. Two fixes,
both needed: the header band is now part of the hit region and reports `ordinal = size` ("file at
the end"), and the header depth moved out of the renderer into `binderLayout` so the drawn band and
the clickable band cannot be different shapes. Callers must test `!== null`, never `ordinal >= 0`.

**A binder page hung 39 mm off the back of its shelf.** The board was authored at 340 mm against a
page that is 321 mm, which looks like enough — but the header pushes the page mesh *backwards* by
half its own depth, and nobody had multiplied it out. The board is now 360 mm and the note in
`table.json` says where 321 comes from.

**The `frame` on a sync marker is not the frame that flashes.** See above. Found by watching the
flash across real `requestAnimationFrame` callbacks instead of trusting that the number logged was
the number drawn.

### Two harness bugs, recorded because they cost more time than the real ones

Both are the v3 lesson again — *a scripted verification reproduces the state it was written to
reach* — arriving from the other direction: a harness that plays badly reports the room as broken.

1. **The scan pulled cards back out of the binders.** The card-finding predicate was "a card, not
   in hand" — and a filed card in a pocket satisfies both. The scan starts top-left, which is where
   the binders are. Twenty rounds produced **200 files and 190 unfiles, net 10 sorted**, and read as
   "filing does not stick". The room was right: a filed card picks exactly like a loose one, which
   is how you correct a misfile. *That is worth knowing for real play too — an over-eager grab near
   the shelf undoes work.*
2. **`Math.round` on the probe coordinates.** The scan returns the *first* pixel where a card
   appears, which is by construction on a card's edge; rounding then clicked the pixel next door,
   which is table. Two thirds of the shift-clicks did nothing and it looked like an input bug.
   Passing the exact float coordinates took the pick rate from 95/300 to **200/200**.

Both were diagnosed by asking the view directly what was under the pixel and comparing it against
what the app's own `hit` had resolved to — which is the move: when the harness and the app
disagree, make them both answer at the same instant.

## Not built yet (Room 02, after v4)

- **Multi-card carry** — still one card. Grabbing a whole playset off a heap is the obvious next
  verb now that playsets exist.
- ~~**The playset as an object.**~~ **Closed by v5.** A binder BIN is the playset — four copies of
  one key in one place, with `complete` as a first-class count. Still open on the *table* side:
  four loose copies in a heap are still four independent cards, so "file all four at once" is
  waiting on multi-card carry rather than on the model.
- **A second sort axis.** The index already carries `cmc`, `maintype` and `rarity`; the binders only
  read `bucket`. Sorting by colour *then* by cost is the first thing a real collection wants.
- **Anything scoring the sort.** The log has every `file` with its verdict; nothing turns that into
  a rate, a per-colour error profile, or a time-per-card curve. That analysis is the point of the
  log and it currently lives outside this repo.
- **Undo.** A misfile is correctable by pulling the card back out, which is the honest physical
  answer, but there is no ctrl-Z.
- **The binder-vs-`holder` naming question** (`SGL.D2`) is louder now: there are three
  container-ish nouns in play — pile, binder, container — and only two of them are in the code.

---

# Room 02, v5 — a binder is a set of bins (2026-08-20)

Panda: *"each binder currently is one fixture, it should be a set of bins. So when you have a
playset it shows a stack of 4 cards on top of each other with the titles exposed. Each playset of
4 cards being allowed anywhere in the binder of its color."*

Room 01's vocabulary already had the words for this. A **fixture** has ordered slots; a **bin** has
unordered ones; the two are separated by whether `placement.order` even applies. v4's binder was a
fixture, and that was wrong twice:

1. **It ordered something the rules do not order.** Any playset may sit in any bin of the right
   colour. Nothing makes pocket 3 earlier than pocket 40. Forcing an order meant taking one card
   out re-flowed every page after it — so a binder you had read once was a different binder
   afterwards, for no reason the game asks for.
2. **It filed single cards.** The deck is 100 faces x 4 copies. The unit a person files is the
   PLAYSET, and four copies in four separate pockets is four times the pockets and none of the
   meaning.

## The model

`bins` is a **sparse `Map`** of slot -> `{key, cards}`. Slot *k* is on page `floor(k/perPage)` and
may be **empty** — holes are the normal state of a half-full binder, not a violation. A bin holds up
to `binders.playset` (4) copies of a **single key**, unordered among themselves. Close a bin and its
slot stays empty exactly where it was; nothing slides.

**Playsets do not split, and the model is what enforces it.** `place()` looks the key up before it
looks at the aim: if this binder already has a bin for that face with room in it, the card goes
THERE, wherever there is, and the pocket you aimed at is ignored. That is the same kind of rule as
"a pile cannot have a hole" — not a convenience, a state the representation refuses to hold. The
aimed slot only decides where a face NEW to this binder opens a bin; if that slot belongs to someone
else, the card takes the first free bin and the HUD says it was bumped.

**The aim is a question, not a destination.** `previewSlot()` is pure, and the carry marker, the `Q`
aim and the commit all go through it. So the green ghost stands on the bin the card will actually
land in — including the case where the pointer is over an empty bin and the answer is a bin three
rows away. A marker that points somewhere the commit then overrides is worse than no marker, and
this is the seam where that bug would live.

## A bin is drawn as a fanned stack

`binSeat(place, binder, row, col, depth)`. Copy 0 sits at the bin's **far** edge; each later copy
steps one **title band** toward the player and one card thickness up. Two consequences, both wanted:

- **Adding a copy never moves the copies already there.** The bin reserves the whole playset's depth
  from the moment it opens, so a growing stack does not creep.
- **Copy `d` covers copy `d-1` from its title band down**, so every copy shows its name and the
  front one shows its picture.

The far edge is `-Z`, which is where a card's own name band lands once the atlas UVs are applied, so
the exposed strip is genuinely the title and not the flavour text. `titleFrac` is 0.13 — a trading
card's name band is about an eighth of its height, and 0.13 leaves a little margin.

Pulling the **middle** copy out re-seats the ones above it, because the fan is read off the array
index: the stack closes up. Pulling the front one leaves the rest untouched.

## The page grew, and the shelf had to grow with it

Everything is still derived. A bin is `1 + (playset-1) x titleFrac = 1.39` cards deep:

| | v4 | v5 |
|---|---|---|
| bin depth | 96.0 mm | **130.3 mm** |
| page (3 rows) | 288 mm | **391 mm** |
| header band | 32.6 mm | 31.9 mm (deliberately held) |
| whole page quad | 321 mm | **423 mm** |
| shelf board `d` | 360 mm | **460 mm** |
| `rail.cz` | -0.600 | **-0.650** |

The header is a fraction of a *bin*, and the bin got 39% deeper, so the raw fraction is scaled back
by `cardH / stackD` to keep the band the size it was. And the board needs `pageD + 2 x headD`, not
`pageD + headD`: the board is symmetric about `cz` while the page hangs BACK from it by the whole
header. That is the same arithmetic that made v4's pages hang 39 mm off the back of the shelf, and
it caught this pass too — the headless check asserts it now rather than leaving it to the eye.

The empty well is drawn with the four copy positions **ruled across it**, faintly where a copy
already covers them and brighter where one does not. So a bin says how many cards it is for before
it holds any, and "two of four" is readable off the page itself instead of by counting the cards
standing in it.

## What the scoreboard counts changed

The binder's unit is the bin now, so the header band reads `complete/bins` and the HUD reads
`N playsets · M/400 filed · K misfiled`. **Cards filed is the effort; playsets completed is the
progress**, and they are not the same curve — a binder can gain forty cards and no playsets.

## Verified 2026-08-20

`scrap_scripts/js/09_binder_bins_check.mjs`, **31 of 31**, by calling `core/` directly with a
stand-in 70-face corpus (node runs the whole thing; there is no three.js in `core/`):

| case | expected | got |
|---|---|---|
| four copies aimed at four *different* bins | all in one bin | ✓, bin 2 (the first aim) |
| a second face, then pulled out | bin closes, hole stays, first playset does not move | ✓ |
| pull the front copy of a full playset | others keep their depths, `complete` 1 -> 0 | ✓ |
| re-file that copy aimed at bin 40 | rejoins its own bin | ✓, bin 2 |
| pull a *middle* copy | the fan closes to depths 0,1,2 | ✓ |
| aim at a bin another face owns | bumps to first free, reports `bumped` | ✓, bin 0 |
| a W card into the U binder | accepted, verdict `wrong` | ✓ |
| preview vs commit, playset on an unviewed page | agree; `onView` false | ✓, bin 2 on p1 |
| the fan's z-steps | exactly one title band each | ✓, 11.44 mm |
| the fan against its bin | fits inside `pocketD` | ✓ |
| hit-test the back copy / front copy / header | own bin / own bin / binder with slot -1 | ✓ |
| board vs page quad, board vs table edge | fits / clears | ✓ |
| `assertOnePlace` · `assertNoHoles` · `assertBins` | clean | clean |

Then in the browser, against the real atlas: the White binder filled to **10 bins — 6 complete
playsets, partials of 3, 2 and 1, and one deliberate misfile**. Every bin one key. Top-down, all
four titles of a full playset are legible and each stack sits clear inside its own well. Carrying a
fourth copy with the pointer over **empty bin 10**, the green marker stood on **bin 8 at depth 3**
and the HUD read `White: joins its playset (4/4), bin 8 — home` — the aim resolving through the same
function the commit uses, which is the whole point of making `previewSlot` pure.

## A gotcha the check found first

`unfile()` is the *internal half* of `grab()`: it takes the card out of the binder and does not put
it anywhere. A test that calls it directly and then runs `assertOnePlace()` fails — correctly, on a
card that is in zero places. Likewise `makeCards()` builds the deck but places nothing, so
`assertOnePlace` fails on an undealt card. Both are the invariant working; both look like bugs in
the module the first time you see them. Deal first, and always put back what you unfile.

## The plain gesture is the common one

Panda, playing v5: *"left clicking seams broken"* — then, a moment later, the diagnosis:
*"swap shift click and click, shift click should inspect and click should pickup"*.

Left-click was not broken. Driven with real `PointerEvent`s it did exactly what it was written to
do: open the preview overlay on the card under the pointer. That is the useful part. **A binding
that produces the wrong result reliably is indistinguishable from a broken button**, and the
in-code justification ("a click never disturbs the card it opens") was defending the *mechanism*
while the *mapping* was backwards.

Picking a card up is what you do four hundred times in a run. Looking closely at one is what you do
when something surprises you. Those were the wrong way round — the common verb behind a modifier
and a modal overlay on the bare click.

| | before | after |
|---|---|---|
| click a card | preview overlay | **into the hand** |
| shift-click a card | into the hand | **preview overlay** |
| drag | carry | carry |
| shift-drag | into the hand | **carry** — shift no longer diverts a drag |

**Shift stopped diverting the drag on purpose.** It now selects INSPECT, and inspecting is a
click-only verb: you cannot drag a close look at something. Leaving shift-drag as a second route
into the hand would have kept a modifier meaning two unrelated things depending on how far the
pointer travelled.

## Right-drag pans in the plane of the table

Panda: *"instead of right being flip, right should be pan in the plane of the table. (opposed to
the plane of the camera view.)"*

`pan()` slides the rig target along the camera's own right and up vectors. The up vector has a
vertical component at every pitch except straight down, so a camera-plane pan **lifts the target
off the table** — measured at pitch 0.80, an 80 x 60 px drag moved the target 131 mm upward, which
reads as the whole room sinking while you are trying to move sideways across it. Correct for
framing a scene; wrong for working on a flat surface.

`panTable()` reads its ground basis off the **yaw**, not off the camera matrix — deliberately, since
the matrix's up vector is exactly the part that must not contribute. Screen-right maps to
`(cos yaw, 0, -sin yaw)`, screen-down to the ground forward `(-sin yaw, 0, -cos yaw)`. Both are unit
vectors already, so there is nothing to normalise and no degenerate case at top-down — which is
where a camera-space pan is the one that misbehaves. Signs match `pan()`, so the table follows the
cursor rather than the camera flying the other way.

Both pans are kept, because they are genuinely different moves: middle-drag orbits, shift+middle
pans in the camera plane, right-drag pans flat.

**Right-click did not go away, and flip did not need it.** `F` has flipped the card under the
pointer since v4; the right-click flip was a duplicate. What right-click keeps is "set the carried
card down dead", and it survives because the button now uses the same click-is-not-a-short-drag rule
as the left one: pan promotes on the first move past `DRAG_PX`, so a press that never moved is still
a click.

**Verified 2026-08-20** through real `PointerEvent`s dispatched at pixels resolved by raycast:

| case | expected | got |
|---|---|---|
| click a card | into the hand, no overlay | ✓ `to hand — ordinal 1 of 2` |
| shift-click a card | overlay opens, hand unchanged | ✓ |
| shift-drag a card | carries — does NOT go to the hand | ✓ carrying, hand unchanged |
| camera-plane pan at pitch 0.80 | target y moves | 0.742 -> 0.873 (the complaint) |
| right-drag at pitch 0.80 | target y **exactly** unchanged, x/z move | ✓ y held, xz moved 0.38 m |
| right-drag 2.2 px, then 4.5 px | nothing moves (under `DRAG_PX` 5) | ✓ target byte-identical |
| right-drag 15 px | pans | ✓ |
| right-click while carrying | set down dead, `throwScale` restored | ✓ 0.16, `assertOnePlace` clean |

One note for the next person writing a check like this: the first version of the sub-threshold test
dispatched an 11 px move and reported a failure. `DRAG_PX` is 5. **The test was wrong, not the
code** — read the constant before believing the assertion.

## The hand is drawn like an FPS gun

Panda: *"the player hand should be rendered always in front, like an fps gun."*

The hand has been laid out in **camera space** since v3, so it holds its place on screen while the
table is orbited. But it was drawn out of the **same instanced mesh as every table card**, with
ordinary depth testing — so it was in front of the world only when it happened to be nearer the eye
than the world was. Dolly in past the hand's 0.46 m, or tilt down over a deep heap, and the table
cut straight through the cards you were holding. Measured: at `dist` 0.36 and pitch 1.30 the camera
sits **0.349 m** above the table, inside the hand's own distance, and the hand vanished completely
behind the heap.

The fix is the one a first-person game uses, for the same reason — the gun is not in the world, it
is held in front of your face:

- **A second, tiny pair of instanced meshes**, capacity `hand.limit` (ten instances, not four
  hundred), with `depthTest` and `depthWrite` both **off** and `renderOrder` 12. They draw last,
  against nothing, and write nothing back.
- **Shadows off.** A card held in front of your face is not in the room and must not drop a shadow
  on the table it is floating over.
- **Instance index IS the fan's paint order.** With no depth buffer to arbitrate, instances draw in
  index order, and instance `k` is hand ordinal `k` — so later ordinals paint over earlier ones by
  construction. (The per-ordinal 0.35 mm nudge along the view axis is kept anyway: it costs nothing
  and keeps the layout honest if these ever go back into a depth-tested pass.)
- **The two coincident quads still resolve without depth**, because they are single-sided and face
  opposite ways: whichever one the camera can see, the other is back-face culled before the question
  of who is in front can arise. That is the same property that made a card two quads in the first
  place, and it is nice that it survives having the depth buffer taken away.

Three things had to move with it. `sync()` now calls `hideInstance()` on hand cards rather than
`continue`-ing past them, or the main mesh keeps the last matrix and the card goes on drawing on the
table where it was picked up — the same stale-matrix trap as a card on a closed binder page. The
hover and carry **outlines** went from `renderOrder` 5 to 20, because an outline the card draws over
is not an outline. And the **insertion ghost** turns its depth test off only while it is the gap in
the hand; as a binder pocket marker it is genuinely in the world and should be hidden by whatever
stands in front of it.

Cost: **exactly two more draw calls**, whatever the framing — the hand pass is one instanced mesh
per face. Measured dollied in over the table: 10 calls / 1688 tris against 8 / 1536 before. At the
default view it is 21, because all seven binder pages are in frustum there and were being culled in
the close shot; the number that is stable is the **+2**, not the absolute.

## The pick has to agree with the paint, and it did not

Making the hand draw on top immediately broke picking, and the reason is worth keeping.

`pickUnderPointer` used to raycast one list and take the nearest hit, on the stated grounds that
"because the hand is drawn nearer the camera than the table it wins naturally without a special
case." That sentence stopped being true the moment the hand started drawing on top **regardless** of
distance: a table card closer to the eye would win the raycast while the hand was the thing visibly
under the cursor. **The hand is now tested first and not by distance** — the pick rule matches the
paint rule, which is that whatever is drawn last is what you are pointing at.

## `InstancedMesh` caches its bounding sphere, and nothing invalidates it

And then picking was *still* broken — 0 hits on a hand that was plainly on screen.

`InstancedMesh.raycast` rejects the ray against `this.boundingSphere` **before it looks at a single
instance**. It computes that sphere once, lazily, on the first raycast, and caches it forever.
Nothing invalidates it when the instance matrices move, and in this room they move every frame.

It had bitten twice, and only one of the two was new:

| mesh | cached radius | consequence |
|---|---|---|
| the hand pair | **-1** (three's empty sphere) | first ray was thrown while `count` was 0 → the hand drew perfectly and was **completely unpickable** |
| the main pair | 0.7322 m about (0.092, 0.889, -0.145) | the outermost binder is **0.794 m** from that centre → a card filed into the White or Colourless binder **could not be picked back out** |

The second one predates all of this. It had simply never been raycast for: the bins work verified
filing through `world.fileIn` directly and unfiling through `world.grab`, never through a ray at a
screen pixel. A check that calls the model does not exercise the renderer's idea of where things
are — the same lesson as the elusive z-fighting, arriving from the other direction.

`invalidateBounds()` nulls the sphere wherever matrices are rewritten. The recompute is
O(instances) and only runs on a frame that actually casts a ray — a pointermove, not every frame.
After the fix the main sphere grew to **0.9589 m** and a card in the outermost binder picks; the
hand's is a real 0.1743 m and all nine ordinals are reachable.

**The general shape, which will recur:** a lazily-computed cache on a mutable thing, with no
invalidation hook, that fails *silently and only for picking*. Nothing renders wrong. Nothing throws.
The object is simply not there when you point at it.

## The working lip was above the cards lying on it

Panda: *"the working lip where cards don't spawn is too high and hides cards dropped on it."*

Arithmetic, not opinion. A card at level 0 has its face at `table.top + 1 x pitch` — one card
thickness up, because the quad **is** the card's face (see the counting-from-1 note above). At this
stock that is **0.370 mm**. The breathing strip was authored at a flat `0.0004` = **0.400 mm**. The
strip was thirty micrometres **above** the first card, so anything set down on it was drawn
underneath it and disappeared.

It is now `pitch / 2` — the height with the most room on both sides:

| | mm above table |
|---|---|
| the strip | **0.185** |
| a card at level 0 | 0.370 |

0.185 mm of clearance each way, about a hundred times the depth precision at this camera. Derived
from the same `pitch` core uses (`world.geomFor()`), so it cannot drift out of agreement when the
card stock or the drawn gap changes — an authored constant is exactly how it went wrong.

## Verified 2026-08-20

| case | expected | got |
|---|---|---|
| camera 0.349 m over the table, hand at 0.46 m | hand fully visible over the heap | ✓ (before: invisible) |
| fan overlap order | ordinal order, later over earlier | ✓ by instance index |
| hand cards in the main mesh | zero-scaled, not left stale | ✓ |
| hand meshes | no shadow, `depthTest` off, count == hand size | ✓ 9/9 |
| raycast over the hand | every ordinal pickable | ✓ 4149 hits, ordinals 0–8 |
| raycast a card in the OUTERMOST binder | picks the card | ✓ (before: nothing) |
| bounding radii after the fix | real, not -1 | hand 0.1743 · main 0.9589 |
| strip vs level-0 card | strip strictly below | ✓ 0.185 vs 0.370 mm |
| a card dropped on the breathing strip | visible, on top of the strip | ✓ |
| draw calls / triangles | exactly +2 over v5 | 10 / 1.7k dollied in (21 at the default view, 7 binder pages in frustum) |

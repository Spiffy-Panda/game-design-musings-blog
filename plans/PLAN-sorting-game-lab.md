# PLAN — sorting-game-lab (Sorting Game Lab)

**Status:** shipped v6 (2026-08-24) — hub (restructured: prototypes, tools, documents), the
description→IL live generator, **Room 01** (the racks) and **Room 02** (the card table: rewritten
around piles-as-data, then given a goal — 400 cards as playsets, seven colour binders, a play log
and a footage sync marker), then **v5** (2026-08-20: a binder became a set of bins, one playset
each, plus the input pass and the hand-in-front fix) and **v6** (2026-08-24: `LOCAL-DATA.md`, the
tracked recovery note for the gitignored corpus, and the `cards/` desync closed). Still no toolkit.
**Folder:** `../sorting-game-lab/` (HTML-first musing; folder == slug). Nav spec:
`../sorting-game-lab/SORTING-GAME-LAB.md` (mnemonic `SGL`).

## The premise

The tidy-the-shelf genre (arcane library, toy shop, wine cellar, grocer) ships one verb kit and
varies the skin. This musing holds the room roughly fixed and **edits the kit**. Which forces the
subject out of the code and into data — so the data spine gets built first, before anything is
playable.

The default kit under test, as the genre ships it:

- **Primaries** — P1 sort held stack · P2 find shelf for top item · P3 highlight same series ·
  P4 shelve any held item belonging on the target shelf · P5 grab N of the top held item's series.
- **Secondaries** — S1 hand size++ · S2 jump · S3 run.

P2, P3 and P5 are the same question at three scopes ("what counts as the same as this?"), which is
the taxonomy leaking into the kit and the reason the model came first.

## Shipped (2026-08-19) — v0: the data spine

- [x] **`index.html`** — the hub. The bet, the default kit, the item/series/collection model, the
      IL data-flow, cards for the two unbuilt pages, read-back claims `SGL.1`–`SGL.7`, and an
      explicit "not yet decided" block.
- [x] **`il.html`** — description → IL, live. Two-pane editor; edits regenerate on a 160 ms
      debounce; tree and raw-JSON views; copy; per-subject display vocabulary with authored plurals.
- [x] **`descriptions.json`** — the authored subjects, inlined into `il.html` at build time by
      `build-musing.py` (crokinole's `--sync` + stale-warning pattern, reused unchanged). Two
      subjects: the generated **dice** set and Panda's hand-authored **arcane library** excerpt.
- [x] **The IL contract fixed**: `item-sets` (named reusable slot lists) + `collections[]` →
      `series[]` → `items: {set}|{list}`. Strictly nested, one parent each, no tuples.
- [x] **Five invariant checks run on every keystroke**, the load-bearing one being *no axis word
      survives the arrow* — it walks the emitted IL and fails if any declared axis name (or
      `cross`/`omit`/`axes`) appears as a key. `SGL.4` enforced rather than asserted.
- [x] **Determinism assertion** — a button that generates twice and compares byte for byte
      (`SGL.7`). Cheap, and it is what makes a generated IL usable as a replay fixture.
- [x] Raggedness strip (series-per-collection bars) with copy that branches on generated vs
      hand-authored, so the hand-authored subject is not described as a grid it never had.
- [x] Registered in `../MUSING-CONFIG.json` with emblem + theme; landing row verified.

**Measured on the shipped dice subject:** 12 collections (16 − 4 omitted pairs), 68 series against a
full grid of 112, 476 items, all 7 colour names shared across more than one collection. The library
subject: 1 collection, 12 series, 64 volumes — and the checker flagged `vol-count-5` as declared but
unreferenced, which is true of the source data as authored.

## Decided during v0 (do not re-litigate)

- **`SGL.3`** Item ∈ exactly one series ∈ exactly one collection. A red-matte d4 and a red-matte d6
  are the same set; there is no mixing.
- **`SGL.4`** Material and finish are **one** axis. The cross is an authoring shortcut and dies at
  the IL boundary. An earlier draft that let group paths stay tuples was rejected by Panda.
- **`SGL.5`** Raggedness is **absence**, not an exclusion rule: mathematics has calculus, cooking
  does not, and there was never a grid to subtract from. This is the reason the intermediate
  enumerated file exists at all rather than the game evaluating rules at load.
- **`SGL.6`** "Set" is generic at any level of the hierarchy; `item-sets` is only its item-level use.

## Shipped (2026-08-19) — v1: Room 01, the playable room

`sorting-game-lab/prototype/` — **not published** (subfolder; `build-musing.py`'s
`glob("*.html")` is top-level only, verified). Run with
`py utils/python/serve_prototype.py --root sorting-game-lab/prototype`.

- [x] **Room 01** — a table, two racks (2 rows × 7 slots each), 28 dice: two collections
      (*Resin Matte*, *Copper Gloss*) × two series × `ttrpg-7`. Fixed camera, one screen.
      Both racks carry a **Ruby** — same colour, different finish — so "wrong shelf" is a
      mistake a player can actually earn.
- [x] **Pick and place only.** Left-click a die (table, floor, or out of a slot), left-click a
      slot to place it right or wrong, right-click to return it to the table. Hand size 1.
      Right-click claimed explicitly (`contextmenu` cancelled + `button === 2`); no
      `OrbitControls` loaded at all, so nothing fights for it.
- [x] **Physics.** Bounding-sphere solver at a fixed step: gravity, two support planes (table
      top inside its footprint, floor outside), pairwise separation, sleeping. Slotted items
      leave the sim — shelves are kinematic. Orientation is kinematic too, snapping to a
      face-down pose computed from the real mesh (dedupe verified: 4/6/8/10/10/12/20).
- [x] **Layer law enforced**: `core/` has no three.js, no DOM, no unseeded randomness;
      `render/` may import `core/`, never the reverse. Every rule test ran against `core/`
      alone.
- [x] **Everything authored in `data/scene.json`** — the IL, containers, placement rules,
      feedback verdicts, look, physics constants, die shapes. No code names a die, a colour, a
      finish or a shelf.
- [x] **The feedback dial is live in the HUD** and narrows the hover preview with it.
- [x] `utils/python/serve_prototype.py --root` (additive; SCC default preserved; refuses a root
      outside the repo) + a `sgl-prototype` launch entry.

**Verified:** seven placement cases against `core/` (anchor, wrong slot, correct slot, wrong
container via the twin Ruby, run collision, legal offset, narrowed dial → `not-home`), all
matching; a full correct sort scoring 17/17 home; pick/place/right-click through real
`PointerEvent`s and real raycasting; all seven die shapes clickable.

**Bug found and kept in `PROTOTYPE.md`:** the hand-built d10/d% was wound inside-out —
invisible with a `FrontSide` material, but `Raycaster` skips back faces, so those two dice were
unclickable while looking right. Masked by a first click test that happened to use a d20. Fixed,
and guarded by `assertOutward()`. The naive fix (reverse both halves) is also wrong: the two
halves wind opposite ways.

## Decided during v1 (do not re-litigate)

- **The three orders are total** — items in a series, series in a collection, collections in the
  world — and the IL already carries all three as array order. An item's address is `(ci, si, ii)`
  and flattens to one ordinal, so "misplaced" is a distance. **The generator must never sort.**
- **This dissolved `SGL.D1`.** With a total order the address is unique and *find shelf* is index
  arithmetic; there is no axis for a rack to be keyed on.
- **Container vocabulary:** `fixture` = ordered slots, `bin` = unordered slots, `container` =
  the union; the table is **neither** (it is the physics ground). Orderedness is the type
  discriminator. `case` rejected (JS reserved word); `box` rejected (collides with `THREE.Box3`).
- **The placement rule:** a *series* claims a contiguous run in slot order, on one container,
  reserving the full set. Item order strict, series order within the collection free, anchor
  fixed once any member is down.
- **Feedback granularity is a dial**, peer to the toolkit, and it substitutes for P2.

## Shipped (2026-08-19) — v2: Room 02, the card table

`sorting-game-lab/prototype/table.html` — **not published**, same subfolder rule as Room 01.
Run with `py utils/python/serve_prototype.py --root sorting-game-lab` (the *musing* root, not
the prototype one — the card atlas lives in `_local/`), then open `/prototype/table.html`.

Panda's brief: a test render of the table with the RoboRosewater cards, **no slots and no
fixtures in the scene**, to answer how it feels to move cards around, how they land on each
other, what a loose pile does, and what controls a stack needs if it is slotted, ordered and
cannot have an empty slot.

- [x] **The card corpus renders.** 361 Spiral Chaos faces out of the gitignored `_local/` drop
      via one mipmapped sprite atlas. **No card name, card text or image reaches a tracked
      file** — `data/table.json` points at a manifest path and nothing else.
- [x] **`core/plates.js` — a second solver, beside `core/physics.js`, not replacing it.**
      Cards are oriented rectangles with a thickness; contact resolves in one direction only
      (rest on the highest thing you overlap from above); **no lateral separation at all**,
      because dice must push apart and cards must overlap. Uniform XZ grid broad phase, SAT
      narrow phase, aggressive sleeping.
- [x] **`core/stacks.js` — the gap-free ordinal stack.** Dense array, splice-in / splice-out
      only, so a hole is **not representable**. `assertDense()` on every mutation.
- [x] **The hand is one instance of that stack**, permanently fanned at the near edge and
      re-centred as it grows. Shift-click sends a card to it; clicking one takes it back out
      and the hand closes behind it.
- [x] **Hold-drag carry with the feel on sliders** — carry height (1 cm by default: Panda asked
      for "close to the table"), follow lag, bank per m/s, bank clamp, throw on release, spin.
- [x] **Insert at an ordinal**, previewed as an open gap in a fanned stack and closed by the
      drop. `formStack` / `explode` cast between pile and stack.
- [x] **Three presets** — 40 cards (feel), 120 (crowd), 361 (stress, frozen on arrival so the
      render cost can be read apart from the sim cost).
- [x] **Telemetry block** with sim/draw split, awake/asleep/filed, SAT and support queries per
      substep, draw calls, triangles, atlas MB, and a copy-JSON button — because Panda's stated
      reason for the 361 run is the eventual engine decision.

**Measured (Windows desktop, 1248x950, 60 fps throughout):** 361 frozen — sim 0.10 ms, draw
0.67 ms, **9 draw calls, 5.8k triangles**; 361 all awake — sim 0.93 ms, 569 SAT + 203 support
queries per substep; 361 filed into one stack — sim 0.04 ms; that stack exploded — sim 3.30 ms.
Draw calls and triangles are **flat across every card count**. Caveats in `PROTOTYPE.md`: the
call count excludes the shadow pass, `sim` is the whole `world.step`, and a 361-card heap does
not fully settle (still ~89 awake after 6 s — it is genuinely still spilling).

**Bugs found and kept in `PROTOTYPE.md`:** (1) cards **tunnelled through each other** — a
0.31 mm card falls 6.4 mm per substep, so the post-integration support test reported the card it
had just fallen through as being *above* it; a card dropped dead centre on another landed
co-planar inside it while the census reported a healthy two-card pile. Fixed by sweeping the
test from the pre-integration height. (2) `carry.overStack` was never cleared on release, so a
stale stack id could survive into the next drop and throw.

## Decided during v2 (do not re-litigate)

- **A pile is a position; a stack is a list.** Not two presentations of one thing. A pile has no
  membership (it is *measured*, by connected overlap) and no ordinals; a stack has both, and its
  cards **leave the simulation** — the same seam Room 01 uses for slotted dice.
- **"No empty slots" is unreachable, not enforced.** It is a property of the representation.
  This is also why a stack is **not** a `fixture`: a fixture has a slot count and can be half
  empty, a stack's length *is* its membership.
- **The hand is not a special construct**, which is what makes "into your hand" and "onto a pile"
  the same verb with different targets.
- **`slump` is the term that makes a pile a pile** — without it cards agree on a common centre
  and build a tidy tower. It is a fudge on a slider, not a torque.
- **Addressing an ordinal costs table, and the cost scales badly.** The fan spends a fixed
  budget, so pitch falls from **26 mm per ordinal at 12 cards to 0.94 mm at 361**. Well-ordered
  and addressable are different properties.
- **A table stack fans toward the viewer, the hand fans sideways.** Both were forced: a hand
  fanning forward grows into whatever stack is nearest the near edge, and sideways is also what
  keeps each card's top-left corner (the name) visible.

## Shipped (2026-08-19) — v3: Room 02 rewritten, and the hub restructured

Panda played v2 and reported the failure the design had gambled on: **cards modelled as rigid
bodies skate like an air-hockey table and z-fight constantly.** Asked for a cheaper approach than
writing a special engine, and chose *piles are data + ballistic flight*.

- [x] **`core/plates.js` and `core/stacks.js` deleted.** Replaced by `core/piles.js` (the pile) and
      `core/flight.js` (a card while it is in the air, and nothing else).
- [x] **One structure, not two.** A pile is an ordered gap-free list with a pose and a
      `messiness` dial: 1 gives every card a seeded few-mm offset (a heap), 0 squares them up (a
      deck). A lone card is a pile of one; the hand is a pile laid out in camera space.
- [x] **No card at rest is simulated.** Height is `(k + 1) x pitch`, an exact integer step;
      position is pose + a jitter seeded on the card's own id. Skating and z-fighting are both
      structurally impossible rather than tuned away.
- [x] **Flight is interpolation, not integration.** The landing seat resolves at release and the
      card is inserted into its destination pile at that same instant, so the ordering is dense and
      correct throughout; only the drawn position follows an arc.
- [x] **A card is two coincident single-sided quads**, not a box plus an art plane 18 micrometres
      above it — which is what the z-fighting actually was.
- [x] **Ink-tight atlas UVs (manifest v2).** The packer never cropped; the manifest reported the
      whole padded tile, so the renderer drew the letterbox as card and squeezed the art 2.4%.
      Measured with `scrap_scripts/python/01_atlas_crop_check.py` before anything was changed.
- [x] **Camera controls** — orbit / pan / dolly / reset. Room 01's fixed camera was right for
      racks; a pile's height *is* its ordinal count, so one angle cannot report it.
- [x] **The hand as Panda specified it** — bottom-left, camera-local, `Tab` to collapse to the top
      card, wheel to scroll a window of ~8 cards at full pitch with the rest bunched at each end,
      and insertion at whichever card you drop on.
- [x] **Card preview on click** — an overlay drawn from the atlas bitmap; the card keeps its place
      and its ordinal. Click is distinguished from drag by a movement threshold, so a click never
      disturbs the card it opens.
- [x] **The hub restructured**: prototypes, then tools, then documents. Prototype and document
      sections are wrapped in `<!-- LOCAL-ONLY -->` markers that `build-musing.py` strips at publish
      time, so the local page is the whole page and publication is a subtraction.
- [x] **`serve_prototype.py` re-execs itself** under a newer interpreter when `python` is too old.
- [x] **Pile height LAYERS** — the second half of the z-fighting fix, found by Panda in play after
      the first pass shipped. Ordinals order cards *inside* a pile; nothing ordered the piles, so
      two overlapping piles were exactly coplanar (measured: 27 piles across 2 distinct heights,
      13 of 13 overlapping pairs coplanar). A pile now takes the lowest layer no neighbour is
      using. Zero coplanar pairs across 1763 overlapping pairs at 361 cards.
- [x] **Insertion at an ordinal is HAND-ONLY** (Panda). Table piles are scatter — drop and it
      lands on top; they no longer fan or preview. The hand opens a real gap where the card goes.
- [x] **Piles are FREE-FORM** (Panda). Every card owns its place; a pile is the set of cards that
      touch each other; joining moves nothing and a bridging card merges two piles. A diagonal
      smear of 11 cards measures one pile 57.6 x 35.6 cm.
- [x] **Height is a LEVEL, not a ladder.** One above the highest card actually overlapped, computed
      once at placement. This retired the whole layer/step/stride scheme from earlier the same day:
      overlapping cards always differ, same-level cards never overlap, and `assertNoCoplanar()`
      checks the property rather than the size of a fudge.
- [x] **The 361 run is one pile** without being told to be — the lattice spacing falls out of the
      count (130 mm at 40 cards, 44 mm at 361).
- [x] **The crop, properly this time.** The letterbox was 2 px; the real crop was the manifest's
      half-texel inset taken at the SMALLEST mip — 32 level-0 pixels a side, so every sprite drew
      its own middle 63% x 73%. Manifest v3 insets at level 0. The preview loads the 375x523
      original rather than the 176x240 tile.

**Measured (before → after):** 361 cards at rest 0.93 ms → **0.08 ms** (and "all awake" is no
longer a state); bursting a 361-card deck 3.30 ms/frame → a one-off 3.4 ms; draw 9 calls / 5.8k
triangles → **8 / 1.5k**. 60 fps throughout both. Squaring 361 up gives a 133.6 mm deck, which is
what 361 real cards are.

**Bugs kept in `PROTOTYPE.md`:** the first render after the rewrite shredded the table into streaks
— zero-thickness quads seated at `k = 0` sit exactly *in* the table's surface plane; the framing
then looked wrong and it was `grid-template-rows` letting the canvas stretch to 1248x1831 in a
950 px window, not the camera; and the hand's offsets were centred on its anchor, putting half of
it off-canvas where nothing can be clicked.

## Decided during v3 (do not re-litigate)

- **A pile and a stack are the same object.** `messiness` is the only difference. This supersedes
  the v2 entry that called them different kinds of thing.
- **A resting card is data, not a body.** For dice (Room 01) the resting state is a genuine
  physical result and the solver stays. For cards it is a list index, and the solver was buying
  nothing but two bugs.
- **`slump` was the skating.** Any lateral term added to stop cards agreeing on a common centre is
  a force with no off switch unless static friction exists to stop it — and static friction on thin
  plates is its own project.
- **The corpus keeps its own aspect.** The quad is built from the atlas's majority aspect, not from
  nominal 63x88 card stock, so nothing is ever squeezed to fit a figure.
- **Publication is a subtraction.** Local-only page sections are marked and stripped at build,
  never maintained as a second copy.
- **Only the hand takes a card at an ordinal.** A table pile is scatter and takes cards on top.
  Choosing an insertion index every time you put a card down is the opposite of "slowly sorting
  chaos", which is what the table is for.
- **A scripted verification reproduces the state it was written to reach.** The bugs Panda found
  after v3 shipped were invisible to a check that deals and measures, because they needed cards to
  have been *moved* first. Deal-and-measure is not play.
- **"I found a cause" is not "I found the cause".** The letterbox fix was real, shipped, documented
  — and 6% of a 37% problem. Re-measure the SYMPTOM after a fix, not the mechanism you changed.

## Shipped (2026-08-19) — v4: Room 02 becomes a playtest

Panda's brief: a test playthrough with **telemetry logging** and a **visual sync marker** (footage
captured in OBS); **100 cards as playsets of 4** (400); **binder pages split by WUBRG etc.**; a
**more chaotic** deal than the lattice; **two extra card lengths of table toward the player** that
get no cards; **hand size 10**, `q` drops the top card, `shift-q` drops the hand as a pile; and
**binds by key code, not character**, because Panda types Dvorak.

This is the first version of Room 02 with a **goal**. v0–v3 were feel; there is now something to be
right about, so there is something to measure.

- [x] **Playsets.** `makeCards(distinct, copies)` — 100 faces x 4. Copies differ only by an
      invisible id, which is what makes "have I already dealt with this one" a real question.
- [x] **`core/binders.js`** — seven binders (W · U · B · R · G · multi · colourless) on a shelf
      behind the table. A binder is a **dense gap-free list with a page size**; pocket *k* is
      ordinal *k*. Not a `fixture`: its page count is derived from its size, so a half-empty page
      is not representable the way a half-empty rack is.
      **Superseded by v5 — the binder is now a set of bins, not a list.** See below.
- [x] **A binder never refuses a card.** `verdict()` says `home` or `wrong` and the log keeps it.
      Room 01's twin Ruby, again: a destination that only takes correct answers measures nothing.
- [x] **`utils/python/build_card_index.py`** — joins the atlas's keys to the corpus XML's colour
      fields, writing a sidecar into `_local/` and refusing to write anywhere else (Rule 6). The
      script names no card.
- [x] **The chaotic deal.** 15 seeded heap centres, gaussian falloff, a **full turn** of yaw,
      18% loose. Replaces a lattice with a wobble.
- [x] **The breathing strip.** `room.table.d` is now the *playable* depth; `nearBreathingCards`
      adds two card lengths on the player's side that the deal never touches, and the table's
      centre shifts so the far edge and the binder shelf do not move.
- [x] **Hand capped at 10** — the eleventh is refused, not swapped out, and the refusal is logged.
- [x] **`Q` / `shift-Q`** — mouse aims, keyboard commits. One keystroke per card is what makes
      filing four hundred of them plausible.
- [x] **Every bind is `event.code`.** Verified both ways: `{code:"Quote", key:"q"}` is ignored,
      `{code:"KeyQ", key:"'"}` — what the physically-Q key sends under Dvorak — files the card.
- [x] **`core/telemetry.js`** — the play log. Two clocks (`t` monotonic, `wall` ISO) plus a frame
      index, NDJSON + a summary, downloaded from the page. **Card names withheld by default**
      (Rule 6); every row still carries `cardId` and `bucket`.
- [x] **The footage sync marker** — a 1 Hz pulse square + frame counter in the canvas corner, and
      a `\` **clap**: three frames of solid white, with the log naming the first white frame.
- [x] **`assertOnePlace()`** — a card is in exactly one of pile / hand / binder / carry. Two
      membership indexes is the shape that drifts; this is the check that catches it.

**Measured (Windows desktop, 1088x960 canvas):** 400 cards dealt as chaos → 5 piles, biggest 192,
**41 deep**. A scripted playthrough through the real input path filed **200 cards in 7.7 s with 0
refused pickups and 0 missed files** (178 home / 22 deliberately wrong), binders paging up to 6.
Frame cost with 400 cards and 200 filed: **58.5 fps min, 59.9 median**, model 0.00 ms, draw
0.82 ms, **19 draw calls, 1.7k triangles** — up from 8 calls for the shelf, its legs, the breathing
strip and seven binder pages, with the card corpus still one call. Log: 713 rows, every line valid
JSON, **zero rows carrying a card name** with the toggle off.

**Bugs found and kept in `PROTOTYPE.md`:** (1) pointing at a binder's own **label** — the most
obvious thing to point at — named no pocket, so `Q` threw the card back on the heap; the header is
now part of the hit region *and* its depth moved into `binderLayout`, so the drawn band and the
clickable band cannot disagree. (2) A binder page hung 39 mm off the back of its shelf, because the
header pushes the page mesh backwards by half its own depth and the board had been authored by eye.
(3) The `frame` on a sync marker is not the frame that flashes — a clap fires between frames, so
the white one is always the next one; cutting against the wrong number biases a whole session by
17 ms.

**Two harness bugs, kept because they cost more than the real ones:** a scan that pulled cards back
*out* of the binders (a filed card picks exactly like a loose one — which is how you fix a misfile,
and also how an over-eager grab near the shelf undoes work), and `Math.round` on probe coordinates
landing clicks on card *edges*, which took the pick rate from 200/200 down to 95/300 and read as an
input bug.

## Shipped (2026-08-20) — v5: a binder is a set of bins, and a bin holds a playset

Panda: *"each binder currently is one fixture, it should be a set of bins. So when you have a
playset it shows a stack of 4 cards on top of each other with the titles exposed. Each playset of
4 cards being allowed anywhere in the binder of its color."*

Room 01's vocabulary answers this exactly: a **fixture** has ordered slots, a **bin** has unordered
ones. v4's binder was a fixture — one dense list where pocket *k* was ordinal *k* — and that was
wrong twice. It ordered something the rules do not order (any playset may sit in any bin of the
right colour), and it filed single cards when the unit a person files is the playset.

- [x] **A binder is a set of bins.** `bins` is a sparse `Map` of slot -> `{key, cards}`. Slot *k*
      lives on page `floor(k/9)` and may be **empty**; holes are the normal state of a half-full
      binder, not an error. Nothing shuffles when a bin closes.
- [x] **A bin holds one playset** — up to `binders.playset` (4) copies of a **single key**.
- [x] **Playsets do not split.** `place()` looks the key up first: if the binder already has a bin
      for that face with room, the card goes THERE, wherever there is, and the aimed pocket is
      ignored. The model refuses to represent a split playset the way a pile refuses to represent
      a hole — not a convenience, a constraint.
- [x] **The aim is a question, not a destination.** `previewSlot()` is pure, and the carry marker,
      the `Q` aim and the commit all go through it, so the green ghost stands on the bin the card
      will actually land in. Aim at a bin someone else owns and it bumps to the first free one and
      says so; the page has drawn a corner tick on that bin all along.
- [x] **A bin is drawn as a fanned stack.** Copy 0 sits at the far edge, each later copy steps one
      **title band** (`titleFrac` 0.13 of card height) toward the player and one thickness up. So
      every copy shows its name and the front one shows its picture: a filled bin says "this face,
      four of them" at a glance. Adding a copy never moves the ones already there, because the bin
      reserves the whole playset's depth from the moment it opens.
- [x] **Geometry stayed derived.** A bin is `1 + (playset-1) x titleFrac` cards deep = 130.3 mm, a
      page 391 mm + a 32 mm header, so the shelf board went 360 -> 460 mm and `rail.cz` -0.600 ->
      -0.650. The board is symmetric about `cz` while the page hangs BACK by the header, so it
      needs `pageD + 2 x headD`, not `pageD + headD` — the same arithmetic that made v4's pages
      hang 39 mm off the back.
- [x] **`assertBins()`** replaces `assertDense()` for binders: no empty bin kept, no bin over the
      playset size, no card twice, and the three indexes (`bins`, `slotOfCard`, `keySlots`) agree.
- [x] **The scoreboard counts playsets.** `complete/bins` on each binder's header band and in the
      HUD; cards filed is the effort, playsets completed is the progress, and they are different
      curves.

**Verified 2026-08-20** — `scrap_scripts/js/09_binder_bins_check.mjs`, 31/31 by calling `core/`
directly: four copies aimed at four different bins all land in one; pulling a bin leaves a hole and
nothing slides; pulling one copy of a playset does not move the others and the stray rejoins its own
bin from anywhere; an occupied bin bumps and reports it; a wrong-colour card is still accepted;
preview and commit agree including the case where the playset is on a page the binder is not turned
to; the fan's z-steps are exactly one title band and the whole fan fits inside its bin; hit-testing
on the back copy, the front copy and the header all resolve correctly; the board fits the page and
clears the table. Then in the browser: 10 bins of the White binder filled to 6 complete playsets,
three partials (1/2/3) and one deliberate misfile — every bin one key, titles legible top-down,
and the carry marker correctly standing on bin 8 while the pointer was over empty bin 10.

### v5.1 — the input pass (same day)

Panda, playing it: *"left clicking seams broken"* → *"swap shift click and click, shift click should
inspect and click should pickup"*, and *"instead of right being flip, right should be pan in the
plane of the table. (opposed to the plane of the camera view.)"*

- [x] **Click picks up; shift-click inspects.** The swap. Left-click was mechanically fine — it
      opened the preview, which is what it was written to do — but a binding that reliably produces
      the wrong result is indistinguishable from a broken button. Pickup is the four-hundred-times
      gesture and inspect is the occasional one; they were the wrong way round.
- [x] **Shift no longer diverts a drag.** It selects INSPECT, which is a click-only verb, so
      shift-drag is simply a drag.
- [x] **`view.panTable()` — right-drag pans in the plane of the table.** `pan()` slides along the
      camera's own up vector, which has a vertical component at every pitch but straight down:
      measured at pitch 0.80, an 80x60 px drag lifted the target **131 mm off the table**. The new
      one takes its ground basis from the yaw, holds `y` exactly, and has no degenerate case at
      top-down — which is where a camera-space pan is the one that breaks. Both are kept: middle
      orbits, shift+middle pans in the camera plane, right pans flat.
- [x] **Right-click still sets a carried card down dead.** The right button now uses the same
      click-is-not-a-short-drag rule as the left: the pan promotes past `DRAG_PX`, so a press that
      never moved is still a click.
- [x] **Flip moved off the mouse entirely** — `F` has done it since v4, so the right-click flip was
      a duplicate and the button was free.

**Verified 2026-08-20** through real `PointerEvent`s at raycast-resolved pixels: click → hand;
shift-click → overlay, hand unchanged; shift-drag → carry; right-drag holds `y` exactly while moving
0.38 m across the table; 2.2 px and 4.5 px right-moves change nothing; 15 px pans; right-click while
carrying sets down with `throwScale` restored and `assertOnePlace` clean.

### v5.2 — the hand rides in front, and the lip stopped hiding cards (same day)

Panda: *"the player hand should be rendered always in front, like an fps gun. The working lip where
cards don't spawn is too high and hides cards dropped on it."*

- [x] **The hand gets its own pair of instanced meshes** — `depthTest`/`depthWrite` off,
      `renderOrder` 12, shadows off, capacity `hand.limit` (ten instances, not four hundred). It was
      already laid out in camera space; it was drawn in the world's depth pass, so it was in front
      only when it happened to be nearer the eye. Measured: at `dist` 0.36 the camera is 0.349 m over
      the table, inside the hand's own 0.46 m, and the hand vanished behind the heap entirely.
      Instance index is now the fan's paint order, so overlap is correct by construction. Costs
      exactly +2 draw calls.
- [x] **`sync()` zero-scales hand cards** instead of `continue`-ing past them — otherwise the main
      mesh keeps the last matrix and the card goes on drawing where it was picked up.
- [x] **Outlines moved to `renderOrder` 20** and the insertion **ghost** drops its depth test only
      while it is the gap in the hand (as a binder marker it is in the world and should be occluded).
- [x] **The pick is tested hand-first, not nearest-first.** The old comment claimed the hand "wins
      naturally", which stopped being true the moment it drew on top regardless of distance. The pick
      rule now matches the paint rule.
- [x] **`invalidateBounds()` — `InstancedMesh` caches its bounding sphere and nothing invalidates
      it.** `raycast` rejects the ray against that sphere *before* looking at any instance. Two live
      failures: the hand pair cached **radius -1** (first ray thrown while `count` was 0) so the hand
      drew perfectly and was completely unpickable; and the main pair cached **0.7322 m** around the
      dealt table while the outermost binder sits **0.794 m** away — so **a card filed into the White
      or Colourless binder could not be picked back out**, and had not been able to since before the
      bins work. After the fix: main 0.9589 m, hand 0.1743 m, both reachable.
- [x] **The breathing strip drops to `pitch / 2`.** A level-0 card's face is at `table.top + pitch` =
      0.370 mm; the strip was an authored 0.400 mm — **thirty micrometres above the cards lying on
      it**. Now 0.185 mm, maximum clearance both ways, derived from `world.geomFor()` rather than
      authored.

**Verified 2026-08-20:** hand fully visible with the camera 0.349 m over the table (before:
invisible); all nine ordinals pickable, 4149 hits; a card in the outermost binder picks (before:
nothing); strip 0.185 vs card 0.370 mm and a dropped card visible on it; +2 draw calls (10 / 1.7k
dollied in — 21 at the default view, where the seven binder pages are in frustum).

**Not verified:** Panda plays in **Firefox**; only Chromium is drivable from here. Neither fix is
browser-specific, but Firefox's middle-click autoscroll is worth an eye, since middle-drag orbits.

## Decided during v5 (do not re-litigate)

- **`playset` is a BINDER fact, not a deck fact.** It is how many copies a bin holds; a preset's
  `copies` is how many the deck contains. They may disagree — a deck of 2-ofs leaves every bin half
  full, which is legible, not an error.
- **A bin is the one unordered thing in Room 02**, and that is the point. Piles and the hand are
  ordered lists whose ordinals mean something; a playset's copies are interchangeable.
- **`keySlots` is a Set per key, not a single slot.** A face can legitimately occupy two bins — fill
  a playset, acquire a fifth copy. It does not happen in the 100x4 deck, and a model that would need
  rewriting the first time it did is not a model.
- **The binder always keeps one free bin.** If the last page is solid a blank one opens behind it,
  or `firstFree` runs off the end of the paper.
- **The bare gesture goes to the frequent verb.** Modifiers are for the occasional one. A binding
  that reliably produces the wrong result reads as a broken input, and no amount of testing the
  mechanism finds it — only playing does.
- **A pan in a room built around a flat surface should be flat.** Camera-plane panning is for
  framing; table-plane panning is for working. Keeping only one of them would have been the mistake.
- **The hand is not in the world.** It is held in front of the face, so it is drawn like an FPS gun —
  its own pass, no depth test, no shadow — and the pick order follows the paint order rather than
  distance. Anything that reasons about the hand by *where it is in space* will be wrong again.
- **A height that must agree with a card's must be derived from `pitch`.** Three bugs in this room
  have now come from a number authored next to the thing it had to agree with: the 18 µm art plane,
  the 0.0004 strip, and the half-texel inset at the wrong mip. The values were not careless; an
  authored constant simply has no way to notice when its neighbour changes.

## Decided during v4 (do not re-litigate)

- **A binder is a third place a card can be**, alongside a pile and the hand — not a kind of pile.
  A filed card has no place, no level and no pile, exactly as a slotted die leaves Room 01's sim.
- **Misfiling must be possible.** The verdict is recorded, never enforced. This is what makes the
  play log an instrument rather than a scoreboard.
- **Pocket geometry is derived from the card, and the card's aspect comes from the atlas.**
  Authoring pocket positions puts two sources of truth on the same number. (v5 leaned on this: the
  playset size and the title-band step went into the same derivation and the page resized itself.)
- **A hit region is part of the model, not the picture.** The header band's depth lives in
  `binderLayout` for the same reason: the moment they are authored separately they diverge, and
  the failure is silent.
- **Keys are positional.** `event.code` everywhere, and the HUD legend is a QWERTY drawing of a
  keyboard — read a few times, against keys pressed hundreds of times.
- **The hand's cap is a design element, not a guard rail.** A hand you can pour the table into is a
  second table you carry around, and it removes the choice the hand exists to force.
- **Two clocks and a frame index, always.** `performance.now()` for alignment, a wall clock for
  finding the take, and a frame index because that is the only unit footage has.

## Shipped (2026-08-24) — v6: the recovery note for everything that cannot be pushed

Housekeeping pass before the first commit of this musing. Nothing about the rooms changed.

- [x] **`sorting-game-lab/LOCAL-DATA.md`** — tracked reproduction notes for the gitignored
      `_local/` tree (247 MB). Splits it into three tiers by *whether a clone can rebuild it*:
      the raw drop (~215 MB, only Panda can supply), the atlas (41 MB, one command, deterministic),
      and the session's generated card sets (~88 kB, model output — not reproducible at all).
      Carries the rebuild commands, the expected geometry, and what still works without any of it.
- [x] **Both reproduction claims verified before being written down**, via
      `utils/python/verify_local_corpus.py`: all seven atlas mip levels on disk match
      their recorded sha256, and re-running `build_card_index.py` reproduces the committed
      sidecar byte-for-byte (67,983 bytes). The manifest's checksums are a usable rebuild target,
      not decoration.
- [x] **`cards/` documented** in the nav spec and the README. The XSLT viewer had been built and
      then referenced by nothing tracked — its only inputs live in `_local/`, so from a checkout
      it read as an orphan. A Rule 3 desync, found by grepping the staging set for its own name.
- [x] **The Rule 6 line in the nav spec was wrong** and is fixed. It said "everything except the
      two `.md` files deploys"; there are now three `.md` files and three subfolders, and what
      actually governs is that `build-musing.py`'s `glob("*.html")` is top-level only.
- [x] **Rule 6/7 gate sweep run over the whole staging set** —
      `utils/python/check_corpus_leak.py`, 570 corpus card names + the identity terms
      against the staging set. Clean.

### Decided during v6 (do not re-litigate)

- **The provenance note cannot live only inside the quarantine.** `_local/spiral-chaos/README.md`
  held the drop's entire provenance and structure, and it is gitignored, so it vanishes with the
  data it describes. The tracked note is the durable copy; the one inside `_local/` stays as the
  working scratch.
- **Aggregate counts about a corpus are not the corpus.** `LOCAL-DATA.md` carries record counts,
  colour/rarity distributions and field lists so a re-staged drop can be recognised as the same
  one. Those are facts *about* the work, substitute for it in no market, and name no card — which
  is exactly why the verification numbers are tracked and the thing they verify is not.
- **The sweep reads the identity terms out of `CLAUDE.local.md` rather than hardcoding them.**
  A tracked Rule 7 checker containing the dead name would be the leak it exists to catch.
- **Single-word card-name hits are filtered against `git grep HEAD`.** The corpus has cards
  called "Green", "Death", "Square" and "Research"; matching those flagged every design doc in
  the repo. A single word HEAD already used is ordinary English, not evidence. Multi-word names
  are always reported.

## Open

- [ ] **The toolkit schema.** P1–P5 and S1–S3 as data — each an operator over
      `(heldStack, world) → (world, cost)` — editable, saveable, replayable against a frozen IL.
      This is the actual instrument; Room 01 is the bench it sits on.
- [ ] **Shelf space as a variable** (Panda named this explicitly). Round one is slots == items
      exactly, which is the **harshest** setting for the contiguous-run rule, not the gentlest:
      zero slack means one wrong reservation strands items permanently. Next: slack, overflow
      across containers, and a bin in the room.
- [ ] **A second item-set.** With one `ttrpg-7` in play the reserve-the-run-length guess cannot
      be exercised at all (measured: 0 of 28 ambiguous, against 36 of 64 for the library
      subject). A four-die starter set is four lines of JSON and no code.
- [ ] **`SGL.D2` — is the union noun `container` or `holder`?** `container` is in the code; its
      only costs are CSS `@container` queries and grep noise. Cheap to rename now, annoying later.
- [ ] **A second subject** exercising a taxonomy that is neither a clean cross nor a single
      hand-authored shelf — the wine cellar is the obvious candidate (region nests, vintage is
      ordinal, producer crosses neither).
- [ ] **A real solver**, the moment anything is thrown or a rack can be knocked.
      `core/physics.js` and `core/plates.js` are the seam; the interface to keep is
      `add`/`step`/`advance`/`settled`/`deactivate`/`activate`.
- [ ] **Multi-card carry.** Hand size is one card in both rooms — the v4 hand holds ten, but they
      go in one at a time. Grabbing a whole pile, or a whole playset off a heap, is the next verb
      and the one that makes pile and stack really argue.
- [ ] **A better answer than the fan** for addressing an ordinal past ~30. Scrubbing,
      jump-to-ordinal, search — all untried.
- [ ] **Wiring Room 02 to the taxonomy.** Half-closed by v4: Room 02 now sorts by a real corpus
      field (colour), through `utils/python/build_card_index.py`. It still does not load the **IL**
      — the binders read one flat `bucket`, not a collection/series/item address — so the taxonomy
      spine and the playable room remain two separate things.
- [ ] **A second sort axis.** The index already carries `cmc`, `maintype` and `rarity` and nothing
      reads them. Colour *then* cost is the first thing a real collection asks for, and it is the
      cheapest test of whether a binder should be a nested address rather than a flat bucket.
- [ ] **Scoring the sort.** The play log records every `file` with its verdict and every
      `hand-full`; nothing turns that into an error rate, a per-colour profile or a time-per-card
      curve. That analysis is the point of the log and currently lives outside this repo.
- [ ] **The engine question, at playset scale.** Panda's framing: 4 x 361 = 1444 cards. Nothing
      measured suggests the renderer would care; 1444 awake bodies in the solver is the real
      question, and Bevy is the named candidate. Gather more telemetry before deciding.

## Notes for the next session

- `descriptions.json` is the only hand-maintained copy. After editing it run
  `py sorting-game-lab/build-musing.py --sync` or the repo copy of `il.html` goes stale (a plain
  build warns loudly and publishes from the JSON regardless, so the site is never wrong).
- The generator lives in `il.html` as ~90 lines of plain JS. When the toolkit page needs the same
  transform, **do not duplicate it** — promote it to a shared module before writing the second copy.
- Machine note (2026-08-19): `python` on this box resolves to a stale **3.6.7** ahead of 3.12, so
  `.claude/launch.json`'s `local-server` entry fails to start. Use `py` until PATH is fixed.

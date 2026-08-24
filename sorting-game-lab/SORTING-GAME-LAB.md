# SORTING-GAME-LAB.md — agent-nav spec

**Rule 8 mnemonic: `SGL`.** Enumerated items on the published pages take the handles
`SGL.1`, `SGL.2`, … Inside this musing (or a chat scoped to it) the prefix is implicit —
reference items as `.4` or bare `4`. Qualify with `SGL.` only when crossing scopes.

Internal. **Not published** — `build-musing.py` copies only top-level `*.html` plus
`descriptions.json`.

---

## What this musing is

A **lab**, not a game. The shipped sorting games (an arcane library, a toy shop, a wine
cellar, a grocer) hand you the same verb kit and differ only in skin. The question this
musing exists to answer is what the *kit* does to the flow — so the toolkit is the
variable, and everything the toolkit acts on is data.

Two consequences drive every file here:

1. **The subject is never in the code.** Dice are the default subject, not an assumption.
   The taxonomy lives in a data file, and the same code runs a library, a cellar, a shop.
2. **There is an intermediate layer (the IL), and it is flat.** Authoring conveniences —
   crossing two axes, generating a product — resolve *before* the IL. Nothing downstream
   of the IL knows an axis existed.

## Layout

```
sorting-game-lab/
  index.html            the hub — landing page for all SGL content        (PUBLISHED)
  il.html               description -> IL live generator, dice-seeded     (PUBLISHED)
  descriptions.json     the authored set descriptions (single source)     (PUBLISHED, copied)
  build-musing.py       copies *.html; inlines descriptions.json into il.html
  emblem.svg            landing-row emblem
  SORTING-GAME-LAB.md   this file                                         (internal)
  README.md             human doc                                         (internal)
  LOCAL-DATA.md         how to restore _local/; what cannot be restored   (internal)
  cards/                XSLT 1.0 viewer for Cockatrice card XML          (NOT PUBLISHED)
  prototype/            three.js rooms + sims; see prototype/PROTOTYPE.md  (NOT PUBLISHED)
  _local/               third-party corpora + built atlases              (GITIGNORED, NEVER PUBLISHED)
```

`cards/` is a **subfolder, so it does not deploy** either. `collection.xslt` (+ the `card.xslt`
module it includes) renders any Cockatrice database, or several side by side via a `<comparison>`
manifest, straight in the browser through an `<?xml-stylesheet?>` PI — no build step and no
JavaScript. Its only inputs live in `_local/`, so it looks orphaned from a checkout; it is not.
Two traps it encodes, both in `LOCAL-DATA.md`: `document(@href)` needs its second argument or a
manifest silently renders empty, and browsers refuse the whole thing over `file://`.

`prototype/` is a subfolder, and `build-musing.py`'s `glob("*.html")` is top-level only, so
none of it deploys. Run it with
`py utils/python/serve_prototype.py --root sorting-game-lab` (Room 02 needs that root to
reach `_local/`; Room 01 works from either).

`_local/` is quarantined by `.gitignore` (`**/_local/`). It holds the **Spiral Chaos** cube —
361 RoboRosewater card faces rendered on real trading-card frames — plus the sprite atlas built
from them, **and now the colour index** built from the cube's XML by
`utils/python/build_card_index.py` (which refuses to write outside a `_local/` folder). None of
it has passed the Rule 6 gate and the raw drop never will. Room 02 renders and sorts from it at
runtime and writes nothing about it into any tracked file: no card name, no card text, no colour,
no image. Its **play log** withholds card names by default for the same reason — every row carries
a card id and a colour bucket, and neither identifies a card. Swap the atlas path in
`prototype/data/table.json` and the room runs on anything else; drop the index and every card
reads as colourless, which the page says out loud rather than hiding.

HTML-first musing (see `musing-tech-notes.md`): no `MUSING.md`; pages are self-contained,
open from `file://`, carry their own CSS and their own breadcrumb copy.

## The IL — the contract everything downstream reads

Three strict levels. **An item belongs to exactly one series; a series belongs to exactly
one collection.** No tuples, no axes, no cross products, no exclusion rules.

```json
{
  "item-sets": { "<set-id>": ["<item-name>", "..."] },
  "collections": [
    { "id": "1C", "name": "<collection name>",
      "series": [ { "title": "<series title>", "items": { "set": "<set-id>" } } ] }
  ]
}
```

- `item-sets` — named, reusable item-name lists. `vol-count-10` is ten volumes; `ttrpg-7`
  is the seven dice. The *slot list*, shared by every series that references it.
- `items` — `{ "set": "<id>" }` by reference, or `{ "list": [...] }` inline for a one-off.
- **"Set" is deliberately generic** — it names a group at any level of the hierarchy. A
  boxed run of seven dice is a set; so is a twelve-volume series; so is a subject shelf.
  `item-sets` is only the *item-level* use of the word.

The IL is tracked, diffable, and hand-writable. That is the point: when a toolkit's
run-length changes, you can point at the IL diff and say whether the taxonomy moved or the
tools did. A generated IL and a hand-typed one are indistinguishable to the loader.

## The description — the authoring layer above the IL

`descriptions.json` holds one entry per subject. Two forms, and the generator accepts both:

- **Hand-authored** — `collections` is an **array**. Passed through unchanged. This is the
  general case, because most taxonomies do not cross: mathematics has calculus, cooking
  does not, and there is no product to subtract from.
- **Generated** — `collections` is an **object** carrying `cross` / `name` / `omit`, plus a
  sibling `series` object carrying `cross` / `title` / `items` / `omit`. Used when a subject
  happens to be mostly orthogonal (dice: material x surface x colour), purely to save typing.

```json
"axes":        { "<axis>": ["<value>", "..."] },
"collections": { "cross": ["<axis>", "..."], "name": "{axis} {axis}", "omit": [ {"<axis>": "<value>"} ] },
"series":      { "cross": ["<axis>"], "title": "{axis}", "items": "<set-id>",
                 "omit": [ {"<axis>": "<value>"} ] }
```

**`omit` semantics:** an entry is a *partial assignment*. A candidate is dropped when it
matches every key named. Series omissions may name collection axes as well as series axes,
which is what makes the tree ragged in both directions (copper comes in no ivory).

**`vocabulary`** renames the three levels for display only (`finish` / `colour` / `die`;
`subject` / `series` / `volume`). It never reaches the IL.

## Data-flow law

```
descriptions.json  --(generate, deterministic)-->  IL  --(load)-->  round
      tuples live here                          no tuples        no tuples
```

Nothing below the arrow may reintroduce an axis. If a tool needs to ask "same series?", it
compares series identity in the IL — it does not compare colour.

**The generator is deterministic and unseeded**: same description, same IL, byte for byte,
in declaration order. That is what makes the IL usable as a replay fixture when the
toolkit changes underneath it.

## Where the design conversation stands

Settled:

- Items / series / collections are strictly nested, one parent each.
- Material and finish are **one** axis, authored as a product minus the pairs that don't
  exist — an authoring shortcut only.
- Tuples do not reach the IL.
- The IL needs an intermediate enumerated file rather than live rules, because the general
  case has no product at all.

Settled 2026-08-19, second pass:

- **The three orders are total.** Items are ordered in a series, series in a collection,
  collections in the world — and all three are already carried by array order in the IL, so
  an item's address is `(ci, si, ii)` and flattens to one ordinal. "Misplaced" is therefore
  a *distance*, not a boolean. Consequence: **the generator must never sort**, and
  declaration order is semantic rather than incidental.
- **This dissolved the old "which axis is the rack keyed on" question.** With a total order
  the address is unique and `find shelf` is index arithmetic. What replaced it is a *room*
  question — whether the container's slot count matches the item count — and Panda has
  named shelf space as a variable to test later.
- **Container vocabulary.** `fixture` := ordered slots. `bin` := unordered slots.
  `container` := union of the two. The table is **neither** — it is the physics ground.
  Orderedness is the type discriminator, not a flag. (`case` was rejected as a name: it is
  a JS reserved word. `box` was rejected: it collides with `THREE.Box3`, which the slot
  code uses.)
- **The placement rule.** A *series* claims a contiguous run of slots in slot order, all on
  one container, reserving the full set. Item order within the run is strict; series order
  within the collection is free. Once any member is placed, the anchor is fixed.
- **The world is physics-dominated.** Loose items are simulated bodies; slotted items are
  kinematic. Round one has pick and place only — no throwing, no toolkit, hand size 1.
- **Feedback granularity is a dial, not presentation.** `feedback.verdicts` substitutes for
  the *find shelf for top item* verb, so it belongs beside the toolkit and must be pinned
  before any toolkit measurement means anything.

Settled 2026-08-19, third pass (Room 02 — the card table, cards not dice, no fixtures at all):

- **~~A pile and a stack are different kinds of thing~~ — superseded the same day.** They are ONE
  thing, and after a second pass the thing is FREE-FORM: every card owns its own place, and a pile
  is simply the set of cards that touch each other. Dropping a card on a pile moves nothing — it
  plops where you let go and then discovers it has joined; a card bridging two piles merges them.
  Piles are therefore any shape, not blobs around a centre. A lone card is a pile of one.
- **Ordinals order the LIST; LEVELS are physical.** A card's level is one more than the highest card
  it actually overlaps, computed once at placement. In a squared-up deck the two coincide; in a
  sprawl they do not, and that is not a contradiction. This is also the whole z-fighting story:
  overlapping cards always differ in level and same-level cards never overlap, so it is a property
  that can be checked rather than a tolerance that has to be tuned.
- **Only the HAND takes a card at a chosen ordinal.** A table pile is scatter. Being asked for an
  insertion index every time you put a card down is the opposite of "slowly sorting chaos".
- **A card at rest is not simulated at all.** Height is `(k + 1) x pitch`, an exact integer step;
  position is the pile's pose plus a jitter seeded on the card's own id. Nothing integrates, so
  nothing can skate; separations are integer multiples, so nothing can z-fight. Both of those were
  real failures of the first build, and both were bought back by deleting the solver rather than
  improving it. Motion survives only for a card **in the air** (`core/flight.js`), which touches
  nothing and interpolates.
- **"No empty slots" is a property of the representation, not a rule.** A stack is a dense array
  whose only mutations are splice-in and splice-out, so a hole is not representable. This is why
  a stack is *not* a `fixture`: a fixture has a slot count and can be half empty; a stack's
  length *is* its membership, so "capacity" and "hole" are category errors against it.
- **The hand is not special.** It is one instance of the same stack, permanently fanned, at the
  near edge — which is what makes "into your hand" and "into a pile on the table" the same verb
  with a different target.
- **~~Cards need their own solver~~ — they need none.** `core/plates.js` is deleted. Room 01's dice
  keep `core/physics.js`, because for dice the resting state genuinely is a physical result; for
  cards it is a list index.
- **Addressing an ordinal costs table space, and the cost scales badly.** A stack has to fan to
  be aimable at all, the fan spends a fixed budget, so pitch falls from 26 mm per ordinal at 12
  cards to 0.94 mm at 361. Well-ordered and unaddressable are not the same property.

Settled 2026-08-20, fourth pass (Room 02 — binders as bins, and the first bin in either room):

- **A binder is a SET OF BINS, and a bin holds a PLAYSET.** Not a fixture. The v4 binder was one
  dense ordered list where pocket *k* was ordinal *k*, and it defended itself as "not a fixture"
  on the grounds that its page count was derived — which is true and beside the point. **The
  discriminator is orderedness**, exactly as this file has said since the first pass, and an
  ordered list was the wrong half of the vocabulary. The rule the game actually states is *any
  playset may sit anywhere in the binder of its colour*, and that is a bin.
- **A hole IS representable here, and that is the difference.** Piles and the hand cannot have one
  because their length is their membership. A binder bin can, and must: close a bin and its slot
  stays empty exactly where it was. Nothing slides, so a binder you have read once is still the
  same binder after you pull a card out of it to fix a misfile.
- **The unit that gets filed is the playset, not the card.** Four copies of one face live in one
  bin, and the model refuses to split them: a card whose face already has a bin here goes to that
  bin wherever it is, and the pocket you aimed at is ignored. Same species of constraint as "a pile
  cannot have a hole" — a state the representation will not hold, rather than a check that runs.
- **An aim is a question the destination answers.** Because the commit can override where you
  pointed, the marker has to be resolved through the same pure function the commit uses, or it is
  reporting a place the card will not go. Third time this project has met that shape
  (`carry.overStack`, the `aimAtHand` hint, now this): **a field the loop recomputes is not a field
  that is correct when it is read.**
- **Effort and progress are different counts.** Cards filed is effort; playsets completed is
  progress. A binder can gain forty cards and no playsets, so both are on the scoreboard.

Open (not yet decided, do not assume):

- The toolkit operator schema — the five primaries and three secondaries as data.
- Shelf space as a variable: what happens with slack and with overflow across containers.
  *(Half-answered 2026-08-20: there is now a bin in a room — Room 02's binder pages. What it has
  not answered is slack or overflow, because a binder simply opens another page.)*
- A second item-set, without which the reserve-the-run-length guess cannot be exercised.
- Whether the union noun is `container` or `holder` — `container` is in the code now; the
  only real costs are CSS `@container` queries and grep noise.
- **How you address an ordinal you cannot see, past about thirty of them.** The fan is one
  answer and it is measurably poor at scale. Scrubbing, jump-to-ordinal and search are all
  untried.
- **Whether a stack is ever a `fixture` in disguise.** Room 02 has no fixtures on purpose; if
  stacks and racks end up in the same room, whether they share a placement rule is open.
- **The engine question.** Room 02 gathers telemetry for it. Since the rewrite there is no solver
  to measure: 361 cards at rest cost 0.08 ms of seat arithmetic, the render is flat at 8 draw calls
  and 1.5k triangles, and cost is O(cards) matrix writes with no contacts at any count. Playsets
  (4 x 361 = 1444) are four times a number that is currently two hundredths of a millisecond.
  Numbers in `prototype/PROTOTYPE.md`.

## Rules that bind edits here

- **Rule 6** — every top-level `*.html` here deploys; the `.md` files and the `cards/`,
  `prototype/` and `_local/` subfolders do not (`build-musing.py`'s `glob("*.html")` is
  top-level only). Gate accordingly, and assume anything you add at the top level is public.
- **Rule 1** — `build-musing.py` anchors via `__file__`; no inline interpreter calls anywhere.
- **`descriptions.json` is the only hand-maintained copy of the data.** `il.html` carries a
  generated block; after editing the JSON run
  `py sorting-game-lab/build-musing.py --sync` so the repo copy opens correctly from disk.
  A plain build never writes to the source tree — it warns loudly and publishes from the JSON.

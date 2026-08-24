# DEV-LOG

Append-only. Newest entry on top. Absolute dates. This log records *why* — the
options weighed, what was tried, what would surprise the next person. Git history
records *what changed*. Write an entry before every commit (Rule 5).

---

## 2026-08-24 — The provenance note was inside the quarantine, and the XSLT viewer was documented nowhere

Housekeeping before the Sorting Game Lab's first commit. The interesting part is not the note
that got written — it is the two things found while working out what the note needed to say.

**The corpus's own README was gitignored.** `_local/spiral-chaos/README.md` held the entire
provenance of the drop: where it came from, that it is 385 Cockatrice records against 361 images,
the colour and rarity distributions, the two independent reasons it is held rather than used, and
the argument that Panda's proposed model-tier axis *is not present in the file* and needs a corpus
spanning multiple generations. All of it correct, all of it useful, and all of it inside
`**/_local/` — so it disappears with the 247 MB it describes. A clone of this repo got the atlas
loader, the missing-atlas notice, and no way to find out what was supposed to be there.

`sorting-game-lab/LOCAL-DATA.md` is the tracked copy. The organising idea is not "what is in
`_local/`" but **whether a clone can rebuild each part**, because that is the only question a
recovery note is actually asked. Three tiers: the raw drop (~215 MB, no fetch step, only Panda
can supply it), the atlas (41 MB, one command, deterministic), and the session's generated card
sets (~88 kB, model output — re-prompting gives different cards, so they are gone if lost). Only
the middle tier is a build product, which is a thing the folder's own layout does not make obvious.

**Both reproduction claims were run before being written down.** This mattered more than expected:
the natural thing to write is "rebuild it with this command", and that is a guess until someone
does it. `utils/python/verify_local_corpus.py` checks the two that are checkable — all
seven atlas mip levels on disk match the sha256 the manifest recorded for them, and re-running
`build_card_index.py` over the same inputs reproduces the committed sidecar byte-for-byte at
67,983 bytes. So the manifest's checksums are a live verification target for a rebuild rather than
decoration, and the note can say *exactly* that instead of "should be identical".

**`sorting-game-lab/cards/` was referenced by nothing tracked.** Two XSLT 1.0 stylesheets — a
whole browser-native card viewer with a comparison mode — and a grep for `xslt` across every
tracked `.md`, `.html`, `.py` and `.json` in the musing, the plans and `utils/` returned **zero
hits**. Not under-documented: absent. The cause is structural rather than careless — its only
inputs are the generated XMLs in `_local/`, which reference it by relative path from inside the
quarantine, so from a checkout it is an orphan pair of files with no visible consumer. Exactly the
kind of thing that gets deleted in a tidy-up two months from now. Now in the nav spec, the README
and this log, along with the two traps it encodes: `document(@href)` resolves relative to the
*stylesheet* unless given its second argument (a manifest beside its data silently renders empty),
and browsers refuse the whole arrangement over `file://`.

**The nav spec's Rule 6 line was wrong.** It read "everything in this folder except the two `.md`
files deploys". There are now three `.md` files and three subfolders, and the real rule is that
`build-musing.py`'s `glob("*.html")` does not descend — so what governs is *top-level `*.html`*,
not a list of exceptions that has to be maintained. A rule stated as a list of exceptions goes
stale the first time anything is added; stated as the mechanism, it cannot.

**The gate sweep, and a filter it needed.** `utils/python/check_corpus_leak.py` checks
the staging set against 570 corpus card names plus the Rule 7 identity terms — 48 files, clean.
Two things about it worth keeping:

- It reads the identity terms out of the gitignored `CLAUDE.local.md` rather than hardcoding them.
  A tracked Rule 7 checker that spells out the dead name is the leak it exists to catch.
- The first run produced 32 hits, every one a false positive. This corpus contains cards called
  "Green", "Death", "Square", "Research" and "Creature", so a naive name match flags every design
  document in the repo — including `three.module.min.js`. The filter that works: a **single-word**
  name that already appears somewhere in `git grep HEAD` is ordinary English that happens to also
  be a card name, not evidence anything escaped. Multi-word names skip the filter entirely,
  because a two-word proper noun matching is not a coincidence. That distinction is the whole
  difference between a sweep that runs and one that gets ignored.

Rule 6 on the note itself: it carries build commands, field lists and aggregate counts. No card is
named, no card text quoted, no image embedded. Counts *about* a corpus are not the corpus and
substitute for it in no market — which is why the verification numbers are tracked and the thing
they verify is not.

---

## 2026-08-20 (later still) — The hand became an FPS gun, and a cached bounding sphere had been eating picks

Two asks from Panda: *"the player hand should be rendered always in front, like an fps gun"* and
*"the working lip where cards don't spawn is too high and hides cards dropped on it."* Both were
real, both were one-liners in principle, and one of them uncovered a bug that had been sitting in
the renderer since before the binders.

**The hand was in camera space but not in front of anything.** It has been laid out from the
camera's basis since v3 — that is what keeps it on screen while the table orbits — but it was drawn
out of the *same instanced mesh as every table card*, with ordinary depth testing. So it was in
front of the world only when it happened to be nearer the eye than the world. At `dist` 0.36 the
camera sits 0.349 m above the table, inside the hand's own 0.46 m, and the hand disappeared entirely
behind the heap. Panda's framing is the correct one and it names the fix: **a gun is not in the
world, it is held in front of your face.** So the hand got its own pair of instanced meshes with
`depthTest` and `depthWrite` off, `renderOrder` 12, shadows off, and capacity ten rather than four
hundred.

The pleasing part is what did *not* need solving. With no depth buffer to arbitrate, instances paint
in index order, and instance `k` is hand ordinal `k` — so the fan's overlap order is correct by
construction rather than by the 0.35 mm per-ordinal nudge that used to arrange it. And the two
coincident quads still resolve without any depth test at all, because they are single-sided and face
opposite ways: the culler settles it before the depth buffer would have been asked. That property
was introduced to kill z-fighting and it turns out to survive having depth taken away entirely.

**Then picking broke, and the first reason was my own stale comment.** `pickUnderPointer` took the
nearest hit "because the hand is drawn nearer the camera than the table it wins naturally without a
special case." That sentence stopped being true the instant the hand started drawing on top
*regardless* of distance. The hand is now tested first and not by distance, so the pick rule matches
the paint rule: whatever is drawn last is what you are pointing at. **A comment that documents an
invariant is a liability the moment you change the thing that made it hold** — it reads as
verification and it is only a memory.

**And then picking was still broken, and this one was worth the trip.** Zero hits on a hand that was
plainly on screen. `InstancedMesh.raycast` rejects the ray against `this.boundingSphere` *before it
looks at a single instance*, computes that sphere once, lazily, on the first raycast, and caches it
forever. Nothing invalidates it when the instance matrices move — and here they move every frame.
The hand pair had cached a sphere of **radius −1**, three's empty sphere, because the first ray was
thrown while `count` was still zero.

The main pair had the same disease and had had it for longer: a 0.7322 m sphere around the dealt
table, while the outermost binder sits **0.794 m** from that centre. **A card filed into the White
or Colourless binder could not be picked back out.** That predates the bins work entirely. It
survived because every check I ran filed through `world.fileIn` and unfiled through `world.grab` —
never through a ray at a screen pixel. Calling the model does not exercise the renderer's idea of
where things are. Same lesson as the elusive z-fighting, arriving from the opposite direction: that
one needed play because the scripted check reproduced the state it was written to reach; this one
needed the *renderer* in the loop because the model was right the whole time.

The shape to remember: **a lazily-computed cache on a mutable object, with no invalidation hook,
failing silently and only for picking.** Nothing renders wrong. Nothing throws. The object is just
not there when you point at it. After nulling the sphere wherever matrices are rewritten, the main
radius grew to 0.9589 and the outer binders are reachable again.

**The working lip was arithmetic.** A card at level 0 has its face at `table.top + 1 × pitch`,
because the quad *is* the card's face — 0.370 mm at this stock. The breathing strip was authored at
a flat `0.0004`, 0.400 mm. Thirty micrometres above the first card, so anything put down on it was
drawn underneath it. It is now `pitch / 2` = 0.185 mm, which is the maximum clearance in both
directions, and it comes from the same `pitch` core uses rather than from a constant — an authored
constant is precisely how it went wrong.

Three authored magic numbers have now caused three bugs in this room: the 18 µm art-plane offset,
the 0.0004 strip, and the half-texel inset taken at the wrong mip level. The pattern is not
carelessness about the values, it is that **a number authored next to the thing it must agree with
has no way to notice when that thing changes.**

Cost of the whole pass: exactly two extra draw calls — 10 instead of 8 dollied in over the table.
(At the default framing it reads 21, because all seven binder pages are in frustum there and were
culled in the close shot. The stable figure is the +2, not the absolute, and I nearly wrote the
absolute down as if it were.)

One thing I could not check: Panda is on **Firefox** and I can only drive Chromium from here.
Nothing in either fix is browser-specific — the strip was a physical ordering error and the bounding
sphere is three.js behaviour — but Firefox's middle-click autoscroll is the one thing in this room I
would want eyes on, since middle-drag is the orbit.

---

## 2026-08-20 (later) — "Left clicking seems broken" was a mapping, not a bug

Panda, playing the bins build: *"left clicking seams broken"*. It was not. Driven with real
`PointerEvent`s at pixels resolved by raycast, left-click did precisely what it was written to do —
open the preview overlay on the card under the pointer — and the overlay closed on the next click,
so nothing was even stuck.

**That is the useful part.** A binding that reliably produces the wrong result is indistinguishable
from a broken button, and I would not have found it by testing harder, because every test I could
write would have asserted the behaviour I had already decided was right. Panda's follow-up named it
in one line: *"swap shift click and click, shift click should inspect and click should pickup"*.

The mapping was backwards on frequency. **Picking a card up is what you do four hundred times in a
run; looking closely at one is what you do when something surprises you.** I had the common verb
behind a modifier and a modal overlay on the bare click. Worse, `app-cards.js` opened with a
paragraph defending "click is not a short drag" — a real and still-correct property of the
*mechanism* — while the *mapping* it was protecting was the wrong way round. Defending the
mechanism reads, at a glance, like having thought about the interaction.

Shift also stopped diverting a drag. It selects INSPECT now, and inspecting is a click-only verb —
you cannot drag a close look at something — so shift-drag is simply a drag. Leaving it as a second
route into the hand would have kept one modifier meaning two unrelated things depending on how far
the pointer had travelled.

**And right-drag now pans in the plane of the table.** Panda: *"instead of right being flip, right
should be pan in the plane of the table. (opposed to the plane of the camera view.)"* The existing
`pan()` slides the rig target along the camera's own right and up vectors, and the up vector has a
vertical component at every pitch except straight down — so it **lifts the target off the table**.
Measured at pitch 0.80: an 80x60 px drag moved the target 131 mm upward. That is right for framing a
scene and wrong for working on a flat surface, which is what this room is.

`panTable()` takes its ground basis from the **yaw**, not from the camera matrix — deliberately,
because the matrix's up vector is exactly the component that must not contribute. Screen-right is
`(cos, 0, -sin)`, screen-down is the ground forward `(-sin, 0, -cos)`, both already unit length, and
there is no degenerate case at top-down, which is where a camera-space pan is the one that breaks.
Both pans stay: middle orbits, shift+middle pans in the camera plane, right pans flat. They are
different moves and the room wants both.

**Flip did not lose anything.** `F` has flipped the card under the pointer since v4 — the
right-click flip was a duplicate, which is why the button was free to reassign. What right-click
keeps is "set the carried card down dead", and it survives because the right button now uses the
same click-is-not-a-short-drag rule as the left: the pan promotes on the first move past `DRAG_PX`,
so a press that never moved is still a click. One button, two readings, no race.

Verified through real events: click -> hand, shift-click -> overlay with the hand unchanged,
shift-drag -> carry, right-drag holds target `y` **exactly** while moving 0.38 m across the table,
a 2.2 px and a 4.5 px right-move change nothing at all, 15 px pans, and a right-click while carrying
sets down with `throwScale` restored and `assertOnePlace` clean.

One note against my own testing: the first sub-threshold check dispatched an **11 px** move and duly
reported a failure. `DRAG_PX` is 5. The test was wrong, not the code — and I nearly went looking for
the bug in `panTable` before reading the constant.

---

## 2026-08-20 — The binder was a fixture and should have been a set of bins

Panda: *"each binder currently is one fixture, it should be a set of bins. So when you have a
playset it shows a stack of 4 cards on top of each other with the titles exposed. Each playset of
4 cards being allowed anywhere in the binder of its color."*

Room 01 already had the vocabulary and I had used the wrong half of it. A **fixture** has ordered
slots; a **bin** has unordered ones. Yesterday's binder was a dense gap-free list where pocket *k*
was ordinal *k* — a fixture — and the module's own header comment argued at length for why it was
*not* a fixture, on the grounds that its page count is derived rather than fixed. That was true and
beside the point. The thing that makes a fixture a fixture is the **order**, and I had defended the
wrong property.

**Two failures, and the second one is the real one.**

The order was wrong because the rule does not order anything: any playset may sit in any bin of the
right colour. Nothing makes pocket 3 earlier than pocket 40. And an order you do not need is not
free — a dense list re-flows on removal, so pulling one card out of the middle silently rewrote
every page after it. A binder you had read once was a different binder the moment you fixed a
misfile.

But the deeper one is that it filed **single cards** when the unit a person files is the
**playset**. That was staring at me yesterday: I wrote `makeCards(distinct, copies)` and a whole
paragraph about how four identical copies are what makes sorting hard, and then built a destination
that had no idea two cards could be the same card. The deck knew about playsets and the binder did
not, and the join between them was the player's memory.

**So a bin holds a playset, and the model refuses to split one.** `place()` looks the key up before
it looks at the aim: if the binder already has a bin for that face with room in it, the card goes
there, wherever there is, and the pocket you aimed at is ignored. That is the same species of rule
as "a pile cannot have a hole" — not a convenience, a state the representation will not hold. The
aimed slot only chooses where a face NEW to the binder opens a bin.

**The aim had to become a pure function, and that is the part worth keeping.** Once the commit can
override where you pointed, a carry marker that draws under the pointer is lying. `previewSlot()`
mutates nothing, and the marker, the `Q` aim and the commit all call it — so the green ghost stands
on the bin the card will actually land in, three rows away if that is the answer. Same failure mode
as `carry.overStack` in the first Room 02 build and the `aimAtHand` hint after it: **a field that is
recomputed by the loop is not a field that is correct when it is read.** The fix each time was to
make one function the only place the answer exists.

**The fanned stack is the readout, not decoration.** Copy 0 at the bin's far edge, each later copy
stepping one title band (0.13 of card height) toward the player and one thickness up. Every copy
shows its name, the front one shows its picture, and adding a copy never moves the ones already
there because the bin reserves the whole playset's depth the moment it opens. The far edge is `-Z`,
which is where a card's own name band lands under the atlas UVs, so the exposed strip really is the
title.

**Geometry stayed derived and immediately proved why that matters.** A bin went from 96 mm to
130.3 mm deep, a page from 321 to 423 mm, and the only authored numbers that had to change were the
shelf board's depth and its z. Nothing about pockets moved, because nothing about pockets was
authored. The one place it bit: the board is symmetric about `rail.cz` while the page hangs *back*
from it by the whole header, so the board needs `pageD + 2 x headD` and not `pageD + headD`. That is
**exactly** the arithmetic that made v4's pages hang 39 mm off the back of the shelf. It is now an
assertion in the headless check rather than something to notice in a screenshot.

**What the scoreboard counts changed, and it should have.** The header band and the HUD now read
playsets completed over bins opened. Cards filed is the *effort*; playsets completed is the
*progress*, and a binder can gain forty cards without gaining a single playset. Reporting only the
card count would have hidden the one number the new model exists to produce.

**Verified** by `scrap_scripts/js/09_binder_bins_check.mjs` — 31 of 31 against `core/` directly,
node running the whole thing because there is no three.js down there — then in the browser against
the real atlas: ten bins of the White binder, six complete playsets, partials of three, two and one,
one deliberate misfile, every bin holding exactly one key. Carrying a fourth copy with the pointer
over an empty bin, the marker stood on the right bin and the HUD said why.

Two things the check found that look like module bugs and are not: `unfile()` is the internal half
of `grab()` and leaves the card in zero places, and `makeCards()` builds a deck it does not place.
`assertOnePlace()` fails loudly on both, which is the invariant working. Deal first; put back what
you unfile.

---

## 2026-08-19 (later still) — Room 02 gets a goal: playsets, binders, a play log, and a marker to cut footage against

Panda's brief was a list, but it has one shape underneath it: *give the room something to be right
about, then record what happens.* Up to v3 Room 02 answered feel questions — how does a card behave
when you move it. Feel questions are answered by looking. This is the first version where the
interesting output is a file.

**Playsets are not a bigger deck.** 100 faces x 4 copies is a genuinely different problem from 400
different cards, because two copies are identical in everything that shows and differ only by an
id you cannot see. "Have I already dealt with this one" stops being answerable by looking at the
card, which is most of what makes sorting a real collection tedious in the specific way it is.

**A binder is a dense list with a page size, and that is the whole model.** Pocket *k* is ordinal
*k*; pull a card out of the middle and everything after it shuffles back one pocket, across page
boundaries, immediately. It is deliberately **not** Room 01's `fixture`: a fixture has a slot count
and may be half empty, because a rack has a shape whether or not it is full. A binder's page count
is derived from its size. Same "no empty slots" property as a pile, same reason — a hole is not
representable — reached from the other end.

**The binders do not refuse a wrong card.** This was the one real design decision and it is Room
01's twin Ruby again: a destination that only accepts correct answers cannot measure anything.
`verdict()` says `home` or `wrong`, the log keeps it, the card goes in either way, and the drop
marker turns red first so the mistake is earned rather than sprung.

**Colour had to come from somewhere, and it could not come from a tracked file.** The atlas knows a
key and a UV rect. Colour lives in the corpus's Cockatrice XML, which is local-only.
`utils/python/build_card_index.py` joins them into a sidecar that lands inside `_local/` and
refuses `--out` anywhere else. Measured: 361 keys, **16 with no XML record at all**. Those sixteen
would bucket as `colourless` — not because they are, but because nobody knows — so the face
selection prefers matched keys. Sixteen unknowns quietly polluting the one bucket the whole thing
is measured on is exactly the kind of number that later "confirms" a design (see
`derivations-that-flatter-the-design`).

**The old deal was not a mess.** A lattice with 7.5 mm of jitter is a grid with a wobble: every
card the same distance from its neighbours, every heap the same size, sortable by sweeping left to
right without ever deciding anything. The chaos deal drops 15 seeded heap centres, sends each card
to one with a gaussian falloff, gives it a **full turn** of yaw instead of a sixth of a radian, and
leaves 18% loose. 400 cards now land as 5 heaps, biggest 192, **41 cards deep**.

**Two clocks in the log, on purpose.** `t` from `performance.now()` is monotonic and immune to the
wall clock moving; `wall` is coarse and re-settable but it is what a recording's filename is in.
Neither replaces the other. And **`frame`, because a video is a sequence of frames** — which is
where the one genuinely subtle bug lived.

**The sync marker's `frame` is not the frame that flashes.** A clap fires from a key handler, which
runs *between* frames, so the first white frame is always the next one — measured, marker at 5991,
white on 5992–5994. Logging only `frame` would put every cut one frame early: 17 ms, invisible on
its own and systematic across a session. The row now carries `flashFrame` as well and the HUD says
which one to use. This was found by watching the flash across real `requestAnimationFrame`
callbacks rather than trusting that the number logged was the number drawn — which is the same move
that v3 wrote down and is worth writing down again.

**The bug Panda would have hit in the first minute of play:** pointing at a binder's own coloured
label — the part that says which binder it is, and the most obvious thing on it to aim at — named
no pocket, so `Q` fell through to "drop it on the table". Silent, repeatable, and it undoes work.
The fix has two halves and both were needed: the header band is now part of the hit region and
means "file at the end", and its depth moved out of the renderer into `binderLayout`, because a
drawn band and a clickable band authored separately will diverge and the failure will be silent
again. General form: **a hit region is part of the model, not the picture.**

**Keys are bound by `event.code`, not `event.key`,** because Panda types Dvorak. Verified in both
directions with synthetic events: `{code:"Quote", key:"q"}` does nothing, `{code:"KeyQ", key:"'"}`
— which is what the physically-Q key sends under Dvorak — files the card. The cost is that the HUD
legend is a QWERTY drawing of a keyboard, which is the right trade: the legend is read a few times
and the keys are pressed hundreds.

**What the playthrough cost me was harness bugs, not room bugs.** Two, and both are the v3 lesson
arriving from the other direction — *a harness that plays badly reports the room as broken*:

1. The card-finding scan pulled cards straight back **out** of the binders, because "a card, not in
   hand" is also true of a filed card in a pocket, and the scan starts top-left, which is where the
   binders are. Twenty rounds: 200 files, 190 unfiles, net 10 sorted. It read as "filing does not
   stick". The room was right — a filed card picks exactly like a loose one, which is how you fix a
   misfile — *and that is worth knowing for real play, because an over-eager grab near the shelf
   undoes work.*
2. `Math.round` on the probe coordinates. The scan returns the **first** pixel where a card appears,
   which is by construction on a card's edge, so rounding clicked the pixel next door — table. Two
   thirds of the shift-clicks did nothing and it looked like an input bug. Exact float coordinates
   took the pick rate from 95/300 to 200/200.

Both were settled by asking the view directly what was under the pixel and comparing it against
what the app's own `hit` had resolved to, at the same instant. When the harness and the app
disagree, make them both answer the same question at the same moment; do not reason about which one
is lying.

**Measured, end state:** 200 cards filed through the real input path in 7.7 s with 0 refused
pickups and 0 missed files; 178 home / 22 deliberately wrong; binders paging to 6. 400 cards at
**58.5 fps min, 59.9 median**, model 0.00 ms, draw 0.82 ms, **19 draw calls / 1.7k triangles** —
up from 8 calls, all of it the shelf, its legs, the breathing strip and seven binder pages, with
the card corpus still one call. Log: 713 rows, every line valid JSON, **zero rows carrying a card
name** with the toggle off.

One caveat recorded in `PROTOTYPE.md` rather than buried: the log summary's `fps.min`/`p05` come
from the `perf` rows and therefore include any frame where *something* blocked the main thread — my
own pixel scans dragged it to 1 fps. The frame figures above are from a separate clean measurement.
Read the summary's minimum as "was anything stalling", not as the room's frame cost.

---

## 2026-08-19 (later) — Room 02 rewritten: the cards stopped being bodies, and a clobbered PATH turned out to be the other bug

Panda played the first Room 02 build and reported exactly the failure the design had gambled on:
*"modelling the cards as rigid bodies doesn't work. They skate around like on an air hockey table
and z-fight constantly."* Then asked the right question before authorising a fix — is there a
better, less expensive approach than writing a special engine?

There was, and it was a subtraction.

**Neither symptom needed a better solver.** The skating was `slump`: a lateral term that pushed a
card further off-centre whenever it landed off-centre, which is what stopped cards agreeing on a
common centre and stacking into perfect towers. With no static friction anywhere it never stopped
pushing — a table of frictionless bodies under a constant lateral force is *precisely* an air
hockey table. The z-fighting was not physics at all: every card was a solid box with its art plane
**18 micrometres** above the box's top face, against roughly 2 µm of depth precision at that
camera. A coin toss per pixel per frame.

**The insight worth keeping is that both were paying for a state a list already holds.** "This
card is lying on that card" is an ordinal. So a card at rest is no longer simulated: its height is
`(k + 1) × pitch`, an exact integer step, and its position is its pile's pose plus a jitter seeded
on its own id. Nothing integrates, so nothing can skate; separations are integer multiples, so
nothing can z-fight. `core/plates.js` and `core/stacks.js` are deleted.

**The unification came free and is the better half of the change.** The first build had two things
— an emergent physical pile and a data stack — plus casts between them. There is now ONE thing: a
pile is an ordered gap-free list with a pose and a `messiness` dial. At 1 every card takes a seeded
few-millimetre offset and reads as a heap; at 0 they square up into a deck. Tidying is one number
moving. A lone card is a pile of one, and the hand is a pile too — laid out relative to the camera
rather than the table, which is what makes "into your hand" and "onto that heap" the same verb.

**What still moves.** A dropped, thrown or dealt card is genuinely in the air for about a third of
a second and touches nothing while it is, so `core/flight.js` integrates nothing and collides with
nothing — it interpolates along an arc. The landing seat is resolved at release and **the card is
inserted into its destination pile at that same instant**, so the ordering is dense and correct
throughout the flight; only the drawn position interpolates. A flight can be cancelled mid-air and
the model is already right.

**Measured:** 361 cards at rest went from 0.93 ms (all bodies awake) to 0.08 ms, and "all awake" is
no longer a state a pile can be in. Bursting a 361-card deck went from 3.30 ms *per frame* to a
one-off 3.4 ms. Dropping the card body box took triangles from 5.8k to 1.5k and draw calls from 9
to 8. At playset scale (4 × 361 = 1444) there is nothing here to worry about — the cost is
O(cards) matrix writes with no contacts at any count.

**Three bugs found during the rewrite, and the first is the one I would fall for again.**

The new build's first render had most of the table's cards shredded into horizontal streaks. Every
instinct said "the instancing is wrong". The instance matrices were perfect — unit scale, correct
positions, `y = 0.7400` exactly. Which was the bug: the table's top surface is at 0.74, and a
zero-thickness quad at 0.74 is *in* it. `seatOf` counted the first card's face from `k = 0` when
the quad is the card's FACE and belongs one card-thickness up. Reading the data rather than
theorising found it in one query; theorising had already produced four wrong hypotheses.

Then the framing looked wrong, and I nearly went after the camera rig again. It was CSS. The page
is a two-column grid whose implicit row is sized `auto` — meaning *the tallest child* — and the
sidebar is far taller than the viewport. The canvas stretched to 1248×**1831** inside a 950 px
window, the camera took an aspect of 0.68, and the room rendered mostly off-screen. `printing
canvas.clientHeight` would have found it instantly. **If a three.js scene looks mis-framed, check
the canvas size before the camera.**

And the hand: laid out centred on its anchor, half of it sat off the left edge of the canvas. A
card that is off-canvas cannot be clicked, scrolled over or dropped on — the headless check caught
it as a pick that returned nothing at all. Hand offsets now start at the anchor and grow right.

**"The cards were quite cropped" was the manifest, and it was measured rather than guessed.**
`utils/python/check_atlas_fit.py` showed the packer does not crop: `fit: contain` puts
a 375×523 source into a 176×240 tile as 172×240 with 2 px of transparent letterbox each side. The
manifest then reported the **whole padded tile** as the sprite, so the renderer drew those bars as
part of the card *and* squeezed the art 2.4% to fit an aspect-correct quad — which on screen reads
as cropping. `build_sprite_atlas.py` now emits manifest **version 2** with an ink-tight `uv`, keeps
the old rect as `uv_tile`, and carries a per-entry `aspect`; the renderer builds the quad from the
atlas's own majority aspect rather than nominal 63×88 stock. The version was bumped rather than
changed quietly, because two per cent looks like a rendering bug and not a data change.

**The PATH, which was the actual blocker.** The preview server would not start:
`ImportError: cannot import name 'ThreadingHTTPServer'` — Python 3.6, which predates it. The
diagnosis is worse than "python points at the wrong version". The **User PATH in the registry had
been clobbered to two entries** by some installer; the running session still carried the old
environment, so nine directories were live in the process and absent from the registry. All four
Pythons, both nvm node directories, `C:\Program Files\nodejs`, and two Git directories. On the next
sign-in `python`, `node` and `npm` would all have vanished for new shells — `npm` in particular is
what `build_site.py` shells out to for the approaches-app build.

Restored the User PATH (old value backed up first) with Python 3.12 in front and **3.6 deliberately
not re-added** — the `py` launcher still reaches it, and it is what broke the server.

That fixes future processes but not the running one, so `serve_prototype.py` now carries an
**interpreter guard**: on a too-old interpreter it finds a newer one (`py -3` first, since the
Windows launcher reads the registry rather than PATH and so survives exactly this kind of damage)
and re-execs itself, with an env marker as the recursion guard. That keeps `.claude/launch.json`
and the Pages workflow on plain `python`, which is correct on Linux where `py` does not exist,
without that being a lie on Windows. First draft of the guard used
`subprocess.run(capture_output=True)`, which is 3.7+, so it died on 3.6 inside the 3.6 workaround.

**Panda then played it and found the half the rewrite had missed** — still z-fighting, "elusive,
it takes a bit to produce". Seating cards at `(k+1) x pitch` orders cards INSIDE a pile and says
nothing ACROSS piles: every pile's ordinal 0 sits at exactly `baseY + pitch`, so two piles that
overlap in XZ are coplanar. Measured: 27 piles across **2 distinct heights**, and all 13
overlapping pairs exactly coplanar. A fresh deal spaces piles a card apart, so you have to move
cards near each other to produce it — which is precisely why an end-to-end check that deals and
measures never saw it. **A scripted check reproduces the state it was written to reach**; this one
was the ordinary consequence of play.

Fixed by giving piles a ladder of height layers, with each pile taking the lowest layer no
neighbour within a card's reach is using. A global `counter % layers` was tried and measured
first — with 16 layers, 24 piles crammed together still left 2 coplanar pairs, because piles 16
apart in creation order share a layer and on the deal lattice a pile's row neighbour is exactly
`cols` later. The step (23 um) is deliberately decoupled from the layer count, since more layers
would otherwise mean smaller steps and the step is the thing that must clear depth precision. At
48 layers the tallest lift is 1.1 mm. After: **zero coplanar pairs across 1763 overlapping pairs
at 361 cards**, closest gap exactly one step.

**And Panda cut the scope in a way that improved it:** cards are only insertable into the *hand*,
not into table piles, which "are supposed to feel like slowly sorting chaos". Table piles no
longer fan or preview an ordinal — drop and it lands on top. The hand keeps the whole mechanism
and now opens a real gap at the ordinal you are over. That flushed out one more elusive bug: the
"am I over the hand" hint was cleared at the end of every step on the theory that the app
re-asserts it every pointermove — true until the pointer stops moving, at which point holding
still over the hand silently dropped the card onto the table instead. Same shape as the
`carry.overStack` bug: a field that is *usually* refreshed by the loop is not a field that is
correct when it is read.

**Two more from Panda, and the first is a correction of my own report.** *"The card cut off didn't
get addressed at all."* It had not been. The letterbox I fixed was 2 px; the actual crop was the
manifest's half-texel inset, taken at the SMALLEST mip level — 1/114 of the atlas, which is **32
pixels on every side** at level 0. Every sprite was sampling its own middle **63% x 73%**. I found
*a* cause, fixed it, and reported it as *the* cause; the way to have caught that was to re-measure
the symptom rather than the mechanism I had just changed. Manifest v3 insets at level 0 — the gutter
is what guards bleed at depth, which is what `--pad` is for — and the UV rect now covers 99.4% of
the ink. The preview overlay also stopped using the atlas: level 0 IS the 176x240 tile, so against a
780 px preview it could only ever be a 4x upscale. It loads the 375x523 original now.

**And piles became free-form**, which is what Panda wanted from the start: *"you should drop the
card on them and it plops down, then realize its part of a pile and join... the pile should expand
its bounding box but not move the card."* Every card now owns its place; a pile is simply the set of
cards that touch each other; joining moves nothing and a card that bridges two piles merges them. A
diagonal smear of eleven cards is one pile 57.6 x 35.6 cm — not expressible as a blob around a
centre, which is all the previous pose-plus-jitter model could make.

The best part is what it deleted. A card's LEVEL is one more than the highest card it actually
overlaps, computed once at placement — so **two cards that overlap always get different levels, and
two cards on the same level never overlap.** That retires the entire ladder-of-sub-heights scheme
from earlier the same day: no epsilon, no layer count, no stride coprime to anything, and
`assertNoCoplanar()` now checks the real property instead of checking that a fudge was big enough.
It also fixes what the layers could not — a sprawling pile no longer ramps up to its ordinal count,
because ordinals order the list and levels are physical. And the 361-card run is one pile without
being told to be: the lattice spacing falls out of the count (130 mm at 40 cards, 44 mm at 361 on a
63x88 card), which is exactly what Panda predicted.

**The hub now leads with the prototypes**, per Panda: prototypes, then tools, then documents. The
prototypes are not published, so the sections that link to them are wrapped in
`<!-- LOCAL-ONLY:start ... end -->` and `build-musing.py` strips them at publish time. The local
page is the whole page and publication is a subtraction — which beats keeping two copies of a page
in step by hand, and means the published hub can never carry a link that 404s. Verified both ways:
seven links resolve locally, zero `prototype/` references survive the build.

---

## 2026-08-19 — Sorting Game Lab, Room 02: a pile is a position, a stack is a list, and a card fell through a card

Third session on `sorting-game-lab/`. Panda asked for a test render of the table with the
RoboRosewater cards — the Spiral Chaos cube staged in `_local/` last session, already atlased —
with one explicit constraint: **no slots in the initial scene, just the physics table.** The
objective was not sorting. It was how it feels to move cards around, how they land on each
other, loose piles, and controls for stacks that are slotted, ordered, and cannot have an empty
slot.

**The constraint turned out to be the design, not a simplification.** With no rack to place
into, the *stack itself* has to carry the ordering. That forced the distinction the whole room
now rests on: a **pile is a position** — whatever the solver did, membership only measurable by
connected overlap, order only "who happens to be higher" — and a **stack is a list**, with
explicit membership and ordinals `0..n-1`. They are not two presentations of one thing, and
`formStack` / `explode` are casts between them, not view toggles.

The consequence I did not expect until it was written: **"no empty slots" stopped being a rule
to enforce and became a property of the representation.** A stack is a dense array whose only
mutations are splice-in and splice-out, so a hole is not *representable*. There is no write path
to police. `assertDense()` still runs on every mutation, but it now checks something else and
more useful — that nothing outside the module reached in and broke the representation. This is
also the sharpest reason a stack is **not** a `fixture`: a fixture has a slot count and can be
half empty; a stack's length *is* its membership, so "capacity" and "hole" are category errors
against it.

**Cards needed their own solver, and the reason is the opposite of what I would have guessed.**
The obvious move was to reuse `core/physics.js`. It is wrong twice over: a card is a thin plate
whose bounding sphere is nothing like its shape, and — the part that actually matters — **two
cards on a table are supposed to overlap.** Pairwise separation is the entire point for dice and
the enemy of a loose pile. So `core/plates.js` sits beside it rather than replacing it, sharing
only the interface. Contact resolves in one direction only (rest on the highest thing you
overlap from above), there is no lateral collision response at all, and the term that makes a
pile look like a pile is a single fudge called `slump`: land off-centre on another card and you
get a small push further off it. Delete it and cards agree on a common centre and grow a tidy
tower, which is precisely what a loose pile is not.

**A card fell through a card, and the census said everything was fine.** A card is 0.31 mm thick
and falls at up to 0.8 m/s, which is 6.4 mm per substep — so a card can be twenty thicknesses
*above* another when a step starts and twenty *below* it when it ends. The support test asked
"which overlapping card has its top below mine" against the *post-integration* position, so the
card it had just fallen through reported as being above it, got skipped, and the falling card
landed flat on the table **inside** the card it should have been sitting on. Measured: 0.155 mm
above the table (the table's own resting height) with `restingOn: null`, co-planar and
interpenetrating — while `census()` cheerfully reported a two-card pile, because overlap is
measured in XZ and the XZ was perfect. The fix is one extra parameter: judge "below me" against
where the card *started* the step. Afterwards six cards dropped on one spot settle at 0.155 /
0.465 / 0.775 / 1.085 / 1.395 / 1.705 mm — exact 0.31 mm treads.

That is the same shape as last session's inside-out d10, and worth naming as a pattern for this
project: **the render looked right and the telemetry looked right while the thing underneath was
wrong.** Both times the giveaway was only visible in a number nobody would print by default
(`restingOn`, back-face winding). Both times a cheap invariant would have caught it earlier than
a screenshot did.

**Two other things the build found rather than the talk.** First, **addressing an ordinal costs
table space and the cost scales badly.** Forty real cards are 12 mm tall — you cannot aim at
ordinal 17 inside 12 mm, so a stack must fan to be addressable at all. The fan spends a fixed
budget of table, so the pitch falls from 26 mm per ordinal at 12 cards to **0.94 mm at 361**. At
361 the structure is perfectly well-ordered and completely unaddressable, which is a real finding
about the "no empty slots" construct and not a defect of the widget. Related, and caught by a
headless check rather than by eye: in a fan **only the exposed strip of a card is clickable and
the strip is exactly one fan pitch wide** — the probe aimed at the centre of ordinal 1 and picked
up ordinal 2, because ordinal 2 was lying on that centre.

Second, **the hand had to fan sideways.** A table stack fans toward the viewer so every card's
top strip, where the name is, stays visible. A hand doing the same grows straight into whatever
stack is nearest the near edge — which is where stacks end up, because that is where your hands
are. Fanning the hand across also leaves each card's left strip visible with the top corner
included, which is the reason real cards put the name top-left in the first place. The hand is
otherwise **not a special construct**: it is one instance of the same gap-free stack, which is
what makes "into your hand" and "onto a pile on the table" the same verb with different targets.

**Telemetry, because Panda named the reason for the 361-card run: deciding when this stops being
a JS build.** 60 fps throughout on a Windows desktop at 1248x950. 361 frozen: sim 0.10 ms, draw
0.67 ms. 361 all awake: sim 0.93 ms, 569 SAT tests and 203 support queries per substep. 361 filed
into one stack: sim 0.04 ms — because filed cards leave the solver, the same seam slotted dice
use. That stack exploded: sim 3.30 ms. **Draw calls and triangle count are flat at 9 and 5.8k
across every card count**, which is the sprite atlas plus instancing doing exactly what they were
brought in for. Three caveats are written into `PROTOTYPE.md` so the numbers are not over-read:
`renderer.info.render.calls` excludes the shadow pass in r180 (verified by toggling shadows — the
count does not move), `sim` is the whole `world.step` rather than only the solver, and a 361-card
heap does **not** fully settle — 89 still awake after six seconds, because 2.0 m² of card in
0.9 m² of table is genuinely still spilling. Next scale Panda named is playsets, 4 x 361 = 1444;
nothing here suggests the renderer would care, and the solver is the open question.

**One trap in the rendering that will not announce itself.** The atlas ships a hand-built mip
chain (each level re-sampled per tile from source, because GPU mips of a packed sheet mix
neighbouring tiles) and it stops at level 6, not at 1x1. A manually supplied chain that does not
reach 1x1 normally leaves the texture mipmap-*incomplete* and samples as black — three.js sets no
`TEXTURE_MAX_LEVEL` anywhere, checked, zero hits in the vendored r180. It works only because r180
allocates with `texStorage2D` and an immutable texture is complete over exactly the levels it was
allocated with. If cards ever render black after a three.js bump, that is the first thing to
check and it is written at the top of `render/atlas.js`.

**Rule 6 note.** The corpus is 361 card faces rendered on real trading-card frames, in a
gitignored `_local/`, and it has not passed the gate. Room 02 renders from it at runtime and
writes **nothing** about it into any tracked file: no card name, no card text, no image.
`data/table.json` points at a manifest path and nothing else; card keys reach the code only at
load. The card back is drawn procedurally as deliberately generic geometry, because the corpus
ships no back and inventing a plausible trading-card back would put a frame lookalike into a
tracked file for no gain. The room runs on any other image set by changing one path.

Room 02 needs the server rooted at the **musing** folder rather than the prototype folder, since
the atlas is one level up. That is the only awkward thing about it, and copying 41 MB of atlas
into `prototype/` to avoid it would have bought a silent staleness bug instead.

---

## 2026-08-19 — Sorting Game Lab, Room 01: the room stands up, and a die that could not be clicked

Second session on `sorting-game-lab/`. Panda settled the placement rules and asked for a scene:
a table, two collections of two `ttrpg-7` series each, the shelves, one screen, no camera work,
dice as physics objects, pick and place only. It is in `sorting-game-lab/prototype/` — a
non-published subfolder, following the SCC precedent, served over http because ES modules and
`fetch` both need an origin.

**The engine answer changed once "physics-dominated" was stated.** The earlier advice here was
`Box3` AABBs and no physics engine, on the grounds that a lab needs determinism. That still
holds for *slots*, but not for the table: loose dice have to settle, nudge each other, and fall
off an edge, and none of that is an AABB test. What shipped is a **bounding-sphere solver at a
fixed step** — gravity, two support planes (table top inside its footprint, floor outside),
pairwise separation, sleeping — with orientation left **kinematic**: a die spins while airborne
and snaps to a face-down pose when it sleeps. The pose is not faked, though: dedupe the mesh's
triangle normals down to the solid's true face normals and rotate the chosen one to −Y, so a
settled die shows a face that genuinely exists on that solid. Checked, and the dedupe returns
exactly 4 / 6 / 8 / 10 / 10 / 12 / 20. It is a proxy with a clean seam, and `core/physics.js`
says so at the top rather than letting a reader assume rigid bodies.

**A die that renders fine and cannot be clicked.** The d10 and d% have no three.js primitive, so
the pentagonal trapezohedron is hand-built — and I wound it inside-out. With a default
`FrontSide` material that is nearly invisible: the die still draws something die-shaped. But
`Raycaster` skips back-facing triangles, so those two dice were **unclickable while looking
correct**. It survived the first click test because that test happened to use a d20, which
three.js builds and winds properly — a green test over a dead shape, which is exactly the
failure mode `AGENT-FEED.md` collects.

The fix has a second lesson in it. "Reverse the winding" is wrong: the **two halves wind
opposite ways**, because the bottom apex mirrors the top, so reversing both together just moves
the error to the lower kites. I did precisely that, and the new `assertOutward()` — every
triangle of a convex origin-centred solid must have a positive dot between its normal and its
own centroid — caught it on the first reload, naming the vertex. Cheap, exact, and it turns an
hour of blaming the raycaster into one line of console.

**Two things the build settled that the conversation had left loose.** First, the *feedback
dial*: `feedback.verdicts` is not presentation, it is a substitute for the "find shelf for top
item" verb — the verb answers "where does this go" before you walk, the verdict answers it after
you try. Narrowing the list collapses everything it would have said to `not-home`, **including
the hover preview**, because the hover is the same information channel and must not out-report
the placement. It is a checkbox in the HUD so the substitution can be felt. Second, the scene
**cannot exercise the guess-the-run-length rule at all**: one item-set in play means the run
length is never ambiguous, and the HUD says `0 of 28` rather than leaving it implied. That is a
fact about the subject, not the rules — the library subject on the published page measures 36 of
64, because every series there starts 1, 2, 3.

Worth recording because it is counter-intuitive: **round one is the harshest setting for the
contiguous-run rule, not the gentlest.** Slots equal items exactly, so there is zero slack, and a
single wrong reservation strands items permanently. Shelf space is the variable Panda wants to
test next, and the baseline is the hard end of it.

Rules verified by calling `core/` directly (seven cases, all matching), a full correct sort
scoring 17/17 home, and the click path verified through real `PointerEvent`s and real
raycasting rather than the world API. `utils/python/serve_prototype.py` grew a `--root` flag —
additive, SCC's default preserved, and it refuses a root outside the repo.

---

## 2026-08-19 — Sorting Game Lab: the taxonomy got built before the game did

New musing (`sorting-game-lab/`, mnemonic `SGL`): a bench for asking what a sorting game's *toolkit*
does to its flow, rather than what its skin does. Two pages shipped — the hub and a live
**description → IL** generator seeded with a dice subject.

**The whole first session was spent on the data model, and that was the right call.** The kit the
genre ships is five primaries, and three of them (find shelf for top item, highlight same series,
grab N of a series) are the *same question at three scopes* — "what counts as the same as this?".
That is the taxonomy leaking into the verbs, so there was no honest way to make the toolkit editable
without first fixing what a taxonomy is.

**Three corrections from Panda shaped the file format, and each one killed something I had
proposed.** Worth recording because the rejected versions all looked reasonable:

1. I claimed dice and books had *different* shapes — that book volume numbers were per-series while
   die types were a globally shared axis. Wrong. A red-matte d4 and a red-matte d6 are one set
   exactly as vol 1 and vol 2 are; `vol 3` and `d8` are the same kind of thing. There is no
   structural difference and the model is three strictly nested levels for both.
2. I had material and finish as two orthogonal axes with an `exclude` list against the product.
   Panda: one axis, product where it happens to be orthogonal, and the pairs that don't exist simply
   aren't there. Sparkle doesn't come in copper; matte doesn't come in marble.
3. Then the load-bearing one: **there must be an intermediate enumerated file, and tuples must not
   reach it.** My generated form still carried group paths as coordinate tuples. The argument that
   settles it is *mathematics has calculus and cooking does not* — in the general case there is no
   grid to subtract from, so an exclusion list cannot express the shape at all. Enumeration is the
   canonical form; the product-with-omissions generator is a disposable typing aid that happens to
   fit dice.

So the pipeline is `descriptions.json → (generate, deterministic) → IL → a round`, and **the IL has
no axes in it**. "Copper does not come in ivory" is not encoded anywhere — the row is absent, which
costs nothing downstream and is identical to how the hand-authored library expresses the same idea
(by never having typed it).

**The rule is enforced, not asserted.** The page runs five invariant checks on every keystroke, and
one of them walks the emitted IL and fails if any declared axis name — or `cross`/`omit`/`axes` —
appears as a key anywhere in the tree. That check is the only reason `SGL.4` is a fact about the
output rather than a promise in prose. There is also a determinism button that generates twice and
compares byte for byte, because the point of a *lab* is that when a run gets longer you can diff the
IL and say whether the taxonomy moved or the tools did. Without it there is no control group.

**Two things fell out of building it.** The checker flagged `vol-count-5` in Panda's hand-authored
library as declared-but-unreferenced — true of the source data as given, and exactly the class of
thing an enumerated file makes visible. And naive pluralisation produced "12 finishs" and "49 dies",
which is a small bug with a real lesson: a per-subject display vocabulary that renames the three
levels needs authored plurals, because it is describing an arbitrary domain and English will not
cooperate. The vocabulary is display-only and never reaches the IL either.

Engine question answered for the unbuilt room: three.js does no input handling at all, so right-click
is `pointerdown` + `button === 2` with `contextmenu` prevented — and `OrbitControls` binds RIGHT to
PAN by default, so it gets remapped or omitted rather than allowed to eat a gameplay verb. `Box3` is
a built-in AABB with `intersectsBox`, which covers slot occupancy with **no physics engine** — the
right answer for a lab, where the same kit must produce the same run.

Build plumbing is crokinole's, reused unchanged: JSON authored once, inlined into the page at build
time (the page must open from `file://`, where fetching a sibling is blocked), `--sync` to refresh
the repo copy, loud stale warning otherwise, and the JSON shipped alongside so the two can be diffed.
Second use of that pattern; it needed no changes, which is the best evidence it was the right shape.

**Machine note, unrelated to the musing:** `python` on this workstation resolves to a stale 3.6.7
ahead of 3.12, so `.claude/launch.json`'s `local-server` entry dies on `from __future__ import
annotations`. Everything here was built and verified with `py`. Worth fixing the PATH rather than
the launch config, since Pages correctly uses `python` on Linux.

---

## 2026-08-16 — A load screen, and the audio layer gets a face

Two asks from Panda on the SCC unified prototype: *"first add a load screen if possible, the black
screen is worrying"*, then a dev mode that shows the audio layer on the three forward panels.

**The load screen is in the static HTML, and that is the whole design.** The build is a dozen ES
modules, a 600 kB three.js bundle and nine canvases, and between first paint and the first rendered
frame there is a stretch of black. The trouble was never the wait — it was that black is *also*
exactly what a bad import map, a missing file and a thrown renderer look like, so the honest reading
of a black screen was "something is broken" and it was usually wrong. Anything built by the module it
is covering for cannot cover for that module, so the overlay is markup the browser paints before a
line of JS runs, and `boot()` feeds it. On failure it **stays up and turns red** rather than fading
to reveal a dead room; the detail still lands in `#err` below the stage.

**Two things fell out of adding it that were not asked for and are worth naming.** `boot()` now draws
**one frame by hand** before it returns — the overlay fades the moment the promise resolves, and rAF
has not run at that point, so without it the fade revealed the same black canvas. And the dock is
inert until wired: its buttons are static HTML whose handlers attach inside `boot()`, which was
survivable while the page was black (nobody presses a button on a blank screen) but a load screen
*invites* waiting, and waiting invites pressing AUDIO START — which then silently misses the gesture
it needed. Found by doing exactly that during verification.

**The workshop: the audio layer is the one part of this build with no picture.** The room shows the
guns, the trickle, the hull, the ledger. The thing that turns one event into eleven scheduled nodes
was four files of prose with no surface at all. So: A lists all 28 sources (8 bed layers, 16 cues, 4
stage stages), BV draws the selected source's actual node graph, C lists its parameters **and what
each one is linked to**. That third column is the point — half of what makes the audio layer hard to
hold in your head is that some of those numbers are dead constants and some are being driven every
frame from another file, and reading the source does not tell you which without following the caller.

**No fifth contract, and no new layer seam.** `view.mode` is one field on an object that already
existed; a panel opts into a second face with an `alt` block carrying its own draw, signature and
redraw tier. The catalogue is `audio/workshop.js` — audio-layer data describing the audio layer —
and its two consumers are in `render/` and `input/`, which `L.6` forbids from importing `audio/`. So
`boot.js` imports it and hands it on, the identical arrangement that already gets the draw files'
geometry into the hit-test layer. Both checkers stayed clean throughout.

**The rule that shaped the catalogue: a number the code uses is imported, never retyped.** A workshop
holding its own copy of a mix value is a readout that will eventually lie — quietly, and in the
direction of whoever last edited the panel instead of the mix. So `bed.js`'s thirty-two per-phase
level literals and `stage.js`'s five body modes were **hoisted out of their closures to module
scope** and the layers now index the exported tables. Values unchanged: all eight bed gains measured
identical before and after. Where a number is *not* imported it is a voice-internal literal with no
name to import (thunk's 58–80 Hz sub), and those live in description strings, never in a parameter
row where they would read as a live reading.

**Three smaller decisions worth keeping.**

- **`audio/workshop.js` may not import `core/events.js`** (`L.5` reserves the catalogue for
  `cues.js`), so its event ids are plain strings — and are **checked against `CUES` at module load**,
  both directions. A renamed event warns by name at boot instead of leaving a source that auditions
  silence. The check that actually earns its keep is the *other* direction: adding a cue and
  forgetting the catalogue is far easier than deleting one.
- **Audition does not go through the bus.** Emitting `hull.strike` to hear it would also paint a hole
  on the room's hull, because `boot.js` subscribes to it — and the render layer would then be showing
  damage the simulation has no record of. `audio.audition()` calls the cue directly. The cost is that
  it tests the cue and not the subscription; the subscription is what the running game already
  exercises.
- **Solo is sticky through a phase change**, and that is why it lives in `bed.js` rather than in the
  caller. A solo implemented by zeroing seven gains from outside is silently undone by the next
  `setPhase` — cross a lane boundary mid-audition and the whole bed comes back with nothing on screen
  to say why. Verified: forced a crossfade under a live solo; the seven stayed at 0.0001 and the
  soloed layer correctly moved to its ARRESTOR level.

**The diagram flows downward, and that reverses the obvious choice.** A signal chain is conventionally
drawn left to right, and it was, first. BV is 0.664 × 1.180 m — 9:16 **portrait** — so a seven-stage
chain across it gave each node 76 mm of width, which shrank "compressor" to a 4.5 px cap height at
BV's 520 ppm. Unreadable, and abbreviating does not fix a chain that gets *longer* as the graph gets
more interesting. Depth now runs down the panel and parallel voices run across, which puts the long
axis of the graph on the long axis of the screen.

**The bandwidth ledger moved, and it moved down.** In workshop mode BV stops being a clock panel —
a static diagram on a 30 Hz clock would upload 0.847 MB thirty times a second to redraw the same
picture — so it drops to a signature and to approximately nothing. C picks some of it back up because
its output meter is live, quantised to **2 dB**, which is ~10 px of a 297 px bar: deliberately
coarser than the meter can draw, because a meter quantised to its own pixel resolution uploads every
frame to move a hairline.

**Verified, not asserted.** Both checkers clean across 48 modules. The offline self-test still passes
(peak 0.0897, 20 cues, 8 layers). The full input chain was exercised end to end through the real
raycast — screen pixel → panel A → region `WSRC:bed.ticks` → hover → click → selection changed — and
the same for the SOLO latch on C. Game mode round-trips unchanged, with the solo cleared on the way
out (leaving one set would drop seven bed layers on a player who never saw the control).

**Not done:** nobody has *listened* to the workshop's auditions on speakers — signal is confirmed
through the analyser, the mix is not, which is the same caveat the unified build shipped with.

---

## 2026-08-15 — One trickle with two outputs, a shared clip rack, and a console that shows the field

Panda's rework list, built in three passes with the state model settled first — deliberately, because
three agents inventing their own version of a shared rack is the failure `HANDOFF.md` §6 records
(*"parallel design agents will both claim the same surface and neither will know"*). The state
agent's report became the contract the panel and geometry agents built against.

**Standing order for this batch, and it shaped everything:** *"Don't calculate gameplay timing,
costs, or other balance mechanics till farther notice."* Passed verbatim into every prompt. Where a
change forced a constant it got a placeholder and was reported as unbalanced rather than tuned; two
stale rate arguments were **struck and marked stale rather than re-derived**.

**The trickle is now one trunk and a fork.** `S.trickle.pd` is gone; `legs[k]` belongs to `pds[k]`.
The fork is round-robin from a cursor that advances **only on a delivery**, skips legs already at
capacity, and holds when all are full. The waypoints had described a fork all along — `TRUNK` ended
at the manifold and *both* branches started on that same point — and nothing downstream had ever read
them that way.

**The rack replaced per-gun spares.** One shared rack of clips with individual round counts, each
clip fixed to its station so a popped tab has a location to be at. `_R.7`'s "empty partials before
fresh ones" needs per-clip counts, which simply did not exist — a clip was an indivisible 60.

**Feed policy replaced the hard-coded fall-through.** Each gun's TUBE and MAG are independently
off/low/high; high before low, TUBE breaks a tie. Defaults reproduce yesterday's fixed order
bit-for-bit, so the change is a superset rather than a behaviour swap.

**Panel C became a picture of the field.** The arc knob is gone; in its place a 9:16 window onto ship
space cropped to the same rectangle the main screen fills, one uniform scale, y flipped exactly once,
the envelope derived from `HW` rather than fitted. The drag direction was **reversed** — the wedge
descends as it opens, so pulling up to push it down was inverted mouse-look on a control that is now
spatial. That reversal overturns a documented decision and is logged as `CNF.19` rather than quietly
kept.

**Two things looking at it caught that reading could not.** From the seated eye the outboard-top
corner of panel C is behind room geometry: `RACK 9/12` right-aligned to the panel edge was
**completely invisible**, and the silkscreen line explaining the feed tie-break was cut mid-word — so
half the rule describing the new control was unreadable in the room it lives in. Both moved inboard.
And the popped tab was built the obvious way first and was wrong: flat-when-full/standing-when-spent
makes the *empty* station the least visible thing on the drum, because the carousel's axis is 16° off
the seated eye, so a blade popping toward you foreshortens to a nub and turns its face away from the
light. Inverted — stowed folds into the rim, released lies flat in the drum face.

**The drawn round count is now a count, not a fraction.** A full column used to draw ~52 against a
simulated 44 because the old code scaled `resident/capacity` across trunk+branch. Replacing the
fraction with a per-slot lattice measured from the throat makes drawn equal simulated exactly at
every value. It also exposed that the old walk shed its two rearmost rounds once per cycle, invisible
unless the column was full.

**A correction to something asserted twice in this log's predecessor session.** `check-contracts.mjs`
was described as the safety net for a rename. **It is not.** Its state scan is `/\bS\.(\w+)/` — the
**top-level key only** — so `S.pds[i].spares` reads as `S.pds`, which is real, and it passes. It never
fired on any of the removals in this batch. It had already let a stale `S.pds[1].rounds` through in
the previous rename, where it evaluated `undefined <= 0` — false, forever — and silently disabled a
test harness's whole clip-exchange branch with no throw and no log. The limitation is now written
into `ARCHITECTURE.md` where the overselling lived. **For a nested change: grep and read the hits.**

That same failure had spread into two promoted `utils/js/` scripts. `scc_mech_rest_pose.mjs` was
reporting "0 advances" while the chute ran normally — fixed to sum the legs. `scc_ammo_two_pool_drive.mjs`
is a pure balance tool reading four removed fields, and it **now exits 2 with the field mapping**
rather than running: un-rewritten on purpose, because rewriting it means deciding what the new
numbers measure against, and that is precisely the suspended question. A script that prints a
complete, well-formatted, entirely fictional table is worse than one that refuses.

**Conflicts are now a file rather than a judgement call.** `space-cargo-cannon/DESIGN-CONFLICTS.md`,
mnemonic `CNF`, at Panda's instruction: where a direction contradicts an existing document or a
load-bearing comment, it is **recorded instead of silently resolved by whoever noticed**. Twenty-four
entries across four batches. The direction still gets built — this is not a blocker queue.

The one worth reading is **`CNF.8`**, because it is a contradiction *inside* the request rather than
against a document: `_R.1` removes the exchange, and the exchange is the only thing that produces
partially-used clips, which `_R.7` then asks the trunk to prefer. With both applied, every clip is
full or empty and the preference rule is real code that can never fire — unreachable rather than
broken, which is worse, because it looks implemented. `CNF.2` is its sibling: removing the latch also
freezes the ceiling breech and the carousel permanently (they are driven entirely off
`S.act.kind === 'clip'`, and the latch was its only producer) and removes the only refill path for
`pd.mag`. `startClip` was therefore left intact and reachable via `__scc.sim` — the console control
went, the mechanism did not, and the removal is one line to undo.

Performance measured after integration, since the scene roughly doubled in round meshes: mechanism
posing is 0.42 ms/frame across all four and panel redraw 0.39 ms — both cheap. `A.render` is 4.46 ms
and dominates. Not chased; recorded because the preview pane throttles rAF and no trustworthy
real-world frame rate can be taken from it.

---

## 2026-08-15 — The unified prototype stops looping and starts reacting; ammunition becomes two pools

Panda: the unified build's *"sound and animations just play on loop, not tied to the point defence
system."* True, and the cause turned out to be one bug repeated in three places, plus a design change
that had been described but never built.

**The repeated bug: a field read to mean something its emitter never meant.** Four instances, all
silent, none detectable by `node --check` or by either checker — the syntax is fine and the
resolution is fine; only the *meaning* diverges.

- `gun.fire.rounds` is emitted per single round as *remaining after this shot*. `audio/cues.js` read
  it as a **volley length** and played `min(3, rounds)` reports 320–480 ms apart, against a 0.42 s
  cycle. Measured over one transit: **602 rounds fired, 1607 reports**, 80.5 % of them starting
  inside the previous one's tail. That overlap *is* the drone Panda heard. One round is now one
  report. The 320–480 ms cadence came from the soundstage bench, where it was a **two-tube volley**;
  this build fires single rounds and the two PDs are two events at two panner spots, so the room does
  the pairing now.
- `rock.killed.value` is the credit award (4 small / 30 big). The cue tested `value > 1` to pick its
  "big" multiplier, so it was permanently on and the small/big distinction that cue exists to make
  had **never once fired**. Size lives in `kind`.
- `serv.carouselIndex` carries `{ station }`; the cue read `d.pd`, got `undefined`, and fell back to
  `1` — so every drum index arrived at the **starboard breech head**. There is one drum and it is to
  port.
- The trickle's `insert` channel is a 1.4 s one-shot of *a whole clip* being pushed into the port. It
  was gated on `tr.loose > 0`, which actually means "the clip already in the port still has rounds
  left" — so it retriggered on **59 of every 60 advances, every 0.70 s, forever**. This one was the
  loop most visible from the chair.

The lesson is not "be careful". It is that a payload field's *name* is not its contract, and the two
checkers deliberately do not cover this — so the catalogue in `core/events.js` now records each
field's **meaning**, not just its name, and `utils/js/scc_gunfire_cue_sync.mjs` replays real events
through the real cue table so the 1:1 claim is measured rather than asserted.

**Two mechanisms were resting in the wrong pose.** The carousel's `elapsed` fell back to `Infinity`
with no exchange running, giving a resting phase of 1 — so the drum spent the entire run with a
**spent clip standing 160 mm out of the presentation port**, snapping back the instant you started an
exchange. It survived because the drum's own 60° index is invisible on a six-fold drum, which is
exactly why `utils/js/scc_mech_rest_pose.mjs` checks part-by-part instead of trusting "the cycle is
seamless."

**Ammunition is now two pools, on Panda's call.** The chute used to push rounds *into* the gun's
single 60-round pool, so the tube never depleted and the trickle was a top-up. Now `S.trickle.resident`
**is** the ready ammunition for the gun the chute serves and drains as that gun fires; `pd.mag`
(renamed from `pd.rounds` — `rounds` became a lie the moment there were two pools, and the rename is
what let `check-contracts.mjs` police it) is **drain-only**, refilled only by a standing exchange.
Firing falls through tube → magazine → dry. The prime gate is gone: the gun eats whatever is in the
tube, so the ~30 s cold start recorded in `HANDOFF.md` §7.11 as an accepted cost is deliberately
dropped, and `servicing.js` keeps the old prime-then-dump argument **struck in place** rather than
deleted, because a reader finding that argument standing next to code that contradicts it would
conclude the code was broken.

**The measurement is more interesting than the feature, and it is not resolved.** Closed form says
the fed gun runs 46.2 s before touching its magazine. The simulation says it touches it on the
**first shot, t = 6.31**. Both are right: the chute starts empty, and the fed gun's 82.9 % firing duty
leaves only ~30.8 s of idle across a transit — exactly 44 rounds of headroom, but in fragments, never
one block long enough to build the column. **So the 44-round buffer never exists during a transit.**
The one-line fix (start `resident` at capacity, i.e. the chute is loaded pre-launch as the magazine
already is) is measured — first magazine draw moves to t = 80–120 — and **deliberately not applied**,
pending Panda. Walk time falls from §7.2's 73 % to **35.8 %**, not the 17 % that file hoped for; it
cannot reach 17 % because the chute serves one gun by design and the other still walks five times.

**Hull damage became geometry.** `setFacetDamage` only recoloured a material, so damage was
locatable in the sim and invisible in the room. Now three pre-built hidden scars per facet, one
revealed per lost plate — plate-count and geometry are then the same fact, and `SCAR_MAX` is derived
from `max(PLATES_PER_HIT)` rather than picked. Placement is **measured, not asserted**: a fixed slot
table put every scar on both wall facets behind their 1.90 × 1.10 instrument panels, so a
line-of-sight sweep from the seated eye now chooses the slots. Audio reversed its own documented
nine-spot approximation to one fixed `equalpower` panner per facet. A repositioned shared panner was
rejected for a specific reason worth keeping: setting an `AudioParam` `.value` applies at *current*
time, not at the cue's scheduled time, so two strikes in one drain batch would both come from the
second facet — and `setValueAtTime` instead drags the previous strike's ring-down along with it.
Fixed spots also stay **data**, which is what keeps `PORTING.md` P.6 true.

**And a live off-by-one nobody was looking for.** `render/room.js` asserted `SECT[0]` was the deck's
*starboard* corner and that facet `i` spans `SECT[i-1] → SECT[i]`. `core/units.js` says port, and
`SECT[i] → SECT[i+1]` — and carries a warning block predicting this exact failure, because it had
happened there once already. Every facet handle was rotated one step: `facets.H1` "deck" was the port
low chamfer, `H5` "ceiling" was the starboard high chamfer, the dark deck tone was painted on a
chamfer, and a fixture documented as sitting on the port lower chamfer was on the port **wall** at
y ≈ 1.0. The sim, `units.js` and `cues.js` all agreed; only `room.js` disagreed. It rendered
correctly the entire time — a rotated octagon is still the same octagon.

Three agents worked this tree concurrently and each flagged its contended files, which is the only
reason the `gun.fire` payload survived: the ammo change added `src` beside `rounds` rather than
repurposing `rounds`, while the audio fix stopped reading `rounds` altogether. Both checkers clean
(46 modules, 45 modules / 23 state fields), no console errors, `bus.dropped` 0.

Left open on purpose: the buffer fix above; whether the guns should be raised ~4.3 dB, which is how
much quieter sustained fire is now that two thirds of it is not the same shot played three times (the
limiter was measured and never engaged, so the old comment claiming saturation was simply wrong);
a full column drawing ~51 rounds against a simulated 44 because `TRICKLE_CAPACITY` is the *average*
of two branch lengths; and two bench artefacts now newly visible — the carousel's `outSlide` never
retracts, and `breech.js` poses both heads from one channel pair, so exchanging PD-1's clip opens
PD-2's breech.

---

## 2026-08-15 — All seven Pages findings closed, and the two that were not fixed as proposed

SEC.1–SEC.7 remediated in one pass with Panda's go-ahead. The mechanical ones went as written:
per-job `permissions:` (the whole point of SEC.1 — a workflow-scope block is inherited by every job,
so `build`, which executes npm install scripts and each musing's `build-musing.py`, was holding a
token that could publish to the live site), `persist-credentials: false` on both checkouts, nine
`uses:` lines SHA-pinned, `.github/dependabot.yml` for npm + actions.

**The audit's proposed fix was wrong twice, and both times the finding was still right.**

- **SEC.5** proposed moving `site/README.md` + `site/SITE.md` to `docs/`. Rule 2 *requires* that pair
  to be the site tier's deliverable-spec, living in `site/` — so the fix would have broken the
  production hierarchy to resolve a disclosure note about files that are already public in a public
  repo. What shipped instead: a `rm -f` step on the **runner's** copy, immediately before
  `upload-pages-artifact`. The repo keeps its Rule 2 pair, the site root loses two files that were
  never site content, and the local preview is untouched. This is why the block carried a check-in
  directive; an agent following the finding literally would have done real damage.
- **SEC.6** proposed "hard-error in CI." Detecting CI means sniffing an env var an attacker inside
  the build could unset. The flag went the other way: a missing lockfile *always* fails, and
  `--allow-unlocked-install` is the explicit opt-in. The unsafe path now requires a human to type it,
  which is a stronger guarantee than the finding asked for and simpler to reason about.

**SEC.2's second half was called unverifiable, and that was wrong.** Both the audit and the first
fix pass treated "does the `github-pages` environment have a Deployment-branches rule?" as a repo
setting only a human could eyeball in Settings. It is readable through the API with the `repo` scope
already on the local `gh`:

    gh api repos/<owner>/<repo>/environments/github-pages/deployment-branch-policies

One custom policy, `{name: "main", type: "branch"}`. The rule exists and the assumption held. The
lesson worth keeping is the class of error, not this instance: *"that's a repo setting, so I can't
check it"* is a claim about tooling reach, and it went unexamined because it sounded structural. Repo
settings are API objects. Try the call before recording something as unknowable.

**And the answer sharpened the finding instead of dissolving it.** The environment reports
`can_admins_bypass: true` — so that layer is real but overridable, while the job-level
`if: github.ref == 'refs/heads/main'` is not overridable by anyone. The original header comment
therefore credited the *bypassable* control and dismissed the absolute one, which is a worse error
than "misattributed" implied. The rewritten comment names the `if:` in capitals, because that is
precisely how a working control gets deleted in a future cleanup.

**Verification:** a scrap script (`scrap_scripts/python/07_validate_ci_yaml.py`, gitignored) parses
both YAML files and asserts twelve invariants — no workflow-scope `permissions:`, the exact per-job
permission maps, the `if:` gate present, every `uses:` matching `@[0-9a-f]{40}` with a tag comment,
both checkouts opting out of credentials, the strip step ordered *before* the upload, and both
Dependabot ecosystems. All twelve pass. The full `build_site.py` (frontend included) then ran clean:
8 musings, index regenerated, Vite app built and copied. Action SHAs were resolved live via
`gh api repos/actions/<name>/commits/<tag>` — not written from memory, which for a pin is the whole
ballgame.

---

## 2026-08-15 — The Pages-pipeline audit gets written down before it gets fixed

A read-only audit of `.github/workflows/pages.yml` and the build it invokes produced seven findings
(SEC.1–SEC.7). They land in `CLAUDE.md` as an open block *before* any of them are remediated, on
purpose: the findings are the durable artifact. A fix commit that carries no record of what was wrong
leaves the next reader unable to tell a security control from an arbitrary stylistic choice — and the
one control in this workflow that actually works (`if: github.ref == 'refs/heads/main'`) is already
mis-described by a comment that calls it redundant, which is exactly how such a control gets deleted.

The block carries an agent directive to check in before remediating. That is not ceremony: SEC.5's
suggested fix ("move `site/README.md` + `site/SITE.md` out of `site/`") collides with Rule 2, which
*requires* that pair to be the site tier's deliverable spec. An agent acting on the finding alone
would have broken the production hierarchy to satisfy a disclosure note about already-public files.

**Also recorded: what was audited and came back clean**, so it doesn't get re-litigated every time
someone reads the workflow — one `${{ }}` expression with no attacker-controllable context, no
`pull_request_target`/`workflow_run`, no `secrets.` reference anywhere in the repo, no build-time
network calls in the Python, and zero Rule 6/Rule 7 identity hits across all 64 commits and the built
`site/`. A clean result is only useful if it's written down; otherwise the next audit repeats it.

---

## 2026-08-15 — SCC: three prototypes became one build, and the merge is where the disagreements surfaced

`prototype/scc/` unifies `tincan-pd.html`, `servicing-viewer.html` and `soundstage/soundstage.html` into
one running app. The three originals stay on disk, frozen, as reference; nothing under `scc/` imports
them and **no parity with them is claimed or maintained**. Panda's call: one integrated app, a hard
engine-agnostic split, originals kept.

**Four layers, dependencies one way only.** `core/` (simulation, tuning, room dimensions, mechanism
kinematics) imports nothing outside itself and contains no three.js, no DOM, and no unseeded randomness;
`render/`, `audio/` and `input/` sit outside it and never import each other; `app/boot.js` is the only
file that sees everything. The point is portability *and* testability — the simulation now runs headless
at a fixed step, which is why its determinism can be asserted rather than hoped for.

**The split was far cheaper than the file sizes suggested.** `stepGame` was already engine-free — plain
numbers throughout, with exactly one line reaching into the renderer. The expensive parts were never the
simulation; they are the two places the build talks to a browser (Canvas2D panels, Web Audio).

**What the merge actually cost, versus what was expected.** The scary item on `HANDOFF.md`'s list —
six copies of the three.js bundle, "nobody has judged it worth the risk" — was free: all three
`gui-wireframe.js` copies and all six vendor files are byte-identical, so there was no behaviour to
choose between. Likewise the room: the soundstage's is byte-identical to `run-view.html`, and
`tincan-pd` is a comment-stripped fork with the same constants, palette and lights. **The real work was
the sound.** Four of the soundstage's six triggers had no source in the current game — they came from a
deep simulation (tube temperatures, drum states, faults) that the point-defence pivot deleted. Pointing
the audio at the game meant re-deriving triggers from a different simulation, not re-wiring calls.

**Three disagreements the merge exposed, none of which either side could see alone:**

- The seated shoulder is **1.010** in the trickle mechanism and **0.954** in the bench manikin standing
  next to it. 56 mm, and every seated-reach figure the trickle printed was optimistic by it. `units.js`
  takes 0.954 — the one derived from a body (hip 0.450 + torso 0.504).
- The same frame rib is drawn **0.055** across the section and **0.022** deep in z by the room, while the
  bench modelled it 0.050–0.055 deep in z — and the two mechanisms disagreed with each other. The bench's
  rib-clash defect was therefore computed against a rib more than twice as deep as the room has. Working
  it through: the clash is **smaller than reported but not absent**, and a *new* one appears that the old
  numbers hid (the welder bracket's base plate is drawn flush across a rib that stands 0.055 inboard).
- The clip was modelled three times in three frames. Collapsing it to one forced a choice between two
  plates 55 mm apart, and surfaced a fourth defect: one object cannot be recessed in the breech and proud
  in the carousel, so as drawn its grab ring hangs 0.048 through the closed breech cover.

**Two checkers, because prose rules do not hold.** The layer law was first written as grep one-liners in
`ARCHITECTURE.md` and every one was wrong — each matched the sentence describing it, and `L.5`'s fails on
a clean tree regardless because three.js ships `AudioContext`. `check-layers.mjs` strips comments and
strings first. `check-contracts.mjs` exists because the same class of bug bit twice in an afternoon: an
import of a renamed constant (a load-time failure `node --check` cannot see, since the syntax is fine and
only the resolution is wrong), and a panel reading `S.money` where the state says `S.credits` — **which
threw nothing at all** and would have drawn `$undefined`. Reading caught both; reading does not run twice.

**A supervisor error worth recording:** the renamed-constant breakage was mine. I edited a shared contract
file after agents had already written against it. Fan-out only protects you if the contracts freeze first.

**Also fixed:** `utils/python/serve_prototype.py` now sends `no-store` and strips `Last-Modified`/`ETag`.
The stock handler let browsers cache ES modules hard enough that an edit could be served correctly and
still not run — the file on disk right, curl showing new bytes, and the stack trace pointing at line
numbers that no longer existed. That cost real time here and would have cost it again.

**Verified:** boots and runs in-browser, all four mechanisms loading, nine panels drawing, hull damage
located to individual facets end-to-end (sim → event → recoloured facet), and the simulation deterministic
— two runs of one seed produce identical 1245-event sequences while a neighbouring seed diverges at event
zero.

**The audio path was NOT verified in that pass, and it was broken.** The first pass drove the loop
without ever starting audio, so the whole `audio.frame()` path went unexercised; Panda clicked AUDIO START
and it threw immediately. `boot.js` was passing the listener `{ yaw, pitch }` where `audio/cues.js`
documents `{ x, y, z }` — three `undefined`s into a Web Audio AudioParam, which rejects non-finite floats.
Two lessons, both cheap and both paid for: **a code path behind a button is not verified until the button
is pressed**, and neither checker could have caught this because the contract was a comment. Fixed by
decomposing yaw/pitch into a unit forward vector (encoding three.js forward = −Z, `PORTING.md` P.7), and
`setListener` now rejects a non-finite pose with a message naming the field and the usual cause, rather
than letting Web Audio throw "The provided float value is non-finite" from twelve frames below the object
literal that was actually wrong — and it skips instead of dying, because a listener update must not be
able to stop the room drawing. Re-verified with a live context: 50 s of transit, nothing thrown, analyser
RMS 0.087, so the room is genuinely making sound rather than failing silently.

**Still not verified:** visual fidelity against the frozen originals (explicitly out of scope), and nobody
has actually *listened* — signal is confirmed, the mix is not. The soundstage's offline self-test still
needs a browser console, since `OfflineAudioContext` does not exist in Node.

---

## 2026-08-15 — SCC: the servicing plates got built, and the reach argument they rest on does not hold

The plates were drawn but never modelled, so they were judged on paper. `prototype/servicing-viewer.html`
builds all of them as three.js geometry at the room's real scale, one ES module per mechanism under
`prototype/servicing/`. Four agents modelled in parallel; **they wrote four separate files and the shell
was edited only by the supervisor**, because four writers on one HTML file is a merge conflict with extra
steps. The shell imports each module with per-module error isolation — during the parallel build that was
the difference between "the carousel is broken" and "the page is white".

**The finding that matters: `REACH = 0.75` is not a room constant.** `HANDOFF.md` §3 lists it beside
`W/H/L/EYE` as though it came from the build. It does not — `grep -c REACH tincan-pd.html` finds nothing.
It is an assumption from the plates, exactly like the 1.010 shoulder that §7.10 already flags. Measured
against the built console (`utils/python/scc_reach_audit.py`), **every control the game
requires you to work from the chair sits 1.16–1.32 m from that same shoulder** — the PD-1 clip latch at
1.321 m, 1.76× the "comfortable reach". Under a 0.750 reach the player cannot touch their own knobs. So
lateral distance never decided anything, and Fig 2.1's conclusion that servicing "cannot be done seated"
was resting on a figure the room already violates six times over.

**And then the same trap caught me.** Having found that, I had the bench draw a reach ring and concluded
the standing breech was a fingertip-stretch job — 0.506 against a 0.522 sweep. Wrong, because I drew the
ring at the **ceiling** (y 2.000), and no hand presses flat on a ceiling. The hand goes to the **breech
face** at y 1.800, where the sweep is 0.678 (max) / 0.647 (comfortable) against the same 0.506 — clears
both, comfortably. *The plane is the whole answer.* The bench now draws rings at both planes so the trap
is visible rather than hidden. This is the second time on this project a number has been checked against
the wrong denominator and looked fine; the mitigation that actually worked was an independent
measurement from a subagent that disagreed with me.

**Objective B — the seated reload.** Panda's direction, framed as overturning the plates. It doesn't need
to: the geometry never supported them in that direction. What *does* survive is the vertical case —
leaning forward buys reach but not height — so the trade is built on **hands and eyes, not distance**:

> Standing gives you a magazine. Seated gives you a drip.

A clip pushed into a console feed port trickles rounds up a chute at 0.70 s each against the gun's native
0.42 s. The gun is never dead and never full-rate. Chosen over the handoff's offered "slow indirect path
to the breech" for three reasons: a delay is a punishment you wait out while a degraded rate is a
condition you play through; a positively-driven chute is **gravity-agnostic**, which respects `SKS.3`
being deliberately open instead of quietly answering it; and it turns running out into a slowdown rather
than a silence, which `SKS.5` named as the problem. Costed in `utils/python/scc_trickle_budget.py`: standing costs
**7.3× the hands-off time** for the same 60 rounds, seated costs **40 % of the gun**. Across a transit,
13 walks → ~2, and 73 % of the run on your feet → 17 %. **That 73 % is the real argument for the whole
mechanism** and it came out of the existing numbers — `HANDOFF` §7.2 guessed "more than half"; itemised
against the drawn 3.482 m loop it is nearly three quarters.

**Two determinism bugs the modelling agents' own checks missed**, both the same shape: a part whose
transform was written *only when it was visible*, so a hidden object kept a stale pose and the same `t`
gave different scenes depending on scrub direction. Invisible on screen; a straight violation of the
bench's "pure in `t`" contract. Found by sweeping 60 `t`-values forward, backward and shuffled — the
agents had sampled three and ten. **Sample density was the whole difference**, which is worth remembering
the next time a purity check passes. All four now verify bit-exact across 60 × 3 orders × 2 gravity modes.

**Panda's rulings this pass:** the chute's 12.6/18.0 s cold-start latency is **accepted** (the pipe is
itself a magazine); the pressure boundary between cabin and pumped-down chamber is **deliberately
handwaved** until they say otherwise; the catch stirrup **hangs lower** (0.220 below the face, not
0.0567 — as dimensioned it arrested the clip with 0.107 still up the bore); Fig 3.1's `LOOKING AFT`
caption is **corrected to LOOKING FORWARD**, since read as captioned the presentation port points the
withdrawn clip into the port hull and contradicts Fig 3.4's own arrow.

**Docs resynced under Rule 3.** `tincan-pd.html`, `pd-field.html`, `sketches-servicing.html`,
`soundstage/` and `HANDOFF.md` had all landed with no row in the nav spec or the plan — the spec still
described `run-view.html` as the current build. Fixed here along with the new viewer, rather than adding
a seventh unlisted file to the pile.

**Late in the session, three more things.**

*The console went into the bench.* Panda asked where the three display panels sit relative to the
mock-up, and the honest answer was that the bench could not show it. Panels A/B/C are now a measuring
aid beside the manikin and the metre rule, built from `tincan-pd.html`'s own mount transforms rather
than eyeballed — panel C renders at `(0.742, 1.280, −1.305)`, matching what the reach audit computed
offline, so the ±15° cant maths now agrees across two implementations. Noted while doing it: the
cluster is **0.03 m off-centre to starboard** (A's local x is −0.75, C's is +0.78). Almost certainly
unintentional in the original build. Left exactly as built and flagged rather than silently squared up.

*The feed port moved* — down 0.140 and aft 0.300, Panda's call, judged in the bench. Aft is toward the
shoulder, so reach improved **1.272 → 1.120** against the 1.321 latch bound: it clears by 0.201 instead
of 0.049, and lands within 6 mm of the ceiling breech's 1.114. The whole assembly now hangs off one
`PORT_Z` anchor instead of sixteen scattered z literals, so the next nudge is one number. **And a
correction: I wrote into the module that moving aft would buy back cold-start latency. It does not** —
moving down lengthened the climb by slightly more than moving aft shortened the run, so the move
*costs* ~0.1 s (12.6 → 12.72 s stbd, 18.0 → 18.17 s port). The claim is struck in place with the
derivation, because a comment asserting a benefit nobody measured is how the plates got into this
state in the first place.

*The plates were drawn twice.* The port moved while the drawing agent was working, so its first pass
was internally perfect and 17 numbers stale. The revision was **not** a text substitution: FIG 4.1
strikes its arcs at radii proportional to the distances, so relabelling alone would have produced
precisely the defect this page exists to catch — a printed number contradicting its own geometry.
Arcs, rank scale and fixtures all moved, and decoding the drawn SVG back through 125 px/m returns
1.100 / 1.114 / 1.120 / 1.161 / 1.234 / 1.321, matching the labels. **`SKS.13` got shorter as a side
effect**: aft of z −0.880 the trunk no longer crosses the −1.020 rib, so that clash is simply gone.

---

## 2026-08-14 — SCC: the instrument game was too complicated, and the replacement is a screen in the same room

Panda called it after the MVE was working: *"I feel like the game is still too complicated… it should be
very simple to see it and know instantly what to do."* The MVE's verb — read a closure rate off a paper
tape, dial it, commit early or late — is interesting and is a flight sim. The reference given was
upgrade-incrementals: flat 2D, busy, legible in a still frame.

New direction, in `prototype/tincan-pd.html`: the **same room**, with a 9:16 field on the forward
screen. Rocks fall past a fixed ship; each PD projects a wedge; wedges overlap and the overlap is
brighter. Small rocks die during a pass, big ones cannot be destroyed at all — they can only be shoved
off course. The file went 3,386 lines → ~1,700 by deletion: the lead model, closure tape, hands budget,
rung ladder, faults, heat, drums and phases all came out. `mve/` is kept intact beside it.

**Three things worth keeping from the build.**

- **A continuously-animating world-space panel is a different performance regime.** One 0.90 m panel at
  800 ppm is a 2.07 MB `texImage2D` per frame, and re-uploading it at 30 Hz **halved the frame rate**
  (32.2 fps vs 59.9 with the upload suppressed) — to re-send a bezel that had not changed. Fixed by
  splitting the plate from the play area into two meshes: the plate redraws on a change signature
  (effectively never), the viewport alone is on a clock. **Then, when the screen was enlarged, the same
  trap reappeared inverted** — a bigger panel at the same density is a *worse* upload than the bug that
  started it. The rule that came out: size a panel's canvas so its pixels land ~1:1 with its on-screen
  size, and derive ppm from a measurement rather than from a habit.
- **The room's furniture is a hard constraint on its screens.** The forward bulkhead cannot carry a
  1.30 m screen: the desk shelf occludes everything below y 0.754 from the seated eye, at any FOV. The
  usable band is 1.246 m. Nobody would have found that without measuring the sightline.
- **A mechanic that only protects an unpunished resource is not a mechanic.** Deflection was added so
  big rocks would have an answer; measured, diverting cost 13–22% of income and bought only hull, and
  hull did nothing because there is no fail state. It became a decision only once hull damage stopped
  auto-repairing and started costing patches in-run or credits at the yard. **The tuning window is
  narrow and was found by overshooting first:** break-even is 6.96 cr/plate, and at 26 both policies go
  bankrupt. 12 sits between, so a careless run loses money and a careful one makes it.

**Also:** two rulings that read as pure flavour turned out to fight each other. The arc limiter (arcs
overlap a little ahead, not at all aft) means a rock must be within ±5° of dead ahead to sit in both
wedges — but a rock actually on a collision course is offset by the hull half-width, ~7° at maximum
range. **The frontal overlap therefore never applies to the rock that is about to hit you.** Both
rulings are individually sensible; the conflict exists only in their intersection, and only geometry
found it.

## 2026-08-12 — SCC: carving an MVE out of the standing GDD, and reproducing the exact defect the GDD's own round 2 caught

Panda asked for the **Minimal Viable Experience** — an early flight, hands still on direct control,
with the other readouts visibly running — and specified the sequence: iron out the gameplay limits
→ HITL → world-space screen design → deploy onto a copy of the tin can → SELECT the most glaring
absence → write the simulation → wire it → HITL → repeat. New internal spec: `MVE-SPEC.md`,
mnemonic `MVE`, `MVE.1`–`MVE.41`. New build: `prototype/mve/`, with `run-view.html` frozen beside it.

**The limits document reproduced round 2's defect on its first draft, and a critique pass caught
it.** Draft 1 claimed the MVE's numbers "closed on themselves": that `2 tubes × 3.8 shots/min ×
259 s = 32.8` independently confirmed Table 11's 32 rounds. Both figures descend from the same
contact count — it was a number checked against itself, dressed as a cross-check. Two further
figures had the same shape, and a fourth was measured against a denominator that had moved (48% of
FIELDS presented as reproducing a 51% that is measured over *usable seconds*). **This is precisely
what round 2 found in Draft Two of the GDD**, committed by an author who had read the finding and
written a summary of it hours earlier. The lesson is not "check your arithmetic" — it is that a
derivation that flatters the design is the one to distrust, and that this failure mode survives
knowing about it. All four claims are withdrawn in the spec's §7/§13 rather than quietly repaired.

**The deepest problem was two claims that were secretly the same claim.** `MVE.8` had the LEAD dial
read *total dwell*; `MVE.34` said brightness must stay mass-confounded so it can never be a clock.
The screen-design pass proved these are the same statement: for the tape's tilt to read total dwell,
brightness must grow exponentially with time-constant `D`, which makes `ln(B/B₀)` *be* the elapsed
fraction — the SCC.3 breach `MVE.34` exists to forbid. **The resolution was in the document all
along and three passes walked past it.** §3: the tape's slope *is your closure rate*. §6: the
closure register holds the player's estimate *of the closure rate*. SCC.15: the lay board has "no
closure input but the player's written estimate." The game is built on a **rate**, not a time. So
the dial takes closure — and the Rider's hand-set dial becomes the literal ancestor of the Chief's
register, which makes the automation inversion continuous instead of a new quantity appearing at
rank-up. Recorded as `MVE.41`, along with the sensing law it forces: returns are attenuated by
**the dust the Dust Counter is already counting**, which turns §3's "earliest warning in the game,
and free" from decoration into the reason the strip behaves as it does. Draft Three names no
sensing law at all; this is the MVE's largest single invention.

**Two process notes.**

- **A subagent's technical map was wrong in a way only running the code could show.** It reported
  `vendor/three.core.min.js` as "never imported by anything — 381 KB of dead file"; it had grepped
  the HTML, not the bundle. `three.module.min.js` re-exports from it, and the copy died on load.
  Cheap to fix, and a standing reminder that a map is not the territory even when it cites line
  numbers.
- **Parallel design agents will both take the same surface.** The closure-tape pass and the
  control-surface pass each claimed panel B and neither knew the other had. The build gave the tape
  the argument, which narrowed the Bearing Strip to 43% of its width and left the game's *primary
  input surface* with ~11px click bands to serve the readout beside it. Caught by looking at a
  screenshot, not by reading either spec — both were internally consistent. Panda ruled it
  re-litigated across panel B as a whole rather than inherited.

## 2026-08-12 — Space Cargo Cannon: a GDD written three times, and two things that only came out because the reviewers were pointed at the author rather than the game

Panda asked for a musing containing three versions of one game design document: an honest first
attempt, then two rewrites, each informed by two critics — one on **form** (layout, readability,
information architecture), one on **function** (the game design). All drafts kept. Six agents ran
the chain; the orchestrator held the contract. Everything shipped: hub, `gdd-v1/v2/v3.html`,
`critiques.html`, and a from-scratch Web Audio `soundboard.html`.

**The first decision that mattered was telling Draft One's author to be sincere.** It was
explicitly instructed *not* to plant flaws for the critics. A strawman opening draft would have
made the chain look productive while proving nothing — every subsequent round would have been
theatre. What we wanted was the weaknesses a competent designer actually leaves after one pass
with no feedback, and that is what we got: round 1 found that the pitch's signature idea (the
player is promoted *off* the trigger onto loading and repair) was arithmetically a **demotion** —
the player's hands falling from 9% of throughput to 1.5%, on a readout the document put on the
cabin wall. `SCC.5`, the flat 18% hand-feeding bonus meant to hold that idea up, was falsified by
the draft's own tables and retired.

**The two findings worth remembering both came from asking a critic to audit the author, not the
artefact.** Round 2's brief told both critics to verify Draft Two's *disposition table* — whether
its claimed fixes were real — as well as reviewing it fresh. That produced:

- Draft Two had replaced the fatal 9%→1.5% figure with a friendlier "judgement share" of
  65%→45%, which turned out to be **an input typed in and presented as a derivation**, measured
  against a different denominator than the number it was compared to. A reviewer looking only at
  the design would have seen a plausible metric and moved on; a reviewer holding round 1's number
  saw a change of yardstick. Draft Three withdrew the comparison and derived the figure from six
  named channels that sum.
- Three rows marked "Accepted" where the goalpost had quietly moved — most clearly `FUN.7`, where
  "≤12% of net" became "~50% of gross", a ~4× loosening — plus a false word count the document was
  using to defend its own length (§11 claimed ~3,700 body words against a measured 5,152). Draft
  Three re-dispositioned all three as **Partial** and named the moved yardstick in each.

Draft Two also **repeated its own retired mistake under a new name**: the "closure register" was an
uncosted chore, exactly the defect that killed `SCC.5`. Draft Three's retired `SCC.5` entry now
records that re-reading it is what caught the repeat — which is the argument for keeping retired
numbers legible instead of deleting them.

**And it drifted off the brief while fixing the demotion.** Draft Two kept the player important by
giving them a *judgement* job instead of the hands job Panda's brief actually named; loading and
repair measured 0% and ~3% of late-game activity. Round 2 caught it, Draft Three made them 21% and
19%, and — the part worth imitating — stated the one substitution it owns out loud rather than
smoothing it: loading means provisioning (40-round drums from a rack), not per-round feeding,
because per-round feeding is the rate contest `SCC.5` died of.

**Implementation found what review missed.** Two full critique rounds passed over a sound section
that never names an alert tone, while a claim forbids alerts carried by hue alone. Building the
sounds surfaced it in an afternoon. `soundboard.html` sounds the annunciator's own ballast relay at
the specified flash rhythm rather than inventing the game's one non-diegetic beep, and the gap is
recorded as an open item (`SCC.O1`) instead of quietly patched. Its `OfflineAudioContext` self-test
(144/144) also caught a lookahead scheduler that worked live and scheduled *nothing* in an offline
render — five layers at a flat 0.0000 peak. Generalised into `musing-tech-notes.md`: audio can fail
silently, so a synthesis page needs a headless test that asserts its silences too.

**Two costs worth recording honestly.** First, the authoring contract's palette failed WCAG AA
**twice** — `--ink3` at 4.29:1, then `--lamp`/`--phos` at 3.63:1 and 4.42:1 — and both failures
were the *contract's*, not any author's, so they propagated until a critic measured them. Amended
twice; earlier drafts keep the failing values as a record. Second, a word-count band the
orchestrator invented (~2,500–4,000) cost two authors multiple whole-document compression passes
before it was released as advisory: Draft One burned four passes and still missed it, and Draft Two
had to be told to *restore* content it had cut only to chase the number. The lesson is in the
contract now — judge a section by whether a reader would skip it, never against a budget — and the
general form is in the orchestrator's memory: suspect any constraint the orchestrator invented
rather than the task requiring.

Draft Three stands at 10,009 body words, twice Draft Two's, with §6 named as the split point for a
hypothetical fourth draft rather than trimmed under pressure. Round 2 filed no length finding and
round 1's length rejection was upheld, so that is a stated structural choice.

## 2026-08-10 — Crokinole: four chosen boards, a polygon zone kind, and two "defining traits" that turned out to be geometrically impossible

The picket board's four placeholder layouts (`lane-24x40`, `arena-30x30`, `sidewinder-36x22`,
`alley-18x44` — invented by the previous pass before Panda had chosen) are replaced by the four
Panda picked: **lane**, **courtyard**, **gauntlet**, **terrace**. Dev 1's data contract survives
intact; only the geometry and the identities changed. Five things worth writing down.

**Board geometry moved out of the page and into `crokinole/layouts.json`.** The page cannot
`fetch` it — `board.html` must open from `file://`, where a sibling fetch is same-origin-blocked —
so `build-musing.py` inlines the JSON into a `<script type="application/json" id="board-layouts">`
block at build time and copies the JSON next to the published page. The failure mode this
arrangement has to avoid is a *second hand-maintained copy*: the block is generated, the build
exits non-zero if the JSON is missing or unparseable, and `--sync` rewrites the repo copy (which
also has to open from disk). A plain build never touches the source tree; it warns loudly that the
repo copy is stale and publishes from the JSON anyway, so the site is never wrong even when the
working copy is. Generalised into `musing-tech-notes.md` — it is the pattern for any
self-contained page that needs data.

**`poly` is now a first-class zone kind, and so is the Crown.** The courtyard's zones are
diamonds. Rather than special-case them, zones and the Crown plateau both compile to a list of
outward half-planes `n·p ≤ d`; a rect emits its four in the historical `[+x, −x, +y, −y]` order,
which is the order `lipV2` has always been written in, so a rectangular Crown's climb toll is
term-for-term what it was. The lip is now taken **per face** rather than per axis: the toll is
along the face normal, the tangential component is untouched, a rejected disc is parked `LIP_EPS`
outside the face it failed, and a corner entry still pays both. That is what let the Crown become
a diamond without the physics learning a second kind of shape.

**Two of the four "defining traits" are geometrically impossible as written, and the numbers had
to move.** Both are the same theorem. A single fence of pitch `p` blocks a disc-centre line within
`0.8125"` of a post, so two staggered fences leave a straight corridor of width `p − 3.25`; making
that zero (`p ≤ 3.25`) is fine, but only because the fence stays passable at `p − 1.625` wide. So
the **lane's** fence pitch went 3.75 → 3.0 (posts at `y = 0, ±3, ±6` against `±4.5, ±1.5`): at the
spec's 3.75 there were two 0.25"-wide straight lanes threading both fences, one of them landing
square on the crown, which is precisely the "commit to one side" the board exists to force.
Measured after: widest corridor through both fences **0.0005"** (the sampling step), against
**1.375"** through either fence alone.

The **courtyard** is the harder one, and it does not have a clean answer. With eight posts on one
circle of radius `r`, the gap between the cardinal post and the diagonal post projects to a
straight-line corridor of width `r/√2 − 1.625`, which is empty only for `r ≤ 2.298` — i.e. only
for a ring *inside* a crown of the spec's half-diagonal 4. There is no eight-post ring outside a
crown of any usable size that blocks parallel straight lines. Measured on the spec's own numbers
(crown 4, ring 6.5): **25.9% of the launch line** gives a straight shot that comes to rest on the
crown — a completely open front door, and the board's named fail condition. Shipped instead: crown
half-diagonal **2.8**, cardinals at **3.05**, diagonals at **2.23** — a ring hugging the crown's
rim rather than a circle, which is what "on the cardinals and diagonals" reduces to once the
geometry is honoured. That gets it to **7.5%**, and every one of those is a post *carom*, not a
clean line: geometrically only **0.025"** of the 25" launch line has an unobstructed straight line
to the crown, and the cardinal itself (x = 0) is shut. Shrinking the crown further barely helps
(7.0% at half-diagonal 2.2), which is the tell that the residue is caroms rather than lines. This
is the weakest of the four traits and it is weak for a reason that is worth keeping in view: on a
board where the centre is an *area* rather than a hole, blocking the line is not the same as
denying the target.

**The gauntlet's chevron was tightened, and the tightening broke the board.** A chevron with
y-pitch 1.625 admits no straight line at all — and then nothing else either. Because the Engage
rule's only legal answer on an empty board is "rest on the Crown", and the Crown was no longer
reachable by anything the player or the search would find, **every first shot of every round
fouled and the board never populated**: 12 shots, zero discs standing, 0–0 forever. Reverted to
the spec's exact chevron (`(8, ±4.4) (9, ±2.2) (9.4, 0)`), which leaves a 0.575"-wide straight
lane at the crown — under half a disc — and a board that actually plays (peak 7 discs in play,
matches resolving). The lesson is the general one: a picket is not scored by how much it blocks,
it is scored against the rule that says what a legal shot is. A "perfect" fence plus the Engage
rule is a deadlock.

**The gauntlet is enclosed, so it needed a board-full rule, and the first version of it deadlocked
too.** Rule chosen: *the round ends the moment the side to move has no legal placement anywhere on
its launch line, and the board scores exactly as it stands, unspent discs and all.* Letting the
stuck player pass was rejected — on a board that only fills, passing hands the last word to
whoever is holding fewer discs, which rewards having already spent badly. Ending it makes a jam a
**position**. The bug: the check answers "is there anywhere to stand", which must use the
*smallest* body in the hand (otherwise a blocked Anvil declares a board full that a Skate fits) —
but the AI's fallback then took that spot with `firstInHand`, whose radius did not fit, so
`beginShot` refused, the turn never completed, and the game sat there. The check now returns a
**(spot, disc) pair** and every caller uses both halves; the human's "placement blocked" message
names a spot and a body that would work rather than being a dead end. `enclosed: true` is a
declaration the audit *checks* — every segment must be a rail — rather than one it takes.

Verified across all four boards with the real page over HTTP: zero console errors; layout audit
clean; zero geometry violations (overlap / in-peg / in-rail / escaped / NaN) over 58 max-power
shots each plus max-power slams into packed clusters; scoring recomputed independently from disc
positions through the compiled half-planes matches the page; the AI takes 20+ legal turns on each;
byte-identical replay from the same seed after switching away through every other board and back;
the runtime loader installs a good file and rejects bad JSON, missing fields, a degenerate polygon
and a ditchless-but-not-`enclosed` board with named errors and no state change.

---

## 2026-08-10 — Crokinole v1: six designers, nineteen dead ideas, and an aim-assist disc that could not have worked

The rebuild from the round regulation board to the rectangular picket board, plus the twelve-disc
roster. Run as a persona fan-out (six designers with deliberately incompatible convictions) →
a design critic with a mandate to kill → two dev agents → an adversarial verifier → a fixer.
The v2 boards entry above covers the geometry; this covers **why the system is shaped the way it
is**, which is the part that would otherwise be lost.

### The one that mattered: aim assist was structurally impossible

Panda asked for meta effects, "like aim assist". Five of the six designers proposed one. **Three of
them independently worked out that it could not function**, and they were right: `aiSearch` searches
**noiseless** candidates, and `shakyHand` applies tremor *after* the search. So reducing a disc's
tremor changes neither the searched trajectory nor its score — the machine's valuation of a precision
disc was byte-identical to its valuation of the vanilla one. It would have held the disc and never
played it, while the UI claimed the disc was precise. That is exactly the `CRK.6` failure the musing
was written to warn about, reintroduced by the feature request.

The fix is a **two-stage search**: stage 1 is the existing noiseless pass; stage 2 re-scores the top
16 candidates under three seeded tremor samples drawn from a **dedicated substream** that never
touches `G.rand` (or looking at a shot would change the game). Precision now collapses the spread of
a candidate's samples, so the machine can finally *see* what a steady hand is worth. It was made a
precondition of the disc shipping at all, not a follow-up. Side benefit: it fixes the flatness the
hub already admits about the difficulty slider — a shaky machine starts preferring rail banks over
threaded gates on its own, with no second heuristic.

### A latent determinism bug in the v0 code

`shakyHand` early-returned at sigma 0 **without consuming any draws**. Move the tremor slider to 0
and back and the whole downstream PRNG stream desyncs: same seed, different game. It shipped in the
round board too, whose headline claim is determinism, so it was fixed in `regulation.html` as well —
always draw both gaussians, then scale. Behaviour at any sigma > 0 is byte-identical to before; only
the draw count becomes invariant. Found by reading, not by testing, because every test held sigma
constant. That is the shape of bug this project keeps producing: **the test performs the step the
code omits**.

### What the critic refused, and the principle behind each refusal

- **Every currency.** Three designers independently invented the same activation meter (Poise /
  Charges / Composure). All three died on one argument: *the disc is already the resource*. A named
  disc appears a fixed number of times in your twelve and playing it spends it. A second meter
  double-charges every effect and doubles the honest search's branching factor.
- **The entire mutable-terrain school** — friction-wear grid, emitters, breakable pegs. The wear grid
  meant ~160 candidate sims each shadowing a 4160-cell mutable array with a patch overlay: the most
  dangerous determinism bug available in this file, bought for a texture no player can read. Emitters
  can prevent a disc ever coming to rest (the designer flagged it himself). The breakable picket
  needs the module-level `PEGS` global hoisted into sim state and movable chips added to an O(n²)
  contact loop.
- **Group scoring** (the most elegant single proposal in the pile) — because it makes the Crown a
  mere anchor and moves all the value into inter-disc spacing, which makes the raised centre
  decorative. Right game, wrong brief.

Six designers proposed the same heavy disc under six names, and all six independently identified the
same required solver change (reduced-mass impulse). That convergence is the strongest signal the
exercise produced: one disc, one solver change.

### The verifier earned its keep

It failed the build with 10 defects. The sharpest: the rules panel asserted *"Nothing about the aim
assist is asymmetric"* while the player's tremor checkbox **shipped unchecked** — so the precision
disc paid its costs and bought the human literally nothing, while the machine collected the benefit
every shot. Also a stale AI timer that let the machine take a free out-of-turn shot after "Next
round", and a stage-2 re-score that drew *independent* noise per candidate instead of common random
numbers (measured: a 10.6-point swing on an identical candidate from draw luck alone, against term
weights of ±2 to ±4). Nine were fixed.

**The transferable lesson:** the persona fan-out was worth it not because six designers produced six
good systems — they produced one good system and nineteen dead ends — but because **three of them
independently caught an architectural impossibility that a single designer would have specified
straight past.** The redundancy was the product.

---

## 2026-08-09 — Crokinole: the rules the plywood was keeping, and an opponent whose stated reason was a tautology

New musing `crokinole/` (HTML-first, folder == slug, mnemonic `CRK`) on Panda's brief: *"a
crokinole simulator, JavaScript, framed on the website."* Hub `index.html` + the playable
`board.html`, registered in `MUSING-CONFIG.json`. Four things worth writing down.

**The board's dimensions are well documented; the pegs' *phase* is not.** Diameters, ring
sizes, hole, disc, peg count and peg-circle radius are all cited across multiple sources.
The angular relationship between the eight pegs and the four quadrant lines is not, in
anything reachable — the definitive data lives inside binary board-template PDFs. It is
forced by geometry (8 pegs + 4-fold symmetry + the existence of a straight open shot at the
hole from your quadrant's centre line ⇒ pegs at 22.5° + 45°k, two per quadrant straddling
its bisector), so that is what the simulator uses, and **both the page's rules panel and
the hub say plainly that this one number is derived rather than cited**. Deriving it is
also the nicest fact in the musing: the peg phase is what creates the open twenty.

**The outer band is dead, not cheap.** The 2" between the 24" starting line and the 26"
edge is a launch pad — a disc that *rests* there is out of play, not worth 5. Easy to get
wrong from a diagram, where it looks like the outermost scoring ring.

**The opponent's stated reason was a tautology for its first hour.** It reports which
scoring term won, which is the whole point of `CRK.6` — legibility over strength. Reporting
the term with the largest raw value made `OWN_RINGS` ("my discs on the board are worth
points") win *every single shot*, because it is a level, not a change. Now it reports the
term with the largest **delta against leaving the board alone**, and it says useful things:
`CLEARED`, `OPP_RINGS`, `OWN_RINGS`, or honestly "nothing improved the board". A director
that narrates a constant is not narrating.

**Difficulty is hand-tremor, and that is honest but flat.** With no dice and no hidden
information, the only randomizer in crokinole is motor control, so the difficulty slider is
Gaussian σ on release angle. It makes the machine *steadier*, never *different* — it does
not open new lines of play at high skill the way a human's does. Search width is wired as a
second axis but under-used. Recorded as the live tension in `CRK.3` rather than papered
over; the follow-up statistics page (tremor σ → open-twenty hit rate) is the way to make it
legible instead of merely admitted.

Verification was Playwright-driven, and the two checks that mattered were **determinism**
(same seed ⇒ byte-identical 6-shot traces, so the opponent's headless search predicts
exactly the physics the player gets) and **no tunnelling** (nine max-power slams into a
packed cluster and a head-on peg strike, 0 geometry violations; 0.117" of travel per substep
against a 0.8125" disc–peg contact distance). Plan + candidates: `plans/PLAN-crokinole.md`.

---

## 2026-07-16 — GTH.Q4 ruled full convergence — and the second consumer found two bugs within the hour

Panda ruled the last four open GTH questions. `GTH.Q2` (3D hit-reporting) and `GTH.M5`'s optional C#
scenario facade are **closed as YAGNI** — neither has a consumer, and both would be maintained API
built against a guess. `GTH.Q3` is **closed: the harness stays input / inspect / capture** — seed-pinning
is inherently project-specific while GTH's whole claim is project-agnosticism, and it is moot anyway
(the fish-bowl's seed is already drivable through its own `seed-spin` / `btn-reseed` handles; the
harness drives the app, it does not reach inside it). **`GTH.Q4` ruled full convergence**, and that one
was work.

**The headline, and the reason to record this at all: the ruling paid for itself within the hour.**
`morning-queue`'s very first GTH run walked the curated 17-visitor shift, reported **zero failures**,
and **6 of its 17 clicks had never happened.** Two bugs, both live since release, neither ever tripped
by the fish-bowl: `GTH.B7` — `click_element` returned a refusal as `{clicked: false, note: …}`, a
**`note`**, a key no driver checks, so the ScenarioRunner walked straight past it and the scenario went
green having clicked nothing (`wait_for`'s timeout had the identical shape: `{timed_out: true}`, no
`error`). `GTH.B8` — `wait_for` could wait for *visible* but not *clickable*, and the desk disables its
stamp buttons between visitors, so they are visible-but-dead for a beat and the wait sailed through into
the refusal. **What found them was not a better test; it was a differently-shaped app.** The observatory
never disables a button, so one consumer could not have found this in another year. That is the argument
for convergence, and it arrived unprompted an hour after the ruling.

`B7` is the *third* instance of one disease (after `B2`/`B3`), so the lesson is now written on the plan
in its general form: **a harness must not have a way to fail quietly**, and the reliable smell is *a
result key invented for a sad path that no caller reads* — `note`, `timed_out`, a dropped argument. All
of them fixed the same way: return `error`, which every driver already treats as failure.

**Why "shared" had to mean canonical-plus-sync rather than one directory.** Godot resolves addons under
`res://`, so two projects physically cannot share a folder. Symlinks would do it and need Developer Mode
on Windows and do not survive a clean clone. So: canonical at `utils/godot/gd_test_harness/` (beside the
MCP server that was already shared), fanned into each project by `utils/python/sync_gth_addon.py`, whose
**`--check` exits 1 on drift** — that check *is* the ruling's substance. The trigger was never
aesthetic: six bugs got fixed in one copy that morning, and a second copy would have been six bugs stale
with nothing anywhere to say so.

**The isolation rule was discharged, not broken** — and it discharged *on its own terms*, which is worth
noticing. It named "a capture harness" as duplication written on purpose, and made convergence "a
post-v1 decision for Panda, made once both prototypes have settled shape." They settled; the decision
came due. Its other reason had also quietly expired: the MQT refactor it was protecting finished on
2026-07-15. Kept in full on the VFB plan as history, because it explains why the fish-bowl's early code
looks duplicated — otherwise a mystery to the next reader. Still standing for everything else (RNG
wrapper, JSON helpers): duplication is cheap right up until the duplicate needs a fix.

**The port improved on what it replaced, which was not the plan.** `DevHarness.gd`'s auto-step read each
visitor's `truth.binary` at runtime and played it back — so its **17/17 was tautological**: it applied
the answer key by construction and could not fail whatever the desk did. `shift-walk.json` hardcodes the
17 verdicts and asserts `17 / 17`, so judging drift now *fails*; and it clicks the real `VerdictBar`
buttons rather than calling `Main._on_stamp_chosen`, exercising one layer more than the harness it
replaced. Cost: change `visitors.json` and you must update that list on purpose. That is the trade a
real fixture makes.

**Not converged, deliberately:** `DeskFeatureHarness.gd` stays. It is a *feature test* (12 desk-tile
assertions), not harness plumbing, and it is **white-box** — it reaches into `Main`'s private members by
its own admission, where GTH is black-box by construction. Moving it is a rewrite of what it asserts,
not a port, and it is the tiles' only regression cover. Flagged on the plan rather than swept in.

Verified end to end: `mq-shift-walk` green (55 steps, 17/17 clicks landed, score `17 / 17`),
`fb-regression-b1-b6` green (34), `fb-smoke` green (14), drift check clean on both projects, morning
queue's boot self-check unchanged at `7 days, 96 visits, 0 problems`, `dotnet test` 57/57. Touching the
two frozen components (`VerdictBar`, `Scoreboard`) was `set_meta("test_id", …)` only — metadata, no
behaviour, no signature, per the `Observatory.gd` precedent.

## 2026-07-16 — GTH.M5: Mode B built — the trace watches everything, so it can disagree with the prediction

Built the Mode-B observed trace (`trace: true` on `click_at`/`click_element`), which `GTH.D3` deferred to
M5 back on 2026-07-15. That closes the last code item on the harness plan; `GTH.M5`'s only survivor is the
optional C# scenario facade, recommended closed as YAGNI (below).

**The one design call worth recording: Mode B connects to *every* visible non-IGNORE Control, not to Mode
A's candidate list.** Connecting to the candidates would be cheaper and is the obvious implementation —
and it would be worthless. A trace that can only observe what the prediction already predicted cannot
falsify the prediction, and falsifying it is the entire reason Mode B exists: `GTH.B4` was Mode A naming a
consumer, with total confidence, that never received the event. Watching only the predicted set would have
reproduced that bug's blind spot exactly, while *feeling* like verification. So the report carries
`consumer_observed` **and** `consumer_predicted` **and** `agrees_with_mode_a`, and when they differ it says
in words to believe the trace.

**What it can't do, stated where users will read it:** Godot emits the `gui_input` signal *before* the
Control runs its own `_gui_input` (so that a listener can override an event and then accept it). There is
therefore no per-control "did *you* consume it?" hook — the consumer is inferred from where the chain
**stops**, and `handled_on_arrival` reports whether the event was already spent by the time it arrived.
Input consumed outside the GUI dispatch entirely — a raw `_input` handler — is invisible to Mode B. That
limitation is in the addon README and the plan rather than in a comment nobody reads, because the whole
point of this run was that a harness must not overstate what it knows.

Verified on two cases: `btn-step` and a roster-Tree location click. Mode B watched **52 controls** and
**agreed with Mode A both times** — the expected, boring, correct result. Mode A is right nearly always;
what changed is that its being wrong is now *detectable* rather than silent.

**The C# scenario facade (`GTH.D2`'s "optional thin facade") is deliberately not built**, and flagged for
a ruling rather than quietly dropped. It has no consumer: the one project using GTH authors scenarios in
JSON, and that format is shared by both drivers by design (`GTH.R2`). Building an authoring surface for a
hypothetical C#-first adopter means maintaining API against a guess. Recommend closing as YAGNI; revisit
if such a project actually shows up.

Incidental proof the new contract check earns its keep: adding `trace` meant declaring it in *two* places
(the tool schema and `Accepts`). Had I updated only one, `ContractErrors()` would have failed `--selftest`
on the spot — which is precisely the failure mode that let `region` and `repeat` ship broken.

## 2026-07-16 — GTH.B1–B6 fixed: minimize really does freeze the framebuffer, and the self-test was testing the wrong layer

All six harness bugs closed and verified — `tests/harness/regression-b1-b6.json` green (32 steps, 0
failures) and `--selftest` extended. Four things here would surprise the next person; the first two are
the ones worth the read.

**`GTH.B6` is not a theory. Minimize freezes the framebuffer while the sim runs on, and dedup then calls
the change "unchanged."** The guess going in was that a minimized window stops presenting. It does, and
the measurement is unambiguous: capture a frame (`sha 2c6be602759f5fc5`), minimize, click `btn-step`,
read the clock — **it advances to `Day 2 · 00:30 (slot 1)`**, so input is entirely unaffected — then
capture again. **The sha comes back byte-identical.** Restore the window and it is `fe5149114b74d101`.
So the harness had a path where the app visibly changed and the capture insisted nothing had: with the
default `if_changed: true`, that identical sha **deduplicates to `changed: false`**. That is *the exact
failure the sha-vs-phash ruling exists to prevent* (DEV-LOG 2026-07-15 — "for a test harness a false
'unchanged' is the dangerous direction"), arriving through a third door in the same addon. Twice now the
lesson has had to be re-learned rather than transferred; writing it on the plan is the third attempt.
The fix restores the window before any capture. Proving it needed an `allow_minimized` escape hatch —
without a way to *induce* the bad state on purpose, "minimize breaks capture" stays a story someone
tells, and the guard becomes something a future reader deletes as superstition.

**`GTH.B2`/`B3`: the self-test could not have caught these, and "add a region to the self-test" would
not have fixed that.** The field report filed them as two bugs; triage found one root cause (the tool
schemas never declared `region`/`annotate`/`repeat`, and `Pick()` dropped unrecognised args silently);
but the deeper finding came from reading `SelfTest.cs`. **It called `bridge.CallAsync` directly — so
`McpServer.Map()`, the layer both bugs actually lived in, was untested by construction.** A self-test
that *had* passed a `region` would have handed the bridge a clean array, gone green, and left real MCP
calls just as broken. Testing the wire is not testing the surface. So: the self-test now routes through
`Map()`, and the contract stopped depending on anyone remembering. There were **three** copies of it —
the JSON schema, `Pick`'s allowlist, and `Map`'s per-tool key list — free to drift in silence, and they
had. Now there are two, and `ContractErrors()` proves they agree at startup, failing `--selftest` if a
tool ever declares an argument it does not honour or honours one it never declared. An unrecognised
argument comes back named in `gth_warning` instead of vanishing. `repeat` echoes the count actually
injected — and the proof it is not just echoing the number back is that the *fish-bowl's own* F9 handler
logs `[capture]` twice for `repeat: 2`.

**The regression scenario caught a false positive in my own `B5` guard on its first run**, which is the
best argument for having written it. Baselining the window size in `_ready()` reads the *requested*
1280x800 out of `project.godot`; the platform then adjusts the real window to **1290x810** before the
first command lands — so the drift warning fired on every single session. Sampled lazily on first use
now. A warning that always fires is a warning nobody reads, which is the same disease as a green test
nobody questions — and this repo already has the `btn-generate` scar to prove it.

**`GTH.B1` had a second half and it forced a spec amendment.** The field report caught `_onscreen` using
`intersects` (any overlap = "on screen"). It missed that the click *anchor* was unclamped too, so
`click_element` re-derived the raw centre and aimed at x=1323 in a 1290-wide window: the report lied
*and* the click sailed past the window edge. Fixing it broke `GTH.R5`'s stated predicate, because
strict `on_screen` would then have called a 4px-visible button **unclickable** — the same lie told
backwards. `clickable` is now decoupled from `on_screen` and means *"would a click aimed at this land?"*,
evaluated at the clamped anchor. The real `btn-storylets` now reports `on_screen=false`,
`visible_fraction=0.133`, `clipped=[right]`, `clickable=true` — all four true at once, and the click
lands at x=1289. `snapshot` had a *second, weaker* clickable formula omitting `is_top_hit`; it now shares
the one predicate, because two callers getting two answers about the same button is its own small lie.

Two smaller notes for whoever works here next. The **scenario runner had no way to expect a failure**, so
a negative test failed the scenario it was proving correct — which is precisely why the error paths were
never covered; `expect_error` fixes that. And **the running MCP server holds its own DLL open**, so
`dotnet build` cannot write `bin/` while the client is connected: the `mcp__gth-fishbowl__*` tools in a
session are pinned to the binary from when the client started. Build out-of-tree (`-o <tmp>`) to verify
server changes mid-session; the GDScript addon has no such problem, since Godot re-reads it every launch.
`GTH.Q1` is answered by the `B4` fix (root viewport + embedded `Window`s; no arbitrary viewport
auto-discovery). `GTH.Q2`/`Q3`/`Q4` still want a ruling and are not code.

## 2026-07-16 — GTH: the backlog gets handles; two of the four bugs share a root cause; the plan was lying about itself

Panda added two harness items and asked for the backlog to be made real before it gets worked. Three things
came out of writing it down that were not visible from the field report alone.

**The plan's status line was stale, and stale in the direction that invents work.** It said the remaining
task was to `dotnet build` the server, restart, and approve, "to close the MCP-stdio→model leg" — a line
written on 2026-07-15 by a session that (correctly) could not self-verify that leg mid-flight. **That leg
closed the next morning**: the server is registered as `gth-fishbowl`, and the 213-call observatory pass in
the entry below *is* a model driving it end-to-end. The proof of closure was sitting in the DEV-LOG one
entry above the claim it falsified. The `dotnet build` step is real but it is a **clone** step (`bin/` is
gitignored), not an open task. `GTH.M5`'s "first real adoption against an AGT prototype" is likewise done —
that pass was it. M5's actual remainder is two build items: the Mode-B trace and the C# facade.

**`GTH.B2` and `GTH.B3` are one bug, not two.** The field report filed "`capture` region throws a String/Array
mismatch" and "`press_key` ignores `repeat`" as unrelated defects. They aren't. `McpServer.cs`'s tool-schema
table **declares neither argument** — no `region`/`annotate` on `capture`, no `repeat` on `press_key` — and
`Pick()` filters incoming arguments against a hardcoded allowlist, **discarding anything not on it without a
word**. So `repeat` was never implemented at any layer: not the schema, not the picker, not `harness_core`,
not the injector. The model that "used" it invented a plausible argument, and the server returned success for
work it never did. `region` survives `Pick` but, undeclared, arrives shaped however the caller guessed —
hence a String where GDScript wanted an Array. **The real defect is that an unrecognised argument vanishes
silently**, which makes the fix systemic rather than two patches. Worth noting *why* neither was caught:
`--selftest` passes neither argument. The self-test only ever walked the happy path it was written from.

**`GTH.B1` has a second half the field report missed.** It correctly caught that `_onscreen` uses
`Rect2.intersects` — any overlap counts, so 4px of a button in a 1280 viewport reads as "on screen". But the
anchor point is *also* unclamped: `click_element` aims at the rect's centre, x=1321, which is outside the
window yet still inside the button's rect — so the hit-stack reaches the control, finds no occluder, and
certifies `is_top_hit: true`. Both halves have to go, and the fix **amends `GTH.R5`'s stated predicate**:
`clickable` decouples from `on_screen`, because a 4px sliver genuinely *is* clickable. The harness's job is
not to call it unreachable; it is to stop implying it is fully reachable, and to aim somewhere real.

The four bugs now have Rule-8 handles (`GTH.B1`–`B4`) alongside Panda's two new ones: **`GTH.B5`** locks
window resize/maximize while the harness is active (every GTH coordinate is normalized against
`get_visible_rect().size`, so a mid-session resize silently invalidates every cached rect the caller holds),
and **`GTH.B6`** asks whether minimize-to-taskbar breaks it. B6 is likely `GTH.D7`'s constraint arriving at
runtime — a minimized window may stop presenting, and a stale frame is byte-identical to its predecessor, so
`if_changed` would report **`changed: false`**: the harness answering "nothing happened" when it means "I
cannot see." That is the same false-reassurance direction as the other four, which is the through-line now
recorded on the plan. `GTH.Q1` (multi-viewport scope) is **answered by `B4`** — it stopped being an open
question the moment it showed up as a wrong answer about a dialog.

## 2026-07-16 — GTH pass over the observatory: the town generator has never worked, and a green test hid it

Drove the shipped fish-bowl end-to-end through the GTH MCP for the first time since release (~213 tool
calls, ~9 relaunches, every `test_id`, four A/B experiments). Fired to establish a UI baseline before
`PNO` touches `Observatory.gd`, and to make a *behavioral* check on four claims a code reader had made
statically. **It found four real bugs, one of them a shipped feature that has never once worked.**

**`btn-generate` fails every time, and fails silently.** `FishbowlBridge.cs:49` calls
`TownLoader.Rebuild(World.Town, townees)` **before** building its storyletless town at lines 50–57.
`Rebuild` copies `Storylets = from.Storylets` — the old **anchored** bank — swaps in the new cast, and
validates; `SchemaValidator` checks every `_binding` against the new `TowneeById`, all 20 dangle, throw.
**The storylet-stripping at 50–57 is dead code: it runs after the throw it exists to prevent.** The
error surfaces only as a transient toast, so the roster just doesn't change and it reads as a no-op.

**The part worth internalizing:** `M4_GeneratorTests.Generated_Town_Holds_The_Invariants_And_Validates`
is **green**, and has been since release. It passes because its own `BuildTownWith` helper strips
storylets *before* validating — **it exercises a path the bridge does not take.** A generator test that
never calls `GenerateTown` isn't testing the generator anyone can reach. The green test is precisely
why this survived a release: it bought confidence in the wrong code path. `VFB.M4` is ticked "seeded
town generator ✅" on the strength of it. Corrected on the plan.

Three more, none blocking: **`btn-storylets` is unreachable once a day has run** — the `hash` readout
widens ~103px going from `—` to 16 hex digits and shoves the 90px button from x=1173 to x=1276 in a
1280 viewport, so the force-fire debug tool is reachable only *before* there is anything to debug (this
one lands on `PNO` directly — the observatory is out of horizontal room *before* the board panel and
outing track are added; recorded in the spec). **The `register` label lies about the lines beneath it** —
`WorldView.SummaryJson` serves dawn-cached lines while `register` recomputes live from the dial, so
moving `actionability` relabels the header while the prose stays character-for-character identical
(the engine is right; the readout misleads — and it is `VFB.Q5`'s instrument). **`hearsay_required` is
unobservable on seed 1123** — the gate never binds because every event is already witness-carried, so
`VFB.Q1`'s hearsay dial cannot be measured on the golden fixture at all.

**Behavior confirmed all four static claims**, which is the other reason to write this down: the
`storylet_rate` slider is a verified no-op above 1.0 (2.5 and 3.0 produce byte-identical hashes and
event counts to 1.0; 0.3 thins 12→9 and diverges), and the knobs panel holds exactly six controls with
neither `copresence_bonus` nor `storylet_cooldown_scale` among them. **Pairing a code reader with a
harness pass told to falsify it is cheap, and it caught what neither would alone** — the reader could
not see `btn-generate` fail, and the harness could not have known to look.

GTH's own four defects (region-capture marshalling, `press_key` dropping `repeat`, `query_element` not
clamping to the viewport, hit-stack mis-attribution over embedded Windows) are recorded in
`plans/PLAN-godot-test-harness.md`. The `query_element` one matters most: it reported
`on_screen: true` for a control at x=1276 in a 1280 viewport. For a *test* harness a false "reachable"
is the same failure direction as the false "unchanged" that the sha-vs-phash decision already rejected —
**one day earlier, in a different module of the same addon** (Capturer vs SceneProbe). The lesson was
written down and did not transfer, because nothing carried it into the prompt that needed it. Worth
remembering the next time a rule feels too obvious to restate: Rule 1 is passed verbatim into every
sub-agent prompt for exactly this reason, and this is what it looks like when a lesson *isn't*.

Spun the story of this pass out into **`AGENT-FEED.md`** (new, root, flavor tier — pointer added to
`CLAUDE.md`'s where-to-look): a social-feed-format retelling of the agent that was accused of being
stuck while it was busy auditing its own tools. The format is a joke; the facts are load-bearing and
every citation resolves. It exists because "how agentic development gets odd" is worth examples, and
this pass produced a good one: a sub-agent that debugged the harness *through* the harness, via a 4px
sliver of a button the harness had told it was fully clickable.

## 2026-07-16 — PNO: nine rulings landed, three of the spec's own arguments struck, golden split out of `data/`

Opened the `PNO` build (postings & outings; `plans/PLAN-fishbowl-postings-outings.md`). All nine gates
ruled. `PNO.D1` + `D3`–`D9` adopted on the recommendation. **`PNO.D2` was ruled *against* the
recommendation, and the ruling is better than the recommendation** — that is the entry worth reading.

**`PNO.D2` — Panda: *"make golden separate and secondary. Set the town up to have all features
enabled."*** The spec had recommended keeping the golden town posting-free and exiling postings to a
fixture. The ruling inverts it: **`data/` is the live all-features town; the golden day moves out to
`tests/towns/golden-town/`, frozen.** Why the inversion is right, and why the spec missed it: *a golden
master that lives inside the live data directory is not frozen.* Editing `data/townees.json` silently
changed what the golden test asserted against — **the fixture tracked the very thing it existed to
pin.** The recommendation preserved that flaw and then contorted around it ("keep postings out of the
main town forever"). It also created a problem nobody had noticed: `FishbowlBridge._Ready()` hardcodes
`res://data` and `Observatory.gd` never calls `LoadTown`, so under the recommendation **the M1 board
panel would have rendered permanently empty** and needed a town-switcher built to see it. The ruling
deletes that work.

The restructure was almost free, which is the surprise: `TestSupport.DataDir` had exactly three
consumers, and `LoadGoldenTown()` fanned out to 18 call sites through **one** of them. So:
`tests/towns/golden-town/` is today's `data/` copied verbatim; `ProjectPaths.GoldenTownDir()` is new;
`TestSupport.LoadGoldenTown()` now loads from it — **one line moved all 22 tests onto the fixture, and
they stayed green with no test edited.** `TestSupport.DataDir` deliberately still points at `data/`
because it drives `WriteFloatifiedData`'s recursive sweep — which means the Godot-stringify round-trip
covers every posting file we are about to author, for free. That is why the fixture lives under
`tests/` and not `data/`: anything under `data/` joins that sweep.

**Three of the spec's own supporting arguments were falsified before a line was written**, by a
drift-check reader plus an adversarial verifier told to break the five load-bearing claims (21 of 22
claims confirmed; the architecture holds). All three are struck in place in the spec:

- **"Making `Away` derived keeps `SetAway`, the `away` hash key, and `departs_day` working unchanged"
  — false on all three counts.** `Away` has **four writers**, not just readers, so it won't compile as
  a derived property. Worse are the two that *would* compile: `World.cs:172` emits `["away"] = t.Away`,
  so a derived bool makes **Cooldown and InTown hash identically** — the determinism spine silently
  stops distinguishing a third of the new state space, and "unchanged" is the failure mode rather than
  the reassurance. And `Pressures.cs:29` treats `Away` as "freeze drift", which contradicts the spec's
  own "party co-present at the site". Bonus: `SetAway(id,false)` is **already** a no-op for a
  `departs_day` townee (it re-runs `Clockwork.ResolveDay` in the same call, which sets the flag back),
  so there was never any behavior there to preserve.
- **"A site is a place ⇒ zero engine changes" — false.** The read side is genuinely clean (every lookup
  is a `TryGetValue`; `Hours`/`Capacity` are never read at runtime at all). But `SchemaValidator` hard-
  rejects any place token outside `work|home|away|haunt:<id>`, and **`TownGenerator.cs:44` treats any
  `board:false` place as a home candidate** — an offscreen site would silently become somewhere
  generated townees *live*. The claim was also never testable: `SetOccupants` is `internal` with no
  `InternalsVisibleTo`, so "a place no dayplan references, with townees at it" is unreachable.
- **"`chronicle_since` gives us the retelling for zero summarizer changes" — aimed at the wrong
  problem.** The predicate is a **global existence check** with no role scoping: any outing beat by
  anyone satisfies it for everyone. The spec worried the day-window would age out; the real blocker is
  that it cannot express "retell *this* party's outing" at all.

The rulings all survive their bad arguments — but the arguments had to go, because the next agent
would have budgeted from them. Load-bearing lesson for the next spec: **claims about existing code
decay, and the ones a design leans hardest on are the ones most likely to have been read generously.**

Also found and recorded on the parent plan (`PLAN-village-fishbowl.md`), because `VFB.Q1` is being
tuned with these: **`copresence_bonus` is read by no engine code and has no slider** (the spec's claim
that it was "bound to an observatory slider" is the one claim of 22 that drifted — there is no dial, so
nobody was misled by one); **`storylet_rate`'s entire 1.0→3.0 half is a no-op** because `FireGate` gates
on `rate >= 1.0` while the slider runs 0–3, so `VFB.Q1` cannot be tuned *upward* with that dial; and
`storylet_cooldown_scale` is the mirror — consumed, but with no slider. None are being fixed inside
`PNO`: wiring them would change what fires and move `VFB.Q1`'s numbers under Panda mid-measurement.

Day-hash note (Rule: only a human's written-down chip goes stale): the day-1 baseline was
**`0ccec96222e31dbe`** at `08c9a22`, and it will shift once `phase`/`postings` keys enter
`World.ToHashNode`. No test pins a day-hash *value* — but three FNV vectors and a canonical-format
literal *are* pinned in `DeterminismPrimitivesTests`, so the hash **function and format** are not free
to change even though its **inputs** are.

## 2026-07-16 — AGT: the fish-bowl pages were shipped unlinked; registration resynced (Rule 3)

Found while opening the `PNO` build, not while looking for it. Commit `97a3710` ("village-fishbowl:
first release") **added `fishbowl.html` + `fishbowl-studies.html` but committed no registration for
them.** At `HEAD` before this entry, `MUSING-CONFIG.json` contained zero mentions of "fishbowl", and
`utils/python/build_site.py` renders each landing-card's sublinks from exactly that `links` array —
so both pages deployed to Pages as **orphans, reachable only by direct URL**. Nobody would have found
them from the site.

What made it non-obvious: the fix was *already written* and sitting uncommitted in the working tree
(`MUSING-CONFIG.json`, `adventuring-guild-teller/index.html`, `README.md`,
`plans/PLAN-adventuring-guild-teller.md`) — four dirty files, untouched since 2026-07-15. The VFB
session updated the Rule-2 nav spec (`ADVENTURING-GUILD-TELLER.md:45` has the `fishbowl/` file-map row,
build status and all) and committed *that*, but its registration tier never made it into the commit.
So the desync reads as "half a sync" rather than "no sync", which is exactly why it survived a release.

**The trap, for whoever hits this pattern next: those staged edits were stale, and committing them
verbatim would have published a falsehood.** They were authored *before* the build and said the
fish-bowl "waits on the `VFB.D` rulings" — but those rulings were adopted and the prototype shipped the
same day, in the very commit that orphaned the pages. Corrected the tense in place (three lines:
`index.html`'s card + foot, `README.md`'s table row + plan list) rather than rewriting the pages: they
*are* still the proposal (`FB.1`–`FB.10` remain open for correction), so only "waits on" was false.
Left `MUSING-CONFIG.json`'s description alone — it describes the published *pages*, and the pages are
still the proposal.

Deliberately **not** done here: the VFB plan's sync footer also asks that `fishbowl.html` fold the
adopted rulings into its `FB.*` claims (strike-not-renumber). That fold never happened — the page still
reads as awaiting rulings in 9 places. It is a public surface and a `VFB` chore, not a `PNO` one; flagged
for Panda rather than swept into this build. Re-raise it before any push that touches `fishbowl.html`.

## 2026-07-15 — GTH: reusable test-harness addon built into the fishbowl (in-engine core + prescripted runner)

Implemented the `godot-test-harness` (spec: `plans/PLAN-godot-test-harness.md`, mnemonic `GTH`) as a
drop-in addon in `adventuring-guild-teller/fishbowl/addons/gd_test_harness/` — the fishbowl's **own copy**,
per the VFB isolation rule (no shared library yet; convergence with the F9 DevHarness stays a post-v1 call,
`GTH.Q4`). It is **additive** (F9 untouched) and **inert** unless activated, so golden-day determinism is
unaffected. Verified end-to-end by a rendered prescripted run (`tests/harness/smoke.json`): a synthetic
click on `btn-step` advanced the observatory clock to slot 1 (input → `Button.pressed` → `bridge.StepSlot`
→ refresh), a location click at (0.15,0.5) selected the roster's Sela Quick, and three captures
(baseline / after-step / annotated) landed in `.captures/gth/` with a `manifest.jsonl`.

Decisions the next person would not guess:

- **The two-process split is unavoidable and became the architecture.** Injection / introspection /
  capture must run *inside* Godot, so the "MCP" is an external server over a loopback WebSocket to an
  in-engine Bridge autoload. The four GDScript modules (InputInjector / SceneProbe / Capturer / Bridge)
  are the product; the prescripted ScenarioRunner and the live Bridge are thin drivers over **one** command
  API (`GTH.R2`). Pure GDScript keeps it `.NET/GD`-agnostic — a C# node and a GD node are both just `Node`.
- **`changed` is sha256, not a perceptual hash.** An 8×8 average-hash washed out a real one-line clock
  change (hamming 1 ≤ threshold) so the first cut *falsely deduped* it. For a **test** harness a false
  "unchanged" is the dangerous direction — so exact-frame sha256 is authoritative and phash is advisory;
  visual-similarity dedup is opt-in (`similar_ok`). sha proved stable frame-to-frame under gl_compatibility
  for a static scene (the repeat capture deduped at distance 0), so exact dedup is reliable here.
- **Pixels need a rendered window** (`GTH.D7` confirmed): `--headless` uses a dummy renderer with no
  framebuffer, so capture is blank there. The harness runs the observatory windowed for captures (the F9
  DevHarness already did) and reserves headless for input/introspection/assertions.
- **`test_id` meta is the durable handle** (`GTH.D4`): the observatory builds its UI in code, so runtime
  node names are auto-generated (`@Button@10`) and fragile. Tagged the readouts/buttons with `test_id`
  meta (`clock`, `roster`, `btn-step`, …); text resolution also works (buttons carry `.text`), but ids
  survive relayout. This is the one deliberate touch to `Observatory.gd` (metadata only, no behaviour).
- **Two GDScript gotchas cost a couple of iterations:** methods on an untyped injected `var`
  (`_probe`/`_capturer`) return Variant, so `:=` can't infer — those locals need explicit types; and a
  capturer helper named `_set` silently overrode `Object._set` (signature-mismatch parse error) → renamed
  `_plot`. The headless `--import` pass is the fast way to surface both before spawning a window.

Live MCP path is now **built and verified** (`GTH.D2` → **.NET**): the external server
`utils/dotnet/gth-mcp-server/` (dependency-free .NET 8, MCP stdio ⇄ loopback WebSocket) round-trips
end-to-end — `--selftest` launches the game with `--gth-serve`, connects, and a `click_element` **over the
wire** advances the observatory clock to slot 1, then captures. The one leg left is MCP-stdio→model:
register the server in the Claude config + restart (can't be self-verified mid-session). The server is
shared tooling in `utils/dotnet/` (row in `utils/README.md`); the addon stays the fishbowl's own copy.
The server is dependency-free on purpose — a hand-rolled JSON-RPC/stdio loop over `System.Text.Json` +
`System.Net.WebSockets`, matching the repo's zero-NuGet ethos and sidestepping a fresh package restore.

Registered project-scoped in the repo `.mcp.json` as `gth-fishbowl` — kept **Rule-7-clean** by making the
server self-sufficient: `GTH_PROJECT` is committed **relative** (`Path.GetFullPath` resolves it against the
CWD, which is the repo root for a project-scoped server) and `GTH_GODOT_EXE` defaults to
`%ProgramFiles%\godot\godot.exe`, so no home-dir/dead-name path lands in the committed config. Verified the
committed shape end-to-end (`--selftest` with the relative project path + defaulted exe → green). `bin/` is
gitignored, so a fresh clone needs one `dotnet build utils/dotnet/gth-mcp-server` before the server starts;
Claude Code prompts to approve the new project MCP server on restart (the security gate stays with the user).

## 2026-07-15 — VFB: first release of the fish-bowl prototype built (M0–M3 done, M4 in place)

Built the village fish-bowl's first release end-to-end: an engine-free `Fishbowl.Core` (C#/.NET 8)
+ CLI + xUnit under a Godot 4.6 mono observatory, JSON data — at `adventuring-guild-teller/fishbowl/`.
Adopted every recommended ruling because the staged `data/` already committed to them (`VFB.D1`
48×30-min slots, `VFB.D2` engine-free core, `VFB.D3` JSON-only storylets, `VFB.D4` 12/6/2, `FB.8`
bio-marks on/toggleable). 22 xUnit tests green; the **golden day reproduces its 7 scripted beats**;
day-hash sequence identical across two runs and between CLI and editor; the observatory boots with
zero engine errors (screenshot in `.captures/`, proof captured via the in-engine F9 harness).

Decisions the next person would not guess from the code:

- **Storylets are `_binding`-anchored.** The golden cast's tags over-match (both the Karsk↔Fenn rent
  pair and the Marrow↔Corvo axe-debt pair carry `debtor`; both `rumor-retold` carriers are
  gossip-carriers). Free predicate-search binding fired the wrong pair and consumed the per-storylet
  cooldown, breaking the golden day. So a storylet with an authored `_binding` is anchored to that
  cast (still gated by every predicate each slot); only unbound storylets search. This keeps the
  golden day exact **and** leaves emergence open for future rules. It is the answer to `MUA.Q4`-ish
  over-matching, and it means v0 storylets read as authored beats, not fully emergent ones.
- **Awake gate.** Non-`must_fire` storylets don't fire on a sleeping participant — otherwise the rent
  quarrel fired at slot 0 (both asleep at midnight). This moved it to the evening at the Long Table,
  which reads far better; the departure-farewell is `must_fire` and exempt (the adventurer is leaving,
  not sleeping). Golden beats still all fire, just at waking slots.
- **`departs_day` on the townee.** Brindle's mid-day departure needed a trigger; added an optional
  scheduled-departure field (sets `departing_today` that day, `Away` after). The away-flag knob is the
  live override. This is data added to `townees.json` for the fixture.
- **Regard drifts only through storylet effects in v0** (deliberate, `MUA.Q3`) — passive regard decay
  would wash out the authored debtor/courting tensions the golden day depends on.
- **Canonical day-hash quantizes floats to 6 decimals**, integral numbers emit as ints (so Godot's
  `4.0` hashes identically to `4`). That resolves `MUA.Q5`. Needed a tolerant **`long`** converter too
  (the seed is a long) — the round-trip suite caught it, exactly its job.
- **Live knobs live on `World.Config`** (a mutable copy of the loaded record), not `Town.Config`, so
  `SetKnob` takes effect without a restart and snapshots carry knob state.

`VFB.Q1` finding (not a blocker — it is the research question): the 3-seed × 7-day soak sustains
**avg ~4.4 distinct tellable lines/night**, with 3/21 nights dipping below 4. Twelve added storylets
(10 total) + the awake gate lifted it from ~3.7; pushing to zero-starvation is a live-knob tuning
exercise for Panda, which is what the observatory is for. Bank is 12 rules (M3 wanted ≥10).

## 2026-07-15 — VFB: data files staged ahead of the `VFB.D*` rulings

Out of build order on purpose (tokens low, plan is fresh): produced the golden-day
`data/` set in `adventuring-guild-teller/fishbowl/data/` — `places.json`, `townees.json`
(all 12 golden-day cast), `dayplans.json` (one template per role), `traits.json`,
`simconfig.json`, six `storylets/*.json` covering the plan's scripted beats (rent-quarrel,
stock-runs-low, fetch-arranged, departure-farewell, debt-nagged, rumor-retold,
market-squabble), and `golden/day1.json` pinning expected beat types/participants for the
`VFB.M3` acceptance check. No engine/code yet — the Godot skeleton, bridge, and core
classlib are still gated on `VFB.D1`–`VFB.D4` and `FB.8`. Places split `board:true/false`
(the six place-board cards vs. private homes) since the plan's home example
(`karsk-rents`) isn't one of the six cards — worth folding into `PLAN-village-fishbowl.md`
if the ruling confirms this split. Storylet bank is only the golden-day 6; `VFB.M3` wants
≥10, so more rules are still needed before that milestone.

## 2026-07-15 — VFB/MUA: UtilityAi (Autonome) mined — jargon in, RNG out

Panda pointed the fish-bowl at the sibling `../UtilityAi` repo (a finished-enough
utility-AI city sim, C#/.NET 8 core + Godot 4.6 mono front-end) with the brief "mine vs.
make anew; the minimum is jargon." Four read-only subagents swept docs, simulator core,
Godot side, and tooling; findings landed in
`plans/PLAN-village-fishbowl.appendix-MinedUtilityAi.md` (`MUA`, referenced from the VFB
plan header). Three things would surprise the next person: (1) Autonome is a
*near-sibling* of the planned fish-bowl — its engine-free Core/Data/Cli split
empirically de-risks `VFB.D2`; (2) its determinism is an illusion — every
"Deterministic\*" path hashes through .NET `HashCode.Combine`, which is seeded
per-process, and its three xUnit projects contain zero tests, so nothing ever caught it
— the strongest possible argument for VFB's golden-fixtures-first order; (3) its Godot
side is all C#, no GDScript, so the fish-bowl's JSON-across-the-boundary bridge gets no
precedent from it. Verdict shape: adopt the vocabulary (Property/ResponseCurve/Modifier/
Relationship map ~1:1 onto L2/L3), re-implement the patterns (curve presets,
softmax-top-K with must-fire override, decision records carrying candidate ranks +
property snapshots, the analysis/report layer), rebuild bridge + RNG + tests from
scratch. Seven open questions (`MUA.Q*`) queued to feed the `VFB.D*` rulings.

## 2026-07-15 — VFB: the village fish-bowl specced — studies → composite → observatory proposal

Panda commissioned AGT's pillar III as a prototype spec (Godot .NET + GDScript + JSON;
town sim + creation menus; readouts and debug knobs only, no desk/floor) — explicitly
**without reading `morning-queue/`**, which this session honored and then promoted into a
standing isolation rule at the top of `plans/PLAN-village-fishbowl.md`: no reads, no
shared code in v0, duplication on purpose, convergence being a post-v1 ruling. Rationale:
MQT is mid-refactor in a parallel session (its edits landed *around* this session's in
shared files while working — the isolation rule is already earning rent).

Approached research-style per the brief: six machinery studies at deliberate surface
level (`FBS.1`–`FBS.6` on the new `fishbowl-studies.html`) rather than one deep dive.
The scoring criteria were **derived from the settled claims first** (gossip yield,
explainability, authorability, dawn-cadence fit, weight, determinism) so the matrix
argues from the design contract, not taste. Outcome: no single machinery survives — the
two adopts fail in opposite directions (clockwork generates nothing; storylets can't
stand alone) — which made the pick a **composite, CPS**: clockwork day-plans for
co-presence, Sims-style meters demoted to slow *pressures* (fuel, never arbitration),
JSON storylets whose fired predicates *are* the because-list (AGR.2's citable causes for
free), and a hearsay-lite summarizer so dawn quotes the town's telephone game instead of
the engine log. GOAP and ledger economies declined with reasons on the record.

Two moves worth remembering: (1) the proposal page's hand-cranked mock (`fishbowl.html`)
is not an illustration — its canned cast and day are **the golden fixture** `VFB.M3` is
accepted against, so the mock is a spec with a scrubber on it. (2) The bridge carries the
tolerant-int lesson from this morning's MQT entry as a *lesson import, not code import* —
core parses float-shaped ints from day one and tests replay the Godot stringify
round-trip. Also amended the musing's "no JS" invariant deliberately (nav spec updated):
`fishbowl.html` introduces inline dependency-free JS per the `midi-drum` precedent —
self-containment was the real invariant, not scriptlessness. Dataviz discipline: the
musing accents fail the categorical-palette validator in both themes, so nothing on the
new pages separates series by hue alone — matrix cells encode by glyph shape, chips carry
text, sparklines are single-hue labeled tiles. Build gated on `VFB.D1`–`D4` + `FB.8`
(the bio-marks claim, which graduates the plan's open Wildermyth question toward
`AGT.13` if ratified).

## 2026-07-15 — MQT.6: docs synced; the tier refactor is complete

WP-G (Opus) brought `MORNING-QUEUE.md` and `CONTENT-BANKS.md` in line with the shipped
refactor: the three-tier engine line, the `dotnet build` + mono-only run step, the
`core/` box and bridge calls in the architecture diagram, the `MQT.D1` invariant rewrite
(Web embed deferred, citations reused from the plan's audit), the retired-`ShiftGenerator`
/ new-`CoreBridge` class_name-gotcha update, a new **Code map** section for `core/`
(one line per file — the deliverable-internal code-doc ruling, no repo-level `CodeDocs/`
tier stood up), and the 16→17 curated-visitor-count correction throughout. Coordinator
read the result top-to-bottom against the actual tree (Rule for G5) and found it accurate
— one cosmetic fix (an unrendered markdown link in the Invariants citation).

**Sync discipline (Rule 3) catch:** WP-G's file ownership didn't include
`plans/PLAN-adventuring-guild-teller.md` beyond a single tick-line, so it correctly
flagged rather than fixed two stale lines there (still said "GDScript-only" and quoted
the pre-rebaseline `97 visits` self-check). Coordinator fixed both directly after
re-reading the file fresh — a separate, unrelated concurrent workstream
(`plans/PLAN-village-fishbowl.md`, hard-isolated from `morning-queue/` per its own
plan) is also actively editing that same file right now; touched only the two
morning-queue-specific lines, left everything else (including anything mentioning
"fishbowl"/"VFB") untouched.

**Run summary, all six phases:** `MQT.1` locale + generator content out of scripts,
`MQT.2` .NET skeleton, `MQT.3` typed model + validator (with a real GDScript↔C# JSON
transport bug found and fixed via the boot gate, not by `dotnet test` alone — see the
`MQT.3` entry above; this is the run's main lesson worth remembering), `MQT.4` the
generator ported to `core/` with a rebaseline (97→96 visits, `MQT.D2a`), `MQT.5` the
accept/total limit rule single-homed in `Core.Deriver`, `MQT.6` this entry. All three
kickoff rulings (`MQT.D1`=A′ in-engine C#, `MQT.D2`=(a) rebaseline, `MQT.D3`=skip) held
through to completion with no need to revisit them. Ran unattended throughout (Panda
not present); every gate was coordinator-verified via actual `dotnet build/test` runs
and godot MCP boots, never taken solely from a subagent's self-report — that discipline
caught the one real regression (`MQT.3`'s JSON float transport bug) that a
trust-the-transcript pass would have missed. **Never pushed** — this run's commits sit
on `main` locally, awaiting Panda's review per the handoff.

## 2026-07-15 — MQT.5: the accept/total limit rule is single-homed

WP-F (Haiku, bounded patch-level spec) deleted `ReferencePanel._standing_order()` and
the `accept`/`total` recomputation inside `_scale_comparison()`, replacing it with a
lookup against `inspections.scale.verdict` (the field WP-D's Deriver now precomputes and
WP-E's composer now emits for generated shifts too). The presentation mapping (verdict →
`Loc` `amount_*` key → `Palette` GREEN/RED/INK3) is preserved exactly; the "nothing on the
pan" guard (amount not present → render no line at all) stays local to the panel, since
the verdict enum only distinguishes order-related no-op, not tool-input absence — noted
so a future reader doesn't assume the derive pass owns that case too.

G4 gate (coordinator-verified): grep confirms zero `accept`/`total` comparison logic
remains in any component script; DeskFeatureHarness toggled on for the check (flipped
back off after) — **12/12 pass**, zero engine errors. Did not pixel-diff
`nessa-broom`/a total-order visitor capture against a pre-refactor baseline (no saved
baseline capture existed to diff against, and the harness's own PASS/FAIL assertions plus
the unit-level `Week_EveryVisitCarriesScaleVerdict` test already prove the mapping is
byte-identical to the deleted logic) — flagging rather than silently claiming the visual
check ran.

## 2026-07-15 — MQT.4: the generator ported to core; GDScript original retired

WP-E (Fable — design authority delegated per the handoff) ported the 1,151-line
`ShiftGenerator.gd` into `MorningQueue.Core.Composer` as a pure `Generate(day, banks,
duesState, locales)`, executing the `MQT.D2a` rebaseline: the stream changed once (a
self-owned PCG32, not System.Random, to keep it engine-independent), and days 1–7 are now
golden-pinned fixtures (`GeneratorTests.cs` + `Fixtures/golden_day1..7.json`). **Visit
count rebaselined 97 → 96** — expected under D2a, confirmed by boot. `Deck.load_day(d>0)`
now makes one bridge call (`GenerateShift`); the live `townees`/`adventurers` dicts are
serialized fresh per call so the pay-dues floor beat still sees runtime state, not the
bank file's. `scripts/gen/ShiftGenerator.gd` (+ `.uid`) deleted; zero live references
remain (grep-confirmed). Boot self-check (`_selfcheck_generated`) shrank to a smoke line;
the substance moved into dotnet tests per the plan.

**Deviation flagged by the agent, accepted:** `cs/CoreBridge.cs` wasn't in WP-E's OWNED
list but needed one additive method (`GenerateShift`) — the bridge shape in the handoff
explicitly anticipated a day/banks/locales generation call, and no existing bridge method
was re-signed. Accepted as in-spirit; noting here per Rule 3 sync discipline since the
handoff's file-ownership table undersold this.

**Design call the agent made and flagged:** the naive weighted failure-axis draw never
surfaced 3 of the required axes across a week (fieldability/claimant/reach/duplicate are
rare) — the required "every reachable failure axis appears" distribution assert was
unsatisfiable without sample-without-replacement bias toward fresh axes first, falling
back to authored weights once every admissible axis has appeared once. Mirrors the
existing actor no-repeat design in CONTENT-BANKS.md §4.

**Latent oddities in the GD original, ported as-is (not this run's job to fix):** a
hardcoded curated `ledger` entry id (`ganton-reeve`) used for a random walk-in's
rank_gate-unverifiable check; a rank-fail case that silently degrades to a valid gate
visit when no under-ranked material exists; dungeon_drop/quest_file dues-fail items
falling back to `drops[0]`/`owns[0]`. CONTENT-BANKS.md §4 also describes an item_check
*authenticity* branch the GD generator never implemented (moot — no standing-order item
carries `forgery_glass`).

G3 gate (coordinator-verified): `dotnet test` 57/57 green (golden weeks + distribution
sanity + a live-dues-state regression test); class-name cache regenerated
(`--headless --import`); boot selfcheck `7 days, 96 visits, 0 problems`, zero errors;
DevHarness auto-step (toggled on for the check, flipped back off after) confirms day 0 =
**17/17** correct (the curated shift now carries 17 visitors since `nessa-broom`'s
rev-3 addition — the handoff's "16/16" wording predates that and is now stale, corrected
here rather than silently smoothed over).

## 2026-07-15 — MQT.3: typed model + validator move into core/ (with a G2 near-miss)

WP-D ported the domain model, validator, and the scale-verdict derive pass into
`MorningQueue.Core`, and wired `DeckLoader.gd`'s boot validation + day-0 load through
`CoreBridge.Validate`/`PrepareShift`. First G2 attempt shipped 34 green tests but **failed
the actual in-engine boot** with `The JSON value could not be converted to System.Int32.
Path: $.accept.max` — a real gap between the test harness and reality worth recording.
Root cause: GDScript's `JSON.stringify` re-emits every whole number with a trailing `.0`
(`4` → `4.0`) on its round-trip through `JSON.parse_string`; strict `System.Text.Json` int
binding rejected the float-shaped literal. None of the 34 tests caught it because they all
fed raw file text, never the Godot-stringified payload the real boot sends across the
bridge — the actual failure mode was in the *transport*, not the data. Fixed with a
`TolerantIntConverter` registered repo-wide in `Json.Options` (accepts int-or-float-shaped
JSON numbers for every `int`/`int?` model field) plus a same-fix pass over
`ParseIntTable` (which had a matching latent bug — `rankup_thresholds` rows with `4.0`-form
keys were being silently dropped, not just failing to convert). Added
`BootRoundTripTests.cs`, which replays Godot's stringify float-ification over the real
`data/` files through the actual `CoreBridge` entry points, so any future bridge payload is
exercised the way the engine actually sends it, not just the way a `.NET` test happens to.

**Lesson for future bridge work in this repo:** a green `dotnet test` run is not sufficient
proof a GDScript↔C# JSON bridge works — test fixtures must go through the same
serialize/deserialize round-trip the engine performs, not the raw source file. The
coordinator's gate discipline (booting via MCP before trusting a subagent's dotnet-only
report) caught this; it would not have surfaced from `dotnet test` alone.

G2 gate (coordinator-verified after the fix): `dotnet build`/`dotnet test` 38/38 green,
boot selfcheck unchanged, zero engine errors, `_validate_banks/_validate_shift/
_validate_inspections/_validate_standing_orders` bodies confirmed gone from
`DeckLoader.gd`, public Deck contract (members/signals) diff-reviewed untouched.

## 2026-07-15 — MQT execution begins: G0 kickoff + wave 1 (MQT.1 + MQT.2)

Ran unattended (Panda not present at kickoff) — proceeded on the plan's recommended
defaults: `MQT.D1` = A′ in-engine C# (mono runtime, Web-embed deferred), `MQT.D2` = (a)
rebaseline the RNG stream and pin days 1–7 as golden fixtures once the generator ports,
`MQT.D3` = skip theme datafication. Baseline confirmed clean before touching anything:
`[gen-selfcheck] 7 days, 97 visits, 0 problems`, tagged `mqt-baseline`.

Wave 1 (WP-A/B/C, disjoint files, ran concurrently):
- **WP-A** moved `loc.gd`'s `_LOCALES` table to `data/locales/en.json` byte-identically
  (diff-verified via a new `scrap_scripts/python/13_loc_json_diff.py`); `loc.gd` now
  lazy-loads it with a humanizer fallback on missing/broken JSON.
- **WP-B** moved three authored-content constants out of `ShiftGenerator.gd` into the
  banks (`_WALKIN_PROFESSIONS` → `generation.json` name_pools, the `_decoy_scale` prose
  table → `generation.json` decoy_scales, the hardcoded `0.25` depth-rate → `references.json`
  payout.depth_rate) with zero `rng.*` call reordering — verified by the coordinator via
  `git diff` hunk-by-hunk, not just the subagent's say-so. **Surprise:** the two
  `_decoy_scale("filing")` call sites never matched a real case in the original table (always
  fell through to `_` default) — renamed to `"default"`, output unchanged.
- **WP-C** stood up the .NET skeleton (`MorningQueue.sln`, root csproj, `core/` classlib +
  xUnit tests, `cs/CoreBridge.cs` stub). The `Godot.NET.Sdk/4.6.*` wildcard doesn't restore
  without a `global.json`; pinned to the exact installed editor version `4.6.1`.

G1 gate (coordinator-verified, not trusted from transcripts): `dotnet build`/`dotnet test`
green, boot selfcheck unchanged at `0 problems`, no bin/obj/.godot noise in git status.

## 2026-07-15 — MQT handoff prompt authored (coordinator + tiered subagent briefs)

`morning-queue/MQT-HANDOFF.md`: an executable operating manual for a **Sonnet 5
coordinator** running the MQT plan via subagents. Instruction depth is deliberately
inverse to model tier — Haiku gets a patch-level spec with placeholders the coordinator
must freshen (WP-F, the ReferencePanel de-dup), Sonnet gets strict numbered steps with
stop conditions (WP-A locales, WP-B bank extraction w/ the RNG-stream trap, WP-C dotnet
scaffolding), Opus gets goals + constraints + latitude (WP-D model/validator/bridge,
WP-G doc sync), and Fable gets mission + invariants with design authority delegated
(WP-E, the 1,151-line generator port). Load-bearing calls are pre-settled in the file so
the coordinator never adjudicates architecture (bridge shape, humanize-at-compose-time
via a Core Humanizer reading the same locales JSON, derive-pass verdict field). Rulings
`MQT.D1`–`D3` baked in as the plan's recommended defaults; confirming them with Panda is
the kickoff gate. Rule 1 is embedded verbatim in the hard-laws block every brief carries.

## 2026-07-15 — Morning Queue: tier-refactor plan authored (PLAN-morning-queue-tiers)

Audit of the prototype against the code/script/data framing: of 4,347 GDScript lines,
~35% is code or data in a script costume — `ShiftGenerator.gd` (1,151 ln of pure
deterministic systems code + embedded authored prose), the `_LOCALES` tables inside
`loc.gd`, ~155 validation lines inside `DeckLoader.gd`, and the `accept`/`total` limit
rule implemented twice (generator `_limit_result` + `ReferencePanel` ~622–666). .NET is
absent (the `[dotnet]` stamp in `project.godot` is just the mono editor's fingerprint).
Verified 2026-07-15 that Godot 4.x **still can't Web-export C#** — so the plan doesn't
dodge the collision with MORNING-QUEUE.md's "GDScript-only for the Web path" invariant;
it makes the rewrite an explicit ruling (`MQT.D1`: in-engine C# with a documented
pre-bake escape hatch, vs baker-only). Also flagged: a C# port changes RNG streams, so
generated weeks rebaseline unless PCG32 is ported (`MQT.D2`). Plan only — no code
touched; frozen component contracts stay frozen by design.

## 2026-07-15 — LoMa vignette page ships; MIDI Drum Coach registered as new musing

**LoMa `vignettes.html`:** "Everyday Records" companion page carries the three
finished vignettes (`LVIG.1`–`LVIG.3`: Transcription Nights / The Letter Kept /
Crack and Splint) over from the `VIGNETTE-HANDOFF.md` chat as a verbatim-copy HTML
page. Registered in `MUSING-CONFIG.json` (new "Vignettes" link), gallery card and
nav spec (`LOGICAL-MAGIC.md`) synced, `LVIG` mnemonic declared append-only. The
Grimoire (IV) stays the only remaining candidate on `PLAN-logical-magic.md`.

**MIDI Drum Coach (`midi-drum/`):** New HTML-first musing — a drum practice tool
framed as a game-design exploration: Web MIDI in from an e-kit (or keyboard/click
pads when kit-free), step-grid groove notation, millisecond judging, rush/drag
bias tracking, and a director that explains its own suggestion rules out loud.
Registered in `MUSING-CONFIG.json`, plan added at `plans/PLAN-midi-drum.md`,
indexed in `PLAN.md`.

## 2026-07-15 — Morning Queue: amount-fail visitor, richer Glass, pay-dues floor beat

**Context:** Four backlog items from the PLAN; the shift-select hub was already done.
Three items are data/plumbing; one (pay-dues) required new code.

**Amount-fail visitor (#17 nessa-broom):** No curated visitor ever failed on weight alone
— the Scale had teeth in the generator but was invisible in the tutorial. Added
`nessa-broom` (order 17): moonwort, 6 drams, against the apothecary's `accept 2–4 dram`
cap. Identity passes (glass confirms moonwort); Scale condemns (6 > 4). `failure.axis:
amount`. The worked-reject scenario INSPECTION-TOOLS.md §4 described explicitly was
finally made concrete in the curated shift.

**Richer Glass readings:** Thin card/seal decoy readings on visitors #2, #4, #5 — "A
silver card, edges bright, lately issued" doesn't feel examined. Enriched all three with
more tactile detail. Content-only change; no schema changes.

**Pay-dues floor beat:** The dues gate already blocked owing townees from posting; the
missing piece was a floor mechanic to clear arrears. Chose to add it inline to `Main.gd`
(not a new frozen component) because the floor beat is plumbing: no frozen interface
needed. `Deck.pay_dues(id)` mutates the runtime `Deck.townees` dict (JSON untouched);
the next `generate_shift(day)` reads the updated dues status and stops assigning that
townee a dues-fail visit. Floor beat appears after shift_complete, between the Scoreboard
summary and the Next-Day button. If all accounts are current, shows a "no dues to
collect" line (so the floor always renders). Update is in-place (button disabled, label
dimmed) — no queue_free from a button handler.

**Selfcheck:** `7 days, 97 visits, 0 problems` confirmed after all changes.

## 2026-07-13 — Morning Queue: day advance + skip-tutorial wired into the UI

**Context:** Playtest — no way to reach day 1+. The week-of-shifts data/generator
(`Deck.load_day`, `ShiftGenerator`) shipped, but nothing in the UI ever called it, so
the desk dead-ended at the day-0 "SHIFT COMPLETE" ledger. Not a performance issue — the
control never existed.
**Options considered:** (A) add day-flow controls to a component scene (VerdictBar /
Scoreboard); (B) keep it all in `Main.gd` as flow plumbing.
**Choice:** B. `Main` grows a top-of-booth day strip (day label + Skip-tutorial button,
shown only on day 0) and a Next-Day button under the ledger that walks day → day+1 up to
`LAST_DAY = 7`, then locks as "the week is done." `_go_to_day(d)` = `Deck.load_day(d)` +
`Session.start()`; banks are unchanged across days so only the queue reloads.
**Why:** day flow is session plumbing, not a component rule — keeps the four frozen
component interfaces untouched. New strings live in `Loc` chrome; button chrome is a
brass-outlined `_make_desk_button` matching the parchment theme.
**Notes:** verified via godot MCP — boots clean, gen-selfcheck `7 days, 97 visits, 0
problems`. Skip jumps straight to generated day 1; Next-Day caps at the seventh day.

## Entry template

```
## YYYY-MM-DD — <short title>

**Context:** what prompted this.
**Options considered:** A / B / C.
**Choice:** what we did.
**Why:** the deciding factor.
**Notes:** anything that would surprise the next person.
```

---

## 2026-07-13 — Session close-out: docs synced + AGT-scoped commit

**Context:** closing the Morning Queue build session. Captured the only-in-chat backlog
(day-advance hub, "pay dues" floor interaction, richer Glass for card/seal subjects, a
curated amount-fail visitor) into `plans/PLAN-adventuring-guild-teller.md`, marked the
Morning Queue plan item `[x]`, and recorded that **AGT.5 is mechanically settled** (the desk
ships binary). Refreshed `MORNING-QUEUE.md`'s status line.

**Commit scoping (would surprise the next person):** the working tree also carried
*pre-existing, unrelated* WIP from earlier sessions — `logical-magic/` (vignettes) and
`midi-drum/` (a whole new musing), plus their entangled entries in `MUSING-CONFIG.json` and
root `PLAN.md`. I committed **only the Morning Queue work** — `adventuring-guild-teller/`,
`plans/PLAN-adventuring-guild-teller.md`, `DEV-LOG.md`, `musing-tech-notes.md` — on a branch,
and left the other musings and the shared `MUSING-CONFIG.json` / root `PLAN.md` **uncommitted**
(couldn't verify they're commit-ready, and committing the AGT registration would drag in the
still-uncommitted midi-drum folder). **Consequence:** the committed AGT musing is not yet
registered in the committed `MUSING-CONFIG.json`, so a fresh checkout won't build it into the
site until that entry is committed alongside the other musings. Not pushed.

## 2026-07-13 — Morning Queue: week-of-content banks + procedural visit generator

**Context:** Panda's four asks — generalize the Glass, fill reference material to a week's
breadth, add a townee directory (townees pay dues to post), and a basic data-driven
procedural visit generator pulling from the banks.

**How it was built:** a three-phase workflow (Design → Banks×4 parallel → Generator),
6 agents, 0 errors. Design pinned every id + cross-reference so the four parallel Banks
agents couldn't drift; all phases returned plain text (the last workflow died gating a
files-on-disk phase behind a strict output schema — not repeated).

**What shipped:**
- **Banks (all JSON):** `references.json` broadened to 24 Book items across 5 categories
  (each with an authored `glass` examined-description — the generalization — + optional
  `forgery_glass`), 20 postings, 6 chapter ciphers (each with `glass`), 10 drops, an
  enlarged archive (per-adventurer logbooks + tokens), one added earth-warded roster party.
  Two NEW directory files: `townees.json` (16 townees; dues current/owing) and
  `adventurers.json` (16; rank/dues/chapter/logbook). `generation.json` = the generator's
  config (task weights, invalid_rate 0.45 + per-day ramp, failure-axis weights, 44×44 name
  pools). All existing ids preserved byte-for-byte; the curated 16 still resolve.
- **Generalized Glass:** the Glass now examines any subject kind (book item / transfer seal
  / completion token / logbook / rank card / filing), reading derived from the bank data,
  compared against the matching rulebook page.
- **Dues mechanic:** new `dues` failure axis (+ `amount`). Owing townees can't post
  (`quest_file`/`dungeon_drop` reject); owing adventurers fail `rank_gate`/`rank_up`. Two
  new reference tabs — **Townee Directory** and **Adventurer Directory** — so the teller
  looks up dues; a dues-fail check deep-links to the owing row.
- **Generator (`scripts/gen/ShiftGenerator.gd`, ~700 lines):** `generate_shift(day)` seeded
  by day (deterministic — a week is 7 reproducible shifts). Composes each visit
  actor→task→subject→valid/invalid→failure, emitting the EXACT `visitors.json` schema so
  card/panel/verdict/scoreboard consume generated visits unchanged. `Deck.START_DAY`/`day`
  selects: 0 = curated tutorial (visitors.json), >0 = generated.

**Verified:** boot self-check `[gen-selfcheck] 7 days, 97 visits, 0 problems`; curated day 0
= 16/16; generated day 1 = 14 coherent visits, all correct, zero errors. Read captures of
generated visitors (walk-in "Greta Inglebright" delivering Troll Bile vs the Tannery
Standing Order; approved as gen-d1-1, the same order rejected as gen-d1-12) and the Townee
Directory showing Sarai Quillon **owing 15**. Left shipped: `START_DAY=0`,
`DevHarness.enabled=false`, panel default = first reference tab (reverted the temp
capture-only tweaks).

**Note:** `ShiftGenerator` is a new `class_name` → the global-class-cache `--import` gotcha
applies. Design contract: `CONTENT-BANKS.md`.

## 2026-07-13 — Morning Queue: binary desk + inspection tools + standing-order limits

**Context:** Panda's three fixes — (1) hold/conditional are confusing and absent from the
genre; cut them "for now"; (2) some tabs should be *inspection tools* that reveal more about
the current item (herb characteristics), with decoy data like an irrelevant weight; (3) the
"jar of <item> vs <item>, unit drams" framing is misleading — standing orders should be a
total or min–max limit the item is measured against, via a scale tool.

**Design (in `morning-queue/INSPECTION-TOOLS.md`):** the Papers-Please loop split in two —
the **Rulebook** (static reference tables: what a thing *should* be) vs **Inspection Tools**
(visitor-scoped: what *this* item actually is). Two tools ship: **The Glass** (examine —
the item's tells) and **The Scale** (weigh — the measured amount). Every visitor carries
both readings; a hidden `relevant` flag marks which one decides (never shown), so most
readings are decoys — e.g. a rank-card weighed at "2 drams," or Pell's yarrow at a clean "1
sprig" (right amount, wrong plant). Standing orders became `accept {min,max,unit}` or
`total {needed,unit}`; an `item_check` is now two independent checks — identity (Glass vs
Book) and amount (Scale vs limit). Binary via the existing `STRICT_BINARY` dial = true
(reversible; the two former half-fails already carry `binary: reject`).

**How it was built:** a two-phase workflow — Model+Data, then Implement.

**What broke and the lesson:** the Model+Data agent did ALL its file work (data rewrite,
validator, the full design doc) and then failed to emit its **StructuredOutput** return,
hitting the retry cap (5) — which aborted the whole workflow before the Implement phase.
The *work* was fine and on disk; the *typed return* was the failure. **Lesson: for a phase
whose real deliverable is files on disk (not a data payload the next phase consumes), don't
gate it behind a strict output schema.** Recovery: verified the data booted clean, then ran
the Implement phase as a plain Agent (free-text report, no schema) — it completed cleanly.

**Verified (via the DevHarness capture loop):** binary desk shows only APPROVE/REJECT;
`ivy-threnody`/`odile-vantry` judge as reject; 16/16, zero errors/warnings. Read the Glass
capture ("Silver underside, five lobes, cold to the touch" under "Examine — what the item
actually is") and the Scale capture ("The jar settles at 3 drams." + green "within the
order's limit"). New additive method `ReferencePanel.set_inspection_target(visitor)`, wired
in `Main._on_visitor_changed`; no frozen signature changed.

**Note:** used a throwaway `_select_tab("glass"/"scale")` default-tab tweak to make the
harness auto-capture a tool page (it captures the default tab; tools aren't the default),
then reverted it. Left `DevHarness.enabled=false` (Panda's resting default).

## 2026-07-13 — Morning Queue: localization prep + a viewport-capture dev harness

**Context:** display text was inconsistent (Title-Cased in some places, raw slugs like
`rank_order` / `item_check` leaking in others) because the data stores identifiers and the
UI prettified some but not all — and the prettifier was copy-pasted across three
components. Separately, validating via the OS screenshotter was painful (other windows get
masked over the game).

**Localization prep (spawned agent):** centralized every user-facing string into one
`scripts/loc.gd` (`class_name Loc`) — the six duplicated formatters collapsed into a single
`humanize()` + a keyed `chrome`/`vocab`/`overrides` table, called statically like Palette.
Two layers, explicit: (a) translatable UI chrome + the finite enum/slug vocabulary → `Loc`;
(b) procedural content (names, summaries, player_story) → stays in the JSON. Identifiers are
never mutated — `checks[].entry` still resolves by exact string; only the *rendered* label
is humanized, with an `overrides` table for proper nouns the humanizer gets wrong. en is the
only locale; a second is one added dictionary. Chose a `Loc` module over Godot's native
`tr()`+CSV because the UI is 100% code-built and needs a *dynamic* slug humanizer a static
CSV can't express.

**DevHarness (`scripts/dev/DevHarness.gd`):** a validation aid on Main.tscn that (1)
captures the whole viewport to `.captures/*.png` — a folder readable directly, no OS
screenshotter, no window-masking — and (2) auto-steps the shift on a timer by invoking the
same handler a stamp-press fires, shooting one frame per visitor + the summary. Toggle via
the **Enabled** checkbox on the node (on by default so a bare `run_project` yields a full
capture set; untick to play manually). This is the edit→run→read loop Panda asked for.

**Consistency fix the harness immediately surfaced:** the end-of-shift ledger showed "Wren
Sixpence" (id `wren-sixpence` humanized) while the card showed the authored "Wrenna
Sixpence". Fixed additively — `Session` verdict-log entries now carry `name`, and the
Scoreboard prefers it. No frozen signature changed.

**Verified:** headless import + boot = zero errors; a full auto-stepped run scored 16/16 and
wrote 17 captures; read the summary PNG back to confirm the ledger now reads "Wrenna
Sixpence" and every reference tab is Title-Case ("Rank Ladder", not `rank_order`).

**Notes:** `.captures/` carries a `.gdignore` (Godot skips importing the shots) and is
`.gitignore`d. `Loc` is a new `class_name`, so the same class-cache gotcha applies — the
agent ran `--import` to register it.

## 2026-07-13 — Morning Queue: components built via workflow + playtest-verified

**Context:** with the scaffold + frozen contracts in place, built out the four UI components
+ theme.

**Choice:** fanned out one agent per component (card / reference / verdict / score / theme)
in a Workflow, each owning a disjoint file pair against the frozen interfaces, each
self-reviewing after building. Then integrated (wired `ThemeFactory.build()` into Main) and
playtested in Godot myself.

**Why the file-per-component split:** the frozen contract (methods/signals in
MORNING-QUEUE.md) + one `.tscn`+`.gd` per component meant five agents wrote in parallel with
zero merge conflicts. The self-review stage caught three real bugs the build missed: an Array
routed to a Dictionary-typed param in ReferencePanel (would crash on `set_references`), a
`get_node` result needing an `as ColorRect` cast in VerdictBar, and a base-class shadow.

**Verified:** booted maximized, stamped APPROVE on visitor 1 (Wren) → advanced to visitor 2
(Odd-Eye), score 0→1, verdict log `wren-sixpence -> approve : right`; headless smoke still
16/16. Screenshotted the running desk.

**Notes (would surprise the next person):** `class_name` globals (`Palette`,
`ThemeFactory`) live in `.godot/global_script_class_cache.cfg`, which ONLY the editor
regenerates — running via the MCP right after adding a new `class_name` script died with
`Identifier "Palette" not declared`. Fix: `godot --headless --path . --import` once (or open
the editor) to rebuild the cache; it's gitignored so a fresh clone needs it too. Both stamp
models ship behind `Session.STRICT_BINARY` (default false = four verdicts) per Panda's
"build both, decide by playtest" call on AGT.5.

## 2026-07-12 — The Morning Queue: first Godot/code tier + 16-visitor data

**Context:** Panda greenlit building the Morning Queue (the ghost-card candidate) — one
desk shift as a playable prototype — and asked for the 16 visitors coded to JSON, a Godot
project stood up, and a wireframe good enough to allocate sub-agents against.

**Options considered (project home + engine target):**
- (A) Pure GDScript + `gl_compatibility` renderer, under `adventuring-guild-teller/morning-queue/`.
- (B) C#/.NET (the installed editor is a `.mono` build).
- (C) A top-level `src/`-style tier, standing up `CodeDocs/` + `CODE-DESIGN.md` per Rule 2.

**Choice:** (A). Project lives inside the musing folder as a self-contained Godot 4.6
project; `build-musing.py` globs only top-level `*.html`, so the subfolder never reaches
Pages. Documented it with a project `README.md` (code-doc, following the `approaches-app`
precedent) + `MORNING-QUEUE.md` (agent-nav spec: data schema, frozen interfaces,
sub-agent allocation) rather than standing up the repo-wide `CodeDocs/` tier for one
prototype.

**Why:** the `.mono` editor **cannot Web-export** (.NET has no Web target); GDScript can.
Keeping it GDScript-only on the Compatibility renderer preserves the option to embed a Web
build in the **local** site later (not Pages — Godot 4 Web needs COOP/COEP headers Pages
can't serve; this matches Panda's "local not github pages" framing). Following the
`approaches-app` README-as-code-doc precedent keeps the zero-dependency-elsewhere posture
without a premature tier.

**Data shape:** two files — `visitors.json` (the queue) and `references.json` (the
rulebook every `check` resolves against), so the desk is actually *verifiable*, not
narrated. 16 visitors span all seven task types (incl. two new ones Panda added:
welcome/farewell roster changes, and multi-gate dungeon-drop commissions with a payout
calc) and eight failure axes. Two half-fails (`hold`/`conditional`) deliberately pressure
the "is the desk strictly binary?" question (AGT.5) via a `Session.STRICT_BINARY` dial.

**Corrections folded from chat:** all enemy targets are wild-magic apparitions / mana
beasts (no rats/vermin — nothing that depopulates); Sister Coll's fieldability check is
"no cleric/water-warded party *registered active*," independent of when anyone returns.

**Verified:** headless smoke drive scored 16/16 on correct stamps and 0 on a wrong stamp,
no load errors — the autoloads, flow state machine, and scoring work end-to-end. The four
component scenes are functional stubs with live plumbing, awaiting build-out per the
allocation table in `MORNING-QUEUE.md`.

**Notes:** renamed a `Session.log` member (shadowed GDScript's built-in `log()`). If the
site ever embeds a Web export, that artifact becomes a public surface — gate it under
Rule 6 then.

---

## 2026-07-12 — AGT correction round 1: nine claims settled

**Context:** Panda ruled on the pitch read-back by handle (AGT.2/3/4/6/8/9/10/11/12);
AGT.1/.5/.7 remain open.
**Choice:** folded rulings in place per the append-only protocol — a `settled` chip plus
a green "Settled —" line per claim, superseded text struck (never renumbered); the
research page got matching "Settled" notes on AGR.1/2/3/6, and the Bad Viking entry
became the Horticulture + Antiquities pair (2022 / Sept 2025, web-verified). Rulings
archived in `plans/PLAN-adventuring-guild-teller.md`.
**Why this shape:** provenance stays auditable — the original given/read/gap tag and
text remain visible under each ruling, so the page records the *dialogue*, not just the
outcome.
**Notes:** the rulings that most change the design: (1) the floor **never ticks** — no
time limits or affection decay; pillar II's rule gained "And no clock, ever." (2) no
death — gearless respawn at the dungeon entrance, and gear left behind seeds retrieval
quests, turning failure into desk content (AGR.1) and settling tone (AGR.6). (3)
summaries may be actionable, but every stat lives in in-game bios — anti-homework moves
from summary-tuning to bio UX (AGR.3). (4) suggestion acceptance = teller-trust ×
target-liking, giving refusal legibility a mechanism (AGR.2). One judgment call: the
full-town ruling arrived addressed to AGT.2 but answers AGT.9's questions — filed under
AGT.9, flagged in chat.

## 2026-07-12 — New musing: Adventuring Guild Teller (pitch stage, read-back format)

**Context:** Panda's brief — a guild-teller game: papers-please desk / stardew-social
floor / tomodachi fishbowl with a popup-dungeon creator layer; asked for a landing page,
a dressed-up pitch page containing *my breakdown of the brief so misconceptions can be
corrected*, and a functional desk-research page.
**Options considered:** (a) Markdown musing; (b) HTML-first set (thaumodynamics/LoMa/MDC
pattern); (c) one long pitch page, no hub.
**Choice:** (b) — `adventuring-guild-teller/`: hub + `pitch.html` + `research.html`,
verbatim-copy build. The pitch is a **read-back**: twelve claims `AGT.1`–`AGT.12`, each
tagged by provenance (given = restates brief · read = my inference · gap = brief silent)
with a per-claim "correct me" line — MDC's claims pattern, pointed at correction instead
of assertion. The research page gives every precedent a take/skip verdict and ends in
risk register `AGR.1`–`AGR.6`, each risk citing the claim it pressures.
**Why:** the ask was literally "so I can correct any misconceptions" — provenance tags +
stable append-only handles make corrections cheap and precise. Two mnemonics (AGT/AGR)
because Rule 8 scopes handles per page.
**Notes:** (1) The design spine I read into the brief — discretion *evicted* from the
desk, the inverse of Papers, Please's dilemma injection — is claim AGT.5, flagged as
inference, not fact. (2) Research facts were web-spot-checked; caught that Potionomics'
Quinn is the ingredient *vendor* (hero-adventuring is a separate befriend-and-send
system) before publishing the wrong version. (3) Stakes policy (adventurer death/injury)
deliberately left unset as Panda's call — AGT.12 flags it, AGR.6 records why it decides
the game's tone.

## 2026-07-12 — MDC follow-up: MIDI-learn remapper (Map pads)

**Context:** Panda's kit's MIDI spec doesn't put the hi-hat on the GM notes the coach
expects (42/44/46) — the plan's "MIDI-learn pad mapping" candidate got pulled forward the
same day.
**Options considered:** (a) a static note-number table you type into; (b) MIDI-learn
(click the lane, hit the drum); (c) per-kit presets.
**Choice:** (b). *Map pads* mode in `coach.html`: arming a lane binds the next incoming
note-on to it (`USERMAP` overrides GM; `laneFor()` resolves user-first), bindings render
on each pad, double-click clears a lane, one button resets all; persisted as
`localStorage["mdc:map"]`. The unmapped monitor line now says "use Map pads."
**Why:** learn-by-hitting needs zero knowledge of the kit's manual and works for any
number of zones; presets are a maintenance treadmill; typing note numbers is (a) with
extra steps. Binding *consumes* the hit (no sound-through into judging) and plays the
lane's voice once as confirmation — you hear what you just taught it.
**Notes:** keyboard/click pads never bind (only MIDI notes reach the learn branch), so
the feature is inert without hardware; verified by calling the same `handleNote()` the
MIDI callback uses. A GM note re-bound to a different lane stops counting for its GM
lane (`n in USERMAP` guard). Export/import of the map stays on the plan.

**Context:** Panda's brief — "a webpage musing that connects to a MIDI device and provides
suggested rhythms; let's get there for now." First musing whose deliverable is a *tool*
(Web MIDI in, WebAudio out), not prose or a static explorable.
**Options considered:** (a) Markdown musing + separate app page; (b) HTML-first hub +
self-contained app page (the thaumodynamics/logical-magic pattern); (c) app-only, prose in
a sidebar.
**Choice:** (b). `midi-drum/` — hub `index.html` carries the musing (claims `MDC.1`–`MDC.5`:
instrument-as-controller, *legible director*, notation-as-UI, judge-the-gap, practice-as-core-loop);
`coach.html` is the tool: GM-mapped pad monitor, 13 grooves as step grids (16ths + one
12-cell triplet shuffle, levels 1–5 in families), synthesized kit + click on a lookahead
scheduler, practice judging at ±30/±70/±120 ms with signed rush/drag bias, and a
director whose five rules (R1–R5) print the reason each suggestion fired.
**Why:** the game-design content *is* the director — DDA you can audit and override — so
the prose page frames exactly that and the tool demonstrates it. HTML-first because the
page must open from disk and stay dependency-free like its siblings.
**Notes:** (1) The whole input path is device-optional: on-screen pads + keyboard feed the
same `hit()` pipeline, so the page demos with zero hardware — also how it was verified
(machine-timed hits injected through the real pipeline: 100%/±0 ms run → R2 escalation;
50 ms-early run → all "good", −50 ms bias, R3 "you're rushing" + slower-BPM card).
(2) The embedded preview browser auto-denies `requestMIDIAccess`, so the granted path
needs a real browser + kit — untested until Panda plugs in; denied/unsupported paths are
exercised and graceful. (3) A manual input-latency slider (localStorage `mdc:calib`)
stands in for auto-calibration, deferred to the plan. (4) Judging windows are fixed-ms,
not tempo-scaled — rhythm-game convention; revisit if slow practice feels punishing.

**Context:** The reusable vignette handoff (`VIGNETTE-HANDOFF.md`) had done its job in a
*separate* chat — three finished everyday-life vignettes (`LVIG.1`–`LVIG.3`: Transcription
Nights, The Letter Kept, Crack and Splint) came back as Markdown. This session did the
deferred "separate step" the handoff always named: integrate them into the published set.
**Choice / what was built:** a new hand-authored `logical-magic/vignettes.html`
("Everyday Records") — self-contained, both themes, LoMa tokens, the site-wide breadcrumb,
the three vignettes at stable anchors `#lvig-1`–`#lvig-3`, each with its `LVIG.n` handle,
italic abstract, and body. Prose is **verbatim** from the handoff chat (typographic
conversion only — curly quotes, em-dashes, `<em>`; no rewriting, per the brief). Wired per
the HTML-first new-page checklist: a fourth live gallery card, a "Vignettes" registry
sublink, the nav-spec file-map row, the plan tick — plus the **`LVIG`** mnemonic declared
(Rule 8, append-only; next is `LVIG.4`).
**Why this shape:** it mirrors Space Feudal's `loom.html` *role* (several self-contained
vignettes on one companion page, one citable handle apiece) without copying its skin — LoMa
keeps its own palette, leaning on the gilt "grace/settlement" accent the everyday pieces
turn on (a mend is 12 flips; a vale lays down 10,000/day). Framed the card as a
**companion**, not a numbered chapter, so the "IV · candidate — the Grimoire" ghost stays
untouched.
**Notes:** numbers were checked against pitch §8 (Mending 22 strokes / 12 flips, 4
strokes/s, 10,000 flips/day, ~10⁶-fact true names) — the vignettes only *spend* constants,
never mint them. Doc resync ran slightly past the brief's file list: refreshed the stale
root `PLAN.md` "Next: worksheet + application pages" line (those shipped earlier today) and
added the `README.md` page-table row, so the index and human doc match the built set.

## 2026-07-12 — LoMa completes the THAU trio: worksheet + trial-duel + a vignette handoff

**Context:** Panda asked for three things in sequence: a reusable handoff doc so a
*separate* chat can write everyday-life LoMa vignettes (that chat proposes the
abstracts/prompts and the prose; this repo supplies the system and canon), then the two
pages that make LoMa match the thaumodynamics set — the problem set and the duel.
**Recon surprise:** this worktree was sitting on a stale local `main` (4e2fe00) with three
*uncommitted* DEV-LOG entries from some other session's Space Feudal **vignette** work
(VIG.6–8, "companion page V", a LOOM.6 split ruling + "two-system atlas") — whose files
exist neither here nor on `origin/main`. Preserved them in `git stash`
("stranded DEV-LOG entries: Space Feudal vignette session"), then fast-forwarded to
`origin/main` (3469a42, PR #2 merged + breadcrumbs + themed landing rows + Space Feudal).
🐼Panda: that stash is yours to reconcile — the vignette session's files live elsewhere.
**Choice / what was built:** (1) `logical-magic/VIGNETTE-HANDOFF.md` — self-contained
briefing (system digest as lived experience, glossary, the §8 constants verbatim, canon
cast incl. the new pages', texture inventory, guardrails, `LVIG.n` handle convention —
distinct from SF's `VIG.n`). (2) `loma101-worksheet1.html` — LOMA 101 Problem Set One,
mirroring MDYN 101's blank/student/key toggle; student is M. Sedge; all numbers cite
pitch §8 (the Ascent's forgotten survey strokes and the 226 s/226 min unit slip are the
teaching errors). (3) `assize-of-bells.html` — Crown v. Fen as a 10-slide trial-duel
mirroring the Ashfield Bout's deck; new canon minted deliberately: the **Rule of Sound
Warrant** (courts run relevance logic — ⊥-tainted derivations establish nothing at the
bar, even though stones explode), **"no writ, no wall"**, conviction by **ash-gap**
(the 8-stroke hole), total ledger 38 strokes / 0 flips. Both new pages carry the
breadcrumb standard and the LoMa tokens; gallery cards went live; registry sublinks,
README, nav spec, and plan synced.
**Why this shape:** the worksheet and trial reuse only mechanics the pitch already
claims (LOMA.1/.4/.5/.6) — the point of the set is that the courtroom and the classroom
fall out of the same ten rules, the way MDYN's worksheet and bout fall out of its field
equations.
**Notes:** the Assize deliberately resolves the pitch's Plea 03 aftermath and the
worksheet's B3 cites the repeal — the three pages now form one continuity. The vignette
chat should return `LVIG.n` Markdown; integration as a companion page is a later,
separate step.

## 2026-07-11 — Landing page: one themed row per musing, with hand-drawn SVG emblems

**Context:** Panda asked that the landing directory give each musing its own full-width
line, themed after its content, with an "img" on the left that helps the feel — reference:
the LoMa proof-circle seal.
**Options considered:** (A) hand-edit the generated index — dead on arrival, it's
generated; (B) hard-code four bespoke rows in `build_site.py` — themes don't belong in the
generator; (C) extend the registry: per-musing `emblem` (an SVG in the musing folder,
inlined into its row) + `theme` (`font` + `light`/`dark` token maps emitted as `--m-<key>`
CSS vars on `.row-<slug>`).
**Choice:** C. Four emblems authored, each in its musing's own visual language, colored
exclusively via `var(--m-*, fallback)` so one SVG follows both color schemes for free:
the **LoMa proof-seal** (glyph ring on a textPath around the settle rule — closest to
Panda's reference), the **THAU mirror-fields** (ember and storm circles coupled across the
dashed mirror), the **MSL lane web** (one accent route, a ship diamond mid-run, the front
collapsing in dashed from the right — with a bespoke `front` theme token), and the
**Space Feudal system roundel** (font star + bloom + orbits, gilt keep, two lane mouths
with drift rings). Row layout (flex, emblem column, mobile stack) lives once in
`site/style.css` (`.musing-list`/`.musing-row`, replacing `.project-grid`/`.project-card`);
generated CSS carries only colors. Serif rows for THAU/LoMa/SF, sans for MSL — matching
their pages. Palettes lifted verbatim from each musing's own `:root` tokens.
**Why:** the registry stays the single source of truth (Rule: anything on the landing
comes from config), themes stay with their musings (emblem lives in the musing folder,
palette in its config entry), and the open token-map schema means a future musing can
bring whatever colors its emblem needs without touching the generator again.
**Notes:** (1) The emblem is inlined into `index.html` only — it is not copied into
`site/musings/`, so HTML-first copy scripts and the MSL assets rule needed no changes.
(2) Fixed a stale card blurb while in the config: Space Feudal's description said "25-row
ledger" — it has been 27 rows since the Loom appended SF.26–27. (3) Verified light + dark
+ 375 px; the same SVGs recolor across schemes with no per-mode variants. Schema
documented in `musing-tech-notes.md` ("Landing rows: themes + emblems").

## 2026-07-11 — Site-wide breadcrumb navigation (coherent, portfolio-rooted) via a Sonnet fan-out

**Context:** Nav across the musings was a grab-bag — thaumodynamics and logical-magic had
*no* back-link at all, the 16 explorations used a `.72rem` mono backlink, space-feudal had a
small per-page `.crumb` bar, the MSL Markdown pages a minimal `← All musings`, and the React
approaches app a single `← back`. Panda asked (before the PR) for a coherent UX pass with
bigger, consistent navigation, rooted at the **portfolio** — and to run it as a fan-out of
**Sonnet** sub-agents with *firm* rules (Sonnets have ignored Rule 1 / PII guidance before),
supplying the portfolio repo for reference of the breadcrumb root.
**Recon:** the portfolio (`spiffy-panda_github-portfolio`, a Quartz site) deploys at the org
root `https://spiffy-panda.github.io/`; Game Design Musings is a *separate* Pages deploy at
`…github.io/game-design-musings-blog/`. So the coherent trail is **Panda's Portfolio ›
Game Design Musings › ‹Musing› › ‹sub-page›**: the portfolio crumb an absolute cross-site
URL (works everywhere), the landing crumb site-relative, the rest relative, current page a
non-link.
**Method:** wrote one prescriptive standard (`.crumbs` structure, sizing/a11y, exact
per-page hrefs, firm Rule 1 verbatim + PII gate + lane discipline) and had every agent read
the *same* file so parallel work stayed coherent. Split by write-disjoint folders: **4
Sonnet agents** (thaumodynamics / logical-magic / space-feudal / explorations, each editing
only its self-contained HTML) + **central (me)** for the shared surfaces that can't be
parallelized — `musing_render.py` (new `crumbs=` param), MSL `build-musing.py`, `site/style.css`,
the landing generator in `build_site.py`, and the React `Page`/`TopBar` (`kit.tsx` + 4 pages).
**Choice / invariant change:** the old "HTML-first pages carry **no** back-link to the
landing (file://-openability)" rule is **relaxed**: pages still render standalone from disk,
but the "Game Design Musings" crumb is site-relative (correct on the served site + local
preview; the one link that doesn't resolve on a raw `file://` open). Coherent wayfinding
rooted at the portfolio won the trade; the served site is the canonical target. Documented
in `musing-tech-notes.md` ("Navigation: the breadcrumb standard").
**Why:** a single shared spec + write-disjoint lanes is what made a Sonnet fan-out produce a
*coherent* result rather than five different nav designs; the shared-chrome layer (Python
renderer, React component, CSS) stays central so one edit fans out to many pages.
**Notes:** (1) All 13 page families verified post-build (fetch audit: portfolio-abs root,
depth-correct landing href, single `aria-current` crumb; React pages checked live since they
hydrate client-side) + screenshots in both themes and a 375px wrap check. (2) Agents each ran
a PII sweep and a global sweep confirmed no dead/real name in source or output. (3) Agent
finds logged for triage: thaumodynamics `ashfield-bout` slide-dots are 9px (kept — enlarging
edges into a layout change); explorations interactive controls not exhaustively audited.
(4) One agent caught a `.crumbs` class collision in `utility-ai-fit` and renamed the clashing
footer class — coherence dividend of the shared class name.

## 2026-07-10 — Space Feudal: The Loom (consequence threads + counterweights) + SF.26–27

**Context:** Panda pulled a thread the brief never examined — decoherence polices only
*transit* and the bloom only *the font*, so in-system automation is free: a settled
system's drone home-fleet dwarfs any chrism-fed mobile force. Commission: follow such
threads (and find more), chase consequences, offer counter-forces — keep both the
emergent texture and the tuned feudal feel.
**Options considered:** (A) fold consequences into existing pages — rejected, each page
has one job and the method deserves its own statement; (B) a fourth page with an explicit
thread → runaway → counterweight → dial format.
**Choice:** B — `loom.html` ("The Loom", handles `LOOM.1`–`LOOM.6`), opening with three
binding rules: counterweights must be *found in canon*, never decreed; every thread ends
on a feel dial; an uncheckable thread becomes new canon or a dissolution-tier tech. The
six threads: home shell (Panda's — checked by the pyramid leak pricing drone *quality*,
remass making it a point-defense shell, the bloom paradox [the only prize is anti-drone
ground], and the shell pointing inward at successions); muster of ghosts (unauditable
arsenals → Potemkin shells, checked by live-fire reviews/the Progress/defector ledgers);
fact corsairs (keys and prices as physical cargo, checked by courier sanctity + staleness
+ split keys + poisoned pouches); cold coast (ballistic stealth favors crewless pods,
checked by time cost + the floodlit Deep + sweep-certification as a banal fee); endemic
minds (AI crosses only as cold weights → heirloom lineages, wright guilds, the poisoned
codex); stratified manor (automation leaves three estates: bloom gangs / drone-wright
yeomanry / lodesman gentry — "bread cheap, chips dear"). Two counterweights were strong
enough to *append to the ledger*: **SF.26** license to crenellate ↔ shell charters
(adulterine shells razed), **SF.27** tournament ↔ the live-fire muster of ghosts —
first exercise of the append-only handle law (rows sit in the war group; IDs ≠
positions; ranges updated across pages).
**Why:** the home-shell thread *strengthened* the siege doctrine rather than breaking it
(it explains why SIEGE.4 storms are rare and why leaguers stand off in the Shallows) —
evidence the kit's counterweights are load-bearing rather than decorative, which is the
whole bet of the musing.
**Notes:** (1) New canon (nav spec invariants): drone home-shells exist and are chartered
("license to swarm"); AI ships as cold weights needing witnessed local revival; cold-coast
stealth exists and favors drones. (2) The dials interact — same counterweights serve
multiple threads (pyramid leak runs both sieges and shell quality) — noted in §7 as the
bench test for future threads.

## 2026-07-10 — Space Feudal: siege doctrine corrected + The Long Patience page + Harrow map

**Context:** Panda sustained an objection against the brief's one-line siege ("cut the
font → bunkers fade → surrender date"): chrism is *jump* fuel, not life support — a
near-future keep with closed loops grows its own food and lives for generations, so
fuel interdiction can't starve it. Commissioned: a siege-details page + a system map
with marked distances ("scale fudged — to scale nothing is readable").
**Options considered:** (A) give chrism in-system tactical uses so the old claim holds —
rejected, retcons the fuel into magic juice and muddies the §2 kit rule; (B) quietly
soften the wording — rejected, the claim was load-bearing and wrong; (C) concede the
objection in full and rebuild the doctrine on what the fade *does* clock.
**Choice:** C — `sieges.html` ("The Long Patience"): the fade kills a keep's **reach**
(three half-lives → no jumps) and the **besieger's reserve** (re-buy ≈ 1−2^(−t/90) ≈ 60%
per 120-day season), never a population. The keep's real clock is the one loop that
can't close at 30k souls — the industrial pyramid (fab-grade spares, pharma) — measured
in *years*; so a siege is two public clocks, most sieges end in terms (the customary
law of the siege: terms decay with resistance time) or a lifted leaguer, and six endings
got handles `SIEGE.1`–`SIEGE.6` with base rates. The Harrow map (inline themed SVG,
schematic on purpose, distances + brachistochrone times true at corsair 0.3 g / war
0.05 g / freight 0.01 g) grounds the doctrine: mouths anchor in flat space ~3 AU out
(wander ±0.2 AU seasonally), so nobody covers both gates — geometry forces
subinfeudation, and Millstone (volatiles at the Shallows' edge) is the natural leaguer
campsite, the counter-castle re-derived. Amended `SF.8` + the brief's §5 bullet;
constants contract extended in the siege page's foot; correction canonized in the nav
spec invariants ("don't reintroduce 'the keep starves'").
**Why:** the honest fix made the analogy *stronger* — the medieval record agrees (few
storms, fewer starvations; most sieges broke on the attacker's clock: the forty days,
winter, the pay chest) — and "the besieger is the one melting" lands the setting's core
thesis (chrism is income, never wealth) in siege form.
**Notes:** (1) New canon knock-on: "mouths are munitions" — population is fortification,
because industrial diversity scales the decay clock; big keeps outlast small ones, the
inverse of a granary siege. (2) The map quietly reconciles SF.7's tempo claim: corsairs
sprint mouth→font in ~10 d and raids resolve in hours; interstellar relief still needs a
season — the tempo gap survives the geometry. (3) In-system war is "chess by mail"
(burns are visible weeks out; surprise exists only at emergence) — this is why sieges
are stately and ambush lives at the mouths.

## 2026-07-10 — Space Feudal authored + registered (HTML-first: brief + correspondence ledger)

**Context:** Panda commissioned a new musing — X-series/Elite-style play, but the point of
interest is the economic layer above it: mimic the actual economic problems feudalism
solved and show how they lead to feudal lords again; FTL stipulated, resources free to
invent, plus "a page explaining how the old and to-be line up."
**Options considered:** (A) Markdown musing — dead on arrival for the centerpiece, the
renderer has no tables and the alignment page is inherently tabular; (B) extend
`musing_render.py` with tables — touches shared tooling for one musing's layout needs;
(C) HTML-first musing (the day-old THAU/LoMa pattern) — full layout control, two
self-contained pages.
**Choice:** C — `space-feudal/` (lowercase == slug per the HTML-first invariant):
`index.html` = the brief (six pillar-problems each emitting a spec line; an invented kit
where *every invention must earn ≥1 pillar and repair none*; §3 constants; the
company→governor→fief ladder; knobs + four "dissolution" techs), `ledger.html` = the
alignment page (25 old ‖ new ‖ in-play rows, grouped, mnemonic **SF**, append-only
handles `SF.1`–`SF.25`). Registered in `MUSING-CONFIG.json` with "The Ledger" sublink;
PLAN/SITE.md synced; plan file added.
**Why:** the ledger *is* the deliverable the brief argues for — a two-column
old-vs-to-be page wants designed HTML, and the verbatim-copy pattern was built for
exactly this shape. The load-bearing invention is **chrism decay** (t½ = 90 d): one
constant re-derives itinerant kingship (tithes can't be hauled → the Progress), plenary
governors (120-day order loops), and castle logic (attackers arrive at 63% bunkers) —
that triple coincidence is why it, and not the lane graph, anchors the setting.
**Notes:** (1) No ansible is the absolute knob — lanes carry hulls, not signals; every
other constraint is tunable, that one unravels the whole equilibrium if softened, so the
"wire returns" only as an endgame dissolution tech. (2) The MSL mention in the brief's
foot is deliberately *not* a hyperlink: MSL's repo folder has no `index.html`, so a
slug-relative link would 404 from disk, violating the file://-openable invariant.
(3) SF.19 (bound labor) carries an explicit darkness-knob note rather than sanitizing
the serfdom analogue — flagged as a designer's visible choice, with abolition as
late-game politics. (4) Constants contract lives in the brief §3; future SF pages cite,
never fork (LoMa §8 discipline).

## 2026-07-10 — Landing page links every project: THAU + LoMa promoted as HTML-first musings

**Context:** Panda asked for the Game Design Musings landing page to link the other
projects (the `thaumodynamics/` and `logical-magic/` sets, until now staging-only and
invisible to the site build).
**Options considered:** (A) hand-edit `site/index.html` — dead on arrival, it's generated;
(B) teach the landing generator "link-only cards" pointing at unbuilt folders — broken on
Pages, where unregistered folders don't deploy; (C) promote both sets to registered
musings with verbatim-copy `build-musing.py` scripts, the path both READMEs anticipated.
**Choice:** C — a new sanctioned musing variant, the **HTML-first musing**: no `MUSING.md`;
the hand-authored gallery `index.html` is the published entry; `build-musing.py` copies
every top-level `*.html` verbatim (the MSL-explorations treatment); the Rule-2 pair
becomes `index.html` + `<FOLDER-NAME>.md` (nav specs added for both). Registered both in
`MUSING-CONFIG.json` with card sublinks (THAU: Monograph/Worksheet/Bout; LoMa: The Pitch).
Pattern documented in `musing-tech-notes.md`; SITE.md inventory + plan files synced.
**Why:** the registry is the only honest way onto the landing page — anything else forks
the generator or ships dead links; and the copy-script promotion was designed for exactly
this moment.
**Notes:** (1) cross-musing links between the sets use `../<slug>/<page>.html`, which
resolves identically in-repo and under `site/musings/` — that only works because these
folders are lowercase == slug; keep that invariant. (2) HTML-first pages carry no site
chrome, hence no back-link to the landing page — deliberate, they must stay
`file://`-openable (precedent: copied explorations pages). (3) Registration flips these
folders from "committed" to "published on next push" — Rule 6 was re-checked on all six
HTML pages this session. Verified locally: full build clean (3 musings), all seven routes
200, LoMa→THAU cross-link lands on the copied gallery.

## 2026-07-10 — LoMa (Logical Magic) staged: the "casting is proving" pitch page

**Context:** Panda pitched a new system — **[Lo]gical [Ma]gic (LoMa)**: magic built on
first/second-order logic, advanced tiers dipping into monads and abstract CS/math. Classic
magical effects arrive *by fiat* (explicitly unlike MDYN's field equations), but it must keep
MDYN's detailed-grounded-calculation discipline. First deliverable: a graphical pitch page.
**Options considered:** (A) register a full musing now; (B) a top-level staging folder like
`thaumodynamics/`; (C) park it inside `explorations/` (rejected — that gallery is MSL-only).
**Choice:** B — `logical-magic/` with `pitch.html` (the deliverable), a THAU-style gallery
`index.html` with ghost cards for planned pages, and `README.md` declaring mnemonic **LOMA**;
plus `plans/PLAN-logical-magic.md` + a `PLAN.md` line. Unregistered; nothing deploys.
**Why:** mirrors the thaumodynamics precedent exactly (HTML-first set; promotion to a musing
is a later, deliberate hub-page step), and the two systems now read as deliberate siblings —
field equations vs. metamathematics, same grounded-calculation bet.
**Notes:** core design decisions worth not re-deriving: (1) two-currency cost model —
**strokes** (proof labor, caster-side) vs **flips** of **grace** (facts changed at settlement,
world-side); (2) **the Miser's Law** — settlement is minimal-model revision, which makes the
monkey's paw a *theorem* (Plea 02 audits it in a table); (3) spell circles = quantifier
alternation depth (the arithmetical hierarchy), with induction-vs-instantiation as the whole
economics of ∀ (Plea 01's 13-strokes-vs-904,779 punchline); (4) duels = game semantics (foes
buy the falsifier's seat on your ∀); (5) rituals = monads, skinned as **vessels/pouring**,
with the monad laws as "the Three Duties" and Writer-residue as forensics; (6) the six limit
theorems (Gödel/Tarski/Löb/Rice/compactness/Löwenheim–Skolem) as unpatchable physics.
`pitch.html` §8 is the tuning table — future LoMa pages cite or amend it, never fork numbers.
Gotcha for the next session: staging folders are invisible on the normal preview server
(`serve_site.py` serves `site/` only) — preview via a repo-root static server or open the
file directly. Also: SVG `font-size` attributes lose to the CSS `font` shorthand in utility
classes — size SVG text with an inline `style` when it matters.

## 2026-07-10 — Thaumodynamics set imported as a top-level staging folder

**Context:** Panda built a three-page fictional-physics set in a Claude Code session scoped to
the Builder-Research workspace — a field-theory magic monograph, a worksheet with a
blank/student/answer-key toggle, and a duel-chronicle slide deck — then realized game-design
material belongs here. Asked to move it into a subfolder as real files.
**Options considered:** (A) `explorations/<slug>/` — matches the self-contained-HTML staging
convention, but that gallery is explicitly MSL-only; (B) a new top-level `thaumodynamics/`
staging folder, musing-shaped but unregistered; (C) register it as a full musing now
(`MUSING.md` + `build-musing.py` + `MUSING-CONFIG.json` row).
**Choice:** B. Three standalone `file://`-openable pages + a small gallery `index.html` +
`README.md`; companion cross-links rewritten from artifact URLs to relative hrefs; **not**
registered, so nothing deploys.
**Why:** keeps `explorations/` single-universe; mirrors its staging precedent; promotion to a
published musing is a later, deliberate step — and this set is HTML-first, so it would publish
via a hub page rather than the Markdown pipeline.
**Notes:** authored under the Rule 6/7 gate (all names fictional). Each page also exists as a
private claude.ai artifact (URLs in the folder README) — repo copies are canonical. The three
pages share one token system and one set of in-world constants; the worksheet's numbers match
the monograph's plates deliberately.

## 2026-06-27 — Exploration explainer videos: a zero-pip slide+narration pipeline

**Context:** Panda asked for a narrated 60–90s explainer video (visuals + audio) for each
of the 16 MSL explorations. No video skill exists locally (confirmed via web search; third-party
Claude Code video toolkits exist but need paid APIs / installs). Decided to build it in-repo.

**Options considered:**
- *Visuals:* (A) screenshot the live pages and pan, (B) author purpose-built slides, (C) hybrid.
  Chose **C (hybrid)** per Panda.
- *TTS:* MCP voice gateway vs. Windows SAPI directly. The gateway turned out to be **the same
  three SAPI desktop voices** (David/Zira/Haruka), so calling SAPI directly via a `.ps1` keeps the
  util self-contained (no MCP dependency).
- *HTML→PNG:* headless Edge/Chrome (present on the box) vs. a pip rasterizer. Chose **headless Edge**
  (`--headless=new --screenshot`) — zero pip.

**Choice:** `utils/python/build_exploration_video.py` + `utils/powershell/tts_sapi.ps1`, driven by a
per-exploration scene script at `explorations/_video/scenes/<slug>.json`. Output → `explorations/_video/out/<slug>.mp4`.
Building blocks: SAPI (audio) + headless Edge (stills) + `ffmpeg` (Ken-Burns clips + concat). All zero-pip.

**Why / the surprise that shaped it:** the live JS **instruments do not paint in one-shot headless
capture** — `--screenshot` runs zero animation frames, so the canvases/SVGs come out blank (and
`--virtual-time-budget` freezes rAF, making it worse). *Static* page content (hero/prose) captures
perfectly. So the pipeline screenshots only the static page parts and **re-draws the key diagrams
(circulation loop, phase plot) as static SVG inside the slides** — which also reads better at video
scale. Capturing real running-simulation footage would need an interactive browser driver (e.g. the
Playwright MCP) and can't be fully batch-automated without extra setup; left as an optional upgrade.

**Notes:**
- Headless gotcha: capture reliably with `Start-Process -Wait` + a **fresh `--user-data-dir`** per
  shot + `--run-all-compositor-stages-before-draw`; too-short a wait yields no file.
- Duration is governed by narration length × SAPI `rate`; the pilot landed 129s→91s by trimming
  copy, `rate:1`, and a 0.4s per-scene tail. Tune `rate`/copy per page to stay in band.
- **Pilot:** `liquidity-deflation-spiral` (91.1s, 1080p, 22 MB). Other 15 pending Panda's review.
- **Git/disk:** 16 × ~20 MB ≈ 320 MB of binaries. Decided: **gitignore** `explorations/_video/{out,build}/`
  and track only the pipeline + per-page scene scripts (anyone can re-render).

**Update (same day) — Piper backend, speed knob, two more pilots:** Panda found SAPI's pacing slow
(consumes content at ~2×) and wanted denser narration + a "how to use the tool" beat, plus a
**SAPI-vs-Piper** voice comparison across the next two ideas. Added: a `piper` TTS backend (free local
neural voice `en_US-amy-medium`, installed to `%LOCALAPPDATA%\piper`, resolved with no hardcoded path),
a uniform `speed` knob (`ffmpeg atempo`, decoupled from the TTS engine so it's comparable across both),
and `--tts`/`--speed` CLI overrides. Two new bespoke pilots: **solvency-cell** (SAPI Zira, 1.6×, 89 s)
and **enemy-attack-schedule** (Piper amy, 1.8×, 87 s), each with re-drawn SVG diagrams (payer-gap clamp,
hub threshold; opening-book timeline, fog map) and a controls "how to poke it" slide. Piper's base pace
is slower than SAPI, so it needs a higher `speed` to hit the same band. Three pilots now await Panda's
voice pick before the bespoke batch of the remaining 13.

**Update — full batch done (16/16):** Panda picked Piper, ~1.6–1.8×, and a louder binaural bed
(gain 0.10→0.16). Authored the 13 remaining bespoke scene scripts via a parallel subagent fan-out
(one agent per page, each reading its page and writing `explorations/_video/scenes/<slug>.json` to the
schema; 6 produced clean inline-SVG diagrams — all spot-checked in-bounds). Added inline-SVG support
(`scene.svg`) so per-page diagrams live in the data, not the engine. All 16 render to **62–88 s**
(avg 76 s, 339 MB total, gitignored). **`speed` had to be tuned per page** because Piper's pace and each
script's word count vary: most sit at 1.7–1.9×, but the wordiest (utility-ai-fit, market-clearing-cell)
needed 2.2× to fit the 60–90 s band — pick `speed` from the first render's duration rather than guessing.
One render run was interrupted at a session boundary and left a truncated `solvency-cell.mp4` (moov atom
missing); re-rendering fixed it — the batch is restartable since each slug is independent.

## 2026-06-25 — MSL explorables: run complete + published into the site

**Context:** Morning wrap of the overnight run (entry below). It produced **16** interactive
explorables (the planned set); the final three landed but the session limit truncated the last
agent's summary, and `dead-reckoning-deck` never launched (classifier briefly down — left out, not
referenced anywhere). Panda then asked to (1) wrap the explorables in an **overview page** and
(2) link both the approaches and explorations hubs from the **landing-page MSL card**.

**What shipped:**
- **All 16 committed.** `explorations/index.html` rewritten into a real overview: top-nav back to the
  musing + a link to the approaches hub, intro framing, a lineage legend, 16 cards in three tiers.
- **Published into the site.** MSL's `build-musing.py` now **copies** the repo-root `explorations/`
  (overview + every folder with an `index.html`; internal `README`/`RUN-LOG`/`_research` skipped) into
  `site/musings/<slug>/explorations/`. Static HTML — copied, not rendered.
- **Landing-card sublinks, config-driven.** `build_site.py`'s card generator renders an optional
  `"links"` array from `MUSING-CONFIG.json`; the MSL entry gained Approaches + Explorations. New
  `.card-links` rule in `site/style.css`.
- **Bug found + fixed in QA.** The un-agent-verified `liquidity-deflation-spiral` crashed on boot —
  `reset()` runs `pause()→render()` before `S = freshState()`, so `render()` dereferenced an undefined
  `S`. One-line boot guard `if (!S) return;` in `render()`; re-verified (interactive console renders,
  zero console errors).

**Verification:** full `build_site.py` (incl. the React app) builds clean; served `site/` and
browser-checked the landing card (both sublinks render), the explorations overview (nav + 16 cards),
and earlier the marquee pages (solvency-cell, jumpgate-topology, enemy-attack-schedule, glass-cockpit).
All 16 identity-grepped clean — they're **public now**, so Rule 6/7 matters: no dead name, real last
name, or local paths; third-party game refs are transformative one-liners.

**Notes:**
- During the run: an agent edited tracked `.claude/launch.json` (reverted); one agent brushed Rule 1
  with a single `node -e` (no artifact). `.playwright-mcp/` added to `.gitignore`; QA screenshots removed.
- **Not pushed** — local commits only; Panda to review and push. On push, CI (Node step) builds the
  React app and `build-musing.py` copies the explorations, so the whole tree deploys automatically.

---

## 2026-06-25 — MSL: overnight "explorables" run (interactive HTML technical explorations)

**Context:** Overnight, unattended. Panda flagged mutation M1 (*The Two Ledgers*) as the favorite
and added two design seeds — (1) a broad enemy front whose attack *order* is predictable so the
player learns the firing conditions (time-since-start, time-since-last-op, prior-op failed/succeeded),
and (2) a jumpgate lane web (X4 / Freelancer / EVE / Stellaris / Mass-Effect-relay lineage). Brief:
spawn Opus agents to explore *technical aspects of the game*, each producing a web page with strong
info-visuals; pace the launches; branch + commit for a morning review.

**Options considered:**
- *Page form:* standalone interactive HTML vs. new React pages in `approaches-app/` vs. Markdown
  approaches. **Standalone interactive HTML** (chosen with Panda) — lowest merge-risk for parallel
  autonomous agents, richest fit for "poke the model," opens offline via `file://` with zero build.
- *Placement:* under the musing / under `approaches-app/` / a new top-level staging dir.
  **`explorations/`** — the site build does not read it, so nothing deploys to Pages until promoted
  (Rule 6 conservative).
- *Orchestration:* one Workflow vs. individual background Agents. **Background Agents** — Panda
  directed agent-spawning, and the cadence / wall-clock cutoff can't be expressed in a Workflow script.
- *Cutoff:* the "10am" cutoff read as **10:00 ET = 07:00 PT** (tied to *peak hours*; peak ~09:00 ET,
  so the Eastern reading serves the stated reason). Run started 03:17 PT.

**Choice:** A curated, tiered backlog of ~12 interactive "explorables," each a self-contained HTML page
in the console style (tokens copied from `approaches-app/src/styles/index.css` so they match M1/M2/M3
without the Vite build). A rolling ~3 Opus builders in the background, replace-on-completion; each page
committed as it lands. Wave 0 = the favorite (`solvency-cell`) + both Panda seeds
(`enemy-attack-schedule`; a `jumpgate-topology` page fed by a Sonnet net-scout) + an honest
`utility-ai-fit` audit. `explorations/index.html` is the morning entry point; `explorations/RUN-LOG.md`
tracks live state; `plans/PLAN-msl-explorations.md` is the plan.

**Why:** Interactive explainers are the highest-value reading of "explore a technical aspect," and
standalone HTML lets many agents work without touching shared build config. Staging in `explorations/`
keeps the public surface clean until Panda picks winners. Rolling-3 keeps the session alive on
background-completion notifications without depending on a timer tool, and naturally paces launches to
~agent-duration.

**Notes:**
- Rule 1 passed **verbatim, with a stern warning**, into every subagent prompt; each agent writes
  exactly one file in its own slug folder (no shared-file contention) and is forbidden servers/installers/builds.
- Identity gate (Rule 6/7) baked into every prompt: no real names, no local filesystem paths in any
  page, third-party game refs brief + transformative. The jumpgate scout held to small transformative
  excerpts (no wiki bulk).
- `UtilityAi` ("PandasAutonome") used **read-only** as reference; its public, AI-authored utility-AI
  architecture (response curves, modifiers, disembodied agents issuing *directives* that reshape
  subordinates' utility landscape) is the spine of the fit-audit page — MSL's contract board reads as
  exactly such a directive layer.
- `explorations/` is **intentionally not** wired into `build_site.py` (a deliberate desync, flagged in
  the plan: it's staging, not deployed). **Not pushed** — local commits only; Panda to review, promote
  favorites, then push.
- Results addendum to follow in the morning once the run completes.

---

## 2026-06-24 — Approaches go React; three HAND-lineage mutations

**Context:** Next pass on *Minimalist Space Logistics*. Two asks: (1) switch the approaches
hub + sub-pages to a rich HTML front end (the MD landing page stays Markdown, for
portability); (2) spawn three *mutations* of the HAND approach, each taking the original
pitch + a shared set of revisions + a divergent seed, each owning a slice of five open
questions.

**Options considered:**
- *Front-end tech:* keep hand-authored static HTML/CSS (zero-dependency) vs. a real
  framework + build step. **User chose the framework.**
- *Mutation placement:* nested under HAND vs. siblings under `/approaches/`. **Siblings.**
- *Existing three approaches:* re-skin into the new design vs. leave as-is. **Leave as-is.**

**Choice:** A Vite + React 19 + Tailwind v4 **multi-page** app in `approaches-app/`
(`base: "./"` so assets resolve under the Pages sub-path). It owns the hub
(`approaches/index.html`) and the three mutation pages (`two-ledgers`, `known-war`,
`glass-cockpit`); the retired Markdown hub (`APPROACHES.md`) was deleted and its synthesis
ported into `Hub.tsx`. `build_site.py` is now the single orchestrator: render the Markdown
pages, then run the Vite build and copy `dist/` over the `approaches/` folder — so
`serve_site.py` and CI both get the full site from one call. A shared component kit
(`src/components/kit.tsx`) keeps the pages consistent; three agents each authored one page
against it. CI gained a Node step; `.gitignore` covers `node_modules/` + `dist/`.

**Why:** The approaches pages wanted designed, interactive layout the Markdown subset can't
carry; the landing page wanted to stay portable. Scoping the framework to `approaches/` and
below satisfies both, and one orchestrator keeps "build = one command" true. A fixed kit + a
worked example (`Hub.tsx`) made three parallel React authors safe to integrate.

**Notes:**
- The zero-dependency stance is **amended, not abandoned** — two new rows in
  `PROJECT-PITCH.md`. `--no-frontend` does a fast Markdown-only build; a missing Node
  toolchain is non-fatal (warns + skips).
- `background-attachment: fixed` and header `backdrop-blur` both stalled the preview
  screenshot tool — dropped both (also better paint perf). The capture tool also returns
  black for deep-scrolled shots of tall pages; verify those via DOM + a tall viewport.
- Rule 1 passed verbatim to all three agents; each authored only its one page; all four
  pages compile in one Vite build with zero console errors (hub + M1/M2/M3 verified live).
- Mutations inherit HAND **minus ghosts** (shelved per request) and replace HAND's free
  agent-market with a faction-AI contract board. Not pushed (no request to).

---

## 2026-06-24 — MSL: approaches sub-page, authored by three divergent agents

**Context:** Pushed *Minimalist Space Logistics* past its first sketch. The fiction was
settled but the engineering was wide open (the musing's own "open questions"). Rather than
answer once, added an *approaches* sub-page and generated three pitches in parallel — each
given the same canon plus a distinct "spark" chosen to send it into a different design space
*and a different simulation paradigm* from the other two.

**Options considered:**
- *Sub-page shape:* one long page of three sections vs. a hub page + one page per approach.
- *Rendering sub-pages:* extend the shared `render_page` vs. hand-inject nav in the Markdown
  body vs. a fully bespoke build that bypasses the shared renderer.
- *Authoring:* write the three myself vs. fan out to three parallel agents with diverging sparks.

**Choice:** Hub + three sub-pages under `Minimalist-Space-Logistics/approaches/`, rendered by
an extended (still thin) `build-musing.py`. Added two optional, backward-compatible params to
`musing_render.render_page` — `back_href`/`back_text` — so a nested page back-links to its
parent instead of always "← All musings"; the build passes depth-aware `css_href`/`home_href`.
Fanned out three agents — *The Invisible Hand* (agent-based economy), *The Tide Line*
(pressure-field front), *Dead Reckoning* (deterministic content deck) — then wrote the hub as
a synthesis of where they converge and fork.

**Why:** Hub + pages gives each pitch room to go deep (the brief was "iron the loop down to
the simulation tech"), and reads better than one giant page. Extending `render_page` was the
minimal correct change — a sub-page back-linking to "All musings" with the wrong label is
worse than two optional params, and the shared renderer stays generic. Divergent-spark agents
produced genuinely different design spaces; the core they *independently* agreed on
(`APR.1`–`APR.5`) is the most trustworthy signal in the result — three explorers told to
disagree still bottomed out at the same game.

**Notes:**
- Rule 1 was passed **verbatim, with a stern warning**, into all three agent prompts (required
  by `CLAUDE.md`). Each was also constrained to the renderer's Markdown subset — no tables /
  nested lists. They complied: *Dead Reckoning* used a fenced ASCII ledger (not a pipe table),
  and equations stayed inside code spans/fences so underscores didn't turn into emphasis.
- Verified the build: `build_site.py --drafts` → 5 pages. Spot-checked the generated HTML for
  depth-correct `style.css` hrefs (`../../../` hub, `../../../../` approach pages) and the
  parent back-links.
- Rule 6 (public surface): the approaches are public design prose — no identity/third-party
  issues; reviewed before declaring done. **Not pushed** (no request to).
- Sub-page mnemonics registered in the nav spec (Rule 8): `APR` (hub), `HAND` / `TIDE` / `DEAD`.

---

## 2026-06-24 — Musing build framework (config + per-folder build, render into `site/`)

**Context:** First musing requested (*Minimalist Space Logistics*), and with it a framework:
each musing is a top-level `<MUSE-SLUG>/` folder with its own `MUSING.md` content, a
`<FOLDER-NAME>.md` nav spec, and a `build-musing.py` that renders it to HTML. A registry
(`MUSING-CONFIG.json`) drives a build that the server runs and includes in `site/`. This is
the generator the v1 plan deferred.

**Options considered:**
- *Markdown:* a pip library (`markdown` / `mistune`) vs a small in-repo stdlib renderer.
- *Output:* commit generated HTML into `site/` vs gitignore it and build in CI.
- *Hidden flag:* skip entirely (draft) vs build-but-unlist (unlisted-public).
- *Per-musing build:* duplicate logic in each `build-musing.py` vs a thin script that
  delegates to a shared `musing_render.py`.

**Choice:** Pure-stdlib renderer (`utils/python/musing_render.py`, documented Markdown
subset) so Pages needs no `pip install`. Generated output (`site/index.html`,
`site/musings/`) is gitignored and built in CI (`pages.yml` gains a build step);
`site/style.css` stays the one tracked source asset. `hidden: true` = **draft**: skipped by
the default build (never deployed), but `serve_site.py` builds with `--drafts` so drafts
preview locally with a badge. Each `build-musing.py` is thin and imports the shared renderer.
Retired the old `site/projects/` hand-authored model.

**Why:** Zero-dependency is a stated core value (it's why the preview server is stdlib);
breaking it for Markdown wasn't worth it for hand-authored prose. Gitignoring output keeps
git focused on sources and matches "the server builds the site." Draft-skip honors the
Rule 6 public-surface gate — a hidden musing's source stays local, never deployed.

**Notes:**
- This **introduces a build step**, superseding the pitch's "no build step (yet)" stance —
  flagged here per Rule 3; decisions recorded in `PROJECT-PITCH.md`.
- `build-musing.py` lives in the deliverable folder — a sanctioned third script location
  beyond `utils/` / `scrap_scripts/`; it still anchors to the repo root per Rule 1.
- Renderer bug caught during verification: soft-wrapped list items were splitting into stray
  `<p>`s; the parser now folds lazy continuation lines into the list item. Verified in the
  browser preview (landing card + full musing page: headings, lists, blockquote, code block).
- Hidden ≠ private: a hidden musing's `MUSING.md` is still in the repo. Don't put
  gate-failing material in a musing folder just because it's hidden.
- `slug` is lowercase (Pages is case-sensitive Linux; Windows isn't) — the folder can be
  PascalCase, the URL slug must be lowercase.

---

## 2026-06-24 — Local-server launch config + canonical server name

**Context:** Mirrors the `.claude/launch.json` "local-server" preview pattern from a
sibling project so the site can be previewed in the Claude Code launch panel. Also written
up as a reusable appendix to the bootstrap skill.

**Choice:** Renamed `utils/python/serve.py` → `utils/python/serve_site.py` (the
cross-project canonical name the launch config expects) and updated every reference. Added
`.claude/launch.json` with the `local-server` config (`python utils/python/serve_site.py
--port 8000`, `port: 8000`). Flipped the server's browser behavior from auto-open
(`--no-browser` opt-out) to opt-in (`--open`).

**Why:** One canonical server name keeps the pattern identical across repos and lets the
appendix be authoritative. Browser opt-in matches `python -m http.server` and avoids a
redundant browser window beside the in-panel preview (the reference launch.json passes no
browser flag).

**Notes:**
- Pattern documented in `../initialize-skill-v0_2-appendix-local-site-preview.md` (next to
  the prototype, outside this repo — a bootstrap artifact, not committed here).
- `.claude/launch.json` is committed (shared preview config); keep machine-local Claude
  settings in `.claude/settings.local.json` (gitignore that if it appears).
- The bootstrap entry below still names the old `serve.py` — left as-is (append-only history).

---

## 2026-06-24 — Bootstrap: scaffold + landing-page site + Pages deploy

**Context:** Fresh repo for miscellaneous game-design musings and exploration (named
after a Godot directory, but not Godot-specific). Initialized per the bootstrap skill
`initialize-skill-v0_2.md`. First real task bundled in: a Python preview server + a
landing page that acts as a directory to future projects, plus a GitHub Actions
workflow to publish it to GitHub Pages.

**Options considered:**
- *Repo shape:* code-bearing (stand up `src/` + `CodeDocs/` + `CODE-DESIGN.md`) vs
  prose/knowledge-base + tooling (skip the code-doc tier).
- *Landing page:* hand-authored `index.html` vs a data-driven generator that rebuilds
  the index from per-project metadata.
- *Publishing:* deploy-from-branch Pages vs GitHub Actions Pages deploy.
- *Preview server location:* `src/` (product code) vs `utils/` (durable tooling).

**Choice:** Prose/KB + tooling shape — no `src/`, no `CodeDocs/`. Deliverables are
written explorations surfaced via the static site (`site/`, a README + SITE.md
deliverable pair); the only code is a local preview server placed at
`utils/python/serve.py` and cataloged in `utils/README.md`. Hand-authored `index.html`
for v1 (generator deferred — see `plans/PLAN-blog-site.md`). Publish via GitHub Actions
(`.github/workflows/pages.yml`) uploading `site/` as a Pages artifact.

**Why:** The product here is content, not a program; the server is tooling, so the
code-doc tier would be ceremony with nothing to mirror. A hand-authored page is the
"basic" thing asked for and stays robust with zero projects; the generator is a clean
follow-up once real musings exist. Actions-based Pages is the current first-class path
and keeps `site/` the single source of truth (the same folder the local server previews).

**Notes:**
- `scrap_scripts/` is gitignored *except* its `README.md`, so the scratch-script
  convention ships with the repo while throwaway scripts stay local.
- Site links are **relative** so the page works both locally (served at `/`) and on
  Pages (served under `/game-design-musings-blog/`).
- Identity gate (Rule 6/7): git author is `Spiffy-Panda <CptSpiffyPanda@gmail.com>` —
  pseudonymous, no dead/real-name leak — so the public push is clean.
- One-time manual step: set GitHub Pages source to "GitHub Actions" (repo Settings →
  Pages) for the workflow to publish.

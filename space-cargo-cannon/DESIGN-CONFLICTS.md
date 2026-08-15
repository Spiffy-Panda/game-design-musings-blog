# DESIGN-CONFLICTS.md — Space Cargo Cannon (INTERNAL, never published)

Page mnemonic **`CNF`** (Rule 8). Append-only; nothing renumbers. Newest batch at the bottom.

**What this file is for.** When a direction from Panda contradicts something already written into a
design document, a spec, or a load-bearing code comment, it gets recorded here **instead of being
silently resolved by whoever noticed**. The direction still gets built — this is not a blocker
queue. It is a list of places where the build and its own documentation now disagree, so the
disagreement is resolved deliberately and once, rather than re-litigated by every agent that trips
over it.

**Each entry records:** what the code/doc currently asserts and where, what the new direction
implies, and *why it is a genuine conflict* rather than a simple change. **Entries do not propose
resolutions** unless the resolution is forced. Resolution is Panda's call, later.

**Status values:** `OPEN` · `RESOLVED — <date>, <what was decided>`.

---

## Batch 1 — 2026-08-15, the panel/trickle rework

Raised while planning Panda's rework list: render the tube's rounds, drop the exchange latch, add
feed-priority checkboxes, arc control in ship space, mirrored priority, the rack reloading the
trickle, popped tabs, partial-first clip selection, one trunk with a forked output, round-robin.

### `CNF.1` — One trickle with two outputs reverses a decision made the same day · `OPEN`

**Asserted.** `core/sim/servicing.js:147-151` — *"DISENGAGING DOES NOT DRAIN THE COLUMN … That is
what makes 'which gun is the chute on' a decision with a memory."* `core/sim/state.js` models
`S.trickle.pd` as a single target index. `render/panels/draw-c.js:214` comments the TUBE bar as
**"ONE CHUTE, ONE GUN"**. The implementation spec for that work stated it explicitly: *"Do not 'fix'
it by splitting the feed."*

**Directed instead.** *"the trickle should have one feed between the main box and the fork to each
cannon. This is to say there are not two trickles but one with two outputs."*

**Why it is a conflict, not just a change.** Earlier the same day, asked directly whether the un-fed
gun running purely on its internal magazine was intended, Panda chose *"Yes — that IS the decision …
Keep one chute."* The single-target chute was therefore not an accident of implementation; it was a
selected option, and the code comments were written to record that selection. The new direction is a
deliberate reversal, and **the reasoning for the reversal is not captured anywhere** — only the
mechanism is. Worth capturing before the old comments are struck, because the argument they make
(that a feed with a memory creates a decision) is still a real argument that the fork answers
differently rather than defeats.

**Knock-on.** `_AM.5` and the "which gun" decision disappear as a player choice; `_R.9`'s round-robin
fork replaces it with an automatic policy. If the *choice* was the point, the fork removes it.

### `CNF.2` — Removing the exchange latch orphans the breech and the carousel · `OPEN`

**Asserted.** `core/sim/servicing.js` header — *"TWO POOLS, NOT ONE, and the whole file exists so the
two routes that fill them can be compared rather than ranked."* `HANDOFF.md` §0 objective B built the
seated route specifically as a **trade against** the standing one: *"make them a real trade rather
than one being strictly better."*

**Directed instead.** *"remove the 'exchange clip'."*

**Why it is a conflict.** This is the load-bearing one, and it is structural rather than aesthetic:

- `input/regions.js:32` imports `startClip`; the `EXCH<i>` region is its **only caller**.
- `startClip` is the **only** producer of `S.act = { kind: 'clip' }`.
- `app/mech-driver.js:80` and `:99` drive `breechPhases` and `carouselPhases` **entirely** off
  `S.act.kind === 'clip'`.

So removing the latch freezes **both the ceiling breech and the clip carousel at their rest poses,
permanently.** Two of the four modelled mechanisms stop moving. Neither is obviously broken on
screen — they simply never animate again.

- `startClip`/`tickAction` are also the **only** refill path for `pd.mag`. With the latch gone and
  nothing else writing `mag`, the internal magazine becomes drain-only *forever* rather than
  drain-only *between services*. That may be intended — `_R.2` allows disabling MAG outright — but
  it is a different mechanism from the one the file documents, and **nothing in the request says what
  refills the magazine now.**
- `S.act` is also the **hands-lock** (`handsFree`), which `render/panels/draw-a.js:82` uses to gate
  patching. Removing the only clip-kind action does not break patching, but it does mean the
  "one pair of hands" constraint is exercised by a single action instead of two.

**Needs an answer eventually:** what refills `pd.mag`, and do the breech and carousel keep a driver?

> **See also `CNF.8`** — building the rack model revealed that the exchange is *also* the only thing
> that produces partially-used clips, which `_R.7` requires. That makes `CNF.2` the highest-stakes
> entry in this file: it is not one feature being removed, it is three depending on it.

### `CNF.3` — Feed-priority checkboxes supersede a fixed fall-through Panda selected · `OPEN`

**Asserted.** `core/sim/guns.js` `resolveShots` implements a hard-coded tube → magazine → dry order,
selected by Panda as option one of three earlier the same day and written into comments in
`guns.js` and `servicing.js` as `_AM.3`.

**Directed instead.** *"give checkboxs to {enable, disable, low pri, hi pri} the mag vs tube."*

**Why it is recorded.** Mild — the fixed order becomes the *default policy* rather than a law, which
is a superset. Logged only so the `_AM.3` comments get struck rather than left asserting a rule the
code no longer enforces, and because **"disable both" is now reachable** and needs defined behaviour
(presumably identical to dry).

### `CNF.4` — "Mag" names two different objects · `OPEN`

**The collision.** In the request, `_R.2`'s *"the mag vs tube"* is the gun's **internal magazine**
(`pd.mag`, the `MAG` bar on panel C). But `_R.5`'s *"the mag rack"*, `_R.6`'s *"a mag is empty"* and
`_R.7`'s *"when one mag is empty the other should be used"* are the **clips in the carousel rack**.

**Why it matters.** These are opposite ends of the ammunition path — one is the reserve inside the
gun, the other is stores. A reader who conflates them will build the wrong feature, and `_R.7`
("empty partials before starting fresh ones") is incoherent applied to the internal magazine, which
there is only one of per gun.

**Working convention adopted, pending Panda:** **MAG** = the gun's internal magazine. **CLIP** = one
magazine in the rack. This matches existing code (`CLIP`, `drawClip`, `clipsDrawn`). The physical
rack may still be called the "mag rack" in prose.

### `CNF.5` — Per-clip round counts and a shared rack break `pd.spares` · `OPEN`

**Asserted.** `core/sim/state.js` gives each PD its own integer `spares`. `core/sim/servicing.js`
`drawClip` treats a clip as an indivisible unit of `CLIP` rounds. `S.drum` carries only `station` and
`clipsDrawn` — **no clip has an identity or a round count.**

**Directed instead.** `_R.5` (the rack feeds the trickle), `_R.6` (a popped tab identifies *which*
clip is empty) and `_R.7` (prefer partially-used clips over fresh ones) **all require per-clip round
counts**, and a single shared trunk cannot draw from a *per-gun* spare count.

**Why it is a conflict.** Not a disagreement about intent — a modelling gap. But it touches
`HANDOFF.md` §7.3, still open: *"Six carousel stations against ~13 exchanges does not cover a run …
Six is set by hub geometry: at eight, clips foul at r 0.120."* Partial clips returning to the rack
change what a station *is*, and therefore change that question's shape before it has been answered.

### `CNF.6` — Priority in local mirrored degrees vs. the existing spread convention · `RESOLVED — 2026-08-15, it was the readout, not the model`

> **Answered while building the panel.** It was **display only**, exactly as the entry suspected.
> `core/sim/guns.js:50-51` already applied `SIDE(i)` in both `priOf` and `setPri`, so `+1` already
> meant "outboard of my own arc" on both guns. `draw-c.js` was printing `signedDeg(pd.pri)` — the
> **stored** value, which is a ship-space offset — so both guns hard outboard read `+055` on one
> console and `−055` on the other. Confirmed live: dragging PRI0 gave stored `−18.46°`, local
> `+18.5°`. Fixed in the readout (`signedDeg(SIDE(i) * pd.pri)` plus an `+ OUTBOARD` legend). **The
> model was not touched**, so `guns.js`'s warning about driving both knobs from raw angle is not
> reintroduced. Original entry kept below.

**Asserted.** `core/sim/guns.js:34-50` — the two knobs are deliberately **not** driven by raw angle,
because doing so gave the consoles opposite senses. Both are driven by a spread in `0..1` with the
sign applied on the way out, and `priOf`/`setPri` already apply `SIDE(i)` so that **+1 is always
"toward the outside of my own arc"**. The stated goal: *"Turning both knobs up spreads the battery."*

**Directed instead.** *"the priority deg should be local to the cannon, but mirror depending on port
vs starboard."*

**Why it is recorded rather than actioned blindly.** The *simulation* may already do exactly this —
`setPri` is mirrored — so the conflict may be **only in the readout**: panel C prints `+000°` for
both guns with no indication that + means opposite world directions on each side. If so this is a
display fix, not a model change, and the existing convention stands. **Needs someone to check the
rendered degrees against the sim before anything is changed.** Flagged because "mirror" could
equally mean "invert one of them relative to today", which would be the opposite of the current code.

### `CNF.7` — An arc control drawn in ship space stops being a knob · `OPEN`

**Asserted.** `input/regions.js:135` — *"KNOB_SWEEP is NOT required: the knobs drag in pixels, so the
angular sweep is not [used]"*; `ARC_PX = 150`. The knob's drawn sweep (`KNOB_A0..KNOB_A1`, ~1.4π) is
deliberately decoupled from the arc angle it sets. `render/panels/draw-c.js:264` captions the pair
*"ARC SETS WHERE IT CAN SHOOT / PRIORITY SETS WHERE INSIDE THAT IT LOOKS FIRST"* — an abstract
mapping, not a picture.

**Directed instead.** *"switch the ark control to render to match the main screen ship space."*

**Why it is a conflict.** The console's whole idiom is that **the screen is a readout you cannot
touch and the console is abstract controls you can** (`HANDOFF.md` §4). A control drawn in ship space
is a second picture of the field on the control surface, which narrows that gap deliberately. Also
unspecified: the field is 9:16 portrait with the pod in the bottom third and arcs measured from
straight up, so **the correspondence between console space and ship space has to be defined** — it is
not implied by "match".

---

## Batch 2 — 2026-08-15, surfaced by building the shared rack and the forked trunk

These were not visible from the request; they only appeared once the trunk, the fork and the
per-clip rack existed. `CNF.8` is the important one — it is a contradiction **inside the request
itself**, not between the request and a document.

### `CNF.8` — Removing the exchange removes the only producer of partial clips · `OPEN`

**The contradiction.** `_R.1` says remove the exchange. `_R.7` says *"the trickle should empty
partials before starting fresh ones. This way the player can keep the trickle uninterupted."*

Building the rack made the dependency plain: **the exchange is what creates partials.** When a gun is
serviced, its partly-used internal magazine goes back into the rack slot the fresh clip came from —
that is the swap. The trunk itself does not produce partials in normal running, because it drains a
clip to zero before taking the next one.

So with `_R.1` applied and nothing else changed, **`_R.7`'s preference rule is real code that can
never fire**: every clip in the rack is either full or empty, and "prefer the partial" never has a
partial to prefer. The feature is not broken, it is unreachable — which is worse, because it looks
implemented.

**This cannot be resolved by whoever notices it.** Either the exchange survives in some form, or
something else has to produce partials, or `_R.7` is dropped. All three are design calls.

### `CNF.9` — Standing tube ammunition doubled without anyone choosing it · `OPEN`

`TRICKLE_CAPACITY = 44` was one column. It is now **per leg**, and there are two legs, so total
standing tube ammunition went 44 → 88 as a side effect of `_R.8`'s fork. **No balance work was done
on this** — Panda's standing order forbids it — so it is recorded as an unbalanced placeholder in
`core/tuning.js` rather than fixed. Flagged here so it is not mistaken for an intended buff.

### `CNF.10` — The exchange became a swap, so ammunition is strictly more plentiful · `OPEN`

Previously a gun's partly-used magazine **evaporated** on exchange. Under the rack model those
rounds return to the rack. At identical constants the run now carries more ammunition than it did.
This follows necessarily from `_R.7` needing partials to exist (see `CNF.8`) — it is a consequence
of the request, not a regression — but it changes the economy and nobody chose the magnitude.

### `CNF.11` — `core/sim/servicing.js:20-30`, the seated-vs-standing rate argument is stale · `OPEN`

The header compared the chute's delivery rate against a gun's cycle rate to argue the seated route
"cannot keep up" and "recovers about 60 % of sustained fire". That arithmetic assumed **the whole
trunk fed one gun**. With `_R.8` the trunk splits two ways. Left verbatim and struck, marked stale;
**deliberately not re-derived** under the standing order.

### `CNF.12` — `core/tuning.js:139` frames clip stores per-PD · `OPEN`

The comment reasons about clips per gun against rounds fired per gun. `_R.5`'s shared rack removes
the per-PD framing entirely — there is one rack of `RACK_SIZE` clips serving both guns through one
trunk. `RACK_SIZE` is derived as `PD_COUNT * SPARES`, so **total ammunition at t=0 is unchanged**;
only the framing is wrong. Not re-derived, per the standing order.

### `CNF.13` — `audio/cues.js`, the trickle tick now hops side to side · `OPEN`

`serv.trickleFeed` is panned by `sideOf(S, d.pd)`. With a round-robin fork, consecutive feeds carry
**alternating** `pd`, so the trickle's metering tick now alternates ears every advance where it used
to sit on one side. Arguably correct — the fork really does alternate, and hearing it is honest —
but it is a new sound behaviour nobody asked for, and in a quiet cozy room a regular left-right tick
is a strong perceptual object. Worth a listen before it is accepted.

### `CNF.14` — `render/panels/draw-c.js:236`, "NO FEED" was a statement about the design · `OPEN`

The comment explains that the gun the chute is *not* on reads `NO FEED`, and that this is "a
statement about the design" rather than an error state. With `_R.8` every gun has a leg, so the
condition it describes can no longer arise. Struck. (Visible in the screenshot that prompted this
batch: PD-2 showing `NO FEED` / `MAG EMPTY` with six clips unused.)

### `CNF.15` — `core/mech/carousel.js:54-64`, `opts.empties: 'B'` would now contradict the sim · `OPEN`

The carousel offers two ways to handle spent clips. The rack model **requires `'A'`** — spent clips
stay at their own station — because `_R.6`'s popped tab needs a fixed location to identify. `'A'` is
already the default, so nothing is broken today, but `'B'` has silently stopped being a valid option
and the file still offers it as one.

### `CNF.16` — `HANDOFF.md` §7.3 asked about six stations; the rack now holds twelve clips · `OPEN`

§7.3 is still open: *"Six carousel stations against ~13 exchanges does not cover a run … Six is set
by hub geometry: at eight, clips foul at r 0.120."* The rack is `RACK_SIZE = 12` clips distributed
across `CAROUSEL_STATIONS = 6`, i.e. **two clips per station**. This is the pre-existing fiction made
explicit rather than a new claim — the old `drawClip` already cycled `station mod 6` across far more
than six draws — but it does **not** answer §7.3, and now the mismatch is written into the state
rather than hidden in a modulo.

---

## Batch 3 — 2026-08-15, surfaced by building the fork as geometry

Raised while rebuilding `core/mech/trickle.js` / `render/mech/trickle.js` for `_R.8` and adding
`_R.6`'s popped tab to the carousel. Both are correspondence failures between the simulation's
numbers and the room's geometry — neither is a balance question, and neither is resolved here.

### `CNF.17` — `TRICKLE_CAPACITY = 44` describes no run that exists any more · `OPEN`

**Asserted.** `core/tuning.js:182` — *"44 rounds standing in ONE LEG when full"*, and its comment
records the derivation: 44 came from `core/mech/trickle.js DERIVED.roundsResident`, which is
`(LT + (LS+LP)/2) / PITCH = 44.13` — the trunk plus the **average** of the two branches. That was
coherent under ONE CHUTE, ONE GUN, where `resident` meant the rounds standing between the throat and
the one collar being fed, and the run really was trunk + branch.

**Contradicted by the geometry.** Under the fork a leg is a **branch only**; the trunk in front of it
is shared with the other gun. Measured off the route's own arc length (`scrap_scripts/js/07_…`):

| run | arc | rounds at `PITCH` 0.070 |
|---|---|---|
| trunk | 2.0601 m | **29** |
| leg 0 · PD-1 · branch P | 1.5741 m | **22** |
| leg 1 · PD-2 · branch S | 0.4836 m | **6** |
| whole conduit | | **57** |

So 44 is not the depth of any run in the file, and two legs at capacity is **88 rounds in a conduit
that physically takes 57**. Rounds are 0.030 long at 0.070 pitch, so 44 in the 0.484 m starboard
branch is not a spacing choice, it is impossible.

**Why it is a conflict, not a bug.** `CNF.9` already records that the *total* doubled without anyone
choosing it; this is the separate half — the number no longer **means** anything geometric, so there
is nothing to draw it against. The three honest options (per-leg capacities from `holds`; one shared
capacity across the whole conduit; keep 44 and accept the geometry saturates) are all balance
decisions and balance work is off the table by standing order.

**Built meanwhile, so the mechanism is not blocked:** each leg draws `min(resident, holds)` rounds
front-anchored at its collar, and the trunk draws the back-pressure — the rounds that belong to the
legs and do not fit in them — front-anchored at the fork. Drawn total therefore equals simulated
total **exactly** at every value up to 57, and saturates looking full above it. That is strictly
better than the ~15 % proportional error it replaces, and it does not pretend 88 fits.

### `CNF.18` — A rack station index and a carousel station index are not the same kind of thing · `OPEN`

**Asserted, twice, in opposite directions.** `core/sim/servicing.js` `emptyStations(S)` returns
indices into `CAROUSEL_STATIONS` taken from `S.rack.clips[i].station`, fixed at build, and
`S.rack.station` separately means *which station is presented at the port right now*, "read off the
clip being drawn" rather than incremented. Meanwhile `core/mech/carousel.js` header note 1
**deliberately dropped the index accumulator**: *"the drum is SIX-FOLD SYMMETRIC and every station's
role is defined relative to the port"*, so the mechanism has **no absolute drum orientation at all** —
it always draws pocket 0 at the port and its `index` phase returns to 0 each cycle.

**Why it is a conflict.** `_R.6` needs a sim station index to land on a *place on the drum*, and there
are two incompatible readings with no way to choose between them from either file:

- **pocket** — station *j* is the *j*-th pocket for the whole run. Stable, which is what "look and see
  which one" needs (a clip never leaves its slot), but then `S.rack.station` and the mechanism
  disagree about which pocket is at the port the moment the drum has indexed.
- **port-relative** — map through `S.rack.station` so the presented station is always pocket 0. Agrees
  with the sim's own naming, but every tab jumps position whenever a clip is drawn, and the drum has
  no rotation for it to be consistent *with*.

**Built meanwhile:** the pocket reading, because a marker that moves is not a marker. Making the drum
track its own absolute angle is a real change to the mechanism — it would put back the accumulator
note 1 spends a paragraph removing — and is not made unasked.

## Batch 4 — 2026-08-15, surfaced by rebuilding panel C

Raised while building the arc field, the feed switches and the priority readout. `CNF.19` is a
**deliberate reversal of a documented decision** and is the one that most wants a second opinion.

### `CNF.19` — The arc control's drag direction was reversed on legibility grounds · `OPEN`

**Asserted.** `input/regions.js:44-46` — *"Vertical drag only. Pulling UP opens the arc outward,
which matches the direction the drawn index mark sweeps."*

**Changed to.** Drag **down** opens the arc outward.

**Why it is a conflict rather than a fix.** The old rule was chosen deliberately and justified by a
specific referent — the drawn index mark — **and that referent no longer exists**, because `_R.3`
replaced the knob with a ship-space depiction. In the depiction the wedge centreline *descends* down
the field as it opens (25° → 80°), so pulling up to push it down was inverted mouse-look on a control
that is now spatial. The old text is struck in place.

Verified mirror-safe: one downward drag took PD-0 −25° → −54.3° and PD-1 +25° → +54.3° — the same
sense on both consoles, so `guns.js:35-42`'s warning about the two consoles acquiring opposite senses
is **not** reintroduced. But a documented direction was still overturned by an agent on its own
judgement, which is what this file exists to surface.

### `CNF.20` — The two console controls now disagree about which way is "more" · `OPEN`

Created by `CNF.19`. **ARC is drag-down-for-outboard; PRIORITY is still drag-up-for-outboard.** Both
are defensible alone — the arc matches its picture, the priority knob matches every other knob — and
together they are an inconsistency the hand will find. Flagged in-file and **deliberately not
resolved**: making them agree is one line in `regions.js`, but which one moves is a feel decision.

### `CNF.21` — `ARCHITECTURE.md:314`'s rule does not cover a control with a derived interior · `OPEN`

**Asserted.** *"add a control → `input/regions.js` (derive it, do not hand-copy coordinates)."*

**Why it is thin now.** Honoured — no coordinate was retyped — but `_R.3` needed more than a
rectangle. `regions.js` receives the box; the **ship-space mapping lives entirely in `draw-c.js`**.
The one-line rule assumes a control is a hit-rectangle plus a drawing, and this one is a coordinate
system. The rule is not wrong, it is silent, and the next agent adding a spatial control will not
find guidance where they look for it.

### `CNF.22` — `render/panels/draw-c.js` now reaches through the drawing kit once · `OPEN`

**Asserted.** The file header: *"draws through gui-wireframe. No THREE."*

**Now.** One documented escape to `p.ctx` for a clip rectangle, because the kit has no public clip.
`draw-bv.js` set the precedent, and the metre→px conversion **duplicates the kit's private
`_px`/`_py`** — a duplication that silently breaks if the kit's transform ever changes. Flagged
in-file next to the existing missing-`circle()` note. This is a **kit gap**, not a panel bug; the
fix belongs in `gui-wireframe.js`.

### `CNF.23` — `cycleFeedMode` was written for a caller that does not exist · `OPEN`

`core/sim/servicing.js:453-454` documents `cycleFeedMode` as *"the setter a button wants"*. The panel
uses `setFeedMode` with **one region per cell** instead, because click-to-cycle makes reaching OFF
from LOW a two-click hunt in a dim room. `cycleFeedMode` now has **no caller**. Either the direct
setter is right and it should go, or a cycling control is wanted somewhere and it should be used.

### `CNF.24` — The priority caret can leave the picture at wide spread · `OPEN`

At `a = −55°` with local priority `+18°` the caret sits at x ≈ −0.10 du, **outside the crop**.
**Pre-existing** — `draw-bv.js` already loses it at the same angles on the main screen — but the arc
field now makes the same absence visible twice, which reads as a bug rather than a crop. The numeric
`PRIORITY` readout still shows the value, so the setting is never *unknowable*, only unpicturable.
Recorded because it is now much easier to notice, and because two views losing it together looks
deliberate in a way one view losing it did not.

# MVE-SPEC.md — the Minimal Viable Experience (INTERNAL, never published)

**Status: DRAFT 2 — awaiting HITL verification (step `_S.2`).** Nothing has been built.

Page mnemonic (Rule 8): **`MVE`**. Items are `MVE.1`, `MVE.2`, … append-only. A claim keeps its
number when its content changes (the `SCC.n` convention); new claims take new numbers. Draft 2
amends `MVE.8`, `MVE.13`, `MVE.14`, `MVE.16`, `MVE.19`, `MVE.23`, `MVE.24`, `MVE.25` and adds
`MVE.34`–`MVE.40`. **Revision log in §13.**

An **MVE** here is between a prototype, a vertical slice and an MVP: one transit, played end to
end, with the player's hands on the drivers and every other readout visibly running around them.

This document is the **gameplay-limits** artifact — step `_S.1` of the build sequence. It defines
the envelope. It does not define pixels (that is `_S.3`) and does not write code (`_S.4`+).

Sources: `gdd-v3.html` (Draft Three, the standing version) cited as **§n** / **SCC.n** / table
number; `prototype/run-view.html` cited as **the tin can**. Where Draft Three is silent, this
document **rules** rather than guesses, and every ruling is listed in §7 with the silence it
answers. Where this document **overrides** a stated figure, §7 says so in those words.

---

## 1. The subject

**`MVE.1` — One Class-1 transit at Rider rank. Six minutes. Seated throughout.**

| | |
|---|---|
| Lane | Class 1 — 0.4 Gm, 6 min, 259 s of FIELDS, 24 pips (Table 9) |
| Rank | **Rider** — 2 tubes, **no lay board**, hands do "read, aim, fire, patch", binding constraint **"your aim"** (Table 5, §6) |
| Room | The tin can as already built: Plate I's console, "about a third full" (§3) |
| Camera | First person from the chair, fixed eye, drag to look. Inherited from the tin can |

**`MVE.2` — This is the *generated* Class-1 lane, not §0's authored tutorial lane.** The two are
different objects and the distinction is load-bearing:

| | §0 tutorial lane | **Class 1 (Table 9)** ← the MVE |
|---|---|---|
| Instruments on the wall | **four** (strip, tape, way drum, pressure column) | Plate I, ~15 readouts |
| Contacts | 12–18, authored | **20–40, generated** |
| Beats | six rocks at 40 s intervals | continuous field structure |
| Purpose | teach the verb with no tutorial box | play the verb |

The brief asks for "the other readouts running", and §0's four-instrument wall cannot supply them.
Class 1 can, and it is still the earliest *playable* lane in the game. **The tin can is already
built as Plate I at Rider rank**, so this choice costs nothing and the tutorial lane stays
available later as a strict subset.

**`MVE.3` — §2's phase fractions land exactly on Table 9's Class-1 FIELDS figure.** 72 % of 360 s
= 259.2 s against Table 9's stated 259 s. This is the one derivation in this document that is a
genuine cross-check between two independently stated numbers; §6 marks which of the others are not.

---

## 2. The clock

**`MVE.4`** — 360 s, §2's fractions.

| Phase | Fraction (§2) | Clock | The hands | Running around you |
|---|---|---|---|---|
| **BOOST** | 0–2 % | **0:00 – 0:07** | *nothing* — ten-plus g, hands unusable (§2) | four needles settle; the fault strip reads `HANDS UNUSABLE — TEN G` |
| **CLEAN COAST** | 2–20 % | **0:07 – 1:12** | charge drivers, set the pressure bug, chalk the hand band, put the kettle on (§2) | tape prints blank rows at 1/s; way drum counts down; dust counter idles |
| **FIELDS** | 20–92 % | **1:12 – 5:31** | **the verb** — read, slew, lead, fire | everything |
| **ARRESTOR** | 92–100 % | **5:31 – 6:00** | sign the condition report (§8, SCC.17) | structural load; a bad patch says so now |

**`MVE.5` — the 65 s of CLEAN COAST are not filler and must not be skippable.** §0: "the most
important ninety seconds in the game contain no gameplay." It is where the player learns what an
idle tape looks like, which is the only way the loaded tape becomes readable.

---

## 3. The verb — what the hands actually do

> "You never shoot at a rock, you shoot at a **bearing**." — §4

**The document specifies the verb and specifies no input for it.** §4 gives the sequence and
Plate I draws a `SLEW · bearing` readout, a `LEAD` dial and a `BEARING PAD`; nothing anywhere says
whether slewing is a drag, a click, a key or a punched entry, and the only references to firing are
"a fire button" (§0) and "your finger on the button" (§6). **The tin can has no interaction of any
kind.** So the MVE's largest single build is not the simulation. It is inventing the hands.

### `MVE.6` — Two hands, two surfaces

| Hand | Surface | Verb |
|---|---|---|
| **Left** | the console panels | **designate** (slew) and **solve** (lead) |
| **Right** | the armrest | **fire** |

Inherited from the tin can's own chair, which already puts the buckle on the left "because the
right hand is the one on the pad". It is also what makes "hands unusable at ten g" mean something:
at BOOST both surfaces are dead and you watch.

### `MVE.7` — SLEW: click a pip on the Bearing Strip

Click a pip on cluster B's **BEARING STRIP** to slew the selected driver to that bearing. The
`SLEW · bearing` register on cluster C reads it back, signed, in degrees. 24 pips across
−90°…+90° = **7.5° per pip** (the tin can's slew formula already computes exactly this).

*Why the strip and not the bearing pad:* the pad's verb–noun grammar is committed **only** for the
closure register and band entry (§6, REF.16), both of which are **lay-board** verbs — and a Rider
has no lay board (Table 5). Designating on the plot is the older and more physical gesture, and
the strip *is* the bearing space. The pad stays inert at Rider, which is correct: it is an
instrument you have not been promoted into yet. See `MVE.31`.

### `MVE.8` — LEAD: drag the dial, graduated in **closure rate** *(amended twice — see `MVE.41`)*

Drag (or scroll) the **LEAD** dial on cluster C. It is graduated in **closure**, in the same units
the Closure Tape's tilt is struck in, and the player's job is to **match the dial to the lean they
read off the tape**. Nominal is the lane's chalked closure. The dial is an **input only**; nothing
on the wall ever displays a contact's true closure.

**This is the document's own quantity, and it took two wrong answers to find it.** Draft 1 had the
dial read *remaining* time, which put §4's "near-zero lead" late band below the control's floor and
inverted the accuracy gradient. Draft 2 had it read *total dwell*, which `MVE.41` shows is the same
statement as "brightness is a clock" — the SCC.3 breach `MVE.34` exists to prevent.

*Why closure and not a time:* §3 — the tape's **slope is your closure rate**. §6 — the closure
register holds the player's written **estimate of the closure rate**. SCC.15 — the lay board "has no
closure input but the player's written estimate." The game is built end to end on a **rate**. A dial
that takes a rate is the Rider's hand-operated version of the Chief's register, which is what makes
the automation inversion legible: **the machine ends up writing down the number you used to know.**

### `MVE.9` — FIRE: two pads on the right armrest, one per driver

`PD-1` and `PD-2`, side by side. Press to fire the pad's own driver at its current slew.

*Why two and not one:* the **one-two** (§4) is PD-1 and PD-2 onto the *same* bearing **0.3–0.5 s**
apart, so the second shot arrives inside the first's fragmentation cone. With one button and a
selector that is a menu operation; with two pads it is a physical **tap-tap**, discoverable without
a tutorial, which is what §0 requires of it.

*Invented.* Plate I draws no fire control at all — see `MVE.32`.

### `MVE.10` — The interaction substrate

A `THREE.Raycaster` against panel meshes and a small registry of fixture meshes. A panel hit
converts `intersection.uv → (uv.x·w, uv.y·h)` — **panel metres, y-up, origin bottom-left, already
the GUI kit's own coordinate contract** — so hit regions are authored in the same numbers as the
drawing calls. Look-drag and click are separated by a movement threshold on pointerup.

### `MVE.11` — The supporting verbs, all single clicks

Set the pressure bug, chalk the hand band, put the kettle on. None is a mechanic in the MVE; all
three exist because CLEAN COAST has to have something for the hands to do that is not shooting.

---

## 4. The aiming model

This is the whole game.

### `MVE.12` — The equation (§4, SCC.15)

```
lead error (in cone widths)  =  4 × closure-read error × earliness of commit
```

earliness = `1.0` late · `2.2` mid · `4.0` early; outcome bands **≤ 1.0 clean · ≤ 2.5
fragmentation · beyond that miss** (§4, Table 1).

### `MVE.13` — Closure-read error is the *player's* error, not a roll *(amended, Draft 2)*

`closure-read error = |dial − true closure| ÷ true closure`. **There is no accuracy RNG in the
shot.**
This is what makes §0's paper-prototype gate meaningful ("if clean-break rate does not improve
across thirty minutes, the central verb does not exist").

The doc's worked examples fall out unchanged: **5 %** read error → 0.2 cone widths late, 0.8 early,
both clean. **25 %** → 1.0 late (the fragmentation boundary) and 4.0 early (a miss). ✔ §4

### `MVE.34` — Brightness is confounded by mass, so only the tape yields dwell *(new, Draft 2)*

**Draft 1 made brightness a clock** — `brightness = elapsed ÷ dwell` — which meant a pip at 0.50
was always and exactly halfway to arrival, the tape was redundant, and SCC.3 was breached four
sections before §8 restated it.

The correct model is §3's own: *"a big rock far and a small rock close are the same pip."*

```
brightness  =  mass × g(range)
```

Absolute brightness tells the player **nothing** reliable — it is one scalar with two unknowns in
it. But the **proportional** rate of brightening cancels the mass:

```
(dB/dt) ÷ B   =   g'(r)·ṙ ÷ g(r)      ← mass-independent → closure → dwell
```

This is exactly what a trend line of *lengthening marks* over six rows shows you: the growth
**ratio**, not the level. It is why the tape prints a mark that lengthens rather than a lamp that
brightens, it is why six rows is the stated window (§3), and it is the reason SCC.3 survives —
the only thing recoverable from the suite is a **time**, never a range.

### `MVE.14` — Every contact is a bet, and both sides of it cost *(amended, Draft 2)*

§4, verbatim and load-bearing:

> shoot late and the solution is easy — loud pip, obvious closure, near-zero lead — **but the rock
> arrives as a cone that still hits you**; shoot early and the break disperses harmlessly, but the
> pip is dim and the lead is entirely a function of how well you read the closure slope. **Every
> contact is a bet on how early you can commit.**

**Draft 1 kept only the accuracy half of that sentence**, which made "always wait" strictly
dominant: park the dial at nominal, always fire late, take the 1.0× multiplier, and clear the
25 % error threshold across most of the dwell band with zero skill. That is not a game.

| Commit, as a fraction of dwell elapsed | Earliness | On your read error | **On the hull** |
|---|---|---|---|
| `< 0.35` | **early** | **4.0 ×** | the break **disperses harmlessly** |
| `0.35 – 0.75` | **mid** | **2.2 ×** | partial cone |
| `> 0.75` | **late** | **1.0 ×** | **the cone still hits you — even on a clean break** |
| unanswered to `1.00` | — | — | **strike** — the room bangs, a facet holes |

So a late shot buys accuracy with **hull condition**, and hull condition is what the condition
report is signed against at arrest (§8, SCC.17). The player is never choosing between right and
wrong; they are choosing which currency to pay in. That is the "bet", and it is the reason the
skill ceiling is "unbounded" (§4) rather than a threshold you clear once.

**The player estimates elapsed-fraction from the tape, not from the pip** (`MVE.34`). Earliness is
computed sim-side from truth; the player is reading a proxy, and that gap is the skill.

### `MVE.35` — The dwell band must be wide enough that the dial matters *(new, Draft 2)*

If dwell is tightly clustered around 30 s, parking the dial at nominal is near-free and the verb
collapses. SCC.20's "thirty-second dwell" is a **legibility floor**, not a distribution, and
Tables 2 and 9 are captioned as **starting values to be tuned**. The MVE therefore treats the dwell
spread as **the primary tuning lever**, with the acceptance test stated up front:

> **a player who never touches the LEAD dial must not achieve a clean-break rate above ~50 %.**

For reference, §6 prints **66 %** as a *Chief's* suite figure. A Rider beating that by ignoring the
control would falsify the verb.

### `MVE.15` — The tape must print the miss

§0 makes this the teaching mechanism and the tin can does not implement it: after every shot the
tape prints **the driver's own solution beside the rock's actual track** — two marks side by side.
Which of *slope read* or *timing* was wrong is legible from **which mark is displaced and in which
direction**. No modal, no number, no tutorial. **In the MVE core, not on the SELECT ladder** —
without it the verb has feedback but no *decomposable* feedback, and `MVE.13`'s no-RNG shot is
unlearnable.

### `MVE.16` — The tape is an unsolved screen-design problem, and it is `_S.3`'s hardest *(amended, Draft 2)*

§3 requires "six rows of lengthening marks"; `MVE.34` makes the growth ratio the *only* route to
dwell. The tin can prints `:` above brightness 0.08 and `|` above 0.40 — two states, no slope.

**Draft 1 ruled "a mark whose length tracks brightness, at the contact's pip column" and that does
not fit.** The tape is a 24-column character row rendered through a `rows(string[])` printer; a
mark confined to its column cannot lengthen, and unconfined it collides with its neighbours at the
~3.2 contacts live. This is not a simulation problem and it is not solvable by ruling. The tape
has to stop being a character grid and become a **drawn strip-chart** built from the kit's
`rule` / `bar` / `chalk` primitives, with an explicit collision rule for adjacent contacts.
**Carried into `_S.3` as its first and hardest item.**

### `MVE.41` — The return law, and why the dial reads a rate *(new, Draft 3 — raised by `_S.3`)*

The tape's screen design (`CTP.1`) proved a collision between two claims I had both written.

**If the tape's tilt reads total dwell, then brightness is a clock.** Tilt is `(dB/dt)/B`; for that
to be `∝ 1/D` across the whole engagement, `B` must grow exponentially with time-constant `D`, so
every contact arrives at the same multiple of the detection floor and `ln(B/B₀)` *is* the elapsed
fraction. That is exactly `MVE.34`'s Draft-1 error rebuilt on paper, and an SCC.3 breach.

**Ruling — the sensing model.** Return is dominated by **extinction through the debris the Dust
Counter is already counting**, not by inverse-square spreading:

```
B  =  mass × e^(−κ·r)          κ from the field's dust density
```

Consequences, all of which the design wanted anyway:

| | |
|---|---|
| `(dB/dt)/B = κ·v` | the tilt reads **closure speed**, mass-free — §3's "slope is your closure rate", exactly |
| detection range `r₀` depends on **mass** | so total dwell `D = r₀/v` is **not** recoverable from the tilt. Brightness stays confounded (`MVE.34` holds) |
| mark length `L = KL·κ·v·a` | the player can read **elapsed**, never the **fraction** — so `MVE.14`'s earliness stays a genuine bet rather than a lookup |
| the Dust Counter becomes causal | it reads the κ that sets every contact's detectability. "The earliest warning in the game, and free" (§3) stops being decoration and becomes the *reason* the strip behaves as it does |

**The drawing is unchanged.** `_S.3`'s tape spec is invariant to this — log-length cancels mass
under any law; only the chalk's label moves. This ruling settles the label.

*Silence answered:* Draft Three never states `g(range)` and never names a sensing law at all. This
is invention, and it is the largest single one in the MVE.

### `MVE.36` — Heat is in scope, because heat is the only thing that touches the aim *(new, Draft 2)*

Draft 1 mocked the plant on Table 3's finding that Class 1 needs **zero cooling loops**. That is
true of the *average* and §4 says the opposite of the burst, in the same breath as the aiming
equation:

> Above **75 °C** the coil sags and muzzle velocity drops up to 6 %, **so the lead solution you
> just computed is wrong** in a direction you must learn. A burst makes you worse at firing even
> where the average rate would be survivable, **which is why heat is *alive* at Rider.**

That is the only stated interaction between heat and the verb, every number in it is committed
(9 °C/shot, 0.55 °C/s shed, 75 °C threshold, 6 % velocity), and it costs almost nothing to
simulate. **The one-two is a burst by construction**, so this is also the price on the MVE's one
advanced technique. The cooling *manifold* stays out of scope (Class 1 needs no loops); the coil
temperatures do not.

---

## 5. The instrument roster

| Panel | Cluster | **MVE state** | Notes |
|---|---|---|---|
| **B** | THE OUTSIDE | **LIVE — the verb** | strip (designate), tape (read + **print the miss**, `MVE.15`), way drum, dust counter, hand band |
| **C** | THE DRIVERS | **LIVE — the verb** | per-tube rows incl. **coil temperature** (`MVE.36`), SLEW register, LEAD dial. Bearing pad **inert by design** (`MVE.31`) |
| **A** | THE CAN | **LIVE — consequence** | integrity board + pressure column take strikes **and late-shot cones** (`MVE.14`). Skin/amps/cells stay closed-form |
| **D** | THE LOG | **PARTIAL** | fault strip live (all three SCC.16 channels), score live. Manifest + slate stay props |
| **PORT** | THE RACK | **READOUT ONLY** | drum bars read the real round counts. No seating verb — `MVE.19` |
| **STBD** | THE PLANT | **MOCKED** | the *manifold* only. Class 1 needs zero loops (Table 3) |
| **AFT** | — | **STATIC** | already static in the tin can |
| **OVHD** | — | **LIVE** | the lamp dimmer. "The coziness dial" (§9), already works |

**`MVE.17` — "Mocked" is a public state, not a hidden one.** A panel that is not simulated still
runs its idle behaviour. The player must never be able to tell which readouts are load-bearing by
looking at which ones move.

---

## 6. The numeric envelope

**Committed** = stated in Draft Three. **Ruled** = this document's, because the document is silent.
**Overrides** = this document contradicts a stated figure, and says so.

| Quantity | Value | Status |
|---|---|---|
| Transit | **360 s** | Table 9 |
| FIELDS | **1:12 – 5:31 (259 s)** | §2 × Table 9 — **genuine cross-check** |
| Tubes | **2** | Table 5, §0 |
| Strip | **24 pips, −90…+90, 7.5°/pip** | §3, Table 9 |
| Contacts | **28** (band 20–40) | Table 9 |
| Rocks | **36** — 20 singles + 8 pairs | Table 9 count; **mix ruled** |
| Rounds fired | **≈ 32** | **Table 11** (not Table 9 — Draft 1 miscited this) |
| Drums | **slug in both tubes**; ~32 rounds consumed across both, **neither runs dry** | Table 11's "1 drum" = drums *consumed*; matches Table 10's 32 ₣ consumables = one slug drum |
| Contact dwell | nominal **30 s**; **spread is the primary tuning lever** | SCC.20 floor + `MVE.35` |
| Tube recovery | **2.4 s** | **ruled**, inherited from the tin can |
| Tube supply vs demand | supply **≈ 216 shots**, demand **≈ 32** — **over-provisioned ~6.6×** | see `MVE.38` |
| Heat | **9 °C/shot**, sag above **75 °C** (−6 % muzzle velocity), shed **0.55 °C/s** | §4 |
| Cooling loops | **0** | Table 3 |
| Score | clean **1.00** · fragment **0.60** · miss/strike **0** | Table 1 |
| Unanswered contacts that strike | **40 %** | §11 FUN.24 |
| Faults | **0.015 × 6 fittings × 6 min ≈ 0.54 → "about one"** | §5, SCC.21 |
| Tempo | **≈ 8.6 s/event** vs a 2.5 s cap | Table 11 |
| Legibility | **3.24 contacts live** on 24 pips vs a 1.5/pip cap | Little's law on 28 / 259 s × 30 s |
| Hands | see `MVE.23` — **not** a reproduction of Table 11's 51 % | **ruled** |
| Net | **159 ₣** (fee 190, score 31, consumables 32, upkeep 29, damage 2) | Table 10 |

**`MVE.37` — Draft 1's claim that "the numbers closed on themselves" was false and is withdrawn.**
It asserted that `2 tubes × 3.8 shots/min × 259 s = 32.8` independently confirmed Table 11's 32
rounds. Both figures descend from the same contact count; checking one against the other is
checking a number against itself. **This is the round-2 defect — an input presented as a
derivation — reproduced by the author of this document.** The 259 s clock (`MVE.3`) is the only
genuine cross-check in the envelope and is now labelled as the only one.

**`MVE.38` — The tubes are not the constraint and the spec must stop implying they are.** At a
2.4 s recovery two drivers can deliver ~216 shots across FIELDS against a demand of ~32. Table 3's
"3.8 shots/min per tube" is a **demand** rate — what a Class-1 lane *asks for* — not a cycle time;
the cycle that would produce 3.8/min is 15.8 s, and no such number is in the document. What limits
the player is **the number of contacts they can solve well**, which is `MVE.14`'s bet. Correct, and
better: it means the MVE's difficulty lives entirely in the verb.

**`MVE.18` — every budget the design polices has slack at Class 1.** Tempo at 3.4× headroom,
legibility at 2×. That is not the MVE being soft; Table 11 says Class 1 is the loosest lane in the
game. **If the MVE feels busy, something is wrong with the build, not with the lane.**

---

## 7. Rulings on the document's silences

None edits Draft Three — per the frozen-drafts invariant these become raw material for a
`gdd-v4.html`, not a patch.

| # | The silence | **The ruling** |
|---|---|---|
| `MVE.19` | **Fixed camera vs. repair-by-locomotion.** SCC.23 makes repair locomotion; the tin can's eye never translates; §9's camera "never cuts, pans or zooms" | **The MVE stays seated.** No walking, no repair, no drum seating. Justified: Class 1 consumes ~32 rounds against two seated slug drums, so **no drum runs dry** (Table 11), and the one expected fault is *announced* on all three SCC.16 channels and cannot be reached from the chair. The absence stays legible, which is what the SELECT loop picks up. **Draft 2 note:** Draft 1 defended this with "32 of 80 rounds", which overrode Table 11's stated 1 drum. Corrected — the margin is real but thinner than claimed |
| `MVE.20` | **How you slew** | Click a pip on the Bearing Strip — `MVE.7` |
| `MVE.21` | **How you fire** | Two armrest pads, PD-1 / PD-2 — `MVE.9` |
| `MVE.22` | **Lead's range, units, granularity** | **Total** dwell seconds, 10–50, input-only — `MVE.8` |
| `MVE.23` | **The Rider's per-contact hands cost** (doc prices Class 2 and Class 5 only) | **4.5 s** nominal mid-commit — an interpolation between Class-2's late 2.4 s and early 5.5 s, and nothing more. Draft 1's claim that it "reproduces Table 11's 51 %" was withdrawn in Draft 2. **Draft 4: the number survives but its *arithmetic* was wrong in a second way, found by measurement.** `28 × 4.5 = 126 s` prices **contacts**; the budget is spent on **rounds**, and fragmentation and pair residuals make those differ — ~35 rounds against 28 contacts, which Table 11 says out loud (32 rounds, 28 contacts) and which I read past twice. The cost is now a curve in earliness (`HND.1`), not a scalar: **early 6.80 s · mid 4.50 s · late 2.97 s**, which is the *same* `earliness()` the resolver uses, read in seconds instead of cone widths. Measured Rider utilisation **26 % late / 39 % mid / 50 % early** against the document's 51 %, with nothing tuned toward it |
| `MVE.24` | **Tube cycle / recharge rate** — never given | **2.4 s recovery**, inherited from the tin can. **Not** a derivation of Table 3 — see `MVE.38` |
| `MVE.25` | **Pip brightness ramp** | **Superseded by `MVE.34`.** Brightness is return strength confounded by mass, never a clock |
| `MVE.26` | **Which faults a Rider's six fittings can throw** — never listed | **Fuse pop** and **feed jam** only. Both tube-family, both the cheapest repairs (6 s / 8 s), neither implies a system the MVE simulates |
| `MVE.27` | **The flash rhythms** — SCC.16 requires fault-specific ones; not one is specified | Keep the tin can's invented six-slot 4 Hz patterns and **mark them invented**. Two are needed, distinct |
| `MVE.28` | **The eight Integrity Board segments have no names or numbers** in the GDD | Keep `H1–H8`, **record it as a prototype invention**. The tin can's comment claims the doc says "SEGMENT H4"; **that comment is wrong** and must be corrected in the copy |
| `MVE.29` | **The alert tone** — never named despite SCC.16 (open item `SCC.O1`) | **Out of scope.** The MVE ships silent; the fault strip's words carry the channel. Do not invent the game's one non-diegetic beep inside an MVE |
| `MVE.30` | **Gravity direction / weightless coast** (open items 9 & 10) | **Not decided.** The MVE never moves an unrestrained object. Flagged, not resolved |
| `MVE.31` | **The bearing pad is inert** | Deliberate: a lay-board instrument, and a Rider has no lay board (Table 5). It reads as "not yours yet" |
| `MVE.32` | **Plate I draws no fire control** | The armrest pads are wholly invented — the likeliest thing a fourth draft would correct |
| `MVE.39` | **Round type at Rider** *(new)* | **Slug only.** Draft 1 split slug/canister across the two tubes; that made every one-two a mixed shot capped at 0.75 × mass, and made choosing a pad a single-vs-cluster decision **the strip is forbidden to inform** (SCC.3: "no strip tier may resolve a cluster into a count"). Canister is a *berth* purchase and berth is out of scope |
| `MVE.40` | **Dev chrome vs. a run with a player in it** *(new)* | **Forward-only.** `seekTo` fakes random access by resetting to t = 0 and replaying `step()`, which the tin can can do only because it has no player; with 28 player commits and no input log, a backward scrub **erases the run**. Keep play/pause and a modest rate control; **drop backward scrub and phase-jump**, or gate them behind an explicit restart |

---

## 8. Non-negotiables — the build checklist

- **SCC.2** — no exterior view, no camera outside the can, no schematic of the surroundings. Not in the build *and not in a screenshot*.
- **SCC.3** — **one scalar per bearing.** No range, size, shape or velocity. True dwell is never displayed; **brightness never encodes elapsed time** (`MVE.34`); pip strength is density, never height (open item 8); nothing resolves a cluster into a count.
- **SCC.6** — manual override on every driver, permanently. Nothing in the MVE may automate a tube.
- **SCC.8** — discrete failures sound 1–3 s *before* any instrument shows them. (Moot while `MVE.29` ships silent; do not violate it later by accident.)
- **SCC.13** — the run cannot be lost and cannot be lost by stopping.
- **SCC.14** — **red is reserved for faults.**
- **SCC.16** — no alert by hue alone; every fault on ≥2 of rhythm / notch / words.
- **SCC.19** — suspendable and resumable at any instant. Note the tension with `MVE.40`.
- **SCC.22** — the autoloaders do not load themselves; a starved tube reads as a **queue, not a crisis**. Moot only while `MVE.19` holds and no drum runs dry.
- **SCC.24** — no job may exist that the hands budget does not count.
- **SCC.26** — no code path reads the slate.
- **§9** — no HUD overlay, no damage numbers, no minimap, no objective marker.

Two the tin can already respects and the copy must not regress: the room's palette does not follow
the page theme, and **a marking colour and a light colour cannot share one value** (open item 6).

---

## 9. Explicitly out of scope

Locomotion · repair · drum seating · the cooling manifold · canister and the drum mix · the lay
board and the closure register · the bearing pad's verb–noun grammar · berth, shopping, Freight ·
wear and misreporting (SCC.7) · sound (`MVE.29`) · lane choice · the condition report's
*consequences* (signed, not scored) · anything at Loader rank or above.

**`MVE.33`** — the automation inversion, the pitch's most distinctive idea, is **entirely absent
from the MVE by construction.** An MVE of a game about being promoted off the trigger is the part
where you are still on the trigger. This is the right scope and it is also a real limitation: the
MVE tests §0's gate (does the central verb exist?) and says nothing about §6's (does losing it feel
like promotion?).

---

## 10. The SELECT ladder — proposed, not committed

Re-ranked in Draft 2 by *glaring absence*, not by ease. `MVE.15` (print the miss) moved **out** of
the ladder and into the core; it was listed in both places in Draft 1.

| Pass | The absence | Why it ranks here |
|---|---|---|
| 1 | **Fragmentation does not spawn contacts** | Table 1: a fragment splits into two dimmer adjacent pips "already inside your commit window". Today the second-best outcome has **no consequence at all**, so the bet in `MVE.14` is missing its middle term |
| 2 | **The pressure column's *rate* is not the reading** | §3 is explicit — slow sag = seep, visible drop = hole. The tin can integrates a flat rate, so the column's whole diagnostic content is absent, and it is one of the **four starting instruments** (§0) |
| 3 | **The dust counter is decoration** | "The earliest warning in the game, and free" (§3) — should lead the strip by **20–40 s**; today it lags toward a random target with no causal link to contacts |
| 4 | **The hand band is a hard-coded chalk mark** at pips 9–14 | An input with no input, and the Rider's one policy decision |
| 5 | **Faults cannot be repaired** (`MVE.19`) | The first pass that needs locomotion, so the first that reopens the camera question |

---

## 11. HITL gate `_S.2` — **PASSED 2026-08-12**

All six questions resolved. Decisions are binding on `_S.3` onward.

| # | Question | **Decision** |
|---|---|---|
| `MVE.Q1` | Seated MVE, or add locomotion? | **Seated — aim only.** `MVE.19` stands. No locomotion, no repair, no drum seating |
| `MVE.Q2` | Designate on the strip, or a physical slew handwheel? | **Click a pip on the Bearing Strip.** `MVE.7` stands. The SLEW register is an echo, not a reading |
| `MVE.Q3` | LEAD in total dwell seconds, or cone widths? | **Superseded by `MVE.41`.** You chose total dwell over cone widths; `_S.3` then proved total dwell is unbuildable without breaching SCC.3, and that the document's own quantity is neither of the two offered — it is **closure rate**. The dial now takes a rate. **The option you picked was not available and the question was mis-posed; flagged rather than quietly swapped** |
| `MVE.Q4` | Dev chrome forward-only? | **Yes.** `MVE.40` stands — no backward scrub, no phase-jump, at a real cost in inspectability |
| `MVE.Q5` | Where does the copy live? | **`prototype/mve/`.** `prototype/run-view.html` stays frozen as the pass-2 record the nav spec cites |
| `MVE.Q6` | Is this still the brief's game? | **Drift accepted, on the record.** Resolved by `MVE.Q1`: with the MVE seated, *top up*, *patch* and *listen* stay out and the core is a verb the brief did not name. Table 5 backs this — a Rider's binding constraint is **"your aim"** — but it is drift, of the same category round 2 caught once already, and it is accepted rather than argued away. **See `MVE.33`: the MVE tests §0's gate and cannot test §6's.** |

---

## 12. Sync obligations (Rule 3)

On acceptance: register `MVE` in `SPACE-CARGO-CANNON.md` (mnemonic table + file map), add a
milestone block to `plans/PLAN-space-cargo-cannon.md` (currently **shipped**, with the MVE as a
follow-on), and write a `DEV-LOG.md` entry before the first commit. Nothing here touches a
published surface, so the Rule 6 gate does not fire until something reaches top-level `*.html`.

---

## 13. Revision log

**Draft 4** — after the aiming model and the hands budget were built and measured.

- **`MVE.23` corrected by measurement.** Its arithmetic priced *contacts*; the budget is spent on
  *rounds*, and they differ by fragmentation. Table 11 states both numbers (32 rounds, 28 contacts)
  and I read past the gap twice. The per-contact cost is now a curve in earliness, and it is the
  same curve the resolver uses — **accuracy and hands are one function read in two units**, because
  both measure how much of the solution you extrapolated rather than watched.
- **`MVE.14`'s bet acquired its third leg and, with it, an interior optimum.** Early commits were
  already kind to the hull and harsh on accuracy; they are now also the expensive ones in hands
  (2.29× a late shot). The best-scoring policy moved off both extremes to the **middle**. Until
  this pass the bet had two corners and no centre.
- **Two figures the document states were reproduced rather than assumed:** a competent reader fires
  **~33 rounds** against Table 11's 32, and Rider utilisation brackets the stated **51 %**. Neither
  was an input. These are the only genuine confirmations in this document — contrast `MVE.37`.
- **`SCC.24`'s 25 %-per-job clause cannot bind at Rider**, because ~90 % of a Rider's hands are one
  job. Reported rather than fixed by inventing jobs; it is a real consequence of `MVE.19`.


**Draft 3** — after `_S.3`'s two screen-design passes. One change, and it reaches back into `_S.1`:
`MVE.41` rules the sensing law (extinction through dust, not inverse-square), which dissolves the
collision `CTP.1` found between `MVE.8` (dial reads total dwell) and `MVE.34` (brightness is not a
clock) — they were the same statement. **`MVE.8` now reads closure rate**, which is the quantity
§3, §6 and SCC.15 all name, and which makes the Rider's dial the hand-operated ancestor of the
Chief's closure register. `MVE.Q3`'s settled answer is superseded; see the note in §11.


**Draft 2** — after a function critique (17 findings: 4 blocking, 8 major, 5 minor; report retained
outside the repo). Blocking fixes:

1. **`MVE.8`** — the LEAD dial read *remaining* time against a 10 s floor, putting §4's entire
   "near-zero lead" late band below the lowest graduation and inverting the accuracy gradient. Now
   reads **total dwell**.
2. **`MVE.14`** — Draft 1 kept only the accuracy half of §4's bet, making "always wait" strictly
   dominant (~81 % clean with zero skill, above the 66 % the doc prints for a *Chief*). The
   late-shot cone is reinstated from §4 verbatim, and `MVE.35` adds an acceptance test.
3. **`MVE.34`** — brightness as `elapsed ÷ dwell` made a pip a clock, which breaches SCC.3 and
   makes the tape redundant. Replaced with the mass-confounded model §3 actually states, from which
   only the *proportional* slope yields closure.
4. **`MVE.37` / `MVE.38` / `MVE.23` / `MVE.24`** — three figures presented as derived were inputs
   checked against themselves or against a moved denominator. **This is precisely the defect round 2
   caught in Draft Two of the GDD, reproduced here.** All three claims withdrawn and relabelled.

Major fixes: `MVE.39` (slug only — the drum split broke the one-two and leaked cluster
information), `MVE.19` (the "80 rounds" figure overrode Table 11's stated 1 drum), `MVE.36` (heat
pulled into scope — it is the only stated interaction between the plant and the aim), `MVE.16`
(the lengthening mark does not fit a 24-column character row; reclassified as `_S.3`'s hardest
problem rather than a ruling), `MVE.40` (backward scrub erases a run that has a player in it),
§10 re-ranked by absence rather than ease, and `MVE.Q6` (brief drift) raised to the gate.

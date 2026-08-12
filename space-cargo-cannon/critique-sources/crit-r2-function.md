# Function Critic — Round 2

**Document under review:** `space-cargo-cannon/gdd-v2.html` (Draft Two)
**Predecessor consulted, not reviewed:** `gdd-v1.html` (frozen)
**Remit:** game design only — loop, feel, pacing, progression, economy, coherence, holes.
Form is another critic's job.
**Arithmetic:** every number in this report was recomputed from Draft Two's own published
tables by `scrap_scripts/python/60_scc_v2_function_audit.py`. That script was written from
the HTML, not adapted from the v2 author's own `59_scc_v2_economy_rebuild.py`; where it
touches 59 it is to expose what 59 assumes. Both prior scripts are untouched.

---

## Verdict

**Yes, this is a game worth building, and yes, Draft Two is a substantially better design
than Draft One — in the right places, not just in the places the critique pointed at.** The
retirement of `SCC.5` is the correct and hard call, and the author took it cleanly instead of
rewriting a number under a surviving handle. The Bearing Strip fix is real and holds under
stress. Per-tube tempo is genuinely monotonic. §0's *the tape prints the miss* is the best
single addition in the rewrite and it was not in the prescription. The alert redundancy in
`SCC.16` is better than what round 1 asked for. Six of my eighteen round-1 findings are
fixed outright, and none of the four rejections is dishonest.

**What is most likely to kill it is that the mechanism carrying the rebuilt inversion does
not compose with the design's own foundational claim, and the metric that would have caught
that was replaced with one that cannot.** Concretely:

- The lay board commits "only inside a **certainty window** (T1 3 Mm, T2 7 Mm, T3 12 Mm)".
  It reads the Bearing Strip and nothing else. `SCC.3` says the strip gives **no range** — "a
  big rock far and a small rock close are the same pip." The board therefore cannot know
  whether a contact is inside its own window. The half of the fix that keeps long commits
  human-only is built on an input the design forbids (`FUN.19`).
- The other half — the **closure register** — is specified as a *freshness* obligation
  ("keep it fresh by hand"; `SCC.15` is falsified if "a deliberately stale register scores
  within 15% of a fresh one"). Freshness is binary. `FUN.1`'s deeper objection to `SCC.5`
  was not that 18% was small but that **a flat quantity has no skill ceiling**. A fresh/stale
  flag has no skill ceiling either. The register also has **no stated hands cost**, in a
  document whose third pillar is that everything costs seconds of hands (`FUN.20`).
- The **judgement share** — 65% → 45%, ×846 — is not a derived quantity. Reverse-engineered
  from the document's own figures it is exactly `net × share`, and the share is a target the
  author selected: `59_…`'s `NAIVE_RATIO` table, which appears nowhere in the GDD. Draft One's
  damning 9% → 1.5% was **derived from published tables and therefore checkable**. Draft Two's
  flattering 65% → 45% is an **input**. Setting them side by side as an improvement compares a
  measurement with a wish (`FUN.21`).

So: **the inversion rebuild is real in mechanism and unproven in magnitude, and it is sold
with an invalid comparison.** The mechanism is right in kind — a single human-supplied belief
feeding *N* machines has influence that multiplies with *N* instead of dividing by it, which
is the exact structural inverse of Draft One's dilution, and it deserves plain credit. But it
is currently unimplementable as specified, its residual human verb reproduces the defect that
killed `SCC.5`, and the document contains no number by which anyone could test the claim.

One further answer to round 1's most valuable question — *has the document quietly built a
different game and loosened the brief to fit?* **Partly, yes, and in a new direction.** The
brief's own words for the late game are "focus on **loading** the weapons and **replacing
broken parts**." Draft One at least kept the player *loading*. Draft Two's Chief loads
nothing (autoloaders) and, on the author's own event model, spends about **3%** of their
decision events on repair; the rest is register transcription, doctrine setting and cold
triage. The fix moved the late game off the brief's verbs onto a clerical/managerial verb the
brief never names (`FUN.25`). And "relaxing" survived only because the tempo cap that would
have tested it is measured across whole transits — including 28% of dead time — on an event
definition that excludes the register entirely.

---

## Round-1 audit

| # | Author's disposition | My judgment | Note (blocking four in bold) |
|---|---|---|---|
| `FUN.1` | Accepted | **partial** | **Real in mechanism, cosmetic in evidence.** The shared-belief-multiplies-by-N structure genuinely inverts v1's dilution — credit where due. But the certainty window is unimplementable (`FUN.19`), the register reproduces `SCC.5`'s missing skill ceiling (`FUN.20`), and 65%→45% is a typed-in target, not a result (`FUN.21`). |
| `FUN.2` | Accepted | **verified** *(conditional)* | **Real.** Worst case across every class, at the *top* of each contact range, on the class's own strip: **0.82 contacts/pip** — well inside the stated 1.5. Robust to a 45 s dwell too (worst 1.23). The only gap is that nothing gates owning the strip (`FUN.27`). Taking both prescribed routes rather than one was the right call. |
| `FUN.3` | Accepted | **partial** | **Substantially real.** Every requested surface exists: window, commit dial, priority rules, doctrine bands, the blind spot promoted to a claim, three tiers of expressiveness rather than multipliers, a drift failure mode. It is defeated by the window's range problem (`FUN.19`), by T1 having no closure input at all and therefore no stated way to compute lead, and by no tier having a hands cost. |
| `FUN.4` | Accepted | **partial** | **Trigger fix real; tempo fix real; one claim false.** Lane-class trigger is correct and better argued than the prescription. Per-tube tempo verified monotonic at 16.0 / 12.9 / 8.9 / 7.5 / 6.9 s, and still monotonic at the bottom of Chief's tube range. But "a four-tube Chief is a supported build" is falsified by the document's own Table 3 — 4 tubes at Class 5 needs 9 cooling loops *per tube*; the best can carries 4 total. And the Class-2 shortage rank is incoherent (`FUN.24`). |
| `FUN.5` | Partial | **rejection sound / acceptance partial** | Keeping "incremental" holds: `SCC.11` now names what increments (4 → ~40 instruments, 24 → 96 pips, 1 → 8 policy bands) and `REF.18` is real evidence that breadth-growth retains an incremental audience. The *accepted* half is weaker than it reads — the 2.5 s cap is averaged over whole transits and counts no register work. |
| `FUN.6` | Accepted | **partial** | Per-tube model is right and the manifold is a good instrument. Fleet-level, capacity is **6× short**: Class 5 needs 24 loops, a Mk III carries 4, and even a tube *with* a loop runs +0.36 °C/s, sagging permanently 152 s into the fields. The mechanic still dies at Chief — the branch `FUN.6` predicted. |
| `FUN.7` | Accepted | **partial** | Repricing is a real fix (canister as primary: 271% of net in v1 → ~38% now). Volumes stated. But the yardstick silently moved from the prescribed "~12% of **net**" to "~50% of **gross**" with no partial declared, canister-primary still does not physically fit at Class 5 even in a Mk III, and the rounds-per-contact figure the stowage rests on contradicts the rocks-per-contact figure by ×2.8 (`FUN.22`). |
| `FUN.8` | Accepted | **verified** | Upkeep is a real repeatable sink, itemised in Table 7 and checked at 8% → 25% of fee. Restock moved to fittings and lanes. Standing decay inverted. Advance edge case closed as a Standing hit. All four limbs done. Standing now has no sink, which surfaces in `FUN.28`. |
| `FUN.9` | Accepted | **verified** | TIME DILATION scales both sides of `SCC.1`'s ratio; LANE TEMPO is priced and wall-clock-neutral; `SCC.18`'s falsification test names the right failure ("an optimising player leaves a payout-neutral setting on permanently"). Clean. |
| `FUN.10` | Accepted | **verified** | Uptime demoted to a contract condition, endgame scored on three skill-controlled quantities, terminus and credits beat written down. Small residue in `FUN.32`. |
| `FUN.11` | Partial | **rejection sound** | "A room where nothing is ever cheap is not relaxing" is correct, and one third compound / two thirds simple is a real number rather than a dodge. It also correctly notices the interaction with the tempo cap. Say so plainly: this rejection is better design than the prescription it refused. The accepted half is broken elsewhere — `SCC.21` is arithmetically impossible against §10's own scope (`FUN.26`). |
| `FUN.12` | Partial | **rejection unsound** | The save-scumming objection is answerable — `SCC.19` already commits to deterministic seeded state, and a no-rollback save closes it; the author had the tool and did not use it. Worse, the substitute removed the *uncertainty* that made the mechanic a judgement: both branches now resolve at the berth with full information, so it is arithmetic. And Standing rises passively, rises on full declaration, and falls only on a second shortfall — it saturates, after which declare-minimally dominates, tripping `SCC.17`'s own falsification test (`FUN.28`). |
| `FUN.13` | Accepted | **verified** | Three non-hue channels, `SCC.16` committed, `SCC.14`'s discipline intact, the notch drawn on Plate I, and `REF.16` re-read for lamp *identity* rather than lamp colour. Better than the prescription. |
| `FUN.14` | Accepted | **verified** | §0 exists, is beat-by-beat, ships four instruments, names three teaching lanes with stated intent, and commits the Cluster-B paper prototype as the first thing built. The tape-prints-the-miss idea is the strongest thing in the rewrite. Two small defects in `FUN.31`; one important scope gap in `FUN.33`. |
| `FUN.15` | Accepted | **verified** | `SCC.19` commits suspend/resume at any instant as an engineering requirement with the right two implications named (seeded debris, serialisable state). Lane length a first-class filter, short-lane tier at every class. |
| `FUN.16` | Accepted | **partial** | The exception is stated and the second-order tell is good. But "with **one** designed exception" is now false: `SCC.7`'s whole misreport family is silent by construction, and the new lay-board drift "never says so" (`FUN.30`). |
| `FUN.17` | Accepted | **verified** | Table 1 now reads `0.60` flat with the split stated in prose. Unambiguous, a real 40% penalty, "more game" moved to the cost side exactly as prescribed. |
| `FUN.18` | Partial | **rejection sound** | "A pre-agreed exterior fallback guarantees somebody ships it" is a correct organisational argument, and the author delivered the entire *"regardless of the result"* half — hero asset, store verb, six-second loop, paid-impression gate as a pre-production milestone. This was an open question and it is now better answered than I asked for. One line still missing: *who* decides, and against what, if the capsules collapse. |

**Score:** 8 verified, 8 partial, 0 not done, 0 regressed, 3 rejections sound, 1 rejection
unsound. Nothing was quietly dropped — all thirty-five findings really are dispositioned once
each, and the six declared partials really are arguments rather than diplomacy. That is
unusually good faith for a rewrite and should be said.

### Disposition integrity

Three rows say **Accepted** where the prescription was materially changed and no partial was
declared. This matters because Draft Three's §11 will be read as a record:

1. **`FUN.7`** — target moved from "≤12% of typical **net**" to "~50% of **gross**", a ~4×
   loosening. Defensible as tuning; not defensible as an unremarked "Accepted".
2. **`FUN.5`** (already partial) — the tempo cap was adopted at the prescribed 2.5 s but
   measured over whole transits rather than over the phase in which contacts arrive, and on
   an event definition that omits the register. The accepted half is narrower than the row says.
3. **`FUN.6`** — "Demand grows ×2.3 rather than ×13.3" is true per tube and irrelevant per can.

Relabel these three as partials in Draft Three and name the changed yardstick, exactly as the
author did honestly for the other six.

*(Noted and left to the Form Critic, since it is a factual-consistency matter in the
apparatus: §11's prose says the body "hit the band at ≈3,700 words" while both the dochead and
Table 8's `FRM.7` row say ≈5,000. Same section, two numbers.)*

---

## What is working — do not touch

1. **Retiring `SCC.5` outright.** Not revised, not renumbered, the number permanently spent,
   and the arithmetic that killed it reproduced in the dead claim's own body. This is the
   single most credible thing in the document and it makes every other disposition legible.
   Keep the dead-claim pattern.

2. **The *shape* of `SCC.15` — one human belief feeding N machines.** "The cost of a bad
   belief multiplies by tube count instead of dividing by it" is the correct structural answer
   to Draft One's dilution, and it is the only genuinely new *idea* in the rewrite as opposed
   to a repair. Keep the shape. `FUN.20` attacks the implementation, not this.

3. **§0's tape prints the miss.** "Two marks side by side, on paper the player can hold up: *I
   led it here; it was there.*" Diegetic, free, no modal, no number, and it decomposes the
   error signal for a four-step inference chain that had none. This was not in the
   prescription. It is the best design work in Draft Two and nothing in Draft Three may cost it.

4. **`SCC.16` and the reading of `REF.16` behind it.** Flash rhythm carrying *identity* rather
   than mere alarm, notched silhouette, fault strip at audio latency — three channels, two
   required per fault, `SCC.14`'s discipline preserved rather than diluted. The re-reading of
   the DSKY lamp bank as an identity channel is better than the round-1 prescription and it is
   also the right answer for `SCC.8`'s deaf-player path.

5. **The cooling manifold as an *allocation* instrument.** Six turns of a tap, eight seconds
   of hands, a physical valve bank on the wall, and a decision about which tubes get the cold.
   The capacity numbers are wrong (`FUN.23`); the mechanism is exactly right and is the best
   available home for a real Chief-rank judgement. Fix the numbers, keep the manifold.

6. **`REF.20`, and the refit carried through undamaged.** *A Pattern Language*'s "Thick Walls"
   as the theory of the coziness thesis — a room becomes personal because its walls are
   occupied — is better than the brief asked for; it converts "cozy = tight + personal" from
   an assertion into an argument, and it correctly identifies the numbered-pattern form as the
   ancestor of the `SCC.n` claims. And the refit-instead-of-prestige survived the rewrite
   without being weakened under retention pressure, which was the round-1 warning.

---

## Findings

### `FUN.19` — **The lay board's certainty window requires range, and `SCC.3` forbids range**
**Severity:** blocking · **Attacks:** `SCC.15`, `SCC.3`, Table 6, §6

**Evidence.** §6: "It reads the Bearing Strip, its own coil temperatures and its own round
counts. **That is all** … It commits only inside a **certainty window** (T1 3 Mm, T2 7 Mm,
T3 12 Mm); beyond it the pip is too dim and the contact falls to the **hand band**." Table 6
prints those windows as a numeric column in Mm. `SCC.3`: "one scalar per bearing, never a
position … no range, size, shape or velocity," and the Cluster B card: "A big rock far and a
small rock close are the same pip." `SCC.15` explicitly denies the board a closure input.

**Why it fails.** Range is the one quantity the board would need to apply its own rule, and it
is the one quantity the design's foundational claim withholds. The board's only range-adjacent
input is brightness, which `SCC.3` states conflates size and distance. Two readings, both bad:

- If the window is really a **brightness threshold**, then "long commits are human-only,
  forever" is false in the direction that matters. A large rock at 20 Mm is bright; the board
  will take it. A pebble at 1 Mm is dim; the board will refuse it and hand the player the
  *easiest* shot in the game. The reservation the whole inversion rests on inverts.
- If the board really knows range in Mm, it has an input the player does not, `SCC.3` is
  falsified, and the machine is epistemically superior to the human at the exact task §3
  nominates as the expertise.

There is a second, independent composition failure. The **certainty window is a range band**;
the **hand band is a bearing band** — "a chalk-markable strip segment the player claims." Those
are different axes. A contact at 15 Mm on bearing +034 does not "fall to" a bearing segment
unless the player happened to have claimed +034 in advance. As written the two mechanisms
cannot hand contacts to each other at all.

**Prescription.** Make the reservation out of a quantity the board actually has, and keep the
two bands on the same axis.

- **The board's competence envelope is stated in brightness, not megametres**, and the design
  says so: it commits on returns above a tier-specific loudness (T1 loudest quartile, T3 all
  but the dimmest decile). Then keep the *consequence* the document already wants by making
  brightness-only commitment demonstrably bad: because brightness conflates size and range,
  the board's confident shots include large distant rocks it should have waited on and exclude
  small close ones it should have taken. **The board's blind spot becomes an epistemic error
  the player can see and correct**, which is a far better late-game verb than a range gate,
  and it is `SCC.7`'s "instruments lie" applied to the automation.
- **Put both bands on bearing.** The hand band is the player's claimed strip segment; the board
  works the rest. Then "long commits are human-only" becomes an *emergent* consequence of the
  player claiming the bearings where they judged the mass mix to be worth an early commit —
  a decision, made from the four channels the board cannot read, rather than a stated constant.
- Restate `SCC.15`'s falsification test on that basis: falsified if a player who never claims a
  band scores within 15% of one who claims and re-claims bands as the field develops.

---

### `FUN.20` — **The closure register is a freshness timer with no hands cost — it reproduces exactly the defect that killed `SCC.5`**
**Severity:** blocking · **Attacks:** `SCC.15`, `SCC.1`, `SCC.20`, Table 6, and the brief's
"relaxing"

**Evidence.** §6: "Every forty seconds the tape prints a fresh slope and the player transfers
it to the **closure register** by hand; a stale register makes twelve tubes lead wrong at once."
`SCC.15`'s test: "**Falsified if** a Chief with a **deliberately stale** closure register
scores within 15% of one who keeps it **fresh**." Table 6 gives the register to T2 (3 bands)
and T3 (8 bands per pip-group). §5 lists "a stale closure register" among the things competing
for hands. Pillar 3: "Everything costs **seconds of hands** and you have one pair." §1.

The register's per-update hands cost is **stated nowhere in the document.**

**Why it fails.** Three ways, and the first is the one that should worry the author most.

*It is the same failure as `SCC.5`, one level up.* `FUN.1`'s deeper objection was not that 18%
was too small — it was that **a flat quantity contains no judgement and has no skill ceiling**,
so it cannot be the thing a promotion hands you. `SCC.15` as written measures **fresh versus
stale**: a binary maintenance state. A perfect player and a merely diligent player have the
same register. The *reading* of the tape's slope is skilled (and is `SCC.3`'s good epistemic
work), but the design does not price accuracy — it prices punctuality. Draft Two replaced a
constant with a chore on a timer.

*It has no hands cost, in a design whose scarce resource is hands.* This is not a pedantic gap;
it decides whether the endgame is playable. A Class-5 transit is 2,400 s, of which ~2,352 are
hands-usable, and there are 60 register refresh cycles in it. Sensitivity, computed from the
document's own cadence and Table 6's band counts:

| Tier | Bands | @1 s/band | @2 s | @4 s | @8 s |
|---|---|---|---|---|---|
| T1 | 1 | 3% | 5% | 10% | 20% |
| T2 | 3 | 8% | 15% | **31%** | **61%** |
| T3 | 8 | 20% | **41%** | **82%** | 163% |

*(share of a Class-5 transit's total hands consumed by register upkeep alone)*

Even at an implausible **one second per band** — against `REF.16`'s multi-keystroke verb/noun
grammar, which the document explicitly adopts for the register — T3 costs a fifth of the
transit. At a realistic 4 s it costs 82%, and **T3 becomes unbuyable**: the tier sold as
"growth in expressiveness" crowds out the hand band, which is the only thing the design
reserved for the human. Assembling the full Chief budget from the document's own figures
(hand-band contacts at an optimistic 3 s each, mean fault repair 16.3 s + 2.5 s travel, T2
register at 4 s/band, twenty cold reroutes at the stated 8 s) gives **~91% hands utilisation
sustained for forty minutes**. At 5 s per contact it exceeds 100%.

*It is not relaxing, and it is the thing the tempo cap cannot see.* `SCC.20` caps
"player-facing **decision** events" at one per 2.5 s. Transcription is not a decision, so the
largest single consumer of Chief-rank hands scores **zero** against the design's own stress
budget. That is how a document passes its own relaxation test while specifying a
forty-minute, 91%-duty-cycle bookkeeping job with a hard forty-second deadline whose
punishment multiplies by tube count. Round 1's `FUN.5` said stress comes from rate; Draft Two
adopted the cap and then put the rate somewhere the cap does not look.

**Prescription.**

- **Make the register hold the player's *estimate*, with a stated tolerance, and delete the
  freshness timer.** The player enters a closure figure; the board's lead error is a stated
  function of the difference between that figure and the truth (e.g. lead error ≈ 0.8 × register
  error, applied to every tube using that band). Now the skill is **unbounded** — a better
  read always pays more, forever, which is precisely the property `SCC.5` lacked — there is no
  periodic obligation, and the "multiplies by tube count" property is preserved and in fact
  strengthened, because a *slightly* wrong belief costs a little across twelve tubes and a
  badly wrong one costs a lot.
- **Restate the falsification test as a gradient, not a flag:** falsified if a Chief whose
  register error is within 5% of truth outscores one at 25% error by less than 20% of net.
- **Give the register a hands cost with a number**, per band, in seconds, in Table 6, and make
  the tier ladder pay for its expressiveness: T3's eight bands must cost *less* per band than
  T2's three, or T3 is a trap. Then re-derive `SCC.20`'s tempo figures with register entry
  counted as a player-facing event — because it is one.
- **Cap the total hands budget explicitly**, the way the strip got a legibility budget: state a
  target peak utilisation (I would take **≤ 70%** at the highest lane class) and author Chief
  content against it. Pillar 3 declares hands the scarce resource and the document never
  totals them anywhere.

---

### `FUN.21` — **The judgement share is an input dressed as a result, and the 65%→45% vs 9%→1.5% comparison is invalid**
**Severity:** blocking · **Attacks:** `SCC.4`, §6's metric callout, §11's `FUN.1` row

**Evidence.** §6: "The **judgement share** — expert net minus naive net, over expert net — is
targeted at **65% at Rider, 60% at Loader, 52% and 48% at Keeper, 45% at Chief** … 58 Freight
at Rider and 49,500 at Chief in absolute terms, a rise of ×846." §11: "Judgement share
replaces 18% as the metric: 65% → 45% instead of 9% → 1.5%." `SCC.4` rests its entire
promotion argument on the share staying "at or above 45% of a run's net outcome at every rank."

Recomputed against Table 7:

| Class | Net (₣) | Stated share | Implied naive net | Swing (₣) |
|---|---|---|---|---|
| 1 | 90 | 65% | 31 | **58** |
| 5 | 110,000 | 45% | 60,500 | **49,500** |

Both stated absolutes reproduce exactly, and ×846 = ×1,222 (net growth) × 0.692 (share ratio).
The figure carries **no information beyond the Net column and the share target itself**. And
the share target is not derived from any mechanism in the document: no hand-band fraction, no
register-error penalty, no cold-allocation value, no declaration value is stated anywhere. In
the author's own working script it is a hard-coded table (`NAIVE_RATIO = {1: 0.35 … 5: 0.55}`)
that does not appear in the GDD.

**Why it fails.** Draft One's 9% → 1.5% was **derived from published tables** — that is why it
was fatal and why the author could not argue with it. Draft Two's 65% → 45% is a **wish**. The
two are not comparable quantities: the old number measured one mechanic (hand-feeding), the new
one measures the entire expert/naive differential, of which Draft One's would also have been
very large at Rider. Presenting the pair as evidence of a 7× improvement is a change of
denominator, and it is the one presentational move in this document that a Draft Three author
could mistake for a proof. `SCC.4`'s falsification test ("falsified if measured judgement share
at Chief is below 35%") is a fine test — but it is a test for playtest telemetry, and until then
the claim has no support from the document at all, in a rewrite whose headline is that this
claim was fixed.

The number the document is missing, and the reason it is missing, is the same: **what fraction
of contacts falls outside the board's window at each class?** Reverse-engineering §7's stated
tempo figures gives the answer the author used and did not print — the player's hand share
falls **100% → 67% → 17% → 15% → 10%** across the ladder. That is the honest headline of the
rebuild, and it is nowhere in the GDD.

**Prescription.**

- **Print the hand-band share per lane class**, as a column in Table 5 or Table 7. It is the
  single number that makes the inversion inspectable, and its absence is the reason nobody can
  check the fix. It is also not embarrassing: 10% of contacts *plus* a belief that governs the
  other 90% is a defensible promotion, stated plainly.
- **Derive the share target from the mechanisms**, channel by channel, even roughly: *x* points
  from the hand band, *y* from register accuracy, *z* from cold allocation, *w* from doctrine,
  and show them summing to the target at each rank. Four lines of arithmetic turn a wish into a
  design.
- **Stop comparing 45% to 1.5%.** Say instead: *Draft One's metric measured one mechanic and
  the arithmetic condemned it; this metric measures the whole differential and is a target to
  be hit, not a result already achieved.* That sentence costs nothing and is the difference
  between a rewrite and a rebrand.

---

### `FUN.22` — **The ammunition economy is denominated in contacts and the score in rocks; the stowage figure is ×2.8 wrong and canister has no purpose**
**Severity:** major · **Attacks:** Table 1, Table 2, Table 7, `SCC.9`, §4

**Evidence.** Table 7 Class 5: **4,200** contacts (mid) and **15,120** rocks — 3.6 rocks per
contact. Score is per rock: ₣21,900 / 15,120 = ₣1.45/rock (and the stated ×1.45 rock-value
growth confirms the denominator). §4 states the Class-5 slug-primary load as "**5,460
rounds**, 55 crates, 1.53 m³" — which recomputes exactly as 4,200 contacts × 1.3 rd/contact,
matching §6's readout. Table 1 prices every outcome at **1 round** and a clean break as
"**1.00 ×** mass value," i.e. one rock.

So 5,460 rounds are being asked to break 15,120 rocks: **0.36 rounds per rock**, or one round
clearing 2.8 rocks on average — with SLUG, whose stated behaviour is "dense, slow, unforgiving
lead" and whose stated best use is "Class III–V **singles**."

**Why it fails.** The document must pick, and each branch breaks something:

- **If one round breaks one rock**, Class 5 needs ~19,700 rounds = 197 crates = **5.5 m³** of
  slug. A Mk III has 4.6 m³ *total*, less 1.44 for twelve tubes and 0.50 for spares. Nothing
  fits, `SCC.9`'s headline number is wrong, and §4's whole stowage paragraph collapses.
- **If one round clears a whole contact** (the reading the 5,460 figure requires), then
  **canister has no reason to exist.** Its entire justification is "one round consumes one feed
  cycle and clears a **cluster**, which is how a dense lane's rock count is serviced without one
  feed event per rock" — but slug is already doing that in the stowage math, at 44% of the price
  and 35% of the volume per round. Canister becomes strictly dominated, and §2's three-way lane
  read collapses to two, which is the *same* structural failure `FUN.7` identified in Draft One
  arriving by a different route.

Two related residues. Canister as a primary load at Class 5 needs **4.37 m³** of ammunition
alone — it does not fit a Mk III at any tube count, so "the volumetric answer" is false at
precisely the class that needed one. And at Class 1 a canister-primary load costs a Rider about
**38% of net** (sabot ~21%), against `FUN.7`'s prescribed ≤12%: better than Draft One's 271% by
an order of magnitude, but the accessibility ramp is still the most expensive way to play the
rank where accessibility matters most.

**Prescription.**

- **State rounds-per-*rock* and rounds-per-*contact* separately, per round type, in Table 2.**
  My suggestion: slug and sabot are one-rock rounds (so a 3.6-rock cluster costs ~4 slug rounds
  plus fragmentation), canister is a one-*contact* round. Then canister's price and bulk are
  paid back in feed cycles and hands, its role is real, and the slug/canister choice is the
  tactical decision Table 2 claims.
- **Re-derive the Class-5 stowage line from rocks**, and re-derive Table 7's Consumables column
  with it. If slug-primary then does not fit a Mk III, that is a *finding about the design* —
  it means a Chief must fly mixed, which is exactly what `SCC.9` wants to be true.
- **Bring the canister price down** until a canister-primary Rider run costs ≤15% of net. A
  ramp that costs 38% of a beginner's margin is a ramp with a toll booth.

---

### `FUN.23` — **Aggregate cooling is 6× short: every Class-5 coil sags permanently, and tube count is a ratchet, so `SCC.6` is falsified**
**Severity:** major · **Attacks:** `SCC.6`, `SCC.10`, §4's cooling passage, §11's `FUN.4` row

**Evidence.** §4: passive dissipation **0.55 °C/s** per coil, a cooling loop worth
**+0.40 °C/s** routed to a specific tube, "a Mk I carries three loops on its bus, a Mk III
four. There are up to twelve tubes." Table 3 says Class 5 demands 1.31 °C/s per tube and needs
**2 loops to hold**. Recomputed per can:

| Class | Tubes | Loops/tube | Loops needed | Mk III has | Best-cooled tube's balance | Sags after |
|---|---|---|---|---|---|---|
| 1 | 2 | 1 | 2 | 4 | −0.39 °C/s | never |
| 3 | 6 | 2 | 12 | 4 | **+0.06** | 966 s |
| 4 | 8 | 2 | 16 | 4 | **+0.26** | 215 s |
| 5 | 12 | 2 | 24 | 4 | **+0.36** | **152 s** |

**Why it fails.** At Class 5 **even a tube with a loop routed to it runs a positive heat
balance**, so every coil in the can is past the 75 °C sag threshold about two and a half minutes
into a thirty-minute field sequence and stays there. The 6% velocity loss becomes a constant
rather than a dynamic, and §4's "sustained fire makes you worse at firing" — the mechanic that
justifies "two drivers with fifty rounds is not one driver with a hundred" — is dead at Chief.
This is verbatim the branch `FUN.6` warned about; Draft Two fixed the *per-tube* growth rate
(×2.3, correctly) and left the *fleet* to grow ×14, because tube count went up ×6 while loop
capacity went 3 → 4.

Two claims fall out with it. §4's own sentence "with twelve tubes and three loops, the job is
deciding **which three** get the cold" contradicts Table 3 two paragraphs earlier: at 2 loops
per tube, three loops cold-serve **one and a half** tubes. And `SCC.6`'s falsification test —
"falsified if owning more tubes is strictly better than owning fewer at any lane class" — is
met: per-tube heat is inversely proportional to tube count, heat is the binding constraint, and
a tube's stated costs (0.12 m³, 6 A, a coil, a share of a cooling loop that does not exist
anyway) are trivial against permanent sag. **More tubes are always better.** Which makes §11's
"a four-tube Chief is a supported build" false by the document's own tables: 4 tubes at Class 5
fire 26.2 shots/min each, demanding 3.94 °C/s, i.e. **9 loops per tube, 36 in total.** And
`SCC.10` promises finishing in the Mk I is "supported," which the same arithmetic denies.

**Prescription.**

- **Scale cooling capacity with the can and the refit, and say the numbers**: e.g. Mk I bus
  carries 4 loops, Mk III 14, with a stated amp and volume cost per loop. Then twelve tubes at
  Class 5 can be *mostly* cold and the allocation decision is real triage rather than a
  formality — which is what the manifold deserves.
- **Give a tube a cost that scales**, so `SCC.6` becomes true: each mounted tube adds a
  per-transit upkeep line (it already has one, via `FUN.8`'s sink — make it steep) and a share
  of the bus's amp ceiling once one exists (`FUN.29`). Then a four-tube build trades throughput
  for margin, which is a build.
- **Restate the "which get the cold" sentence against Table 3's own figure**, and state
  explicitly what a sagged tube does at Chief — whether the lay board compensates for sag on
  tubes it controls (§6 says it corrects coil sag "only inside its window", which under
  permanent fleet-wide sag means the board is *always* correcting and the human never is).

---

### `FUN.24` — **Loader rank cannot be played: the tempo cap is breached, and the shortage it is built on generates more repair than the transit has seconds**
**Severity:** major · **Attacks:** `SCC.20`, `SCC.13`, Table 1, Table 7, §6's Class-2 argument

**Evidence.** §6: "Class 2 exists to make you want the box: four tubes, two hands, one contact
every 3.2 seconds — you will not cover it, you will arrive shabby for a whole rank." §7 states
Loader at "**4.8 s** per event — the campaign's tempo peak." Those two sentences describe the
same rank with different numbers. Recomputing from Table 7: 205 contacts (mid) over 660 s is
3.22 s/contact whole-transit — matching §6 — while 4.8 s/event requires only **138 events**,
i.e. the player answers ~67% of the contacts that arrive.

But contacts arrive during **FIELDS**, which §2 fixes at 20–92% of the transit — 72%. Inside
the fields:

| Class | Fields (s) | Contacts | s/contact | vs 2.5 s cap |
|---|---|---|---|---|
| 1 | 259 | 45 | 5.76 | OK |
| **2** | **475** | **205** | **2.32** | **over cap** |

Class 2 is the only rank with **no lay board available** (Table 5: "none available"), so all
205 contacts arrive at a human. `SCC.20` is breached at Loader by the document's own tables, and
the breach is hidden by averaging over 28% of transit in which no contacts exist and then
discounting a third of the ones that do.

Then the cascade. Table 1: an unanswered contact that reaches the can is a **Strike** — "hull
damage, **a fault**, a damage clause." 68 unanswered contacts at Class 2, against 647 s of
usable hands and a mean repair of 16.3 s + 2.5 s travel:

| Share of unanswered that strike | Faults | Repair (s) | + firing | Total demand |
|---|---|---|---|---|
| 100% | 68 | 1,268 | 412 | **260%** of hands |
| 50% | 34 | 634 | 412 | **162%** |
| 25% | 17 | 317 | 412 | **113%** |

**Why it fails.** Even at a generous one-in-four strike rate the rank is over-subscribed. And
the *price* of the shortage is nothing: Table 7 puts Class-2 damage at ₣125 across 68
unanswered contacts — **₣1.85 per strike**, 18% of the fee. So the rank the whole re-triggered
inversion depends on is simultaneously **impossible to keep up with** and **costless to fail**.
"You will arrive shabby for a whole rank" needs the shabbiness to be *felt as a want*, and a
₣1.85 penalty is not a want; it is noise. Worse, a rank whose intended experience is 113–260%
demand with no fail state is the "unrewarded pressure" `FUN.5` warned about, arriving at the
one rank with no machine to delegate to.

**Prescription.**

- **Derive contact counts from the FIELDS duration, not the transit duration**, at every class,
  and re-derive `SCC.20`'s figures the same way. State the phase basis in the claim. On that
  basis Class 2 needs roughly 190 contacts *maximum* to sit at the cap, and I would go lower.
- **Make Loader's shortage a shortage of *quality*, not of coverage.** Four tubes, two hands,
  and *enough* time to answer every contact — but only if you take the easy late shots. The
  player who wants clean breaks at range cannot get to all four tubes, so the shortage is felt
  as *"I am shooting worse than I know how to,"* which is a want for the box. Coverage failure
  produces resignation; quality failure produces desire. This is also the only version that
  survives the "relaxing" requirement at the campaign's tempo peak.
- **Price a strike properly** — ₣15–25 at Class 2 — or state that most unanswered contacts miss
  and give the fraction. Either is fine; silence is not, because Table 1's "a fault" is what
  makes the arithmetic explode.

---

### `FUN.25` — **The brief's late-game verbs — loading and replacing parts — are 0% and ~3% of Chief; the fix drifted off the brief**
**Severity:** major · **Attacks:** `SCC.4`, `SCC.21`, Table 5, and the brief

**Evidence.** The brief: "Depending on progression, you might not work with the PDs directly
but focus on **loading the weapons and replacing broken parts**." Table 5, Chief's hands:
"per-band doctrine, the hand band, cold allocation, sign-off." Loading is done by autoloaders
(the survivor of retired `SCC.5`). On the author's own event model, of ~407 Chief decision
events per Class-5 transit, ~60 are register refreshes, ~336 are hand-band contacts, and about
**13** are everything else — faults included. Repair is ~3% of the Chief's events; loading is 0%.

**Why it fails.** Draft One's inversion was arithmetically a demotion but it was *the brief's
demotion*: the player kept loading, which is one of the two activities the brief names for the
late game. Draft Two solved the arithmetic by replacing the residual verb entirely — with data
transcription (`FUN.20`), doctrine authoring, and valve triage. None of the three is in the
brief. This is the round-1 question answered in the affirmative: the document has quietly built
a different late game and has not noticed, because §11's dispositions are all measured against
*my* prescriptions rather than against §1 of the brief.

It also costs the design something concrete. Loading and repairing are **physical, spatial,
hands-in-the-room** verbs — the ones §5's "repair is locomotion" paragraph and §9's detail
budget (the felt liner in the ammunition rack, the tool roll) are built to serve, and the ones
that make the camper-cozy thesis mechanical rather than decorative. Transcription is a
*seated* verb. A Chief who never leaves the chair does not wear the room, and the wear layer,
the locker, the rack and the manifold quietly become scenery at exactly the rank that has the
most of them.

**Prescription.**

- **Give the autoloader a hands-shaped dependency.** It does not load rounds *into itself*:
  the player keeps its **magazines** fed from the rack — a bulk, physical, unhurried job with
  a real spatial cost and a real allocation decision (which tubes get the sabot magazine?).
  That is the brief's "loading the weapons," it is compatible with retiring `SCC.5` because it
  is not a rate contest, and it is a job whose *quality* is judgement (magazine mix follows the
  field read) while its *execution* is relaxing.
- **Rebalance the Chief event mix toward repair.** `SCC.21` promises twenty fault modes gated
  by fitting; 13 fault events in forty minutes with ~55 fittings bolted on is not that promise
  (see `FUN.26`). Target repair at ~25% of Chief events and derive the fault rate from fitting
  count.
- **Check every Draft Three claim against the brief, not against the critiques.** Add one line
  to §11: which brief clause each rebuilt system serves. The rewrite's blind spot is that it
  optimised against its critics.

---

### `FUN.26` — **`SCC.21` is arithmetically impossible against §10's own scope, and fault rate falls as rank rises**
**Severity:** major · **Attacks:** `SCC.21`, §10, `SCC.11`

**Evidence.** `SCC.21`: "**Every fitting brings at least one new way to fail.** Twenty fault
modes at ship." Its test: "**Falsified if** … any fitting ships without a failure mode." §10:
"~40 instruments … **~55 purchasable fittings**, **20 failure modes** gated by fitting."

Fifty-five fittings cannot each bring one *new* mode from a pool of twenty. At least 35
fittings ship without one, which trips the claim's own falsification test on the day the scope
list is written.

Separately, on the author's own event model the Chief's non-contact, non-register events run
~13 per 40-minute transit (0.33/min) against the Rider's 3 per 6-minute transit (0.50/min). So
**fault events per hour fall as rank rises** — which trips `SCC.21`'s *other* test ("falsified
if late-game fault variety per hour is lower than early-game contact variety per hour") and
directly recreates the content-contraction problem `FUN.11` raised.

**Why it fails.** `SCC.21` is doing two jobs and can only do one. As a *content* claim ("the
late game has more kinds of thing going wrong") it needs a fault rate and a mode count that
scale with fittings. As a *design discipline* ("we will not ship a fitting with no downside")
it needs 55 modes, not 20. Written as the latter and budgeted as the former, it is the one new
claim in Draft Two that is false on arrival — and it matters because it is the whole answer to
"what does the player *do* for hours 8 through 14."

**Prescription.**

- **Restate `SCC.21` as a family claim:** every fitting belongs to one of twenty fault
  *families*, and every fitting has at least one *authored failure* drawn from its family with
  its own tell and its own repair. Twenty tells, ~55 failures. Then the test becomes "falsified
  if any fitting ships with no failure" and is satisfiable.
- **State the fault rate per class, and derive it from fitting count** — e.g. 0.02 faults per
  fitting per minute, giving a Chief with 40 fittings ~0.8/min and 32 faults in a Class-5
  transit. Then check it against the hands budget (`FUN.20`) and the tempo cap together; this
  is the number that should be spending the Chief's hands, not the register.
- **Say what the compound third *is*.** "About a third are compound, needing another system
  offline" is the right idea (and `FUN.11`'s rejection was correct to bound it), but no
  compound fault is named or costed anywhere. Name three, with their second-order cost in
  seconds and in what goes dark.

---

### `FUN.27` — **The legibility budget holds only if the player bought the strip, and nothing requires it**
**Severity:** major · **Attacks:** `SCC.20`, `SCC.3`, Table 7, `SCC.6`

**Evidence.** Table 7 prints a **Strip (pips)** column — 24, 24, 48, 48, 96 — as though
resolution were a property of the lane class. `SCC.3` makes it "a **purchasable** instrument."
Table 5 gates the *lay board* on lane class ("T1 required at Cls 3, T2 required at Cls 5") and
says nothing about the strip. `SCC.6` insists nothing is ever taken away and that fittings are
tradeoffs, and the strip consumes wall space and amps like everything else.

Contacts per pip at the top of each class's contact range, on the assumed strip versus a
24-pip strip the player declined to upgrade:

| Class | Assumed strip | On 24 pips |
|---|---|---|
| 3 | 0.52 | 1.04 |
| 4 | 0.82 | **1.64** |
| 5 | 0.65 | **2.60** |

**Why it fails.** `SCC.20`'s ceiling — the fix for round 1's second blocking finding — is
satisfied only under an assumption the document never states and never enforces. A player who
spends their wall space and amps on tubes and cooling instead of on a wider strip flies Class 5
at 2.60 contacts/pip, which is Draft One's saturation failure reappearing as a *build choice*.
And `SCC.20`'s own test ("falsified if any shipped lane exceeds either budget") is written
against the lane, not the console, so it cannot catch this.

**Why it is not just a gate.** Simply requiring the strip is the obvious fix and the *wrong*
one, because it makes the most expensive instrument in the game mandatory and turns `SCC.9`'s
packing problem into a smaller packing problem. The better fix keeps the choice and prices it.

**Prescription.**

- **State the budget per console, not per lane:** *no lane may exceed 1.5 contacts per pip **at
  the strip resolution the contract requires**, and a contract states its required
  resolution.* Then the lane board shows "96-pip lane" the way it shows length and clause, and
  declining the upgrade closes lanes rather than breaking instruments — a `SCC.6`-compatible
  cost, since nothing was removed and a cheaper lane is always available.
- **Amend `SCC.20`'s falsification test** to "…or if any lane can be accepted on a strip below
  its stated resolution."
- Add the resolution requirement to Table 7 as *required*, not descriptive.

---

### `FUN.28` — **The declaration is arithmetic with full information, and Standing saturates — `FUN.12`'s rejection is unsound**
**Severity:** major · **Attacks:** `SCC.17`, `SCC.12`, §7, §11's `FUN.12` row

**Evidence.** §11: "**Rejected:** optimistic declarations that pay now and are punished later
by a station survey. A delayed hidden audit is a stress mechanic and invites save-scumming.
Both declarations resolve at the berth: declare fully and the guild services it (upkeep now,
condition restored, Standing up); declare minimally and keep the fee while the wear stays on
your walls." `SCC.17` calls this "a decision only a person can make." §7: Standing "is earned
by delivering against the condition you declared and it **rises** slowly on lanes you have
flown rather than decaying." `SCC.17`'s test: "**Falsified if** one declaration strategy is
optimal at every rank."

**Why the rejection does not hold.** The save-scumming objection is answerable with tools the
document already commits to. `SCC.19` requires deterministic, seeded, serialisable state — a
single autosave slot with no rollback closes save-scumming completely, and the author needed
one sentence to say so. The objection was a reason to *specify the save model*, not a reason to
delete the mechanic.

**Why the substitute is worse than the thing it replaced.** Both branches now resolve at the
berth with complete information, so the player is choosing between two *known* payoffs — pay
for servicing now, or keep the fee and carry the wear. That is arithmetic. `SCC.17`'s claim
that this is "a decision only a person can make" is exactly wrong: it is the one decision in
the game a spreadsheet could make, because nothing is hidden. The critic's version had
judgement precisely because the rider knew something the survey might not.

And the arithmetic solves. Standing has **no sink**: it rises passively on flown lanes, rises
on full declaration, and falls only on a second net-negative shortfall while an advance is
outstanding — an event `SCC.13` makes rare by design. So Standing saturates at 100 on the
player's regular lanes, after which the "Standing up" half of full declaration is worth
nothing, and **declare-minimally strictly dominates** — keep the fee, and repair the wear out
of a Freight balance that §7 admits stops being scarce after Class 2. That trips `SCC.17`'s own
falsification test.

**Prescription.**

- **Put the uncertainty back where only the rider can hold it, without a hidden audit.** The
  thing the rider knows and the guild cannot is *condition*, and `SCC.7` has already made
  condition unknowable-by-instrument: below 30 the gauge lies. So let the player declare
  against a reading they know may be wrong. Declare a component sound when its gauge says
  sound and its gauge is lying, and it fails **next transit**, visibly, in your own room, on a
  lane you chose. No hidden audit, no delayed off-screen judgement, no save-scum surface — the
  consequence is diegetic, immediate on resumption, and caused by the player's own epistemic
  call. That is the same judgement `FUN.12` asked for, delivered inside `SCC.13` and `SCC.19`.
- **Give Standing a sink** so the currency has two directions: Standing is *spent* to bid on
  the rotating hardest contract, or decays only on declarations that turn out wrong (above).
  Without a sink, no declaration strategy stays live.
- **Specify the save model in `SCC.19`** — one slot, no rollback, resume-only. It costs a
  sentence and it is the actual answer to the save-scumming worry.

---

### `FUN.29` — **Amps and wall area are cost currencies with no capacity; the `FUN.7` lesson was applied to one of three**
**Severity:** minor · **Attacks:** `SCC.9`, Table 6, §3

**Evidence.** `SCC.9`: "Space is finite in **two** currencies … **Wall area** for instruments;
**cubic metres** for consumables — 2.2 m³ usable in a Mk I, 4.6 m³ in a Mk III." Volume now has
numbers, because `FUN.7` demanded them. Wall area still has none, and its falsification test
("falsified if a fully-fitted Mk III has spare capacity of **either** kind") is therefore half
untestable. Amps are a third currency the document prices in but never budgets: "Each mounted
tube draws 6 A" (§3), lay board 14 / 22 / 31 A (Table 6), and Amp Draw is "the only warning
before a fuse strip pops."

Twelve tubes plus a T3 board is **103 A** before ~40 instruments, the pump, the scrubber, the
cabin lamp and the kettle. The bus capacity is never stated, so none of those costs has a price.

**Why it fails.** These are the same defect `FUN.7` found and the author fixed in one place
only. `SCC.9` is the claim that fitting out is a packing problem rather than a shopping list,
and it is currently a packing problem in one of three dimensions. It also has downstream
consequences already visible: `FUN.23`'s "a tube costs amps" argument for `SCC.6` cannot be
evaluated, and `FUN.27`'s strip-versus-tubes tradeoff cannot be reasoned about.

**Prescription.** State three numbers and one table row: usable **wall area** in m² for Mk I
and Mk III with a per-instrument footprint band; **bus capacity** in amps for Mk I and Mk III;
and the **draw of the base load** (pump, scrubber, lamp, the four starting instruments). Then
put an Amps column beside the m³ column wherever fittings are listed, and amend `SCC.9` to name
three currencies.

---

### `FUN.30` — **`SCC.8`'s "one designed exception" is false: lay-board drift and every `SCC.7` misreport are also silent**
**Severity:** minor · **Attacks:** `SCC.8`, `SCC.7`, `SCC.21`

**Evidence.** `SCC.8`: "Every failure sounds 1–3 seconds before any instrument shows it, **with
one designed exception** … sensor death." `SCC.7`: "a worn lay board leads late by a growing
margin and **never says so**," and the §5 callout: "The console starts lying *gradually*…
Nothing ever pops a modal." `SCC.21` lists "lay-board drift" among the fault modes fittings
bring.

**Why it fails.** Round 1's `FUN.16` asked for the sensor-death contradiction to be resolved
and it was, well. But the resolution was written as an exhaustive claim ("one exception"), and
Draft Two then added a second silent failure and named it a fault. The whole `SCC.7` misreport
family is silent by construction — that is the point of it — so `SCC.8` as phrased is
contradicted by the best idea in the document, in three places. A team building from this does
not know whether lay-board drift gets a sound.

This is not merely bookkeeping: `SCC.8`'s value is that it makes the mastery curve auditory,
and `SCC.7`'s value is that it makes the mastery curve epistemic. They need a stated boundary,
not an exception count.

**Prescription.** Restate `SCC.8` by *category* rather than by exception list: **discrete
failures sound 1–3 s before any instrument shows them; gradual misreporting never sounds at
all** — a `SCC.7` component lies silently, and the only tell is disagreement between
instruments. Then sensor death is the boundary case (a discrete event in the misreport family)
and its silence is principled rather than exceptional. Add the corollary to `SCC.7`'s body and
give lay-board drift its named second-order tell, the way sensor death got one: the board's
solutions and the player's own read on the hand band diverge, which is a tell the T3 drift log
merely *records* rather than provides.

---

### `FUN.31` — **§0's teaching lane does not fit its own clock, and the Rider has one driver or two depending on where you read**
**Severity:** minor · **Attacks:** §0, Table 5, Table 7, Plate I

**Evidence.** §0: "**1:30–5:00, three rocks, then nine.** Single large rocks at **forty-second
intervals**. The spacing *is* the lesson." That window is **210 s**; twelve rocks at 40 s
spacing needs 440–480 s. At 210 s, twelve rocks means **19 s** spacing; at 40 s spacing the
window holds **six**.

Also: §0 says the wall carries four instruments "**and one driver**"; Table 5 gives Rider
**2** tubes; Plate I is captioned "the Mk I console at **Rider rank**" and draws PD-1 *and*
PD-2 with per-tube charge and temperature. And §4's one-two requires two tubes to be
discoverable, which §0 lists among lane 3's lessons.

Third: Table 7 puts Class 1 at 30–60 contacts and 45 rocks in six minutes, against §0's twelve.
If the three teaching lanes are authored below their class's table, the document should say so.

**Why it fails.** §0 is the section a four-person team most needs to build from, it was round 1's
third priority, and it is the one place where the document's numbers are a *schedule* rather
than a budget. A ×2.3 error in the pacing of the tutorial's core teaching window is the kind of
thing that gets built as written and then diagnosed as "the tutorial is too slow" three months
later. The driver count is worse in kind, because it is a straight contradiction between prose,
a table and a figure, and it changes what the first six minutes teach.

**Prescription.** Pick five or six rocks for the 1:30–5:00 window at 40 s spacing and say so, or
extend the window and shorten the empty coast (I would keep the ninety seconds of nothing — the
document is right that it is the most important ninety seconds in the game). Settle the driver
count at **two** — Plate I and the one-two both need it, and one tube makes "aim four tubes with
two hands" at Loader a ×4 jump rather than ×2. And add one clause to Table 7: *the three
teaching lanes are authored below the Class-1 band; the table describes the generated board.*

---

### `FUN.32` — **The stated terminus is a state the game promises never to read, and uptime is a sixth failure currency nobody reconciled**
**Severity:** minor · **Attacks:** §10, `SCC.13`, §8, Cluster D

**Evidence.** §3, the Slate: "The player's own notes, **never parsed by the game**. Filling it
lane by lane is the campaign's stated terminus." §10: "The **completion state** is **the slate
full**, and the credits beat is the last delivery of a Chief's licence run." Also §10: "Uptime
is a contract **condition**, never the score" — and §8's failure taxonomy lists damage clauses,
cargo clauses and personal harm, with no uptime condition and no statement of what a failed
condition costs. `SCC.13` guarantees no run can be lost.

**Why it fails.** A completion state the game cannot detect is not a completion state. Either
the slate is parsed — breaking the best small idea in Cluster D, the one artefact in the room
that is purely the player's — or "the slate full" is a *metaphor* for fourteen lanes flown with
personal bests, which the game does track and which §10 also names one sentence earlier. `FUN.10`
asked for a stated ending and got two, one of which contradicts an instrument card.

The uptime condition is a smaller version of the same. It is introduced as a mechanism in §10,
has no cost stated, appears in neither §8's list nor Table 7's ledger, and sits uneasily beside
`SCC.13` — "voided contract" is the closest thing to a lost run in the document.

**Prescription.** Say: *the credits trigger is the Chief's licence run; the **soft** terminus,
unmeasured and untriggered, is the slate full — and the game never looks at it.* That keeps both
ideas and keeps the slate sacred, which is worth more than a detectable ending. And put the
uptime condition in §8's taxonomy with a number — I would make it a fee deduction band, not a
void, so `SCC.13` stays clean.

---

### `FUN.33` — **The prototype the document commits to tests the Rider's verb; nothing tests the Chief's, and the Chief's verb is the one that changed**
**Severity:** open question · **Attacks:** §0, `SCC.15`, `SCC.4`, `REF.7`

**Evidence.** §0: "**The first thing built is not this document.** Before any art, room or
economy: a paper prototype of **Cluster B alone** — strip, tape, dust counter, a fire button, no
room — given cold to eight people … If it does not improve, the central verb does not exist and
nothing else here matters." That is the right instinct and it was my own prescription. But
Cluster B plus a fire button is the **Rider** loop, and the Rider loop was never the thing in
doubt — Draft One's §3–§5 were the strongest part of that document and I said so.

The verb that changed is the Chief's: read the field, form a closure belief, load it into a
machine, claim a band, allocate cold, and watch a suite you are not aiming. Nothing in the
document tests whether that is *enjoyable*. `REF.7`'s own note warns about it in advance —
"**Avoid** its manual-sized barrier to entry" — and the closure register is explicitly a TMA
solution punched in by hand, i.e. the single most manual-sized thing in *Dangerous Waters*.

**The open question.** Is delegating-plus-believing fun for a solo player in a cozy game? I do
not know, and neither does the document. It is a plausible bet: `REF.8`'s manual-TDC layer is
evidence players opt into harder inference for an edge they can see, and `REF.15`'s "control
stayed negotiable" is a good frame. But the failure mode is specific and cheap to detect —
the player experiences the second half as *supervising someone else's work*, which is precisely
the thing the brief warned against and the thing `REF.14` predicts.

**The experiment, and it is nearly free.** Extend the paper prototype to a **second scenario**
run with the same eight people after the first: same strip and tape, but the fire button is
replaced by (a) a slip on which they write a closure figure, (b) a bearing range they claim by
hand, and (c) a facilitator who resolves everything else by rule. Measure two things: whether
score improves over thirty minutes (does the belief-forming skill *exist*?), and — the one that
decides the game — whether self-reported engagement in scenario 2 is at or above scenario 1.
If it drops, the promotion is felt as a demotion regardless of what the judgement share says,
and Draft Three needs a different residual verb (see `FUN.25`'s magazine-feeding suggestion,
which is the version of this that keeps the player's hands in the room).

**Prescription regardless of the result:** add scenario 2 to §0's prototype paragraph and state
the engagement comparison as its pass criterion. A document that stakes its whole second half
on a new verb must test that verb before it tests its art.

---

## Priority note — the three that matter most

1. **`FUN.19` + `FUN.20` together: the inversion's two mechanisms both need rebuilding, again.**
   The certainty window cannot use range because `SCC.3` forbids it — restate the envelope in
   brightness and let the board's conflation of size and distance become a visible epistemic
   error the player corrects, and put the hand band on the same axis. Then convert the closure
   register from a *freshness* obligation into an *accuracy* one: the player's estimate, a
   stated tolerance, lead error proportional to estimate error, no forty-second timer, and a
   printed hands cost per band. That single change gives the residual verb the unbounded skill
   ceiling `SCC.5` lacked, removes the chore the brief's "relaxing" cannot survive, and
   preserves the genuinely good "multiplies by tube count" property. Everything else in this
   report is smaller than this.

2. **`FUN.21`: print the hand-band share, and derive the judgement share instead of targeting
   it.** Four numbers — the fraction of contacts outside the board's envelope at each class —
   make the document's central claim inspectable for the first time. Then build the 45% out of
   named channels that sum. And drop the 65%-versus-9% comparison; it compares a target with a
   measurement and it is the one place where a good-faith rewrite reads like a rebrand.

3. **`FUN.23` + `FUN.24`: two ranks' arithmetic does not close.** Cooling capacity is 6× short
   at Chief, so every coil is permanently sagged, the heat mechanic dies, and `SCC.6` is
   falsified because more tubes are always better; and Loader — the rank the whole re-triggered
   inversion depends on — demands 113–260% of its own hands while pricing failure at ₣1.85 a
   strike. Both are number fixes on mechanisms that are otherwise right, which makes them the
   cheapest large wins in the document: scale loop capacity with the refit, and derive contact
   counts from the FIELDS duration rather than the transit duration.

**Cheap and embarrassing to ship:** `FUN.26`'s 55-fittings-versus-20-modes impossibility (one
restatement of `SCC.21` fixes it), `FUN.31`'s twelve rocks in a window that holds six, and the
Rider owning one driver in §0 and two everywhere else. All three are single-sentence edits and
all three are the kind of thing a reader finds in the first ten minutes.

**Said plainly, because it should be:** three of the four rejections are correct, and `FUN.11`'s
in particular is better design than the prescription it refused. Draft Two is a real rewrite by
someone who understood the criticism. It is let down by measuring itself with instruments it
chose, which is the failure mode of every second draft, and the fix is to print the four numbers
in `FUN.21` and let the third draft be checkable.

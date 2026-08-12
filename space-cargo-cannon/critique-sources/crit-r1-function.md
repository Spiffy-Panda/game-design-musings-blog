# Function Critic — Round 1

**Document under review:** `space-cargo-cannon/gdd-v1.html` (Draft One)
**Remit:** game design only — loop, pacing, economy, progression, coherence, holes. Form is
another critic's job.
**Arithmetic:** every number in this report was recomputed from the document's own tables by
`scrap_scripts/python/58_scc_economy_crosscheck.py`. Where I cite a figure the document does
not state, it is derived from Table 4 and Table 5 and I say so.

---

## Verdict

This is a game worth building, and the thing most likely to kill it is that **the automation
inversion — the pitch's whole reason to exist — is arithmetically a demotion in this draft, and
the document's own numbers prove it.** Draft One is a genuinely strong piece of design work in
its first two thirds: §1–§5 describe a console, an epistemic loop, and a repair economy that I
believe would be a good hour of play, and the coziness thesis is not decoration — it is
mechanised (wall space, the wear layer, the kettle, the lamp dimmer). Then §6 hands the
shooting to a machine and offers the player a flat 18% feed-rate bonus as compensation. Run the
numbers in Table 4 against Table 5 and that 18% is worth **9% of throughput at Rider and 1.5%
at Chief** — the player's hands get *twelve times less important* along a ladder the document
calls promotion, and §6 puts a live readout on the wall so the player can watch it happen. That
is not a tone problem to be rewritten; it is a mechanism that must be replaced. The second
biggest killer is quieter: the Bearing Strip, the instrument the entire no-view constraint rests
on, **saturates**. At Class 5 there are 12.5 rocks per pip in view at all times. The signature
instrument stops carrying information at exactly the lane class the document names as the
endgame.

Everything else in this report is fixable inside a rewrite. Those two are not — they need new
mechanisms.

---

## What is working (do not touch these)

1. **The epistemic loop of §3 Cluster B.** One scalar per bearing, plus the Closure Tape as a
   hand-read trend line, plus the Dust Counter leading the strip by 20–40 s, plus the chair as a
   sensor. Four channels of different latency and different reliability, cross-referenced by a
   human, arriving at *a belief that may be wrong*. This is a real verb, it is not a radar with
   extra steps, and REF.7's sonar lineage is correctly identified. Keep the four-channel
   structure and their latency ordering exactly.

2. **"Instruments lie before they die" (`SCC.7`).** A degradation model that attacks the
   *information channel* rather than the numbers is the best single idea in the document, and it
   is the one that makes the no-view constraint pay compounding dividends: as the console decays
   the player's inference problem gets structurally harder rather than numerically harder. The
   "dark, not red" sensor-death state — the console going *quiet* rather than *wrong* — is
   excellent. Keep all of it.

3. **"Range is the skill ceiling" (§4).** Shoot late: easy solution, fragments still hit you.
   Shoot early: dispersal is free, lead is a guess. Every rock a bet on how early you can
   commit. This is a clean, unbounded, teachable skill axis with no upgrade that removes it, and
   it is the actual source of mastery in the game. Guard it — most of my findings are about
   things that destroy it.

4. **Failure-as-untidiness (`SCC.13`, §8).** "The punishment for playing badly is more of the
   game's most relaxing activity" is a genuinely good structural answer to the relaxing/engaging
   tension, and the Way Drum as an anti-anxiety measure (duration uncertainty removed for free)
   is a better move than most cozy games make. Keep the Way Drum's always-visible guarantee as
   an inviolable rule.

5. **The refit instead of prestige (§7).** "The Mk III is objectively better and it is a cold
   room you do not know" is *better than the brief asked for*. The brief said cozy = tight +
   personal + accumulated marks; the refit turns that into a mechanically consequential choice
   with a real cost, and "the Old Can" achievement track gives the refusal a home. This is the
   place where the document out-designs its own pitch. Do not weaken it under retention
   pressure.

6. **The berth as the same room (§2).** No shop screen, no camera cut, crates arriving on the
   floor to be stowed by hand, the chandler's slate as paper on the wall the gauges are on. The
   brief's "no external view" is honoured not as a restriction but as a *unifying* device, and
   the packing problem falls out of it naturally. Keep the one-camera-forever commitment in §9
   too — that is the spine of the whole thing.

---

## Findings

### `FUN.1` — **The player's hands are worth 1.5% by Chief, and §6 puts that number on the wall**
**Severity:** blocking · **Attacks:** `SCC.4`, `SCC.5`

**Evidence.** `SCC.5`: "a hand-served driver cycles ~18% faster than the autoloader, at every
rank, forever," plus a console readout showing "the suite's live hit rate beside a running
manual equivalent figure." Table 4: drivers go 2 → 4–6 → 8 → 12 across the ladder. The player
has one pair of hands and can serve one tube at a time (two at the outside).

Recomputed from those two tables:

| Rank | Drivers | Player serves 1 tube | Serves 2 | ₣ value of the edge, one run |
|---|---|---|---|---|
| Rider | 2 | **9.00%** | 18.00% | ₣ 8 on a ₣ 90 run |
| Loader | 6 | 3.00% | 6.00% | ₣ 15–₣ 90 |
| Keeper | 8 | 2.25% | 4.50% | ₣ 405 |
| Chief | 12 | **1.50%** | 3.00% | ₣ 1,650 on a ₣ 110,000 run |

**Why it fails.** `SCC.5` is stated as a per-tube constant, but the player's contribution to the
run is the constant *divided by the tube count* — and the tube count is what the ladder
increases. The claim "the player is permanently the best single component in their own machine"
is true and irrelevant: they are the best of twelve, so they matter one-twelfth as much. Worse,
serving a tube costs the player's hands for the duration, and those same hands are the only
thing that services faults (§5) — so the 1.5% is not free, it is traded against repair uptime,
which Table 4 names as Chief's *binding constraint*. The optimal Chief strategy is therefore to
never hand-serve, which satisfies `SCC.5`'s own falsification test ("falsified if an optimal
late-game strategy never takes a tube by hand") using nothing but the document's own tables.
And the manual-equivalent readout — offered as the mechanical guarantee that the promotion is
real — is a display that counts down from 9% to 1.5% as the player is promoted. It is a
demotion counter with a nice frame around it.

There is a second, deeper problem underneath the arithmetic. Hand-serving is a **rate** bonus.
The lay computer aims; the player cranks a handle faster. A flat 18% cannot be exceeded by a
better player, so the late game's manual layer has **no skill ceiling at all** — it replaces the
unbounded range-commit judgement of §4 with a constant. That is precisely the demotion the brief
warned against: "automating the fun and keeping the chores" is survivable only if the chores
turn out to contain judgement, and a fixed multiplier contains none.

**Prescription.** Delete the 18% cycle-rate bonus and replace it with a **non-substitutable
role**, not a better version of the machine's role. Three concrete changes:

- **The lay computer cannot solve a bearing it does not trust.** Give it a stated competence
  envelope: it fires cleanly at *short* range where the pip is loud and lead is near-zero (the
  easy shot from §4), and it refuses — or takes the low-percentage shot — beyond a range
  threshold. **Long-range commits remain human-only, forever.** The player's edge is then
  measured in the currency §4 already established (how early you can commit), it is unbounded in
  skill, and it grows in importance as fields get denser, because the machine's short-range
  solutions are the ones that produce fragment cones inside the hull.
- **Make the manual-equivalent readout measure the right thing.** Not "throughput vs.
  autoloader" but **rounds-per-rock and strike-rate**: "SUITE 2.4 rd/rock · YOUR LAST 40:
  1.3 rd/rock." That number rises with skill, has no ceiling, and connects directly to the
  consumable economy the player pays for.
- **Give the player one thing the machine structurally cannot do:** the cross-reference. The lay
  computer reads the Bearing Strip only. It cannot read the Closure Tape's slope, the Dust
  Counter, or the chair (see `FUN.3`). A human who integrates four channels beats a machine
  reading one, at any tube count, and the advantage *scales with field density* instead of
  diluting with it. That is a promotion.

---

### `FUN.2` — **The Bearing Strip saturates; the signature instrument goes blank in the endgame**
**Severity:** blocking · **Attacks:** `SCC.3`, `SCC.11`, Table 5

**Evidence.** `SCC.3` fixes the strip at 24 pips over −90°…+90°, brightness = return strength,
and celebrates that "two rocks on one bearing are one pip." Table 5 puts 18,000–30,000 rocks in
a 40-minute Class-5 transit. That is **600 rocks/min, 10 rocks/sec**.

Concurrent rocks in view, and rocks per pip, by approach dwell time (derived):

| Dwell on strip | Cls 1 | Cls 3 | Cls 4 | Cls 5 |
|---|---|---|---|---|
| 10 s | 0.05 /pip | 0.37 /pip | 1.18 /pip | **4.17 /pip** |
| 30 s | 0.16 /pip | 1.10 /pip | 3.53 /pip | **12.50 /pip** |
| 45 s | 0.23 /pip | 1.65 /pip | 5.30 /pip | **18.75 /pip** |

**Why it fails.** A 24-element vector of loudness is an information channel with a fixed
capacity. Below ~0.5 rocks/pip it is a beautiful puzzle; above ~2 rocks/pip every pip is lit
every second and the strip conveys a single fact — "the field is dense" — which the Dust
Counter already told you for free, earlier. By Class 4 the strip is decorative; by Class 5 it is
a wall of light. Every downstream system dies with it: closure rate is unreadable (the Tape
marks "each bearing that got louder" — all of them, always), lead solutions are unsolvable, and
`SCC.3`'s falsification test is passed in the wrong direction — the player can't state a rock's
range *or* whether there is one rock or twelve. The endgame the document commits to in §10
("endless Class-5 lanes") is played on a broken instrument.

Note this is *not* fixed by "instruments lie" (`SCC.7`) — that is graceful degradation of a
working channel. This is the channel's capacity being exceeded by the content, which is a
growth-table problem, not a wear problem.

**Prescription.** Pick one, and state which:

- **(Preferred — it is also `SCC.11`-shaped.) Make bearing resolution an upgrade path.** 24 pips
  → 48 → 96 as purchasable instruments, one per lane-class tier, each consuming wall space
  (`SCC.9`) and amps. At 96 pips over 180° the Class-5 load is 3.1 rocks/pip — still ambiguous,
  still not a position, still not a picture, but *legible*. This turns the saturation problem
  into the game's own progression mechanic and makes "growth in gauges" (`SCC.11`) do real
  mechanical work instead of being an aesthetic claim. It also gives the player a legible
  reason the Mk III refit matters (the wall for the wide strip).
- **Or cut Class 4–5 rock counts by ~8× and move the income growth into rock *value*.** This
  contradicts §7's "rock value rises only ~×1.4" and "income scales through throughput," so if
  you take this route, say so and renumber the claim. This is the smaller-scope fix and it also
  fixes `FUN.5`, `FUN.6` and `FUN.7`.

Either way the strip needs a stated **saturation budget**: a target rocks-per-pip ceiling
(I would tune to ≤ 1.5) that every lane class is authored against. Put it in the document as a
constraint the level designer works to.

---

### `FUN.3` — **The lay computer is bought, bolted, priced, and never specified**
**Severity:** blocking · **Attacks:** `SCC.4`, `SCC.6`

**Evidence.** The lay computer appears in §6 ("a box you buy, bolt to the wall, and thereafter
feed amps and cooling — takes the bearing solution"), in §10's scope list ("1 lay computer with
3 tiers"), and nowhere else. §10 does not say what the three tiers differ by. The document never
states: what range it commits at, how it chooses between simultaneous bearings, whether it
selects ammunition, whether it accounts for coil heat sag, whether the player configures any of
it, or what it does when the strip is ambiguous.

**Why it fails.** This is the system that plays the second half of the game. Its policy *is* the
late-game strategy layer — and there isn't one. Two readings, both bad:

- If the player cannot configure it, the late game contains no strategic decisions at all, only
  interrupt-servicing (see `FUN.10`), and `SCC.4`'s "nine competing jobs" are nine *chores*, not
  nine *decisions*. Decision density has not risen; interrupt density has. Those are different
  quantities and the document conflates them.
- If the player *can* configure it, then the single most important interface in the game is
  undesigned, and the 40 instruments of §3 do not include it.

There is also an unspecified interaction that changes §4's whole heat model: **does the lay
computer compensate for coil sag?** §4 makes "sustained fire makes you worse at firing" a
human-facing skill (learning the sag direction). If the machine reads its own coil temperature
and corrects, it is strictly better than the player at the exact thing §4 nominated as
expertise, and §4 collapses. If it doesn't, automation has a hidden accuracy penalty nowhere in
`SCC.5`'s 18%.

**Prescription.** Design it as an instrument cluster, on the wall, taking wall space, with a
**policy surface the player sets and re-sets mid-transit** — this is where the late-game
judgement lives:

- **COMMIT RANGE** — a dial from *early/dispersal* to *late/certain*. This is §4's core bet,
  delegated. Setting it wrong wastes rounds or takes hull hits, and the right setting depends on
  the mass mix the player has inferred, which only a human can infer.
- **BEARING PRIORITY** — a set of rules over the 24 (or 96) pips: brightest-first,
  fastest-closing-first, or a hand-chalked mask on the strip ("ignore −60 to −40, I have that").
- **AMMUNITION DOCTRINE** per bearing band, once `FUN.7` gives ammunition a real choice.
- **A stated blind spot:** it reads the strip and nothing else. No Tape, no Dust Counter, no
  chair. Write that down as a claim — it is the mechanical basis of `FUN.1`'s fix.
- **Three tiers = three policy slots**, not three multipliers: tier 1 sets one global policy,
  tier 3 sets per-bearing-band policy. Growth in expressiveness, per `SCC.11`.

---

### `FUN.4` — **The inversion's stated trigger is false by the document's own table, and it is a purchase, not a promotion**
**Severity:** blocking · **Attacks:** `SCC.4`, `SCC.6`, Table 4

**Evidence.** §6: "The transition is arithmetic, not a cutscene: six drivers cannot be slewed by
one person." Table 4 puts Loader (4–6 drivers) on Class 2–3. Table 5 gives Class 2 as 150–260
rocks in 11 minutes. Derived: **18.6 rocks/min across the whole suite — one rock every
3.2 seconds.** Per driver that is one shot per 19.3 seconds, which is *less* work per driver
than Rider's 16.0 seconds.

Per-driver workload along the ladder (derived, mid rock count):

| Class | Rocks/min (suite) | Drivers | Rocks/min/driver | Seconds between shots, per driver |
|---|---|---|---|---|
| 1 | 7.5 | 2 | 3.8 | 16.0 |
| 2 | 18.6 | 6 | 3.1 | **19.3** |
| 3 | 52.8 | 6 | 8.8 | 6.8 |
| 4 | 169.6 | 8 | 21.2 | 2.8 |
| 5 | 600.0 | 12 | 50.0 | 1.2 |

**Why it fails.** Two separate breakages.

*First:* one person can absolutely slew and fire once every 3.2 seconds. The arithmetic
justification for the inversion is not merely thin at the transition point — it is **inverted**:
the Rider→Loader step *reduces* per-driver tempo, because driver count grows ×3 while rock count
grows ×4.6 spread over a longer transit. The automation arrives before the world needs it. It
becomes genuinely necessary at Class 3 (1.14 s per rock, suite-wide), which is a rank later than
Table 4 introduces it.

*Second and worse:* the trigger is **driver count**, and driver count is a **shopping decision**.
The player automates because they bought hardware, not because they got better or because the
lanes got harder. That makes the inversion feel like a consequence of a purchase they may not
have understood — the single most demotion-flavoured framing available. `SCC.6` calls automation
"opt-in per tube," but if buying six tubes forces the lay computer, the opt-in is nominal:
declining leaves you with six tubes you can't serve, which is strictly worse than owning two.
A choice that is dominated is not a choice.

**Prescription.**

- **Re-trigger the inversion on lane class, not driver count.** The rider automates because the
  guild starts routing them down corridors no human can cover — a *world* pressure, legible in
  the lane board, that the player chooses to accept by taking the contract. Move the
  lay-computer requirement to Class 3, where the arithmetic actually supports it, and let
  Class 2 be the rank where you own more tubes than you have hands and **feel the shortage for a
  whole rank before the machine is offered.** Wanting the box is what makes receiving it a
  promotion.
- **Retune Table 4/Table 5 so per-driver tempo is monotonic.** The 19.3 s dip at Class 2 is a
  pacing hole regardless of the automation question — the second lane class is the *slowest*
  driver-facing content in the game.
- **Make driver count a real tradeoff instead of a ratchet.** Every tube costs wall space
  (`SCC.9`), amps (the Amp Draw needle), and a coil to maintain. A four-tube Chief who hand-lays
  two should be a viable, supported build — that is what makes `SCC.6` true rather than stated.

---

### `FUN.5` — **Class 4–5 is a 600-rock-per-minute action game wearing "relaxing incremental"**
**Severity:** major · **Attacks:** `SCC.11`, `SCC.13`, and the brief's "relaxing incremental,
not an idle clicker with a spaceship skin"

**Evidence.** Table 5: Class 5 = 24,000 rocks (mid) in 40 minutes = 10 rocks/sec, sustained,
across 12 drivers, one shot per driver per 1.2 s. Class 1 = one rock per 8 s. That is an **80×
tempo increase** across the campaign. Meanwhile §5's own prose describes the moment-to-moment
as "rocks arriving, a coil cooking, fifty seconds of scrubber left, one pair of hands, eleven
seconds until the next pip peaks," and §8 opens with "why stress stays low even when the room is
on fire."

**Why it fails.** The document has built two games and named one. Class 1–2 is the relaxing
incremental the brief asked for: sedate tempo, generous inference windows, the kettle. Class 4–5
is a throughput-bound plate-spinner where the failure of any of eight subsystems compounds and
the player is servicing 10 events/sec worth of consequences. `SCC.13`'s falsification test
("testers report anxiety in dense fields comparable to a game with a fail state") will be *met*
at Class 4 — not because a run can be lost, but because **stress comes from rate, not from
stakes.** A 40-minute uninterruptible high-tempo session with no fail state is not relaxing; it
is *unrewarded* pressure, which is worse than pressure with stakes. §8's four structural
arguments all address stakes and duration uncertainty. None of them address rate. Rate is the
one that matters here.

Separately, the word "incremental" is doing no mechanical work anywhere in the document. There
is no number the player watches rise while idle; there is no exponent; `SCC.12` removes offline
accrual; `SCC.10` removes prestige. The verbs are aim, load, patch, stow, shop. **This is a
management sim in the `REF.12` lineage with a session structure from `REF.13`** — and that is a
better, more honest, more marketable identity than "incremental." Calling it incremental will
disappoint the audience `REF.1`/`REF.2` recruit and hide it from the audience `REF.7`/`REF.12`
recruit.

**Prescription.**

- **Cap the tempo, and say what the cap is.** Set an explicit design constraint — I'd take
  **≤ 1 decision-requiring event per 2.5 seconds at the highest lane class** — and derive the
  Class 4–5 rock counts from it rather than from a ×6-per-class income curve. Grow income by
  *rock value* and *contract fee* instead (which also repairs `FUN.2`, `FUN.6`, `FUN.7`).
- **Make density a lane-signature axis the player chooses, not a class ratchet.** A Class-5 lane
  should be able to be *long and sparse* (40 minutes, 3,000 rocks, big ones, high value) or
  *short and dense* (12 minutes, 8,000 rocks). Then the player picks their own tempo at the
  berth, and the relaxing/engaging tension becomes a dial the player owns — which is exactly the
  camper-cozy thesis applied to pacing.
- **Add "rate" as a fifth structural argument in §8**, and make it true. Right now §8 has four
  arguments and none of them is the load-bearing one.

---

### `FUN.6` — **Coil heat does not scale; the one mechanic that makes the player's aim degrade dies quietly**
**Severity:** major · **Attacks:** §4's heat model, Table 4 ("load, cool, repair"), `SCC.5`

**Evidence.** §4: ~9 °C per shot, sag above 75 °C, up to 6% velocity loss. Table 4 lists *cool*
as one of the Keeper's and Chief's hand jobs. From ambient, that is **6.1 shots to sag.** Heat
input per coil, derived:

| Class | Shots/min/driver | °C/min into the coil | Cooling needed to hold steady |
|---|---|---|---|
| 1 | 3.8 | 34 | 0.56 °C/s |
| 3 | 8.8 | 79 | 1.32 °C/s |
| 5 | 50.0 | **450** | **7.50 °C/s** |

**Why it fails.** Cooling demand grows **×13.3** from Class 1 to Class 5 and nothing in the
document scales cooling. Both branches are bad. If passive cooling is tuned for Class 1, every
Class-5 coil is permanently sagged and the 6% velocity loss becomes a constant, not a dynamic —
the mechanic is dead and so is the "sustained fire makes you worse at firing" idea that
justifies "two drivers with fifty rounds is not one driver with a hundred." If cooling is tuned
for Class 5, the mechanic never fires at Class 1–2, i.e. it never fires during the only ranks
where the player is aiming. **The heat mechanic cannot exist at any rank under this growth
curve.** And "cool" being a *player hand job* at Chief is not merely hard, it is 12 coils ×
450 °C/min of dissipation by hand — a job whose required rate exceeds any plausible
seconds-of-hands budget by orders of magnitude.

**Prescription.**

- Make coil heat a **per-tube resource the player allocates**, not a rate the player fights.
  Each driver has a duty cycle; a **cooling loop** is a purchasable fitting with a stated
  capacity in °C/s that the player distributes across tubes (a physical valve manifold on the
  wall — good instrument, good wall-space cost, `SCC.9`). Chief's job becomes *deciding which
  four of twelve tubes get the cold*, which is a judgement, servicing `FUN.1`'s fix.
- **State the passive cooling rate with units** and derive it, per lane class, from the tempo
  cap in `FUN.5`. Give the number: e.g. 0.8 °C/s baseline, +1.2 °C/s per loop, three loops max.
- Keep the 9 °C/shot and the 75 °C threshold — they are good, legible constants. It is the
  *dissipation side* that is missing, and its absence is what breaks.

---

### `FUN.7` — **Ammunition choice is decided at Class 1 and never again: SABOT and CANISTER cost more than the run pays**
**Severity:** major · **Attacks:** Table 2, §2's "signature → which ammunition," `SCC.9`

**Evidence.** Table 2 crate prices, reduced to ₣/round: **SLUG ₣ 0.80, SABOT ₣ 5.50, CANISTER
₣ 5.42.** Sabot and canister are ~6.8× slug. §7 states consumable prices are flat and only
consumption rises. Cost of ammunition at one round per rock — no misses, no fragments, i.e. the
*floor* — as a share of the run's typical net:

| Class | Rocks (mid) | Net | SLUG | SABOT | CANISTER |
|---|---|---|---|---|---|
| 1 | 45 | ₣ 90 | 40% | **275%** | **271%** |
| 2 | 205 | ₣ 500 | 33% | **226%** | **222%** |
| 3 | 950 | ₣ 3,000 | 25% | **174%** | **172%** |
| 5 | 24,000 | ₣ 110,000 | 17% | **120%** | **118%** |

**Why it fails.** SABOT or CANISTER as a primary load is **net-negative at every lane class in
the game, including Class 1.** Sabot's 40% wider lead tolerance is the mechanical reward for
`FUN.1`'s long-range commit — the game's headline skill expression — and it is priced out of
existence before the tutorial ends. Canister, "needs no lead skill," is the accessibility ramp,
and it is the most expensive round per rock. So §2's three-way lane read collapses to a two-way
(length, clause), and Table 2 becomes flavour text: the answer is always slug, garnished with a
handful of sabot for special occasions the player will hoard and never spend.

There is a second half to this. `SCC.9` says wall space is finite and every upgrade consumes it.
Class 5's slug consumption is **480 crates** of 50. The room is 2.4 × 3.1 × 2.0 m — 7.44 m²
floor, 14.88 m³ *gross*, before the player, the console, the locker, the chair and twelve
tubes. 480 crates would need to be 0.031 m³ each (a 31 cm cube of dense slugs) to fill the
entire room volume with nothing else in it. At the top of the ladder the packing problem is not
tight — it is **impossible**, which means it must silently stop being modelled, which means
`SCC.9`'s falsification test ("a fully-upgraded Mk III has spare capacity") is the wrong test:
the real failure is that ammunition stops being a physical object.

**Prescription.**

- **Reprice on effect, not on crate size.** Slug ₣ 0.80/rd, sabot ₣ 1.40/rd, canister
  ₣ 0.50/rd-equivalent but each canister round covers a *cluster* (so ₣/rock is competitive
  against Class I–II swarms). Target: no round type exceeds **~12% of typical net** when used as
  the primary load, so all three are always affordable and the choice is tactical.
- **Make canister the volumetric answer.** One canister round consumes one feed cycle and clears
  a cluster of small rocks. That is how Class 4–5 rock *counts* get serviced without 24,000
  individual feed events, and it is how the stowage problem resolves: 24,000 rocks at an average
  of 4 rocks/round is 6,000 rounds, 120 crates, ~1.5 m³. Still a packing problem, now a
  *solvable* one.
- **State the stowage volume per crate, in m³**, in a table, and give the room's usable stowage
  budget as a number. `SCC.9` is currently unfalsifiable because no volume is ever stated.

---

### `FUN.8` — **Freight has no sink, so the entire retention model is denominated in a currency that stops mattering**
**Severity:** major · **Attacks:** `SCC.12`, `SCC.10`, `SCC.13`

**Evidence.** Three currencies (§7): Freight (income), Standing (per-lane, 0–100, gates
contracts, "decaying slowly"), Marks ("awarded only at rank-up"). Net/base ratio is 0.69–0.75
at every class — the player keeps ~70% of every run. There are ~55 purchasable fittings (§10)
and prices are flat while income grows ×1,222. `SCC.12` makes the *only* real-time retention
hook "fuller shelves, cheaper crates and a wider lane board."

**Why it fails.** After Class 2, money is not scarce and never becomes scarce again: income
grows ×1,222, prices are flat, there are 55 things to buy once, and wall space (`SCC.9`) stops
you buying more anyway. So the binding constraint is **wall space**, and the retention hook is
paid in **money** — *"cheaper crates"* is a discount on something the player has infinity of.
`SCC.12`'s falsification test ("retention collapses without a balance-based reason to reopen")
is likely to be met, and the substitute on offer has no purchase on the player's actual scarcity.

Two smaller breaks in the same system:

- **Standing decay contradicts `SCC.12`.** `SCC.12` says time away gives *better options*.
  Decaying per-lane Standing means time away gives *worse options*. One of these is wrong, and
  the decay is also the only mechanic in the game that punishes not playing — in a document
  whose thesis is low-stress. §7 also never says how Standing is earned.
- **The advance has an undefined edge.** "A net-negative run is covered by a guild advance
  repaid at 10% of subsequent fees, and it cannot compound because no second advance issues
  while one is outstanding." So: what happens when a player goes net-negative *while an advance
  is outstanding*? Either the balance goes truly negative — a fail state, breaking `SCC.13` —
  or the shortfall is silently forgiven, which makes money free and confirms the paragraph above.
  The document must pick.

**Prescription.**

- **Give Freight a permanent sink denominated in the scarce resource.** Two that fit the
  fiction: **(a) rent on wall space** — the guild leases the can, and additional mount points /
  a bulkhead reconfiguration cost a large, repeatable ₣ sum, so ₣ converts into the thing that is
  actually scarce; **(b) upkeep** — every fitting has a per-transit servicing fee that scales
  with fitting count, so a maximally-outfitted can costs real money to keep, and "how much
  console do I want to pay for" becomes a standing decision. (b) also makes the wear layer and
  the cleaning service in §9 part of the economy rather than pure flavour.
- **Move the restock hook onto the scarce axis.** Time away should restock **rare fittings and
  lane offers**, not discount crates. A day away → an unusual instrument is on the slate today
  only. That is an options hook a player with infinite money still wants.
- **Cut Standing decay, or make it the thing `SCC.12` promised**: Standing *rises* passively on
  lanes you have flown, so returning after a break opens something new. Same mechanic, opposite
  sign, no contradiction.
- **Resolve the advance edge case in one sentence**: I'd say the second shortfall is absorbed by
  the guild as a Standing hit rather than a ₣ debt — it keeps `SCC.13` true and gives Standing
  a job.

---

### `FUN.9` — **SLOW is free, dominant, and doubles the session; the accessibility knob breaks the only difficulty axis**
**Severity:** major · **Attacks:** `SCC.1`, `SCC.13`, §10's Steam Deck target

**Evidence.** §8: "a permanent **SLOW** setting scaling simulation rate 1.0× to 0.5× with no
score, payout or achievement penalty." `SCC.1`: every difficulty knob is a knob on
work-available over hands-available.

**Why it fails.** If the game's sole difficulty axis is work per second divided by hands per
second, then halving world rate at fixed hand speed **exactly halves the difficulty**, for free,
permanently, with full payout and full achievements. It is not an accessibility option; it is a
strictly dominant strategy that any optimising player will leave on forever, and its existence
means the game's tuned difficulty is the *easy* half of the range. Every balance number in the
document — 18%, ₣ 110,000 net, eight fault types, one pair of hands — is quietly meaningless
because the player can buy a 2× hands multiplier from the options menu at no cost.

And it makes the session problem worse, not better: 0.5× turns a 40-minute Class-5 transit into
**80 minutes of wall clock**. The players who most need the option are handed the longest,
least-interruptible sessions in the game (see `FUN.15`), on a handheld (§10).

**Prescription.** Split the one knob into two, and price one of them:

- **TIME DILATION (accessibility, free, no penalty):** slows *everything* — world **and** the
  player's hands, repair timers, travel, feed cycles — by the same factor. Difficulty is
  unchanged because the ratio in `SCC.1` is unchanged; only the input-timing demand drops. This
  is the honest accessibility feature and it should be free.
- **LANE TEMPO (difficulty, priced, no shame):** a per-contract density setting. A 0.5× tempo
  lane has half the rocks, ~half the fee, and finishes in the **same wall-clock time**. Payout
  scales with content, not with skill, so nobody is penalised for choosing it and nobody gets a
  free multiplier. Achievements stay available except for the explicitly labelled "Old Can"
  hardest tier, which is already the document's home for that.
- Keep free pause exactly as is — that one is right.

---

### `FUN.10` — **The endgame is an uptime-scored vigilance task — the exact Bainbridge trap the document cites — and it has no ending**
**Severity:** major · **Attacks:** `SCC.4`, §10 scope, `REF.14`

**Evidence.** §10: "Six to twelve hours to Chief, then unbounded: endless Class-5 lanes scored
on uptime." Table 4: Chief's hands "keep the suite fed and alive"; binding constraint "uptime."
`REF.14` (Bainbridge) is cited as "the spine of `SCC.4` and its strongest opponent."

**Why it fails.** Two problems, and the document walked into both with its eyes open.

*The score function is a vigilance metric.* Uptime measures the operator's ability to notice and
respond to degradation over long periods. That is the single most fatiguing and least intrinsically
rewarding task type in the human-factors literature — the vigilance decrement is the *reason*
Bainbridge's paper exists. The document cites her to defend the inversion, then makes her failure
mode the endgame's win condition. `REF.14`'s "steal" note claims `SCC.6` (permanent override) is
the answer, but override is an *option*, and `FUN.1` shows the optimal player never exercises it.
An unexercised option is not a defence against skill decay.

*There is no terminus.* No ending, no credits, no last lane, no stated final beat — and `SCC.10`
has removed prestige, `SCC.12` has removed offline accrual, and the numbers stop growing
(`SCC.11`). A cozy game may legitimately have no ending, but this one has no ending *and* no
loop that renews itself, so the player's exit is "I got bored," which is the worst version of
finishing a game you liked.

**Prescription.**

- **Score the endgame on the thing skill controls, not on machine survival.** Rounds-per-rock,
  fragmentation rate, and *earliest clean commit range* — all three rise with mastery, all three
  are the player's doing, none of them is vigilance. Uptime becomes a *constraint* (below X
  uptime the contract voids) rather than the score.
- **Give the endgame a shape, not a treadmill.** The document already has the material:
  **the lane board as the long game.** Fourteen hand-authored lanes, each with a personal best
  and a "flown in a Mk I" flag; a rotating hardest contract; a completion state that is *the
  chalk slate full* — every lane annotated in the player's own hand. That is a terminus made of
  the coziness thesis rather than of numbers, and it is the ending this game should have.
- **State a credits moment.** The last delivery of a Chief's licence run, the hatch opening, the
  camera *still not cutting*. Write it down. A game with no stated ending ships without one.

---

### `FUN.11` — **The variety pool shrinks exactly as the ladder takes the shooting away**
**Severity:** major · **Attacks:** `SCC.4`, §10 scope

**Evidence.** §10 ships **8 failure modes, 3 ammunition types, 4 driver models, 14 lanes across
5 classes** (≈ 3 lanes at Class 5). Table 4 moves the player from aiming (unbounded skill,
per-rock decisions) to "keep the suite fed and alive" (8 fault types on a loop).

**Why it fails.** At Rider the moment-to-moment variety comes from the shooting: every rock is a
distinct bet on commit range, so the content is effectively infinite and generated by the
player's own judgement. At Chief the shooting is gone and the moment-to-moment variety is the
fault table — **eight repair procedures**, of which `FUN.7`'s slug monoculture and `FUN.6`'s
dead heat model may remove two more. Hours 6 through 12+ are spent cycling eight animations
across three lanes. This is content contraction along the progression axis, which is the
opposite of what a 12-hour-plus game needs, and it is a *scope* consequence of `SCC.4` that §10
does not acknowledge: the document budgets for the early game's variety and spends the late
game's variety on nothing.

**Prescription.**

- **Fault variety must scale with rank.** Budget for **~20 fault modes**, gated by rank and by
  fitting count — automated systems bring their own failure taxonomy (lay-computer drift, feed
  desynchronisation between paired tubes, manifold vapour lock, a cooling loop that reports the
  wrong tube's temperature). Every fitting the player bolts on should bring at least one new way
  to go wrong; that is what makes `SCC.11`'s "growth in instrument count" a growth in *content*
  and not just in surface area. Combine with `SCC.7`: automated systems that lie are the richest
  late-game material the design has and it is currently unused.
- **Compound faults, not just more faults.** A fault whose repair *requires* another system to
  be offline for 20 s is a decision; a fault with a fixed 12-second hold is a chore. At Chief
  every fault should have a second-order cost the player chooses how to pay.
- **Re-budget §10.** If the late game is the long game, more than ~3 Class-5 lanes must exist,
  or lane signature must be a generative axis with stated parameters (density, mass mix, closure
  distribution, clause) so lanes are authored *combinatorially*. Say which, and give the
  parameter list.

---

### `FUN.12` — **The fiction stops justifying a human aboard at exactly the rank the design celebrates**
**Severity:** major · **Attacks:** `SCC.4`

**Evidence.** §1 establishes the premise precisely: "insurance pays on condition. So the guild
puts a person inside." §6 then installs a lay computer that aims better than a person can at
twelve tubes and autoloaders that feed within 18% of a person's hands.

**Why it fails.** The premise is *economic* — a rider is aboard because a rider improves arrival
condition enough to beat their cost. By Chief the can contains a machine that aims and machines
that load; the fiction's own logic says the guild should bolt in a third machine and skip the
life support, the scrubber cartridges, the kettle and the wage. The player is a Chief whose job
the story cannot explain. This is not pedantry: the brief's demand is that the inversion **feel
like promotion**, and a promotion whose in-world justification has evaporated feels exactly like
being kept on out of sentiment. §6's three mechanical guarantees are all about numbers; none of
them tells the player *why the guild still needs them*, which is the question a player asks the
moment the machine takes the trigger.

**Prescription.** Give the licensed human a role no machine can hold, and make it diegetic and
mechanical:

- **The licence is the insurable instrument.** A can flown without a licensed rider aboard is
  uninsured — so the rider's signature on the condition report *is* the product. Make this a
  mechanic: at arrest the player **signs off the manifest** on the clipboard, choosing what to
  declare (that seep you patched twice, the dark sensor tile). Honest declarations cost fee and
  build Standing; optimistic ones pay now and cost later when the receiving station's survey
  disagrees. That is a decision only a person can make, it lands at the end of every transit
  forever, it gives Standing a job (`FUN.8`), and it gets *more* interesting at Chief because
  there is more machinery whose true condition only the rider knows (`SCC.7`).
- **State it in §1 and pay it off in §6.** One sentence in the premise ("a machine cannot hold a
  licence, and only a licence-holder's word on condition is insurable") converts the whole
  inversion from tolerated to *legally load-bearing*.

---

### `FUN.13` — **Red as the sole alert channel fails ~8% of male players, and audio-first fails another cohort**
**Severity:** major · **Attacks:** `SCC.14`, `SCC.8`

**Evidence.** `SCC.14`: "No red anywhere in art, lighting, UI, props or store presence except as
a fault indication. One red lamp in a dim amber room replaces an alert system." §9: two light
sources, the amber cabin lamp and phosphor green, "plus fault lamps." `SCC.8`: every failure
sounds 1–3 s before any instrument shows it, with "positional captions" as the non-hearing path.

**Why it fails.** The design's two alert channels are **hue** and **sound**, and it has removed
every redundancy from both.

- A **red lamp in a dim amber room** is the textbook worst case for deuteranopia and
  protanopia — red and amber are the confusion pair, at low luminance, with hue as the only
  differentiator. `SCC.14` deliberately strips the redundancy that would save it: red appears
  nowhere else, so there is no learned red-elsewhere, and the fault lamp differs from its
  neighbours in *hue only* by design. `SCC.14`'s falsification test ("players fail to react to a
  single red lamp in isolation") will be met by roughly 8% of men and 0.5% of women, which is
  not an edge case — it is a review-score problem and, on some platforms, a certification one.
- **Captions are a fallback, not a channel.** `SCC.8`'s whole claim is a 1–3 s *lead* over the
  instruments; a caption at the instrument arrives at the instrument, in the periphery, in a
  room with 40 instruments, and the player must be *looking* to get the lead. Its own test
  ("captioned play is measurably worse") is the likely outcome as written.

**Prescription.** Keep `SCC.14`'s discipline — it is a good idea — and add non-hue redundancy so
it survives contact with real eyes:

- **Fault lamps get a second, non-colour dimension: they *flash*, at a fault-specific rhythm,
  and everything else in the room is steady.** Motion in a still panel is pre-attentive and
  colour-blind-safe. A slow double-pulse is a breach, a fast stutter is electrical: now the lamp
  bank carries *identity* as well as alarm, and it does so through a channel every player has.
  This is also more `REF.16`/DSKY-authentic than static red.
- **Shape, per `REF.16`'s lamp bank.** Fault tiles are a distinct silhouette (a notched corner),
  so a dark-adapted or colour-blind player reads the *board*, not the hue.
- **Promote captions to a real channel:** a **fault strip** — one line of the Log (Cluster D)
  that spells the sound in words at the moment the sound plays, in a fixed location the player
  learns to watch. Same latency as the audio, same 1–3 s lead, no hunting. Then `SCC.8` is true
  for deaf players rather than approximately true.
- Add a claim: *no alert is ever carried by hue alone.* That is the claim `SCC.14` should have
  been paired with from the start.

---

### `FUN.14` — **There is no onboarding, no first transit, and no account of how a player ever learns lead**
**Severity:** major · **Attacks:** `SCC.3`, `REF.1`, `REF.5`

**Evidence.** The document has ten sections about systems and zero about the first ten minutes.
`REF.1`'s steal: "ship six instruments the player does not fully understand, and no tutorial box
about them." `REF.5`'s: "this console must be fluent inside twenty minutes." `REF.16`'s: a
DSKY-style verb/noun bearing pad. Those three are in tension and the document never resolves it.

**Why it fails.** The core verb — infer closure rate from a printed trend line, convert it to a
lead value, punch it into a six-key pad, and commit at a range you judged from pip brightness —
is a **four-step chain of inference with no direct feedback**, in a game where the result comes
back "only as a change in the pip." A player who misses cannot tell whether their range read,
their slope read, their lead arithmetic, or their timing was wrong. That is the classic
unlearnable-skill topology: no error signal decomposition. "No tutorial box" is a fine
commitment, but the document must then say *what teaches instead*, and it says nothing. This is
the difference between the game being difficult and the game being opaque, and it decides whether
anyone reaches Class 2 at all.

Compounding it: Class 1 is 6 minutes with 30–60 rocks across 2 drivers — one rock every ~8
seconds. The first transit is the entire tutorial surface, and it is 45 attempts at a skill with
no feedback decomposition.

**Prescription.**

- **Write §0: The First Transit.** Beat by beat, minute by minute, six minutes, naming which
  instruments exist on the wall at t=0 (I'd ship **four**, not six: Bearing Strip, Closure Tape,
  Way Drum, Pressure Column) and which arrive as purchases. This is the section a small team
  most needs and it is entirely absent.
- **Decompose the error signal diegetically.** The Closure Tape is the answer and the document
  hasn't noticed: after a shot, **print the shot's own solution on the tape as a mark next to the
  rock's actual track.** Two marks, side by side, on paper the player can hold — "I led it here,
  it was there." No tutorial, no modal, no number: a physical artefact that teaches lead by
  showing the miss. This is the best possible fit for the game's own idiom and it is free.
- **The first three lanes should be authored as a teaching sequence** with stated intent: lane 1
  single large rocks at long spacing (learn brightness → range), lane 2 constant-closure pairs
  (learn the tape's slope), lane 3 a cluster (learn canister and the one-two). Say so.
- **Open question inside this finding:** is the 24-pip strip learnable at all without a
  positional display as scaffolding? The experiment that settles it is cheap and should be run
  before anything else in this document is built: **a paper/2-minute prototype of Cluster B
  only** — strip, tape, dust counter, a fire button, no room, no art — given to eight people
  cold, measuring time-to-first-clean-break and whether clean-break rate improves over 30
  minutes. If it does not improve, the game's central verb does not exist and every other
  finding here is moot.

---

### `FUN.15` — **No session or save model, and 40-minute atomic transits contradict the handheld target**
**Severity:** major · **Attacks:** §10 scope, `SCC.13`

**Evidence.** §10: "PC first… Steam Deck verified at ship." Table 5: transits run 6 to 40
minutes. §8 offers free pause. The document never states whether a transit can be saved,
suspended, or resumed, or what happens if the player quits mid-field.

**Why it fails.** A relaxing game's most important interface is the one that lets you stop. As
written, Class 5 is a **40-minute commitment that cannot be broken** (80 with SLOW, per
`FUN.9`), on a handheld whose entire usage pattern is 10-minute sessions and sleep-mid-play. The
document has removed every other way to engage — no offline accrual (`SCC.12`), no idle layer,
no prestige (`SCC.10`) — so the *only* way to play this game is a contiguous block of 6 to 40
minutes. That is a harder ask than most action games make, in the genre that makes the softest
asks. And "there is no game-over screen in the product" (`SCC.13`) is quietly false if quitting
mid-transit loses the run.

**Prescription.**

- **State it as a claim: a transit is fully suspendable and resumable at any instant, including
  mid-field, including on system sleep.** Deterministic simulation with a serialisable world
  state; write it down as an engineering requirement in §10 because it constrains how debris is
  generated (seeded, replayable) and it is cheap if designed in and near-impossible if retrofitted.
- **Make lane length a player-facing filter at the berth**, in real minutes, with the board
  sortable by it. §2 already calls length one of the three reads; make it a *first-class* one.
- **Add a short-lane tier at every class**, so the top of the game is reachable in 12-minute
  sittings at lower fee. This costs nothing and is the difference between "I play this on the
  couch" and "I need to schedule this."

---

### `FUN.16` — **`SCC.7` and `SCC.8` contradict each other on sensor death**
**Severity:** minor · **Attacks:** `SCC.7`, `SCC.8`, Table 3

**Evidence.** `SCC.8`: "**Every** failure sounds 1–3 seconds before any instrument shows it."
Table 3, Sensor death: tell = "a tile goes dark, **no sound at all**." `SCC.7`: "a dead sensor
goes dark rather than red. The game never announces either." §3 Cluster A makes the same point.

**Why it fails.** These cannot both be true, and the conflict is not cosmetic: `SCC.8` is the
claim that the mastery curve is auditory, and the one failure the player most needs early
warning of — losing a sensor, i.e. losing information permanently, the run's only irreversible
state per §8 — is the one the document explicitly makes silent. A reader building from this
document does not know which claim wins.

**Prescription.** Amend `SCC.8` to state the exception and make it deliberate: *"Every failure
sounds first, with one designed exception: sensor death is silent, because the game's only
irreversible loss should be discovered rather than announced."* Then give it a **second-order**
tell that is fair — the segment's neighbouring readings stop agreeing with each other, so a
player who cross-references (`SCC.7`'s late-game skill) notices within ~10 seconds and a player
who doesn't finds out at arrest. That converts a contradiction into the best expression of
`SCC.7` in the game.

---

### `FUN.17` — **Fragmentation scoring is ambiguous, and one reading makes deliberate fragmentation optimal**
**Severity:** minor · **Attacks:** Table 1, §4

**Evidence.** Table 1: clean break = `1.00 × mass value`; fragmentation = "splits into two dimmer
adjacent pips," `0.60 × each`. §4 calls fragmentation "the design's favourite failure: not
punishment, but *more game*."

**Why it fails.** "0.60 × each" has two readings and the document picks neither. If it is 0.60 ×
the **parent's** value twice, fragmenting pays **1.20×** a clean break — deliberate fragmentation
becomes the optimal scoring strategy, at the cost of one extra round (₣ 0.80) and some hull risk,
and the game's headline skill (clean breaks at long range) is a *worse* play than sloppy
close-range shooting. If it is 0.60 × each **child's** value and children sum to the parent,
fragmentation pays 0.60× and is a straightforward penalty — which contradicts "not punishment."
Either way, a scoring rule that can be read as "the failure state pays 20% more" must not ship
ambiguous.

**Prescription.** State it as: fragments carry the parent's mass split between them, and each
fragment scores `0.60 ×` **its own** mass — so a fragmented rock fully cleaned pays `0.60 ×`
the parent, a real 40% penalty. Then deliver §4's "more game" promise through the *cost side*
rather than the score side: fragments are cheap to break (Class I–II, canister-friendly) but they
are two more feed cycles, two more bearings, and a cone that is already inside your commit
window. That is more game and a worse outcome, which is what the sentence was reaching for.

---

### `FUN.18` — **`SCC.2` forbids the only asset the market recognises, and the document never accounts for it**
**Severity:** open question · **Attacks:** `SCC.2`, §10

**Evidence.** `SCC.2`: "no external view, ever, including in marketing… no shot of the can from
outside in any trailer or screenshot." §10's cut list: "not in the trailer, not on the store
page. If a player has seen the can from outside, the game lied."

**Why it fails — or might not.** I genuinely do not know whether this is fatal, which is why it
is an open question rather than a finding. The design integrity argument is correct and I would
not weaken the constraint. But a space game whose store page cannot show a spacecraft has to
sell a **static instrument panel** as its hero asset, in a market where the first-second read of
a capsule image decides wishlists. The document treats `SCC.2` purely as a purity commitment
and never asks what the capsule art *is*, what the 6-second GIF shows, or what the verb looks
like to someone who has never played. It is also worth noting `REF.3` (Iron Lung) — cited as the
proof that a windowless vehicle is legible — sold substantially on *dread and a monster*, i.e. on
exactly the affordance this game refuses, so the reference does not carry the marketing claim it
is doing double duty for.

**The experiment that settles it.** Cheap and worth running before production: build **three
capsule candidates and one 8-second loop** from the console alone — the dim amber room with one
red fault lamp; the Closure Tape printing; the hands-on-a-coil-swap while the strip lights up —
and run them as paid impressions against a control that includes an exterior shot. Measure
click-through. If the console-only variants land within ~25% of the control, `SCC.2` is safe and
should stay absolute. If they collapse, the honest resolution is **not** to break `SCC.2` in the
game but to buy a marketing-only concession the document must name in advance and defend: e.g.
the trailer may show the *catcher station's* archive footage of a can arriving, as a diegetic
artefact the player also sees in-fiction — or the constraint stays absolute and the marketing
budget goes to the sound, which is 25% of the production budget and the most distinctive thing
the game has.

**Regardless of the result:** §10 must gain a paragraph naming the hero asset, the store-page
verb, and the one 6-second loop. Right now the document's most commercially consequential
constraint has no plan attached to it.

---

## Priority note — if only three things get fixed

1. **`FUN.1` + `FUN.4` together: rebuild the automation inversion.** Delete the 18% cycle-rate
   bonus, give the lay computer a competence envelope that leaves long-range commits human-only
   and a policy surface the player tunes live, re-trigger the inversion on lane class rather than
   driver count, and change the manual-equivalent readout to measure rounds-per-rock instead of
   throughput. This is the pitch's sharpest idea and in Draft One it is a demotion with a
   counter on the wall. Nothing else in the document matters if the second half of the game is a
   support role for a machine that shoots better than the player.

2. **`FUN.2`: fix the Bearing Strip's saturation, in the growth table.** Either scale bearing
   resolution as a purchasable instrument (24 → 96 pips, which also makes `SCC.11` mechanically
   real) or cut Class 4–5 rock counts by ~8× and move income growth to rock value. Adopt a
   stated rocks-per-pip ceiling that every lane class is authored against. This one fix also
   repairs `FUN.5` (tempo), `FUN.6` (heat), and `FUN.7` (consumable volume) — four of my majors
   are downstream of one over-ambitious column in Table 5.

3. **`FUN.14`: write §0, The First Transit, and put the shot's own solution on the Closure
   Tape.** The document is strong on systems and silent on how a human ever becomes fluent in
   them, and the core verb currently has no error-signal decomposition. Run the Cluster-B-only
   paper prototype before building anything: if the strip is not learnable, findings 1 through
   13 are academic.

**Honourable mention, cheap to fix, embarrassing to ship:** `FUN.13`'s hue-only fault alerting
(add flash rhythm and tile shape — two lines of design, keeps `SCC.14` intact) and `FUN.9`'s
free SLOW multiplier (split into time dilation and lane tempo). Both are small edits with
outsized consequences.

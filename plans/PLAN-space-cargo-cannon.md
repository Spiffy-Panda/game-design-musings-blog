# PLAN-space-cargo-cannon — Space Cargo Cannon (SCC)

**Status: the musing shipped 2026-08-12; an MVE build is in flight.** The authored chain is
complete and the musing is registered and visible. Since then the design has been taken off the
page and into a playable slice — see **In flight** below. The fourth-draft items at the bottom
remain optional follow-ons, and the MVE has been adding to them rather than closing them.

A relaxing incremental inside a windowless cargo pod fired station to station — camper-cozy, not
pastel-cozy. The musing's subject is **the document**: one GDD written three times under two
critics per round, all drafts kept.

Deliverable folder: `../space-cargo-cannon/` (HTML-first). Nav spec:
`../space-cargo-cannon/SPACE-CARGO-CANNON.md`. Chain brief:
`../space-cargo-cannon/AUTHORING-CONTRACT.md`.

## Done

- [x] **`SCC.M1` — Draft One** (`gdd-v1.html`). Honest first pass written as if final, no critique
      in hand, author instructed not to plant flaws. `SCC.1`–`SCC.14`, `REF.1`–`REF.17`.
- [x] **`SCC.M2` — Critique round 1**, two critics in parallel, blind to each other.
      Form `FRM.1`–`FRM.17` (1 blocking); function `FUN.1`–`FUN.18` (4 blocking).
- [x] **`SCC.M3` — Draft Two** (`gdd-v2.html`). Retires `SCC.5`, adds `SCC.15`–`SCC.21`,
      `REF.18`–`REF.20`; §11 dispositions all 35 round-1 findings.
- [x] **`SCC.M4` — Critique round 2**, both critics also auditing Draft Two's dispositions.
      Form `FRM.18`–`FRM.30` (0 blocking); function `FUN.19`–`FUN.33` (3 blocking).
- [x] **`SCC.M5` — Draft Three** (`gdd-v3.html`), the standing version. Adds `SCC.22`–`SCC.26`,
      `REF.21`–`REF.22`; dispositions round 2 and **re-dispositions** three round-1 rows.
- [x] **`SCC.M6` — The critique archive** (`critiques.html`). All four reports verbatim, every
      finding anchored, round-2 audit tables preserved. Raw sources kept in `critique-sources/`
      as provenance for the verbatim claim.
- [x] **`SCC.M7` — The soundboard** (`soundboard.html`). From-scratch Web Audio engine: 44 sounds
      / 128 states, 11-layer seeded non-looping bed, offline self-test 144/144.
- [x] **`SCC.M8` — Hub, registry, docs.** `index.html`, nav spec, README, `MUSING-CONFIG.json`
      entry (emblem + theme + four sublinks, `hidden: false`), landing row verified.

## In flight — the MVE (`SCC.M9`)

**Started 2026-08-12, at Panda's brief.** A **Minimal Viable Experience**: one Class-1 transit at
Rider rank, six minutes, seated, hands on the drivers, every other readout running. Spec:
`../space-cargo-cannon/MVE-SPEC.md` (`MVE.1`–`MVE.41`). Build: `../space-cargo-cannon/prototype/mve/`.

Panda's sequence, run as a loop: iron out the gameplay limits → **HITL** → world-space screen
design → deploy onto a copy of the tin can → **SELECT** the most glaring absence → write the
simulation → wire it → **HITL** → goto SELECT.

- [x] **`_S.1` Gameplay limits.** `MVE-SPEC.md`, now Draft 3. Function-critiqued before the gate;
      4 blocking findings, three of them the same defect the GDD's own round 2 caught (a number
      presented as derived that was an input). All withdrawn rather than repaired quietly.
- [x] **`_S.2` HITL.** Six questions settled (§11). Seated MVE, designate-on-the-strip, forward-only
      dev chrome, `prototype/mve/`, and brief drift accepted on the record.
- [x] **`_S.3` Screen design.** Two specs: the Closure Tape (log-length marks → tip-columns → lean
      off plumb, read against chalked parallels as a *parallelism null*) and the control surfaces
      (three-register strip, no selected driver, armrest firing pads that latch during recovery).
- [x] **`_S.4` Deploy.** `mve-run.html` — interaction layer, player fire replacing auto-fire, the
      tape rebuilt, Class-1 lane. Verified live; recovery interlock and BOOST gating confirmed.
- [x] **`_S.5` SELECT** → **the shot outcome is a coin flip.** Every input is real and the result
      still ignores all of them.
- [ ] **`_S.6` The aiming simulation** — `MVE.12`'s equation, both currencies of the commit bet,
      fragmentation spawning, heat's signed bias on the lead, the 40% strike rate, and a
      Monte-Carlo acceptance test against `MVE.35` (a dial-parker must stay under ~50% clean).
- [ ] **Panel B re-litigation** — the tape and the controls both claimed panel B; the strip lost.
      Ruled by Panda to be re-laid-out as a whole rather than inherited.
- [ ] **`_S.7` Wire it**, then **`_S.8` HITL**.

**What the MVE cannot test** (`MVE.33`): the automation inversion, the pitch's most distinctive
idea. An MVE of a game about being promoted off the trigger is the part where you are still on it.
It tests §0's gate (does the central verb exist?) and is silent on §6's (does losing it feel like
promotion?).

## Superseded — the MVE line is set aside (`SCC.M10`)

**2026-08-14.** Panda called it after the MVE worked: *"I feel like the game is still too
complicated… it should be very simple to see it and know instantly what to do."* Reading a closure
rate off a paper tape is an interesting verb and a flight sim. `_S.6`–`_S.8` above are **parked, not
cancelled**; `MVE-SPEC.md` and `ONRAMP-SPEC.md` are **history now, not requirements** — read for the
reasoning, not the rules. `prototype/mve/` is kept intact beside the new line.

**The replacement** is `prototype/tincan-pd.html` — the same room, a 9:16 point-defence field on the
forward screen, all control on the console. **`Don't worry about the gdd right now`**: the `SCC.n`
claims no longer bind this work. Keep the fiction (sealed pod, no exterior view, everything as
instrumentation, warm and cozy) and drop the rest unless it earns its place. There is no spec
document for this line. `../space-cargo-cannon/HANDOFF.md` was the closest thing; it is **✅ complete
and discharged as of 2026-08-15** and is now a record rather than a prompt. The current
agent-navigation document is `../space-cargo-cannon/prototype/scc/ARCHITECTURE.md`, which carries the
layer law and the four contracts the unified build is held to.

## In flight — the servicing mechanisms (`SCC.M11`)

**2026-08-14/15.** The three things that get you out of the chair, drawn and then built.

- [x] **`_V.1` The plates.** `prototype/sketches-servicing.html` — the welder and hull cracks, the
      ceiling breech heads with clip eject, the six-station carousel. Page mnemonic `SKS`;
      `SKS.1`–`SKS.10` are the questions the drawings raise and do not answer.
- [x] **`_V.2` The model bench.** `prototype/servicing-viewer.html` + `prototype/servicing/` — all
      four mechanisms as three.js geometry at room scale, one ES module each, with a scrubbable
      clock and a **thrust / micro-g** toggle because `SKS.3` is deliberately still open. Building
      them found what reading the plates did not: the rib clash at `z +0.340` is real in 3-D and not
      marginal; the catch stirrup as dimensioned arrests the clip with 0.107 still up the bore; the
      carousel's `LOOKING AFT` caption contradicts its own withdrawal arrow.
- [x] **`_V.3` The seated reload route — "the trickle."** Panda's direction: reloading specifically
      must have a seated path, because it is what you need while the guns are firing. **Standing
      gives you a magazine; seated gives you a drip** — a clip pushed into a console feed port
      trickles rounds up a chute at 0.70 s each against the gun's native 0.42 s, so the gun is never
      dead and never full-rate. Costed in `utils/python/scc_trickle_budget.py`.
- [ ] **`_V.4` Decide `SKS.3` — does the pod have gravity?** Deliberately held open; the bench models
      both. Still "the biggest one".
- [ ] **`_V.5` The cold-start latency.** The chute holds ~44 rounds, so first-round arrival is
      12.6 s (stbd) / 18.0 s (port). The pipe is itself a magazine. **Accepted by Panda 2026-08-15**;
      left as a known cost rather than designed away.
- [ ] **`_V.6` The pressure boundary.** The trickle route connects cabin air to the pumped-down
      breech chamber. **Deliberately handwaved by Panda 2026-08-15** and stays handwaved until they
      say otherwise. Not an open problem — a recorded decision.

**What the bench changed about the reach argument.** `REACH = 0.75` is **not a build constant** —
`tincan-pd.html` has no such value; it is an assumption from the plates, like the 1.010 shoulder.
Measured against it, every control the game already requires you to work from the chair sits
**1.16–1.32 m** from that shoulder, so lateral distance was never what decided anything. And at the
**breech face** (y 1.800, the plane a hand actually touches — not the ceiling) the standing reach
clears comfortably. See `utils/python/scc_reach_audit.py`.

---

## The unified build (`SCC.M11`)

**2026-08-15.** Panda's direction: unify the three prototypes into **one integrated app**, a **hard
engine-agnostic split**, originals **kept frozen**, and verification limited to what is needed now —
no harness for future work, no parity maintained with the old builds.

Lives in `../space-cargo-cannon/prototype/scc/`. Entry `scc/app.html`; agent nav starts at
`scc/ARCHITECTURE.md`, then `scc/MODULES.md` and `scc/PORTING.md`.

- [x] **`_U.1` Four layers, one direction.** `core/` (simulation, tuning, room dimensions, mechanism
      kinematics) imports nothing outside itself and holds no three.js, no DOM and no unseeded
      randomness; `render/` / `audio/` / `input/` sit outside it and never import each other;
      `app/boot.js` is the only file that sees everything. Enforced by `scc/check-layers.mjs`.
- [x] **`_U.2` The simulation went pure and deterministic.** Seeded RNG with **two streams** — `sim`
      decides outcomes, `look` decides appearance — so a visual change cannot perturb the run. Fixed
      120 Hz step; the old build stepped inside the render callback at variable `dt`, which made the
      shot cycle quantise to the frame rate.
- [x] **`_U.3` The sound met the game.** Four of the soundstage's six triggers had **no source** —
      they came from a deep simulation the point-defence pivot deleted. Re-derived from the wedge
      game's own state; the catalogue in `core/events.js` is the record of what maps to what.
- [x] **`_U.4` Hull damage is located, not counted.** The game tracked a cumulative `platesLost`
      integer; the soundstage needed facets. Eight addressable facets restored, so a strike lands
      somewhere and the room can show it.
- [x] **`_U.5` The clip is modelled once.** It had been drawn three times in three frames.
- [x] **`_U.6` Deduplication was free.** All three `gui-wireframe.js` copies and all six three.js
      bundles are **byte-identical** — the risk `HANDOFF.md` §7.9 flagged did not exist.
- [x] **`_U.8` A load screen, because black is ambiguous.** *(2026-08-16)* Not about the wait — black
      is also what a bad import map, a missing file and a thrown renderer look like, so the honest
      reading of a black screen was "broken" and it was usually wrong. Markup in the static HTML
      (anything built by the module it covers for cannot cover for that module), fed by `boot()`,
      which now also **draws one frame by hand before returning** so the fade reveals a painted room.
      On failure the overlay stays up and turns red rather than fading to a dead room. The dock is
      inert until wired — found by pressing AUDIO START during the load and having it silently miss
      the gesture.
- [x] **`_U.9` The audio workshop — the one layer with no picture now has one.** *(2026-08-16)* A dev
      mode on `view.mode`, taking over the three forward faces: **A** the 28 sources (8 bed, 16 cues,
      4 stage), **BV** the selected source's node graph, **C** its parameters *and what each is
      linked to*. That third column is the deliverable — half of what makes the audio layer hard to
      hold in your head is that some of those numbers are dead constants and some are driven every
      frame from another file. No fifth contract and no new seam: the catalogue is `audio/workshop.js`
      and reaches `render/`/`input/` by injection through `boot.js`, exactly as the draw files'
      geometry already reaches the hit test. **The rule that shaped it: a number the code uses is
      imported, never retyped** — which is why `bed.js`'s phase tables and `stage.js`'s body modes
      were hoisted out of their closures (values unchanged; all eight gains measured identical).
      The sim keeps running underneath, because a frozen room shows every link at rest.

**Three disagreements the merge exposed**, none visible from inside any single prototype:

- **`SCC.U1` — the seated shoulder.** 1.010 in the trickle, 0.954 in the bench manikin beside it.
  56 mm, and every seated-reach figure the trickle printed was optimistic by it. `core/units.js`
  takes 0.954, the one derived from a body. **Still an assumption, still unmeasured** — this narrows
  `_V.4`'s neighbours but does not close `SKS.3`.
- **`SCC.U2` — the rib depth, and what it does to a known defect.** The room draws the frame rib
  0.055 across the section and **0.022 deep in z**; the bench modelled it 0.050–0.055 deep, and its
  two mechanisms disagreed with each other. So `_V.2`'s rib clash was computed against a rib more
  than twice as deep as the room has: the clash is **smaller than reported but not absent**, and a
  *new* one appears that the old numbers hid — the welder bracket's base plate is drawn flush across
  a rib standing 0.055 inboard, with neither notch nor stand-off. **Not adjudicated; a design call.**
- **`SCC.U3` — the clip cannot be both recessed and proud.** Collapsing three models to one forces
  it: as drawn, its grab ring hangs 0.048 through the closed breech cover. Either the clip seats
  0.060 deeper (contradicting Fig 2.2) or the cover takes a boss. **Open.**

**What is verified, and what is not.** Boots and runs; four mechanisms load; nine panels draw; hull
damage travels sim → event → recoloured facet; the simulation is deterministic (one seed, two runs,
identical 1245-event sequences; a neighbouring seed diverges at event zero); audio runs live with
analyser RMS 0.087. **Not verified:** visual fidelity against the frozen originals (out of scope by
instruction), and nobody has *listened* — signal is confirmed, the mix is not.

- [ ] **`_U.7` The determinism and pose-purity checks live in `scrap_scripts/`, which is gitignored.**
      `scc/check-layers.mjs` and `scc/check-contracts.mjs` are committed; the sim-determinism and
      mechanism-purity sweeps are not, so the two claims above cannot currently be re-run from a
      fresh clone. Either promote them into `scc/` or accept the claims as point-in-time.

## What a fourth draft would address

Nothing here blocks anything; these are the open items the chain left visible rather than tidy.

- **`SCC.O1` — Name the alert tone.** `SCC.16` forbids alerts carried by hue alone, and the
  document never says what the alert *sounds* like. Found by building the soundboard; missed by
  both critique rounds. Either name it, or state that the alert channel is deliberately
  diegetic-only.
- **`SCC.O2` — Close the soundboard's five other inventions**: fragment-cone arrival (`SND.6`),
  bus-hum audibility (`SND.14`/`BED.8`, load-bearing — without it the fuse pop has no pre-echo
  and `SCC.8`'s discrete half fails), closure-tape audibility (`BED.7`), emitter ping rate
  (`BED.9`), and the pump/scrubber pitches (the document commits only the semitone drop).
- **`SCC.O3` — `FUN.33`, still open.** The committed paper prototype tests the Rider's verb;
  nothing tests the Chief's, which is the verb the chain changed most.
- **`SCC.O4` — Split §6.** Draft Three's body is 10,009 words and §6 (progression and the
  automation inversion) is 2,824 of them, against a ~606 average for the other eight sections.
  Draft Three names §6 as the split point rather than trimming it. Round 2 filed no length
  finding and round 1's `FRM.7` length rejection was upheld, so this is a structural choice, not
  a defect to fix under pressure.
- **`SCC.O5` — Residual form items** carried in Draft Three's own disposition table: the 760px
  nav step reduced (41.6 → 35.6px) but not removed, and dark-mode contrast computed from the
  token block rather than re-rendered.

## Notes for whoever picks this up

- **The three drafts are frozen.** Do not edit an early draft to fix what a later one got right.
  A fourth draft is a new file (`gdd-v4.html`), a new row on the hub, and continued handle
  counters — never a rewrite in place.
- Claim, reference, sound and layer numbers are **append-only**; `SCC.5` stays retired.
- The palette amendments in `AUTHORING-CONTRACT.md` §4 are the current values. Both were WCAG AA
  failures that originated in the contract, not in an author — check contrast before adding a
  token, and measure it rather than asserting it.

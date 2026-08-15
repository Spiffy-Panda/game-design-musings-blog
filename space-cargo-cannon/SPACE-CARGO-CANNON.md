# SPACE-CARGO-CANNON.md — agent-nav spec (NOT published)

Deliverable-pair partner for the **Space Cargo Cannon (SCC)** musing (Rule 2). This is an
**HTML-first musing**: there is no `MUSING.md` — the published entry point is the
hand-authored hub `index.html`, and `build-musing.py` copies every top-level `*.html`
verbatim into `site/musings/space-cargo-cannon/` (pattern documented in
`../musing-tech-notes.md`). Every `.md` file in this folder, and the whole
`critique-sources/` subfolder, stay internal.

**What this musing is.** One game design document, written three times. An honest first
attempt written as if final, then two rewrites, each informed by two critics — a **form**
critic (layout, readability, information architecture) and a **function** critic (the game
design itself). Author → 2 critics → author → 2 critics → author. All three drafts are kept
unretouched; the four critique reports are published verbatim beside them. A synthesis bench
(`soundboard.html`) was then built from the standing draft, and found a hole both critique
rounds had missed.

The game itself: a relaxing incremental played inside a windowless cargo pod fired
station-to-station, cozy in the camper/tiny-home sense — tight, personal, every surface doing
two jobs.

---

## Mnemonics (Rule 8)

Six handle series, **all append-only**: new items take new numbers, nothing ever renumbers,
and a retired number is never reused.

| Series | Range | Owner | Anchors |
|--------|-------|-------|---------|
| **`SCC.n`** | `SCC.1`–`SCC.26` | the three drafts (§12 in v2/v3) | `#scc-1` … |
| **`FRM.n`** | `FRM.1`–`FRM.30` | `critiques.html` (archive); dispositioned in the drafts | `#frm-1` … |
| **`FUN.n`** | `FUN.1`–`FUN.33` | `critiques.html` (archive); dispositioned in the drafts | `#fun-1` … |
| **`REF.n`** | `REF.1`–`REF.22` | the three drafts (§13 in v2/v3) | `#ref-1` … |
| **`SND.n`** | `SND.1`–`SND.44` | `soundboard.html` | in-page |
| **`BED.n`** | `BED.1`–`BED.11` | `soundboard.html` | in-page |
| **`MVE.n`** | `MVE.1`–`MVE.41` | `MVE-SPEC.md` *(internal)* | in-page |

Details that matter when citing:

- **`SCC.n` — design claims.** A claim keeps its number across drafts even when its content
  changes substantially; the draft states what changed. **`SCC.5` is retired** — it asserted a
  flat 18% hand-feeding bonus, was falsified by Draft One's own tables, and was cut in Draft
  Two. Its number is permanently spent. Draft One carries `SCC.1`–`SCC.14`; Draft Two
  `SCC.1`–`SCC.21` less `SCC.5`; Draft Three `SCC.1`–`SCC.26` less `SCC.5`.
- **`FRM.n` / `FUN.n` — critique findings.** The counters **span both rounds**: round 1 is
  `FRM.1`–`FRM.17` and `FUN.1`–`FUN.18`; round 2 **continues** at `FRM.18` and `FUN.19` rather
  than restarting. Round-1 findings are dispositioned in Draft Two §11, round-2 findings in
  Draft Three §11 — which also **re-dispositions three round-1 rows** (`FUN.5`, `FUN.6`,
  `FUN.7`) that Draft Two had marked "Accepted" against a silently moved yardstick.
- **`REF.n` — references.** Append-only in the strong sense: a later draft may add entries but
  **may not drop one**. Draft One established `REF.1`–`REF.17`, Draft Two added `18`–`20`,
  Draft Three added `21`–`22`.
- **`SND.n` / `BED.n` — sounds and bed layers.** `SND.1`–`SND.40` are the sounds Draft Two
  named; `SND.41`–`SND.44` are the four only Draft Three commits (drum rattle, seating a drum,
  footsteps, the gradual-misreport family). A sound's *states* and a layer's *phase levels* are
  not handles — they live in the page's own tables.
- **`MVE.n` — the Minimal Viable Experience's scope claims and rulings.** Internal, in
  `MVE-SPEC.md`. Append-only on the same terms as `SCC.n`: a claim keeps its number when its
  content changes, and the spec's revision log says what moved. **`MVE.n` are not design claims
  about the game** — they are claims about one buildable slice of it, and where they answer a
  silence in Draft Three they are **inventions, marked as such**, not readings. A fourth draft
  would want `MVE.19`, `MVE.28`, `MVE.32`, `MVE.39` and above all `MVE.41` (the sensing law).

Cite these from other pages, plans, and reviews.

## File map

| File | Role |
|------|------|
| `index.html` | Hub — the musing's published entry point. Five cards (three drafts, the critique archive, the soundboard) plus the framing of the exercise. |
| `gdd-v1.html` | **Draft One — the honest attempt.** Written as if final with no critique in hand; its author was explicitly told not to plant flaws. `SCC.1`–`SCC.14`, `REF.1`–`REF.17`. Keeps the original light-mode `--ink3:#66716d` (4.29:1) as an honest record of the defect round 1 found. |
| `gdd-v2.html` | **Draft Two — after the first review.** Rewrite under `FRM.1`–`FRM.17` + `FUN.1`–`FUN.18`; retires `SCC.5`, adds `SCC.15`–`SCC.21`, `REF.18`–`REF.20`. §11 dispositions every round-1 finding. |
| `gdd-v3.html` | **Draft Three — the standing version.** Rewrite under `FRM.18`–`FRM.30` + `FUN.19`–`FUN.33`; adds `SCC.22`–`SCC.26`, `REF.21`–`REF.22`. §11 dispositions round 2 **and** re-dispositions three round-1 rows. **Read this one if you read only one.** |
| `critiques.html` | The archive — all four critique reports, verbatim and unedited, every finding anchored (`#frm-n` / `#fun-n`). Round 2's reports include audit tables of the prior round's dispositions (verified / partial / rejection sound / regressed). |
| `soundboard.html` | The sound bench. A self-contained Web Audio synthesis engine for every sound the GDD names (`SND.n`), plus the layered ambient bed of a nominal transit (`BED.n`). Built against Draft Three. Carries its own offline self-test. |
| `prototype/` | **Intentionally unpublished** (same `glob("*.html")` top-level rule as `critique-sources/`). `run-view.html` — a three.js view of the pod interior during a transit, first-person from the chair, with a scripted Class-2 lane driving the instruments. Solid surfaces, the two light sources §9 allows, and every instrument drawn as a **GUI wireframe** into a `CanvasTexture` mapped onto a panel, so all in-world text is **world-space** (it foreshortens on the canted wings and the desk shelf); the only screen-space text left is the dev clock, which the page marks as chrome. **All gameplay is spoofed; nothing is connected.** `gui-wireframe.js` is the Canvas2D drawing kit it renders through — coordinates in metres, origin bottom-left, y up; three.js-agnostic. `vendor/three.module.min.js` + `three.core.min.js` (r180, MIT) are the **only vendored dependency in the musing**, which is why this stays in a subfolder: it cannot satisfy the "self-contained, opens from `file://`" invariant, and ES modules need http anyway. Preview with the `scc-prototype` launch config (`python -m http.server 8123 --directory space-cargo-cannon/prototype`); `smoke.html` is the vendoring check. `window.__scc` exposes the scene for console poking. |
| `critique-sources/` | **Intentionally unpublished.** The raw `.md` critique reports as the critics wrote them. The build's `glob("*.html")` is top-level only, so a subfolder never deploys. This exists as **provenance**: `critiques.html` claims the reports are verbatim, and these sources let anyone verify that claim by diff. |
| `MVE-SPEC.md` | **Intentionally unpublished** (`.md` is never copied). The **Minimal Viable Experience** spec — the gameplay limits of one playable slice: a single Class-1 transit at Rider rank, six minutes, seated, hands on the drivers. Carries the `MVE.n` series, the HITL decisions (§11), the rulings on Draft Three's silences (§7), the non-negotiables checklist (§8) and the SELECT ladder (§10). **Draft 3**; §13 logs what each revision moved and why. Two of its rulings reach past the slice into the game: `MVE.41` names a sensing law (extinction through the dust the Dust Counter already counts) that Draft Three never states, and `MVE.8` puts the Rider's LEAD dial on **closure rate** — the same quantity the Chief's closure register takes, which is what makes the automation inversion continuous. |
| `prototype/mve/` | **Intentionally unpublished.** The MVE build — a copy of `run-view.html` with the hands wired in. `mve-run.html` adds an interaction layer (raycast → panel metres, hit-region registry, phase gating) to a room that previously had none, replaces auto-fire with two firing pads on the right armrest, and rebuilds the Closure Tape as a drawn strip-chart whose **log-length marks stack into tip-columns whose lean off plumb is the closure rate** — read against crew-chalked parallels, so the judgement is a parallelism null rather than an angle estimate. `run-view.html` stays frozen beside it as the pass-2 record; **the copy exists because pass 2 carried a comment sourcing `SEGMENT H4` to the GDD and the GDD never names the eight segments at all** (`MVE.28`). Same `scc-prototype` launch config, at `/mve/mve-run.html`. |
| `prototype/tincan-pd.html` | **Intentionally unpublished. The live prototype**, and the direction that replaced the MVE. The same room with a **9:16 point-defence field** on the forward screen: rocks fall past a ship that cannot move, each PD projects a wedge, wedges overlap and the overlap is brighter. Small rocks die in one pass; **big rocks can never be destroyed, only shoved off course** (the impulse points away from the hull, so on a collision-course rock it is mostly a brake). Control is entirely on the console — two knobs per PD, a clip latch each, a patch button — and the screen is a readout you cannot touch. The pivot happened because the MVE "was still too complicated"; **the GDD's `SCC.n` claims no longer bind this line**, only the fiction does. Room constants live here and every later drawing traces to them: `W 1.2 · H 2.0 · L 1.55 · CHAM 0.42 · EYE (0, 1.16, −0.35)`. |
| `prototype/pd-field.html` | **Intentionally unpublished.** The same game with the room stripped off — full-window 2D, radial rather than falling, upgrade list attached. Opens from `file://` (no modules). Kept as the **readability reference**: what the field looks like when nothing is in the way. |
| `prototype/sketches-servicing.html` | **Intentionally unpublished.** Draughtsman's plates for the things that get you out of the chair — the seam welder and hull cracks, the two ceiling breech heads with clip eject, the six-station clip carousel — plus (2026-08-15) the **seated feed route**. Page mnemonic **`SKS`**; open questions are `SKS.1`… , append-only. Dimensions are real and internally consistent against the room constants, but the plates are **proposals a person can argue with**, which is the point; `servicing-viewer.html` is where that argument got settled in 3-D. |
| `prototype/servicing-viewer.html` + `prototype/servicing/` | **Intentionally unpublished.** The **servicing model bench** — the plates built as three.js geometry at room scale so the mechanisms can be judged in the round. Orbit/isolate/section-cut, a scrubbable clock, a **thrust vs micro-g** toggle (`SKS.3` is deliberately still open, so the bench models both), and a 1.750 m manikin, metre rule and reach rings as measuring aids. Each mechanism is one ES module in `servicing/` exporting a `def` object (`build`/`update`/named animation channels); the shell owns the stage, the clock and the UI and imports them with per-module error isolation. **`update` must be pure in `t`** — the scrub hands it any `t` in any order. References `mve/gui-wireframe.js` and `mve/vendor/` rather than copying them. |
| `prototype/soundstage/` | **Intentionally unpublished.** A spatial Web Audio pass on the room — ambient bed with fixture origins, the thunk-thunk drivers, the knob mounted to the can, indicator beeps. **Predates the point-defence line and has never been pointed at it**: the live build ships silent. |
| `HANDOFF.md` | **Internal, never published. ✅ COMPLETE — discharged 2026-08-15**, and marked so at its top. Written at the end of a long session to hand the prototype line to a fresh agent, in paste-as-prompt format; both its objectives were delivered and the three builds it hands over were then merged into `prototype/scc/`. **It is a record now, not a prompt — do not paste it and do not work from its objectives.** Still accurate and worth reading: §3 (the room facts every drawing traces to, with the `REACH` correction) and §6 (the things that have already cost time). Stale: §7's open questions predate the merge, and §8 describes a security audit that has since been remediated and committed. For anything structural, `prototype/scc/ARCHITECTURE.md` supersedes it. |
| `DESIGN-CONFLICTS.md` | **Internal, never published.** Page mnemonic **`CNF`**; append-only, nothing renumbers. Where a direction from Panda contradicts a design document, a spec, or a load-bearing code comment, the disagreement is **recorded here instead of being silently resolved by whoever noticed**. Not a blocker queue — the direction still gets built; this exists so each contradiction is settled deliberately and once, rather than re-litigated by every agent that trips over it. Each entry cites what the code asserts and where, what the new direction implies, and why it is a genuine conflict rather than a simple change. Entries carry `OPEN` / `RESOLVED — <date>, <decision>`. |
| `AUTHORING-CONTRACT.md` | Internal chain brief — the shared file every author and critic in the chain read first: the verbatim brief from Panda, the handle scheme, the page style contract, and its **two palette amendments** (see Invariants). Never published. |
| `emblem.svg` | Landing-row emblem: the cross-sectioned can at the apex of its own shot, a dashed trajectory occluded by the hull, a plated-over circle where a window is not. Colored only via `var(--m-*)`. |
| `build-musing.py` | Verbatim copy of top-level `*.html` → `site/musings/<slug>/` (never copies `.md`, never descends into subfolders). |
| `README.md` | Human doc: reading order, what changed between drafts, how to open the soundboard. |

## Invariants

- **The three drafts are frozen.** Never edit `gdd-v1.html` or `gdd-v2.html` to fix something
  a later draft got right — the drift *is* the deliverable. A defect found in an early draft is
  recorded, not repaired.
- **Claim and reference numbers are append-only.** Retired numbers stay spent (`SCC.5`).
- **Every page is self-contained** — inline CSS/JS, no external assets, both themes carried in
  the token block, and each page hand-authors the **site-wide breadcrumb** (`nav.crumbs`, rooted
  at the portfolio; see `../musing-tech-notes.md` "Navigation: the breadcrumb standard") using
  this musing's own tokens. Only the "Game Design Musings" crumb is site-relative.
- **The palette was amended twice, both times for WCAG AA, and both failures originated in the
  shared contract rather than in any author.** Light `--ink3` `#66716d` → `#5f6a67` (4.29 → 4.75)
  after round 1; light `--lamp` `#c05f22` → `#a94f15` (3.63 → 4.66) and `--phos` `#1f7a63` →
  `#1d7460` (4.42 → 4.78) after round 2, washes re-based to match. Pages authored after each
  round use the corrected values; earlier drafts keep the failing ones deliberately.
- **Handles are what other documents cite**, so every one of them is permalinkable — 120 unique
  ids and 0 dangling internal links in Draft Three, and `#frm-n`/`#fun-n` anchors in the archive
  (round 2's `FRM.23` was precisely that the disposition handles were the only ones that weren't).
- Registered in `../MUSING-CONFIG.json`. **Everything in top-level `*.html` deploys to Pages** —
  the Rule 6 gate applies to any edit.

## Open items

Nothing is blocked; these are the honest loose ends.

- **No alert tone is named anywhere in the design** — even though `SCC.16` forbids alerts
  carried by hue alone. **The soundboard found this; neither critique round did.** Rather than
  invent the game's one non-diegetic beep, `soundboard.html` sounds the annunciator's own
  ballast relay at the flash rhythm §9 specifies. A fourth draft should name the tone, or state
  that the alert channel is deliberately diegetic-only.
- **Five further places the soundboard had to invent**, all flagged in its own Table 3: the
  fragment-cone arrival sound (`SND.6`), the bus hum's audibility (`SND.14`/`BED.8` — without it
  the fuse pop has no pre-echo and `SCC.8`'s discrete half fails), the closure tape's audibility
  (`BED.7`), the emitter ping's repetition rate (`BED.9`), and the pump/scrubber pitches — the
  document commits the pump's *semitone drop* but never its pitch.
- **Draft Three's own stated caveats:** the 760px nav step is reduced (41.6 → 35.6px) not
  removed; dark-mode contrast ratios are computed from the token block rather than re-rendered
  (no dark value moved, and round 2 verified that block by emulation); and the body runs
  **10,009 words**, twice Draft Two's, with §6 named as the split point for any fourth draft.
  Round 2 filed no length finding and round 1's `FRM.7` length rejection was upheld, so the
  length is measured and stated rather than trimmed.
- **`FUN.33` (open question)** — the committed paper prototype tests the Rider's verb; nothing
  yet tests the Chief's, which is the one the chain changed most.
- **Three things `prototype/run-view.html` broke that no critique round caught**, all consequences
  of putting the room in metres rather than in prose. A fourth draft should answer them:
  1. **The panel does not fit the reach.** A 2.10 m console cannot be wholly in frame from a
     seated human eye *and* wholly inside a ~0.75 m reach. §1's "you reach everything from where
     you sit" and §5 / `SCC.23`'s 2–3 s walking repairs are not two readings of one room — they
     are two different rooms. The prototype takes the second and shows the shortfall (0.45 m)
     rather than hiding it.
  2. **Plate I has no room elevation behind it.** It is a panel diagram; which wall carries which
     cluster, and whether the console is flat or wraps, is nowhere stated. The prototype cants
     clusters A and C ~20° inward, which is invented — and which buys back reach, so it is not a
     neutral choice.
  3. **First person is not covered by the camera rules.** §9's "never cuts, pans or zooms" was
     written for the orthographic cutaway. `SCC.2` forbids an exterior view, not perspective, so
     a first-person build falsifies nothing — but the document has no position on it.
  4. **A marking colour and a light colour cannot share one value.** §9 assigns amber to "cabin
     light and human things" and phosphor to "readouts and machine things" as though each hue is
     one token. Driving an actual light with `--lamp` `#ff9a4d` turned every warm grey in the room
     saturated orange; the prototype now carries a separate, barely-tinted pair for the two
     sources (`#ffd8b4` / `#c6e9da`) and keeps the accents for ink on a plate. A fourth draft
     should name four values, not two.
  5. **A vertical band under canted wings is unreadable, so cluster D is furniture.** Plate I
     draws THE LOG as a full-width band and says nothing about its plane. Anything flat below the
     wings is occluded from a seated eye, so the prototype puts the manifest, fault strip, score
     and slate on an angled **desk shelf** — which is also where a writing surface belongs, and
     the slate and the clipboard are things you write on. Worth stating in the document.
  6. **The bearing strip must encode strength as density, never size.** Pass 1 grew the pips with
     return strength as a legibility crutch; height is a second channel and `SCC.3` allows exactly
     one. Fixed, and the kit's `strip()` primitive now enforces it — but it is the sort of thing
     an implementer will reach for again, so the claim could say so out loud.
  7. **The document never says which way the g goes, and it is not down.** The pod is accelerated
     up a barrel along its own long axis, so at boost apparent gravity points at the **aft
     bulkhead** and under arrest it reverses toward the console. "Down" during both violent phases
     is horizontal. Everything in §5/§6/§9 that involves an object staying put — the mug on its
     hook, the roll of spent tape *on the floor*, a drum carried under one arm, the kettle — is
     written as though the load were vertical. This is the largest single silence the room found,
     because it determines the whole restraint grammar (hooks open aft, latch bars run
     athwartships, the cargo net belongs on the aft wall because arrest aims that wall at the
     pilot). Raised by the Fable consult on 2026-08-12.
  8. **A ballistic coast is a weightless coast, and the doc has not ruled on it.** "Put the kettle
     on", footsteps between the rack and the fault, and §9's flagship detail — the roll of spent
     tape lying on the floor — all assume a floor the stated physics does not provide, and this
     document declares no fiction to the contrary. It needs to, because it decides whether the
     deck is a floor or simply the sixth wall. The prototype builds so that either ruling works.
  9. **The survivable chair and the fixed camera are in conflict.** Ten g with hands unusable
     wants an acceleration couch — shoulder wings, headrest, five-point harness. Measured from the
     doc's own seated eye position, a full backrest 0.28 m behind the eye subtends ±40° and blanks
     the entire aft half of the room the moment the player looks round, because a fixed head
     position has no torso to twist. The prototype currently takes the low-back work stool and so
     is on the wrong side of `SCC`'s own 10 g. Pick one: a couch plus some concession on the
     camera, or a stool plus an explanation of how anyone survives launch.

## History

Chain ran **2026-08-11 into 2026-08-12**, at Panda's brief, six agents plus the orchestrator:
Draft One → form + function critics (round 1, in parallel) → Draft Two → form + function
critics (round 2, in parallel) → Draft Three. `soundboard.html` followed, built against the
standing draft. Plan: `../plans/PLAN-space-cargo-cannon.md`. Decisions: `../DEV-LOG.md`.

Two process notes worth keeping, both recorded in the DEV-LOG:

- **A critic auditing the author's own dispositions caught something reviewing the design alone
  would not have.** Round 2 was asked to verify Draft Two's response table, not just the game;
  it found three rows marked "Accepted" where the measurement had quietly changed underneath
  (`FUN.7`'s "≤12% of net" became "~50% of gross", a ~4× loosening) and one false word count the
  document used to defend its own length.
- **Implementation found what review missed.** Two full critique rounds passed over a sound
  section that never names an alert tone; building the sounds surfaced it in an afternoon.

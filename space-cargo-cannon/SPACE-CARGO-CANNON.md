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
| `critique-sources/` | **Intentionally unpublished.** The raw `.md` critique reports as the critics wrote them. The build's `glob("*.html")` is top-level only, so a subfolder never deploys. This exists as **provenance**: `critiques.html` claims the reports are verbatim, and these sources let anyone verify that claim by diff. |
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

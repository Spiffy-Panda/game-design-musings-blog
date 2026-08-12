# Space Cargo Cannon — one design doc, written three times

A relaxing incremental played entirely inside a windowless cargo pod as it is fired station to
station. Cozy in the **camper / tiny-home** sense: the room is small on purpose, every surface
does two jobs, and the coziness comes from mastery of a confined space you own — not from
softness. You never see space. Everything outside arrives as instrumentation.

But the musing is really about **the document**. This folder holds one game design document
written three times over, and the reviews that moved it.

## Reading order

**If you read one page, read [Draft Three](gdd-v3.html).** It is the standing version.

| Order | Page | Why open it |
|-------|------|-------------|
| 1 | [`index.html`](index.html) | The hub. What the exercise was, in ten seconds. |
| 2 | [`gdd-v3.html`](gdd-v3.html) | **Draft Three** — the standing design. |
| 3 | [`critiques.html`](critiques.html) | All four critique reports, verbatim. The most interesting reading in the set. |
| 4 | [`gdd-v1.html`](gdd-v1.html) | **Draft One** — where it started. Read after the critiques and the seams show. |
| 5 | [`gdd-v2.html`](gdd-v2.html) | **Draft Two** — the middle state, and the one that got caught being clever. |
| — | [`soundboard.html`](soundboard.html) | The game's sounds, actually synthesised. Needs a click to start audio. |

## The exercise

Author → 2 critics → author → 2 critics → author. The two critics each round were a **form**
critic (layout, readability, information architecture) and a **function** critic (the game design
itself), run in parallel and blind to each other. Draft One's author was explicitly told to make
a **sincere** best attempt and *not* to plant flaws — a strawman first draft would have made the
chain look productive while proving nothing.

All three drafts are kept unretouched. Nothing is superseded on disk, and no early draft was
edited to fix something a later one got right — the drift is the deliverable.

## What actually changed

- **Round 1 found the pitch's central idea was arithmetically a demotion.** The design's most
  distinctive proposal is that progression moves the player *off* the trigger and onto loading
  and repair. Draft One made the player's hands worth 9% of throughput falling to **1.5%** — and
  put that number on the cabin wall. `SCC.5`, a flat 18% hand-feeding bonus meant to hold the
  idea up, was falsified by the document's own tables and **retired**.
- **Round 2 caught the repair being rhetorical instead of arithmetic.** Draft Two replaced the
  fatal figure with a friendlier "judgement share" of 65% → 45% — which turned out to be an input
  typed in and presented as a derivation, against a different denominator. Draft Three withdrew
  the comparison and derived the number from six named channels that sum.
- **Round 2 caught Draft Two repeating the retired mistake under a new name.** Its "closure
  register" was an uncosted chore — the same defect that killed `SCC.5`. Draft Three's retired
  `SCC.5` entry now records that re-reading it is what caught the repeat.
- **Round 2 caught brief drift.** Draft Two kept the player feeling important by giving them a
  *judgement* job rather than the hands job the brief actually named; loading and repair measured
  **0% and ~3%** of late-game activity. Draft Three made them **21% and 19%**, and states the one
  substitution it owns out loud: loading means provisioning (40-round drums from a rack), not
  per-round feeding.
- **The form critic audited the author's honesty**, not just the prose — flagging three
  dispositions marked "Accepted" where the yardstick had silently moved, and one false word count
  the document used to defend its own length.
- **The shared style contract failed WCAG AA twice**, and both failures were the contract's
  rather than any author's. Amended twice; the earlier drafts keep the failing colours on purpose.

## The soundboard

[`soundboard.html`](soundboard.html) synthesises every sound Draft Three names — **44 sounds,
128 states**, plus an **11-layer** non-looping ambient bed of one nominal transit, seeded so a
given run repeats. No samples and no audio files: oscillators, generated noise, and a room
impulse response for a 2.4 × 3.1 × 2.0 m box. It also synthesises the four silences the design
commits to.

Open it and click once (browsers require a gesture before audio). It carries an
`OfflineAudioContext` **self-test** — 144/144 passing — which is how a headless check can prove
the engine makes sound rather than taking it on trust. That test earned its keep immediately: it
caught a lookahead scheduler that worked live but scheduled *nothing* in an offline render, which
no amount of listening would have flagged as a bug.

Building it also found a hole two full critique rounds missed: **the design never names an alert
tone**, despite a claim forbidding alerts carried by hue alone. Recorded as an open item, not
quietly fixed.

## Handles

Six append-only series — nothing ever renumbers, retired numbers stay spent. `SCC.n` design
claims (1–26, **`SCC.5` retired**), `FRM.n` form findings (1–30), `FUN.n` function findings
(1–33), `REF.n` references (1–22), `SND.n` sounds (1–44), `BED.n` bed layers (1–11). Round 2's
finding counters continue round 1's rather than restarting, so `FUN.7` means one thing forever.

Full scheme, file map, invariants and open items: [`SPACE-CARGO-CANNON.md`](SPACE-CARGO-CANNON.md)
(internal). The brief every agent in the chain worked from:
[`AUTHORING-CONTRACT.md`](AUTHORING-CONTRACT.md) (internal). The critics' raw reports:
`critique-sources/` (internal — provenance for the verbatim archive).

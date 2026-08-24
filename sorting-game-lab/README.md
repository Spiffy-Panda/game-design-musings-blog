# Sorting Game Lab

A bench for asking what a sorting game's **toolkit** does to its flow.

The tidy-the-shelf genre — an arcane library, a toy shop, a wine cellar, a grocer — ships
one verb kit and varies the skin. This musing holds the room roughly fixed and edits the
kit instead. Doing that means the subject can never be in the code, so the first thing
built is the data spine.

## Pages

| Page | What it is |
|------|------------|
| [`index.html`](index.html) | The hub — the bet, the default kit, the item/series/collection model, and the read-back claims `SGL.1`–`SGL.7`. |
| [`il.html`](il.html) | **Description → IL**, live. Edit a set description on the left, watch the intermediate file rebuild on the right. Seeded with the dice subject; the hand-authored library subject sits beside it. |

Both are self-contained: no build step, no external assets, light and dark themes carried
per page. They open straight from `file://` (the one link that won't resolve on a raw disk
open is the "Game Design Musings" breadcrumb, which is site-relative).

## The rooms (local only — not published)

`prototype/` holds the playable builds. It is a subfolder, and the site build only copies
top-level `*.html`, so none of it deploys.

| Build | What it is |
|---|---|
| **Room 01** — `prototype/room.html` | A table, two racks, 28 dice. Pick and place, one screen, fixed camera. Tests the placement rule: a series claims a contiguous run of slots. |
| **Room 02** — `prototype/table.html` | **400 cards — a hundred faces, four copies of each — tipped out as chaos, and seven colour binders to sort them into.** Underneath it is one construct: the **pile**, an ordered gap-free list; a card at rest is not simulated at all. A *binder* is that same dense list read as pages of nine pockets, and it never refuses a card that does not belong in it — misfiling has to be a mistake you can actually make. Fill a hand of ten, press `Q` to file the top card wherever you are pointing. Every action lands in a downloadable **play log**, and a corner **sync marker** lines that log up against an OBS recording. |

```bash
py utils/python/serve_prototype.py --root sorting-game-lab
```

Then open `/prototype/`. (Room 02 needs that root rather than `--root sorting-game-lab/prototype`,
because the card art it loads lives one level up in a gitignored `_local/` folder. Room 01 runs
from either.)

Room 02's card faces are a third-party corpus that has **not** passed the public-surface gate,
so it stays out of the repo entirely: no card name, no card text and no image reaches a tracked
file, and swapping one path in `prototype/data/table.json` runs the room on any other image set.

**A fresh clone will not have those faces** — Room 02 shows a missing-atlas notice instead.
[`LOCAL-DATA.md`](LOCAL-DATA.md) is the recovery note: what the 247 MB of `_local/` contains, which
parts rebuild from one command (the atlas and its colour index both do, verified byte-identical),
which parts only Panda can supply, and what still works without any of it.

Details, findings and measurements for both rooms:
[`prototype/PROTOTYPE.md`](prototype/PROTOTYPE.md).

## The card viewer

`cards/` holds an XSLT 1.0 stylesheet pair that renders a Cockatrice card database — or several
side by side — natively in the browser, with no build step and no JavaScript. It is how the
generated card sets from the 2026-08-19 session were read and compared. Its inputs live in
`_local/`, so it looks orphaned from a checkout; see [`LOCAL-DATA.md`](LOCAL-DATA.md) for how to
point it at a set of your own.

## The idea in one paragraph

An **item** belongs to exactly one **series**; a series belongs to exactly one
**collection**. That is the whole model, and it is the same whether the items are volumes
of a book or dice of a seven-piece set. Above it sits an authoring layer that may take
shortcuts — dice are naturally described as material × surface × colour — and below it sits
an **enumerated intermediate file (the IL)** where none of those shortcuts exist. The
generator is a convenience, not a tier: subjects do not generally cross, because
mathematics has calculus and cooking does not, and no exclusion rule expresses that.

## Editing the data

`descriptions.json` is the only hand-maintained copy of the subject data. `il.html` carries
it in a generated `<script type="application/json">` block so the page works from
`file://`, where fetching a sibling file is blocked. After editing the JSON:

```bash
py sorting-game-lab/build-musing.py --sync
```

A plain build never writes to the source tree — it warns that the repo copy is stale and
publishes from the JSON regardless, so the served site is never wrong.

## For agents

Start at [`SORTING-GAME-LAB.md`](SORTING-GAME-LAB.md) — the nav spec. It carries the Rule 8
mnemonic (`SGL`), the IL contract, the description schema, and the list of what is settled
versus what is still open.

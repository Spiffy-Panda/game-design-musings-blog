# ✅ COMPLETE — HANDOFF.md — Space Cargo Cannon, prototype line (INTERNAL, never published)

> ## ✅ THIS HANDOFF IS COMPLETE — 2026-08-15
>
> **Both objectives in §0 were delivered, and the handoff itself has been discharged.** The three
> prototypes it hands over were subsequently merged into one build — `prototype/scc/`, entry point
> `prototype/scc/app.html` — which is now the live line. Read
> **`prototype/scc/ARCHITECTURE.md`** first; it is the current agent-navigation document and it
> supersedes this file for anything structural.
>
> **What this file is now: a record, not a prompt.** Do not paste it as an opening prompt and do not
> work from its objectives. Two parts of it are still worth reading and remain accurate:
>
> - **§3** — the room constants every drawing traces to, with the `REACH` correction.
> - **§6** — the things that have already cost time. Still true, still worth not rediscovering.
>
> **Two parts are now stale — do not act on them:**
>
> - **§7's open questions** are pre-unification. Several were answered by the merge itself (§7.8, the
>   soundstage meeting the build, is done; §7.1's gravity question is still modelled both ways).
> - **§8** describes an uncommitted `CLAUDE.md` carrying an *unfixed* security audit. That is no
>   longer the repo state: all seven findings were remediated and committed on 2026-08-15
>   (`716a1a7`, `50c6c4e`), and the audit block in `CLAUDE.md` is struck through and closed.

**Written 2026-08-15**, at the end of a long session, to hand the prototype work to a fresh agent.
Paste this whole file as the opening prompt. It is written *to the next agent*, not about it.

---

## 0. Your first two objectives

> ### ✅ BOTH DONE — 2026-08-15. Do not redo them.
> **A** is `prototype/servicing-viewer.html` + `prototype/servicing/` (see §2). **B** is *the
> trickle*, modelled in `servicing/mech-trickle.js` and drawn into `sketches-servicing.html`.
> §3 and §7 below have been corrected and extended with what building them changed — in
> particular **the reach figure objective B was told to overturn was never a build constant**
> (§3's warning), and the walk is worse than §7.2 originally said (73 % of a transit).
> The objectives are kept below unedited, as the record of what was asked.

Do these in order. Everything below §0 is context you will need to do them well.

### A — Build a **servicing-model viewer**

The three servicing mechanisms have been *drawn* but never *modelled*. Build a viewer that shows
them as actual three.js geometry so they can be judged in the round instead of on paper.

- **New file:** `space-cargo-cannon/prototype/servicing-viewer.html`, alongside the others. Reference
  the shared `./mve/gui-wireframe.js` and `./mve/vendor/` rather than copying them again.
- **What it shows:** the three mechanisms from `sketches-servicing.html` as real meshes —
  1. the **welder** in its wall bracket, and a **hull crack** in its three states;
  2. a **ceiling breech head** with its latch, eject lever and clip;
  3. the **clip carousel** — drum, shroud, presentation port, six stations.
- **What it is:** a *model bench*, not a game. Orbit/zoom on each mechanism, isolate one at a time,
  toggle a section cut if it is cheap, and show the moving parts actually moving — the lever pulling,
  the clip dropping, the drum indexing 60°, the weld bead advancing along a seam.
- **Scale everything to the room's real dimensions** (§3) and put a human-height reference and a
  metre rule in the scene, so the sizes can be judged rather than guessed.
- Match the room's palette and lighting idiom (§3) so what you see is what would appear in the pod.
- Keep it simple geometry — boxes, cylinders, lathed profiles, extrusions. **These are massing models
  for judging proportion and mechanism, not finished art.** Do not spend effort on materials.

The drawings are the spec: read `sketches-servicing.html` properly before modelling. Where a drawing
is ambiguous, model your reading of it and **say in your report which readings you invented**.

### B — Make the weapon reloadable **from the seat as well as standing**

Panda's direction, and it **deliberately overturns** what the sketches concluded. Fig 2.1 proved
servicing cannot be done seated: highest seated hand **1.760**, breech face **1.800** — 0.040 short
directly overhead, and the real breech is **1.023** away, **1.36×** the reach. That geometry is
correct and is not in dispute. The requirement is that **reloading specifically** must have a seated
path anyway, because it is the operation you most need while the guns are firing.

So design a mechanism that gives reloading **two routes**, and make them a real trade rather than
one being strictly better:

- **Seated** — reachable from the chair without standing. Slower, or feeds fewer rounds, or has a
  delay before the gun is live again — but **you stay on the knobs**.
- **Standing** — direct at the ceiling breech, as drawn. Faster, and it is what you do to clear a
  jam or when you have a lull — but **your hands are off the controls** and the walk costs seconds.

One candidate, offered and **not mandated**: a loading port at seated height that feeds a clip up a
short chute into the breech, so the seated route is the slow indirect one and the ceiling breech
stays the direct one. Design whatever you think is better; the constraint is the trade, not the
mechanism.

**The other operations stay standing work** — welding a crack and drawing from the carousel. Only
reloading gets the seated path.

Deliver this as: an addition to the sketches (a new plate or two in `sketches-servicing.html`),
**and** the mechanism modelled in the viewer from objective A. Update `HANDOFF.md`'s §7 with whatever
it changes.

---

## 1. What this project is

**Game Design Musings** is a repo of game-design explorations published as a small static site.
**Space Cargo Cannon (SCC)** is one musing: a relaxing incremental played inside a windowless cargo
pod fired station to station, camper-cozy, where you never see space — everything outside arrives as
instrumentation.

**Read the entry chain before touching anything:** `CLAUDE.md` (root) → `PLAN.md` →
`space-cargo-cannon/SPACE-CARGO-CANNON.md` (the musing's nav spec) → this file.

The **published** musing is a finished thing — one game design document written three times with
critics between drafts, plus a critique archive and a Web Audio soundboard. **It is frozen and you
are not working on it.** You are working on `prototype/`, which is unpublished.

---

## 2. Where the prototype line stands

Everything lives in `space-cargo-cannon/prototype/`, which **never deploys** (the site build copies
top-level `*.html` from the musing folder only, and never descends). `index.html` there is a dev
bench listing every build; **keep it current when you add one.**

| File | What it is |
|---|---|
| **`tincan-pd.html`** | **The live build.** The room, with a 9:16 point-defence field on the forward screen. |
| **`servicing-viewer.html`** + `servicing/` | **The model bench** (added 2026-08-15). All four servicing mechanisms as three.js geometry at room scale — orbit, isolate, section-cut, a scrubbable clock, a **thrust / micro-g** toggle, and a manikin + metre rule + reach rings. One ES module per mechanism in `servicing/`, each default-exporting a `def` with `build`/`update`/named channels; the shell owns the stage and imports them with per-module error isolation. **`update` must be pure in `t`** — the scrub hands it any `t` in any order, and two mechanisms shipped with that broken before it was caught. |
| `sketches-servicing.html` | Draughtsman's plates for the servicing mechanisms, plus the seated feed route. Proposals; the viewer is where they got built. |
| `pd-field.html` | The same game with no room — full-window 2D, radial. Opens from `file://`. Readability reference. |
| `mve/mve-run.html` | **Earlier direction.** The instrument game: aiming by reading a closure rate off a paper tape. Set aside as too complicated; kept because the verb is interesting. |
| `run-view.html` | **Frozen.** The pass-2 room every later build inherits. Never edit it. |
| `soundstage/` | A spatial Web Audio pass on the room. Predates this line and **has never been pointed at the current build** — the live game ships silent. |
| `smoke.html` | Vendoring check. |

**Specs:** `MVE-SPEC.md` (`MVE.1`–`MVE.41`) and `ONRAMP-SPEC.md` (`ONR.1`–`ONR.14`) describe the
earlier instrument game. **They are history now, not requirements** — read them for the reasoning,
not for the rules. The current build has no spec document; this file is the closest thing.

### The pivot, and why

The instrument game worked and was too complicated. Panda's words: *"I feel like the game is still
too complicated… it should be very simple to see it and know instantly what to do."* The reference
given was upgrade-incrementals — flat 2D, busy, legible in a still frame. Then: *"Don't worry about
the gdd right now."*

**The GDD's `SCC.n` claims no longer bind this work.** Keep the *fiction* — a sealed pod, no exterior
view, everything as instrumentation, warm and cozy — and drop the rest unless it earns its place.

---

## 3. Facts about the room you will need constantly

From `tincan-pd.html`, and every drawing traces to these four:

```
W = 1.2      half-width   → 2.4 m across
H = 2.0      deck to ceiling
L = 1.55     half-length  → 3.1 m fore-aft
EYE = (0, 1.16, −0.35)    seated eye
CHAM = 0.42               chamfer
```

> **⚠ Corrected 2026-08-15.** This block used to list `REACH = 0.75` as a fifth room constant.
> **It is not one** — there is no `REACH` in `tincan-pd.html`. It is an assumption inherited from
> the plates, exactly like the 1.010 shoulder in the table below, and the built console violates it
> six times over: every knob and latch the game requires you to work *from the chair* sits
> **1.16–1.32 m** from that shoulder. Do not use 0.750 to prove something is out of reach without
> first checking it against a control the player already operates.
> Re-run `utils/python/scc_reach_audit.py`.

Octagonal section with 0.42 chamfers. Two light sources only: a dimmable amber cabin lamp and the
panels' own backlight. It is dim and warm; everything reads as relief and outline.

**Palette** (`ROOM` in the file): warm greys, amber `#ff9a4d` for human things, phosphor `#55c99f`
for machine things. Red is reserved for faults.

**Derived numbers that keep mattering:**

| | |
|---|---|
| Seated shoulder | 1.010 (eye − 0.150 — **an assumption**, never measured) |
| Highest seated hand | 1.760 |
| Ceiling breech face | 1.800 |
| Standing spot | z **+0.550**, shoulder 1.420, 0.633 to either breech, 0.255 headroom |
| Desk shelf occlusion | **the forward bulkhead is invisible below y 0.754 from the seated eye** — caps any forward screen at 1.246 m tall, at any FOV |

---

## 4. The current game, in one paragraph

A 9:16 portrait field on the forward screen. The ship sits in the bottom third and **cannot move**.
Rocks fall from the top, past it. Each PD projects a **wedge**; wedges overlap and the overlap is
visibly brighter; a rock inside a wedge is fired at on a cycle. **Small rocks die during one pass;
big rocks can never be destroyed — only shoved off course.** Control is entirely on the console:
**two knobs per PD** (a large one swinging the arc, a small one moving the priority point inside it),
plus a clip-exchange latch each and a patch button. The screen is a readout with no interaction on it.

### Tuned numbers — change these only deliberately

| | |
|---|---|
| Small rock | **3 HP**, dies to one PD in a pass (0.84–1.26 s) |
| Big rock | **30 HP**, never destroyed — max **24 hits** if perfectly tracked |
| Cycle | 0.42 s · reach 0.40 · fall 0.16 ±0.010 |
| Arc | half-width 30°; `OVERLAP = HW/3` = 10°; `INNER ±25°`, `OUTER ±80°` — **derived from HW, not hard-coded** |
| Clips | 60 rounds, 2.4 s exchange, 6 spares → **~13 exchanges a transit** |
| Hull | no auto-repair; 4 patches at 4.0 s in-run; **12 cr/plate** at the yard |
| Repair pricing | break-even **6.96** cr/plate, bankruptcy ceiling **15.4** — 12 sits between on purpose |

Deflection **is a brake more than a bend**: the impulse points away from the ship, and a
collision-course rock is nearly overhead, so it mostly decelerates. Rocks stall and get walked back
out of the top. Mass scales as **r², not r³** — at r³ the impulse needed to move a big rock reverses
a small one on its first hit.

---

## 5. How to work here — the rules that bite

**Rule 1, verbatim, and pass it into every subagent prompt you write:**

> ### Rule 1 — No inline interpreter calls (shell one-liners are fine)
> Hard rule for **interpreters**: no `python -c`, `python3 -c`, `py -c`, `node -e`, etc.
> Trigger: if `import` (or `require`, `using`, `#include`) appears in a command line you are about to
> send to a shell, **stop**. Create `scrap_scripts/<lang>/<NN>_<slug>.<ext>` and run that file instead.
> Shell is different. Short one-liners in PowerShell / bash / cmd are allowed (`git status`, a single
> `grep`, `ls | head`). Escalate to a file the moment the one-liner grows loops, variables,
> conditionals, or more than a couple of pipes — then it goes in `scrap_scripts/<lang>/`.
> Every script — scrap or util — must anchor to the repo root so it runs from any CWD:
> `Path(__file__).resolve().parents[N]` (Python) or the language equivalent.

Others, briefly: **Rule 3** — touching a deliverable means updating its nav spec and plan.
**Rule 5** — write a `DEV-LOG.md` entry *before* every commit, newest on top, absolute dates, and
record *why* rather than *what*. **Rule 8** — enumerated items in a committed file take a page
mnemonic (`MVE.n`, `ONR.n`, `SKS.n`); append-only, nothing renumbers. **Rule 9** — a top-tier root
agent delegates substantive work to subagents and supervises.

**The server.** `utils/python/serve_prototype.py`, launch config `scc-prototype`, port **8123**,
rooted at `prototype/`. **Never start a server with Bash** — use the preview tools. ES modules are
CORS-blocked on `file://`, so anything importing three.js must be served.

**Screenshots.** The Browser pane's own screenshot times out on this machine. Use the Playwright MCP
and delete `.playwright-mcp/` afterwards. Do not leave stray PNGs in the repo root.

---

## 6. Things that have already cost time. Do not rediscover them.

- **Verify subagent reports; do not relay them.** Four confident verification reports in one session
  did not survive checking. The pattern is not carelessness — driving a simulation from outside is
  its own skill, and getting it subtly wrong produces numbers that look fine. Two examples: a
  substrate map called `vendor/three.core.min.js` "never imported, dead weight" (it had grepped the
  HTML, not the bundle — the module re-exports from it and dropping it killed the page); and a test
  harness called `tapFire(pip)` when `tapFire` took no argument, so every scripted shot flew at a
  stale bearing and the measured break rate was wrong by 6×.
- **A number that "confirms" a design is usually checked against itself.** Before writing ✔, name the
  two independent sources and the denominator each is measured over.
- **A continuously-animating world-space panel is its own performance regime.** Every panel redraw
  re-uploads the whole canvas as a GPU texture. One 0.90 m panel at 800 ppm is 2.07 MB a frame and
  **halved the frame rate** re-sending an unchanged bezel. Fix: split the static plate from the
  animating area into two meshes, and **size a canvas so its pixels land ~1:1 with its on-screen size
  at the default FOV** — derive ppm from a measurement, not a habit. Enlarging a panel re-arms this
  trap inverted.
- **Parallel design agents will both claim the same surface** and neither will know. Their specs will
  each be internally consistent and jointly unsatisfiable. **Render it and look** before building on
  top; a screenshot catches in seconds what reading both documents will not.
- **`gui-wireframe.js` is the Canvas2D drawing kit** — metres, origin bottom-left, y up,
  three.js-agnostic, deterministic (no `Math.random()`; wobble is hashed from coordinates). Keep
  three.js out of it. The whole adapter is the ~14-line `addPanel`.
- A bare `svg .ln { fill:none }` silently overrides every `fill="…"` presentation attribute. Scope it
  `.ln:not([fill])`. There is a comment about this in `sketches-servicing.html`.

---

## 7. Open questions, carried forward

Nothing here is blocked; these are the honest loose ends.

1. **Does the pod have gravity?** Undecided, and it changes all three servicing mechanisms. "The
   spent clip drops into your hand" wants thrust; the room's tethers and cargo net say micro-g. The
   sketches hedge with a kicker spring and flag it. **This is the biggest one.**
   **2026-08-15 — deliberately held open by Panda.** The bench models *both*: `ctx.gravity` is
   `'thrust' | 'micro-g'`, mechanisms branch on it, and the trickle was designed positively-driven
   precisely so it does not need the answer. Deciding it is still outstanding; nothing is blocked.
2. **The walk breaks the time budget.** ~~3.54 m per clip exchange × ~13 exchanges~~
   **Re-derived 2026-08-15** (`utils/python/scc_trickle_budget.py`), and it is worse than
   this said. Itemised against the *drawn* loop: 3.482 m at 0.90 m/s = 3.87 s walking, + 2.40 s
   up/down, + 1.50 s at the drum, + 2.40 s at the breech = **10.17 s hands-off per 60 rounds**
   (inside the 8–11 s this file guessed, so the loop figure is sound). Thirteen of those is
   **132 s of a 180 s transit — 73 % of the run on your feet.** Played exactly as drawn, this is a
   walking simulator. The trickle takes it to ~2 walks and 17 %.
3. **Six carousel stations against ~13 exchanges does not cover a run.** Either the drum reloads from
   stores mid-transit, or 13 is the wrong number, or the drum is only a ready rack in front of a
   deeper magazine. Six is set by hub geometry: at eight, clips foul at r 0.120.
4. **The frontal overlap never covers the rock that is about to hit you.** A rock must be within ±5°
   of dead ahead to sit in both wedges; a collision-course rock is offset by the hull half-width,
   ~7° at maximum range. The arc limiter and the deflection mechanic pull against each other.
5. **The input scheme has a ceiling at two PDs.** Four knobs, two latches and a patch button on one
   mouse, against rocks that cross a wedge in 2.5 s. The priority knob is the first thing abandoned
   under pressure. A third PD breaks it.
6. **The upgrade tree is designed but not built.** Panda's reference is a big pannable
   between-runs tree with coloured branches and a `Continue` button — *not* the six-row side list
   currently in `pd-field.html`. Four families: guns, arcs, hull, lanes. **No upgrade panel exists in
   `tincan-pd.html` at all.**
7. **Stale chrome:** the hint line still reads `drag in the frame = swing a wedge`. Screen drag was
   removed; that is now false.
8. **The soundstage has never met the current build.** The game ships silent and there is a spatial
   Web Audio pass sitting in the folder.
9. **Six copies of the three.js vendor bundle** (~2.1 MB) across `vendor/`, `mve/vendor/`,
   `soundstage/vendor/`. Deduping means editing import paths in working builds; nobody has judged it
   worth the risk.
10. **The seated shoulder height (1.010) is an assumption**, not a measurement, and the entire reach
    chain hangs off it. **So is the 0.750 reach** — see the warning in §3. Both are still unmeasured.

### Added 2026-08-15

11. **The trickle's chute is itself a magazine.** It holds ~44 rounds, so a cold start is **12.6 s**
    (starboard) / **18.0 s** (port) before the first round reaches the gun. The 1.40 s hands-off
    figure is steady-state only. **Accepted by Panda as a cost, not a defect** — a primed pipe is
    also ~30 s of buffer. Left alone deliberately.
12. **The trickle route crosses the pressure boundary.** The breech chamber is pumped down; a chute
    from the cabin connects cabin air to vacuum. The feed port has two gates as a gesture at this.
    **Deliberately handwaved by Panda, and it stays handwaved until they say it is time to work on
    it.** This is a recorded decision, not an open problem — do not "fix" it unprompted.
13. **The walk area is going to be linear.** Panda's direction. Whether it is *forced* linear or a
    2.5-D space is a playtesting question, not a design one, and is deliberately unanswered.
14. **Three defects the plates carry, found only by modelling them.** The rib clash at `z +0.340` is
    real in 3-D and not marginal — the head's full 0.130 OD passes through the rib's whole 0.050 web.
    The bracket cradle's V-notch faces forward and cannot cradle a fore-aft cylinder. Fig 3.2's
    shroud skirt, at the radius drawn, saws through the grab ring of every stowed clip — and without
    it, the plate's own "cannot come out at all" claim is false. **Neither plate can have both.**
15. **`update(t)` in the viewer must be pure in `t`.** Two of the four mechanisms shipped with a part
    whose transform was written only while it was *visible*, so hidden parts kept stale poses and the
    same `t` gave different scenes depending on scrub direction. Invisible, and still wrong. Both
    agents' own purity checks passed because they sampled three and ten `t`-values; the bug needed
    sixty, forward, backward and shuffled. **If you add a mechanism, sample densely.**

**Box3D** is named as an eventual engine target. It matters **only** if it supports three.js out of
the box. **Do not port, do not restructure, and do not spend any effort in pursuit of it.**

---

## 8. Repo state as you inherit it

Two commits landed at the end of the session: `8202aa4` (both prototype directions, specs, the
prototype server) and `7e5a968` (the sketches). Working tree is clean **except one file**:

> **`CLAUDE.md` is modified and deliberately uncommitted.** It carries an open security audit of the
> Pages deploy pipeline describing an **unfixed** weakness. This repo is public, so committing a
> precise description of an unpatched hole publishes a roadmap to it. It also carries a 🐼❗ directive
> to check with Panda before touching the findings. **Leave it alone and raise it with Panda** rather
> than committing or acting on it.

Public-surface note: nothing in `prototype/` deploys, and `.md` files never deploy — but the **repo
itself is public on GitHub**, so Rule 6/7 still apply to everything you commit. No dead names, no
real surnames, no absolute local paths, no secrets. The git identity (`Spiffy-Panda`) is clean.

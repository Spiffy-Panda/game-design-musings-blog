# AUTHORING-CONTRACT.md — shared brief for the SCC author/critic chain (INTERNAL, never published)

Every agent in the Space Cargo Cannon chain reads this file first. It holds the design
brief, the house style contract for the pages, and the handle scheme. It is internal
(`.md` is never copied by `build-musing.py`) and must never be linked from a published page.

---

## 1. The brief (verbatim from Panda, the user)

> **Musing: Space Cargo Cannon**
>
> The concept of the game is a relaxing incremental with a interesting cozy interface.
> Cozy in this case being camper/tiny home cozy where the tightness and personal touch
> makes it cozy.
>
> The engagement loop is being fired from station to station in a "tin can" — you have no
> external view. Just a console that is more about monitoring tin can state, Point Defence
> Mass Drivers that break rocks and score points, and spare ammo/parts to maintain the pod.
> Depending on progression, you might not work with the PDs directly but focus on loading
> the weapons and replacing broken parts.

Design notes the chain should treat as load-bearing, not decoration:

- **Cozy = tight + personal**, in the camper / tiny-home sense. Not pastel-farm cozy. The
  room is small *on purpose*; every surface does two jobs; the player's marks accumulate on
  it. Coziness comes from mastery of a confined, owned space — not from softness.
- **No external view.** The player never sees space. Everything arrives as instrumentation:
  gauges, tapes, lamps, sound, vibration. This is the hardest and most interesting
  constraint in the pitch — do not quietly break it by adding a viewport, a minimap, or a
  radar sweep that is really a viewport.
- **The transit is the level.** A cannon shot from station A to station B is a bounded run
  with a known duration. Between shots is the meta layer (fitting out the can, spending,
  choosing the next lane).
- **The automation inversion.** Progression may take the *shooting* away from the player and
  leave them the *loading and repairing*. This is the pitch's most distinctive and most
  dangerous idea: normally incrementals automate the chores and keep the fun; this one
  proposes automating the fun and keeping the chores. Whichever version of the GDD you are
  writing, be explicit about how that is made to feel like promotion rather than demotion.
- **Relaxing incremental**, not an idle clicker with a spaceship skin. Numbers grow, but the
  moment-to-moment ask is low-stress: monitor, top up, patch, listen.

## 2. The chain (what already exists when you are called)

```
Author v1 ──► Form Critic 1 + Function Critic 1 ──► Author v2 ──► Form Critic 2 + Function Critic 2 ──► Author v3
```

| File | Role |
|------|------|
| `gdd-v1.html` | Draft One — an honest, straight attempt at the final GDD. Includes the references section. |
| `gdd-v2.html` | Draft Two — the same document rewritten under round-1 critique. |
| `gdd-v3.html` | Draft Three — the standing version, rewritten under round-2 critique. |
| `critiques.html` | All four critique reports, verbatim, with their handles. |
| `index.html` | The hub: the four cards + what the exercise was. |

All three drafts are **kept**. Nothing is deleted or superseded on disk — the point of the
musing is the visible drift from v1 to v3, so v1 must stay readable and un-patched.

## 3. Handles (Rule 8)

Page mnemonic is **`SCC`**. Four append-only series — new items take new numbers, nothing
ever renumbers:

- **`SCC.n`** — numbered design claims in the drafts. A claim keeps its number across
  versions: if `SCC.4` ("the player is promoted out of the trigger") survives into v3 in
  changed form, it is still `SCC.4` there, and the change is stated. A claim that is *cut*
  is not reused — it stays cut, and the later draft says so.
- **`FRM.n`** — form-critic findings, both rounds (round 1 starts at `FRM.1`; round 2
  continues the count, it does not restart).
- **`FUN.n`** — function-critic findings, both rounds, same rule.
- **`REF.n`** — entries in the references list.

Critics cite the claim they are attacking (`FUN.7 attacks SCC.4`). Authors cite the finding
they are answering (`SCC.4 — revised under FUN.7`). This is what makes the three drafts
diffable by a reader.

## 4. Page style contract (all published pages)

These are **HTML-first, self-contained pages** — the pattern is documented in
`../musing-tech-notes.md` ("HTML-first musings"). Non-negotiables:

- **Self-contained.** One `.html` file. Inline `<style>`, inline `<script>` if any. No
  external assets, no fonts, no CDN, no `fetch`. The page must open correctly from a raw
  `file://` double-click.
- **Both themes.** Define the light palette on `:root`, redefine tokens inside
  `@media (prefers-color-scheme: dark)`. Never hard-code a color outside the token block.
  Style the base `a{color:…}` — an unstyled link falls back to browser blue and is glaring
  in dark mode.
- **Breadcrumb**, hand-authored, identical markup on every page (see
  `../musing-tech-notes.md` "Navigation: the breadcrumb standard"):

  ```html
  <nav class="crumbs" aria-label="Breadcrumb">
    <ol>
      <li><a href="https://spiffy-panda.github.io/">Panda's Portfolio</a></li>
      <li><a href="../../index.html">Game Design Musings</a></li>
      <li><a href="index.html">Space Cargo Cannon</a></li>
      <li><span aria-current="page">Draft One — the honest attempt</span></li>
    </ol>
  </nav>
  ```

  with a local copy of the `.crumbs` CSS using this musing's tokens. Links ≥ `.92rem`,
  ~34px tap target, visible `:focus-visible` outline, `›` separators drawn by CSS
  (`li + li::before{content:"\203A"}`), not typed into the markup.
- **No `background-attachment: fixed`, no `backdrop-filter`** — they stall headless capture
  and hurt paint performance.
- **Responsive.** Wide tables scroll inside their own `overflow-x:auto` wrapper; the page
  body never scrolls sideways.
- **Rule 6 / Rule 7 (public surface).** These pages deploy to GitHub Pages. No real names,
  no local absolute paths, no machine details. The user is referred to as **Panda** if
  referred to at all. Cite third-party games and books by name — that is normal reference —
  but never paste bulk copyrighted text; no lyrics; keep quotes short and attributed.

### Palette tokens (use exactly these — they are the musing's identity)

```css
:root{
  --ground:#e9edeb; --surface:#f5f7f5; --line:#ccd3d0; --line2:#adb8b4;
  --ink:#1e2422; --ink2:#3f4a47; --ink3:#5f6a67;
  --lamp:#a94f15;          /* amber cabin lamp — primary accent, links */
  --phos:#1d7460;          /* phosphor readout green — secondary accent */
  --warn:#a8452f;          /* fault / red lamp */
  --lamp-wash:rgba(169,79,21,.07); --phos-wash:rgba(29,116,96,.07);
  --sans:'Inter','Segoe UI',system-ui,-apple-system,sans-serif;
  --mono:'Cascadia Code',Consolas,'SF Mono',ui-monospace,monospace;
  --serif:'Iowan Old Style','Palatino Linotype',Georgia,serif;
}
@media (prefers-color-scheme: dark){
  :root{
    --ground:#0b0f0e; --surface:#121817; --line:#232c2a; --line2:#3a4644;
    --ink:#dfe7e3; --ink2:#aab5b1; --ink3:#808d88;
    --lamp:#ff9a4d; --phos:#55c99f; --warn:#ff8a70;
    --lamp-wash:rgba(255,154,77,.06); --phos-wash:rgba(85,201,159,.06);
  }
}
```

> **Amendment, round 2.** Light-mode `--lamp` and `--phos` were originally `#c05f22`
> (**3.63:1**) and `#1f7a63` (**4.42:1**) — both WCAG AA failures against `--ground`, and
> between them they carry every link, the breadcrumb, all 41 handles, and the disposition
> column. They are now `--lamp:#a94f15` (**4.66:1**) and `--phos:#1d7460` (**4.78:1**), with
> the washes re-based to match. Both are still recognisably amber and phosphor-green; only
> the light-mode values move, since the dark-mode pair was never at risk. Same rule as the
> round-1 amendment: earlier drafts keep the failing values as an honest record; every page
> authored after round 2 uses the fix.

> **Amendment, round 1.** Light-mode `--ink3` was originally `#66716d`, which the round-1
> form critic measured at **4.29:1** against `--ground` — a WCAG AA failure, and `--ink3`
> carries the breadcrumb, every `th`, and every caption. It is now `#5f6a67` (**4.76:1**).
> Use the corrected value. `gdd-v1.html` keeps the original as an honest record of the
> defect; every page authored after round 1 uses the fix.

Body type is `--sans` (this is an instrument manual, not a grimoire). `--mono` for readouts,
part numbers, and tables of constants. `--serif` is available for pull-quotes and fiction
sidebars — use it sparingly and deliberately.

## 5. What "a GDD" means here

A design document a small team could actually build from, written **as if final** — not a
pitch deck, not an essay about a game. That means it commits: named systems, numbers with
units, a loop diagram in words, a scope statement, and a section that says what is *not* in
the game. Prose is fine and welcome; hedging is not. Where a number is a guess, state it as
a starting value to be tuned, and say what it is tuned against.

**Length is advisory, not a gate.** ~2,500–4,000 words of body content is a sighting shot for
a draft carrying only the design. Later drafts also carry a response-to-critique table, added
claims, and a longer reference block — mass the critique *asked for* — so they legitimately
weigh more. Judge a section by whether a reader would skip it, never against a word budget:
a padded document is a real flaw, a long document that earns its length is not. Round-1's
form critic explicitly found Draft One's overage to be *apparatus, not padding*, and
prescribed three named cuts; satisfying those satisfies the only length criticism on record.
Do not run repeated whole-document compression passes to reach a number.

Draft One carries the references (`REF.n`) — later drafts may add to the list but must not
drop entries.

## 6. Rule 1 — no inline interpreter calls (applies to every agent, no exceptions)

> **Rule 1 — No inline interpreter calls (shell one-liners are fine)**
>
> Hard rule for **interpreters**: no `python -c`, `python3 -c`, `py -c`, `node -e`, etc.
>
> Trigger: if `import` (or `require`, `using`, `#include`) appears in a command line
> you are about to send to a shell, **stop**. Create
> `scrap_scripts/<lang>/<NN>_<slug>.<ext>` and run that file instead.
>
> Shell is different. Short one-liners in PowerShell / bash / cmd are allowed
> (`git status`, a single `grep`, `ls | head`). Escalate to a file the moment the
> one-liner grows loops, variables, conditionals, or more than a couple of pipes —
> then it goes in `scrap_scripts/<lang>/`.
>
> Every script — scrap or util — must anchor to the repo root so it runs from any
> CWD: `Path(__file__).resolve().parents[N]` (Python) or the language equivalent.
> Never assume the invocation directory.

**Stern warning:** this rule has been ignored by agents before. It is not a style
preference. If you find yourself composing a shell command containing `python -c`, stop and
write a file under `scrap_scripts/python/` instead.

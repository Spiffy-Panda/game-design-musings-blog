# Form Critique — Round 1

**Document under review:** `space-cargo-cannon/gdd-v1.html` (Draft One)
**Critic remit:** form only — layout, typography, information architecture, findability, tables and figures, theming, accessibility, register. The design's merits are the Function Critic's problem and are not touched here.
**Method:** read against `AUTHORING-CONTRACT.md` §4/§5, then rendered and inspected in Chromium at 1280×900 and 375×844, in both `prefers-color-scheme` states, with measured contrast ratios, box metrics, tap-target sizes and glyph-coverage probes. `logical-magic/pitch.html` used as the house standard.

---

## Verdict

This is a **good document that needs a trim and a retrofit of its reference apparatus** — not a restructuring. The visual system is the strongest thing here: token discipline is perfect, dark mode is correct in every element including the inline SVG, the page never scrolls sideways at 375px, and three of the custom block patterns (`.claim`, `.ref`, `.loop`) are better than what the house standard offers. Nobody should be tempted to rebuild the CSS.

What fails is the document's behaviour **as a reference document**, which is what a GDD is. Three things cause almost all of it. First, nothing in the page is addressable: five numbered tables, one numbered plate, fourteen numbered claims and seventeen numbered references, and not one of them can be linked to or copied as a URL — in a document whose entire stated purpose is to be cited by handle across three drafts and four critiques. Second, the skim layer is decorative rather than functional: every `<h2>` is an epigram ("Firing at a number", "You cannot lose. You can arrive shabby."), the actual section topic is demoted to a `<p class="eyebrow">`, and the heading outline runs H1 → H4 → H2 → H5 with no H3s in half the sections — so neither a sighted skimmer nor a screen-reader user can build a table of contents from the page itself. Third, the numeric tables are typeset as prose: every number is left-aligned, so Table 5 — which exists to display a ×6-per-class staircase — hides the staircase it was built to show.

On length: the draft is 5,349 words, and the brief's suspicion that this is padding is **wrong**. Sections 1–10 total 3,455 words, comfortably inside the contract's 2,500–4,000 band. The overage is entirely apparatus: 705 words of claims plus 1,076 words of references, 33% of the document. That changes the prescription from "cut prose" to "trim the three specific duplications, compress the reference annotations, and declare the body/apparatus split so round two stops relitigating the number." See `FRM.7`.

Nothing here is a rewrite. The heaviest single item, `FRM.1`, is roughly thirty lines of mechanical change.

---

## What is working — do not touch these

1. **The `.claim` card pattern (§11).** A fixed 74px gutter holding `SCC.n` in phosphor mono, then a bold one-line title, then the commitment, then a dimmer `FALSIFIED IF` line in small caps. Fourteen of them, uniform, ~150px each. This is the best-designed element on the page and the most imitable thing in the whole musing — the falsification line in particular gives every claim a visible test without a table. Keep the pattern exactly; `FRM.1` and `FRM.2` ask only for an anchor and a heading level, not a redesign.

2. **The `.ref` three-part structure (§12).** `REF.n` + title inline, then `.what` (who made it, when, and the one mechanism that matters) as a metadata line, then `.take` in a phosphor-bordered block that says **Steal** *this* and **Avoid** *that*. This is dramatically more useful than a bibliography and it is the reason §12 earns its 1,076 words even while `FRM.7` asks you to compress them. Preserve the Steal/Avoid contract on every entry.

3. **The `.loop` strip (§2).** Five rows, phase name in lamp mono with a timing sublabel, one sentence each. This is precisely the "loop diagram in words" the contract asks for, and it beats a flowchart here. `FRM.11` fixes the timing labels; the strip itself stays.

4. **Token and theme discipline.** Zero hard-coded colours outside the token block; the SVG drives every stroke and fill through `.sP`/`.fL`/`.washL` classes so the plate re-themes correctly rather than assuming light; the `.plate .scroll` and `.tbl` overflow wrappers both work, and `documentElement.scrollWidth` equals `clientWidth` (375px) at mobile — the body genuinely never scrolls sideways. The one exception is `FRM.9`, which is a missing token, not a discipline failure.

5. **Table 3 (failure modes) and its column order.** `Fault | The tell (audio first) | Repair | Hands` is the right order — you look up a symptom and read across to the action. The "tell" column is the best table idea in the document. `FRM.5` changes only the alignment and the unit placement.

6. **The plate's `aria-label`.** A real 106-character text equivalent naming all four clusters and their positions, not "console diagram". Most inline SVGs in hand-authored pages get `role="img"` and nothing useful; this one is a genuine alternative. Keep it and extend it if the plate changes.

7. **Register.** Paragraphs are 3–5 sentences, the prose commits without hedging, and the serif `.aside` is used exactly once in the whole document (§6) — restraint that makes it land. The "stated so it can be argued with" callout framing is the right voice for a GDD.

---

## Findings

### FRM.1 — Every citable handle in the document is unlinkable
**Severity: blocking**

The page numbers 37 things and makes none of them addressable:

| Element | Count | `id` | Anchor affordance |
|---|---|---|---|
| Sections | 12 | yes | yes (the nav) |
| Claims `SCC.1`–`SCC.14` | 14 | `id="scc-1"`… | **none** |
| References `REF.1`–`REF.17` | 17 | `id="ref-1"`… | **none** |
| Tables 1–5 | 5 | **none** | **none** |
| Plate I | 1 | **none** | **none** |

`<div class="id">SCC.1</div>` and `<span class="rid">REF.1</span>` are inert text. The claims and refs at least have `id`s, so an inbound link works — the document proves it, with `<a href="#scc-11">SCC.11</a>` inside REF.2 — but there is no way for a reader to *obtain* that URL. There is no right-click-copy-link, no visible `#`, nothing. And the five tables and the plate have no `id` at all, so "see Table 3" is unresolvable even by hand-editing a URL.

This defeats the document's declared function. `AUTHORING-CONTRACT.md` §3 states that critics cite the claim they attack (`FUN.7 attacks SCC.4`) and authors cite the finding they answer, and that this cross-citation "is what makes the three drafts diffable by a reader." A reader following `FUN.7 attacks SCC.4` from `critiques.html` has to open Draft One, scroll ~11,000px, and eyeball fourteen cards.

**Prescription — three mechanical changes:**
1. Make each handle its own permalink: `<a class="id" href="#scc-4">SCC.4</a>`, styled `text-decoration:none` in `--phos`, with `:hover{text-decoration:underline}` and a `:focus-visible` outline. Same for `.rid` in `--lamp`. Nothing moves; the label becomes the link.
2. Give every table and the plate an `id` (`id="tbl-3"`, `id="plate-1"`) and wrap the caption text in a self-link the same way.
3. Add a **handle index** at the top of §11 and §12: a wrapped chip row reusing the existing `.doclinks` pill style — `SCC.1 SCC.2 … SCC.14` — each linking to its card. Same for `REF.1`–`REF.17`. This costs ~90px per section and turns two long scroll-throughs into a directory.

Add `scroll-margin-top` to the new table/plate targets as well — see `FRM.4`.

---

### FRM.2 — The skim layer is epigrams; the real section names are in a paragraph, and the heading outline is broken
**Severity: major**

Every section carries three different names, and the least useful one is the largest:

| § | Nav label | `p.eyebrow` | `<h2>` (the only real heading) |
|---|---|---|---|
| 3 | CONSOLE | The console | Forty ways of being told about a rock |
| 4 | DRIVERS | Point Defence Mass Drivers | Firing at a number |
| 5 | UPKEEP | Consumables, wear, repair | Everything wears, and it lies before it dies |
| 7 | ECONOMY | Economy and number growth | What grows, how fast, and why there is no prestige |
| 8 | STAKES | Failure and stakes | You cannot lose. You can arrive shabby. |

A reader scrolling the rendered page sees only the H2s, at `clamp(23px,3.3vw,31px)/700`. "Firing at a number" does not tell you that §4 is where the ammunition table lives. The informative label — `§ 4 · Point Defence Mass Drivers` — is set at 11.5px in `--ink3` immediately above it, i.e. the smallest and lowest-contrast type in the section is carrying the section's identity.

The machine-readable outline is worse. Measured heading sequence: `H1 → H4 (Document status) → H2 → H5 ×4 → H2 → H2 → H3 → H3 → H2 → H5 ×2 → …`. The document contains 45 `<h5>` elements (panel titles, cut cards, all 14 claims, all 17 references) and never an H3 or H4 above them. So a screen-reader user pulling up the heading list gets fourteen levels-5 named after design claims and seventeen named after video games, hanging directly off level-2 epigrams, with no level-3 or level-4 rungs. Sighted or not, you cannot derive the document's structure from its headings.

**Prescription:**
1. Fold the eyebrow into the heading: `<h2><span class="num">§ 4</span> Point Defence Mass Drivers <span class="epi">— firing at a number</span></h2>`, with `.epi` at `font-weight:400; color:var(--ink3)` on its own line. The informative name gets the type weight; the epigram survives as a subtitle. Keep the nav labels identical to the new first clause.
2. Demote the four `.panel h5` / `.cut h5` / `.claim h5` / `.ref h5` uses to `<h3>`, and promote nothing — or, cleaner, make `.panel`/`.cut` titles non-headings (`<p class="h">`, since they are card labels rather than document structure) and give `.claim`/`.ref` titles `<h3>`. Either fixes the skip; do not leave a mixed outline.
3. `.dochead h4` ("Document status") appears before the first H2 — make it a `<p class="lbl">`. It is a field label, not a heading.

---

### FRM.3 — Light mode fails WCAG AA on `--ink3`, and that token carries the navigation, every table header and every caption
**Severity: major**

Measured contrast, light mode: `--ink3` `#66716d` on `--ground` `#e9edeb` = **4.29:1**. On `--surface` `#f5f7f5` = 4.70:1. AA for normal-size text is 4.5:1, and none of the affected text qualifies as "large" (that needs ≥18.66px bold or ≥24px regular).

Failing at 4.29:1 on `--ground`:

| Element | Size / weight |
|---|---|
| `nav.sections a` — the entire section navigation | 11.5px / 600 |
| `.tbl th` — every column header in all five tables | 10.5px / 700 |
| `.tbl caption` — every table's number and name | 10.5px / 700 |
| `.cut p` — the six "what is cut" card bodies | 14px / 400 |
| `.eyebrow` — the section identity labels (see `FRM.2`) | 11.5px / 700 |
| `footer p` | 13px / 400 |

Dark mode is fine throughout (`--ink3` `#808d88` measures 5.59:1 on ground, 5.20:1 on surface), so this is a light-mode-only defect — which means it will be missed by anyone reviewing in a dark editor.

Note the conflict: `AUTHORING-CONTRACT.md` §4 says the palette tokens are the musing's identity and to "use exactly these." Flag it rather than quietly diverging, then fix it one of two ways:

**Prescription (pick one, and record the choice):**
- **Preferred — raise the token** in the shared light block only: `--ink3:#5c6763` measures ~4.85:1 on `--ground` and ~5.3:1 on `--surface`, is visually indistinguishable from `#66716d` in isolation, and fixes all six element classes at once plus the SVG's `.sl`/`.fI3` labels. Dark stays untouched. This changes the contract's palette, so raise it with the chain owner as a contract amendment, not a silent edit.
- **Or move the offenders off the token:** set `.tbl th`, `.tbl caption` and `.eyebrow` to `--ink2` (7.79:1) and darken only the nav. This keeps the palette verbatim but leaves `--ink3`-on-`--ground` as a trap for the next author.

---

### FRM.4 — The sticky nav has no matching scroll offset, so every nav jump slices the section label in half
**Severity: major**

Measured at 1280×900: `nav.sections` is **61.1px** tall (it wraps to two rows even at desktop width). After navigating to `#console` and letting smooth-scroll settle, the section's `p.eyebrow` sits at `top: 50px` — **underneath the nav bar** — and the `<h2>` at `top: 81px`, i.e. 20px clear of it. Confirmed visually: "§ 3 · THE CONSOLE" is bisected by the nav's lower border.

The CSS shows this was a known problem that was only half-solved: `.claim` and `.ref` both carry `scroll-margin-top:64px`. `section` carries none. So the twelve links in the primary navigation — the only navigation the document has — all land wrong, while the anchors nobody can reach (`FRM.1`) land right.

It is worse at 375px, where the nav wraps to three rows and measures **84px**, so the eyebrow *and* the top of the H2 both land behind it.

**Prescription:** `section{scroll-margin-top:96px}` (covers the 84px mobile nav with breathing room), and add the same to the new `id`s from `FRM.1`. If you would rather not lose the space, set `scroll-margin-top:clamp(70px,12vh,100px)`. Also reduce the nav's own height — see `FRM.6` — since 61px of permanent sticky chrome at desktop and 84px (10% of the viewport) at mobile is a lot to pay for a jump list.

---

### FRM.5 — Numeric columns are left-aligned and units live in cells, so Table 5 hides the curve it was built to show
**Severity: major**

`.tbl td` sets no `text-align`, and `.tbl th` explicitly sets `text-align:left`. So every number in all five tables is left-aligned, in monospace. In Table 5 the Base haulage column reads, top to bottom:

```
₣ 120
₣ 700
₣ 4,200
₣ 26,000
₣ 160,000
```

All five flush left. The prose immediately below claims "Roughly ×6 per class, ×1,300 across the campaign" — the exact shape a right-aligned column would draw for free as a descending staircase of digit-widths. The table that exists to make the growth curve legible instead makes it something you have to take on faith and verify with arithmetic. Table 3 has the same problem in miniature: `12 s / 25 s / 8 s / 6 s / 18 s / 15 s / 30 s`, left-aligned, so the single-digit values don't stack under the tens and you cannot see at a glance that a bus fault costs five times a fuse pop.

Separately, units are repeated in every cell instead of hoisted into the header: `Gm` five times, `min` five times, `s` seven times, `₣` ten times. That is noise in the column and width the mobile viewport does not have.

**Prescription:**
1. `.tbl .num{text-align:right}` and `.tbl th.num{text-align:right}`; add `class="num"` to the matching `<th>`s. Use `font-variant-numeric:tabular-nums` on `.tbl .num` so the fallback proportional face still aligns if the mono stack misses.
2. Hoist every unit into the header and strip it from cells: `Length (Gm)`, `Transit (min)`, `Base haulage (₣)`, `Typical net (₣)`, `Hands (s)`, `Heat (°C)`. Cells become bare numbers.
3. Table 5's `Class` column is the only numeric column not wearing `.num` — it renders in body sans while every neighbour is mono. Make it consistent.

This one is about six lines of CSS and a pass over five `<thead>`s, and it improves every table in the document.

---

### FRM.6 — The section nav is the weakest element on the page: 20px tap targets, and it precedes the page's own identity
**Severity: major**

Measured at 375px: `nav.sections a` boxes are **20px tall** (70×20, 47×20, …), with a 3px row gap between the three wrapped rows. The contract mandates ~34px targets for the breadcrumb — the crumb links measure 33px, correctly — and WCAG 2.5.8 asks for 24×24px minimum. The nav is under both, and with a 3px gap the rows are close enough that tapping "6 RANK" on row two risks hitting "2 LOOP" above it.

Three further problems with the same element:

- **It precedes the breadcrumb and the H1 in DOM order.** `<nav class="sections">` is the first thing in `<body>`; the breadcrumb and `<h1>` are inside `<header class="hero">` after it. So a keyboard or screen-reader user traverses twelve jump-links to sections they have not yet been told exist before reaching the page title. There is no skip link.
- **No designed focus state.** `nav.sections a` defines only `:hover`. The contract calls for a visible `:focus-visible` outline and the breadcrumb has one; the nav, the `.doclinks` pills, and the inline `SCC.n` links in §12 all fall back to the UA ring.
- **No current-section indicator** in a document that is 17,200px tall at desktop (19 viewports) and 28,173px at 375px (33 screens). Twelve links, none of which ever tells you which one you are inside.

**Prescription:**
1. `nav.sections a{padding:7px 4px; margin:-7px 0}` — 34px targets with no change to the visual rhythm; raise the row gap to 6px.
2. Move `nav.sections` to *after* `header.hero` in the DOM. `position:sticky` still works: it will pin once the hero scrolls past, which is better behaviour anyway — the nav appears when it becomes useful. Add `<a class="skip" href="#concept">Skip to the document</a>` as the first focusable element.
3. Add `nav.sections a:focus-visible{outline:2px solid var(--lamp); outline-offset:2px}` and the same for `.doclinks a` and body `a`.
4. For the current-section indicator, the contract permits an inline `<script>`: an eight-line `IntersectionObserver` toggling an `aria-current="true"` on the matching nav link, styled `color:var(--ink); border-bottom:2px solid var(--lamp)`. If you would rather stay script-free, at minimum mark the nav up as an `<ol>` so AT announces "12 items" and the position within it.

---

### FRM.7 — The 1,350-word overage is apparatus, not padding — cut the three duplications, compress the annotations, and declare the split
**Severity: major**

Measured body word counts (nav, footer and SVG text excluded):

| Section | Words | Rendered height |
|---|---|---|
| §1–§10 (the design) | **3,455** | 11,114px |
| §11 claims (14 × ~50w) | 705 | 2,197px |
| §12 references (17 × ~63w) | 1,076 | 3,005px |
| Hero + dochead | 113 | — |
| **Total** | **5,349** | 17,200px |

So the prose body is *inside* the contract's 2,500–4,000 band, and the apparatus — which the contract mandates and forbids later drafts from dropping — is 33% of the document. A uniform trim would damage the good part. Cut these three specific duplications instead:

1. **§3's "Cluster B — the outside, inferred" paragraph (~60 words).** It says "no position, no shape, no motion vector… one number per bearing" — which the `.callout.l` 200px below says better ("The strip hands you a 24-element vector of loudness"), and which `SCC.3` says a third time. Three statements of one constraint. Delete the paragraph; keep the callout and the claim.
2. **§6's closing `.aside` vs `SCC.4` (~95 words duplicated).** Both carry "decision density rises monotonically… two competing jobs at Rider, nine at Chief." Keep the aside — it is the document's one serif moment and it earns it — and cut `SCC.4`'s body to the bare commitment plus a link to §6.
3. **§7's "Roughly ×6 per class, ×1,300 across the campaign" paragraph vs `SCC.11`** (~40 words duplicated), and **§10's cut cards vs `SCC.2`/`SCC.10`/`SCC.12`/`SCC.13`** (~70 words). The cut cards should become pointers in the style already used by "Prestige and offline income — *Argued in §7*", which is exactly right and should be the pattern for all six.

Then compress §12 without losing an entry — the contract forbids dropping `REF.n`, not trimming them. At 63 words average there is slack: cap `.what` at ~20 words (publisher, year, and the one mechanism) and `.take` at ~28. Seventeen entries at ~45 words is 765, saving **~310 words** with the Steal/Avoid structure intact.

Target: §1–§10 at ~2,950, apparatus at ~1,500, total ~4,550. Then **state the split in the dochead** — "≈2,950 words of body, plus 14 claims and 17 references" — so round two argues about the prose budget rather than rediscovering that the reference list is a fifth of the page.

---

### FRM.8 — Plate I: three text collisions in Cluster A, an unlabelled instrument, a cluster that no prose explains, and no scroll hint on mobile
**Severity: minor**

The plate is a good figure with a scruffy left third. Rendered at desktop, Cluster A has three overlaps:

- `0–120 kPa, red bug` (x=54, y=143) runs straight into the left SKIN dial (`cx=130 cy=134 r=15`) — "red bug" is overprinted on the circle.
- `SKIN / CORE` (y=160) overprints the bottom arc of both dials.
- `AMP DRAW` (y=200) overprints the amp-draw arc above it.

Cluster A also draws a four-square rack at `translate(30,202)` with **no label at all** — that is the Cell Stack, one of the five instruments the `.rack` cards below describe, and a reader cannot map it. Meanwhile Cluster A is cramped against a Cluster C that is half empty, and Cluster D is a 732×64 box holding three text labels and nothing else.

The structural version of the same problem: the plate presents four clusters, and the document then explains **two** of them in `.rack` cards (A and B), one somewhere else entirely (C, in §4), and **D never** — the Manifest Clip, the split-flap Score Counter and the Slate are drawn on the console and described nowhere in the ten sections. The figure promises a contents that the prose does not deliver.

At 375px the plate scrolls correctly inside `.plate .scroll` (verified: body `scrollWidth` stays 375), but you see about 45% of a figure whose entire point is the spatial relationship between clusters, and the caption gives no hint that there is more to the right.

**Prescription:**
1. Re-space Cluster A: move the pressure sub-label to `y=155` under `PRESSURE` and shift the dial pair to `cx=150/188`; move `SKIN / CORE` to `y=170` and `AMP DRAW` to `y=210`, growing the cluster's height if needed. Label the cell rack `CELL STACK · 4`.
2. Either give Cluster D a `.rack` of its own in §3 (three cards: Manifest Clip, Score Counter, The Slate) or remove D from the plate. Do not draw an instrument group the document never explains. Add a one-line pointer under Cluster C: "detailed in §4".
3. Add the scroll hint to the caption — "Plate I — … *Scroll to see clusters C and D.*" — inside a `@media (max-width:700px)` span, and give `.plate .scroll` `tabindex="0"` plus an `aria-label` so it is keyboard-scrollable.

---

### FRM.9 — The fault callout uses the amber wash, so §5's warning reads as a highlight
**Severity: minor**

```css
.callout.w{border-left-color:var(--warn); background:var(--lamp-wash)}
```

There is no `--warn-wash` token, so the warn variant borrows the lamp wash. The result, visible in §5: "Below condition 30, a component misreports before it fails" — the document's one genuine warning callout — sits on a warm amber field with a 4px red border, visually a near-twin of the `.callout.l` in §3. The only distinguishing signal is 4 pixels of edge colour. This also quietly undercuts §9's own rule that red is reserved for faults, by pairing the fault border with the "human things" wash.

**Prescription:** add the missing sibling to the token block — `--warn-wash:rgba(168,69,47,.07)` light, `rgba(255,138,112,.06)` dark — and point `.callout.w` at it. This is a token *addition* consistent with the existing `--lamp-wash`/`--phos-wash` pattern rather than a palette change, but note it alongside `FRM.3` when you raise the contract amendment.

---

### FRM.10 — Table 1's "Cost" column is prose wearing the numeric style
**Severity: minor**

```html
<td class="num">1 round, two new problems</td>
<td class="num">hull damage, a fault</td>
```

`.tbl .num` is `font-family:var(--mono); font-size:13px; white-space:nowrap`. Applying it to sentences does two bad things: it typesets prose in 13px monospace, and `nowrap` forbids the cell from ever wrapping, so those two strings set the table's minimum width and are the reason Table 1 needs a horizontal scrollbar at 375px — where the Cost column is entirely off-screen with nothing indicating it exists. The Score column has the same confusion at a smaller scale: `1.00 × mass value` and `0.60 × each` put the multiplicand inside the cell instead of the header.

**Prescription:** split Cost into `Rounds` / `Heat (°C)` / `Consequence`, with `.num` on the first two only and the third in normal body style so it can wrap. Rename Score to `Score (× mass value)` and reduce the cells to `1.00`, `0.60 ea.`, `0`, `0`. This also puts the two columns a reader actually compares — score and rounds — to the left of the widest column instead of behind it.

---

### FRM.11 — The loop strip's five timings are in four different units, so it is not a timeline
**Severity: minor**

The `.step .ph em` sublabels read, in order: `0:00 – 0:12` (absolute clock), `first ~20%` (fraction of transit), `the meat` (no quantity), `last ~8%` (fraction), `meta` (not a time). A reader cannot answer "how much of a run is spent in the fields?" from the strip that exists to answer it — you have to subtract two percentages from one, and one of the five phases declines to give a number at all.

The section also inherits an unreconciled duration from §1, which says "the next eleven minutes," while Table 5 puts a Class-1 transit — where the game starts — at 6 min and Class 2 at 11 min. §1 never says which class it is describing.

**Prescription:** put all five on one scale, percent-of-transit with the Class-2 baseline in parentheses: `0–2% (0:00–0:12)`, `2–20% (0:12–2:12)`, `20–92% (2:12–10:07)`, `92–100% (10:07–11:00)`, `between transits`. Then have §1 say "the next eleven minutes *of a Class-2 lane*" — or use 6 min and match the opening lane — so the two numbers reconcile.

---

### FRM.12 — There is no vitals block; platform, team and schedule are at the bottom of §10
**Severity: minor**

The first thing a GDD reader wants is the fact sheet: genre, platform, team size, schedule, session length, time-to-credits. All of it exists — "PC first… Steam Deck verified at ship, no console at launch", "Four people, 14–18 months", "Six to twelve hours to Chief" — buried in a bullet list in §10, at roughly 13,000px, the second-to-last section. The `.dochead` block at the top, which is the natural home and already has the right visual weight, instead holds only draft-chain metadata that matters to this exercise rather than to the game.

**Prescription:** add a compact `<dl>` beside or beneath the existing `.dochead` — Genre / Platform / Team / Schedule / Session / To credits, six rows of `--mono` values in two columns. Keep the draft-status paragraph and the `.doclinks` pills; they are doing their job. Leave §10's list in place as the detailed version.

---

### FRM.13 — Table and figure semantics are below the house standard set by `logical-magic/pitch.html`
**Severity: minor**

The house standard wraps its tables as `<div class="tbl" role="figure" aria-label="Cost comparison of four casting routes for Emberfield">`. This document's five `.tbl` wrappers have no `role`, no `aria-label`, and no `id`. Additionally:

- No `scope="col"` on any `<th>` in any of the five tables, so AT cannot reliably associate cells with headers in tables that are 4–6 columns wide.
- `.tbl{overflow-x:auto}` creates five scroll containers with no `tabindex="0"`, so a keyboard user cannot scroll them to reach the off-screen right-hand columns — which at 375px means Table 1's Cost and Table 5's Typical net are unreachable without a pointer.
- `<caption>` is present on all five and correctly `caption-side:top`, which is good and should stay — the accessible name is there, it just is not doing the ARIA work.

**Prescription:** add `scope="col"` to all `<th>`; add `tabindex="0"` to each `.tbl` (the `<caption>` already supplies the name once `role="figure"`/`aria-labelledby` points at it); and adopt `pitch.html`'s `role="figure"` + `aria-label` wrapper for consistency across the musing. Fold the `id`s from `FRM.1` into the same pass.

---

### FRM.14 — Table 2 fuses two quantities into one cell and omits the one number the reader needs
**Severity: minor**

The `Crate` column reads `50 · ₣ 40`, `20 · ₣ 110`, `12 · ₣ 65` — count and price joined by a middot in a single cell, so neither is sortable or comparable by eye. And the figure a reader actually wants when choosing ammunition, cost per round, is absent: it is ₣0.80, ₣5.50 and ₣5.42 respectively, which the reader must derive by division to discover that sabot and canister are within 2% of each other while slug is seven times cheaper. That is the document failing to transmit a comparison it clearly intends the reader to make.

**Prescription:** split into `Rounds/crate` | `Crate (₣)` | `Per round (₣)`, all three right-aligned per `FRM.5`. Three columns, no new prose, and the trade-off becomes visible.

---

### FRM.15 — Seventeen references in one undifferentiated run, with the only piece of research at #14
**Severity: minor**

§12 is thirteen games, one journal paper, one book, one piece of hardware and one building, presented as a flat sequence of identical cards over 3,005px. A reader looking for the research backing — Bainbridge's "Ironies of Automation", which the document itself treats as the spine and strongest opponent of `SCC.4` — has to read past fourteen game entries to find it. There is no way to tell from the outside that §12 contains anything but a games list.

Cross-referencing is also one-directional: five refs link forward into claims (`REF.2`→`SCC.11`, `REF.8`→`SCC.5`, `REF.10`/`REF.11`→`SCC.13`, `REF.14`→`SCC.4`/`SCC.6`), and no claim ever links back to the reference that supports it.

**Prescription:**
1. Add a type chip to each entry, reusing the `.doclinks` pill style at ~10px in `--ink3` next to `REF.n`: `GAME`, `PAPER`, `BOOK`, `HARDWARE`, `BUILDING`. Cheapest possible fix, no reordering, and it makes the four non-game entries findable by scanning.
2. Or group under three `<h3>`s — *Games* (1–13), *Research and history* (14–16), *Objects and rooms* (17). This also supplies the missing H3 rung from `FRM.2`. Handles keep their numbers either way, per the append-only rule.
3. Add the reciprocal links: each claim card gets a `.test`-styled footer line — "*Argued in §6 · supported by REF.14, REF.15*".

---

### FRM.16 — `₣` is unreadable at 13px and is an unnecessary portability bet
**Severity: polish**

To be precise about this rather than assume: I probed glyph coverage by rendering `₣` (U+20A3), `F`, and a guaranteed-missing codepoint to canvas and comparing bitmaps. In Cascadia Code/Consolas and in Inter/Segoe UI, `₣` renders as a **distinct glyph** from both — so this is *not* a missing-glyph bug on Windows. But at the 13px used in `.tbl .num` the crossbar is effectively sub-pixel, and in the rendered Table 5 the column reads as `F 120`, `F 700`, `F 4,200`. The page also has ten instances of it inside table cells, where `FRM.5` wants the currency symbol hoisted into the header anyway — and the contract's no-webfont rule means the glyph's fate on a Mac (`SF Mono`) or Linux (`ui-monospace`) is out of the page's control.

**Prescription:** keep `₣` exactly once, in §7's prose where the currency is introduced and set at 16.5px in the sans face, where the bar is legible. Everywhere else, hoist it into the column header — `Base haulage (₣)` — and leave cells as bare numbers. Zero glyphs at 13px, and it is the same edit `FRM.5` already asks for.

---

### FRM.17 — `.callout` is doing three different jobs, and there are eight of them
**Severity: polish**

The document has three callout variants (`.callout`, `.callout.l`, `.callout.w`) plus `.panel` in four colours plus `.inst` in three plus `.cut` plus `.step` plus `.claim` plus `.ref` — eleven card-ish block types, each with its own border-colour code, and no legend anywhere explaining what phosphor-topped means versus amber-topped versus red-topped. In §1 the four `.panel` alternate `p, l, p, l` purely for rhythm, which teaches the reader that the colour is decorative; in §6 all three panels are `p`, and in §4 one is `w` and one is `l`, where the colour *is* semantic. The same signal means "texture" in one section and "meaning" in another.

**Prescription:** commit to one rule and apply it — suggested: `--phos` = a claim about the machine, `--lamp` = a claim about the person, `--warn` = a failure mode — and fix §1's four pillars to follow it rather than alternate. Then state the rule once, in one line, in the dochead. If a colour code is worth having in a document with eleven block types, it is worth a legend; if it is not worth a legend, make the panels uniform and save the reader the decoding.

---

## Priority note

If the author can act on only three:

1. **`FRM.1`** — make the handles linkable and add the two handle indexes. This is the one finding that changes what the document *is*: without it, `SCC.n` and `REF.n` are decoration, and the three-draft chain the contract describes cannot actually be followed by a reader. Roughly thirty lines of mechanical change for the largest gain on the page.
2. **`FRM.2`** — put the section's real name in the heading and repair the H1→H4→H2→H5 outline. This is what makes the page usable by someone who landed on it looking for one number, which is how a GDD is read.
3. **`FRM.7`** — take the 455 words out of the three named duplications, compress the reference annotations by ~310 without dropping an entry, and declare the body/apparatus split in the dochead. Do it in that order and the length question is settled rather than deferred to round two.

Then, regardless: **`FRM.3`, `FRM.4` and `FRM.5` together are about a dozen lines of CSS** — one token value, one `scroll-margin-top`, one `text-align:right` plus a pass over five `<thead>`s. They are the cheapest quality-per-keystroke in the whole report and there is no reason to leave any of them for round two.

And the standing instruction: `.claim`, `.ref`, `.loop`, the token discipline, and Table 3's column order are the parts of this draft worth keeping. Every finding above is compatible with leaving all five intact. If the rewrite loses them, it has gone wrong.

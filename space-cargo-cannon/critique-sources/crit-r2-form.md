# Form Critique — Round 2

**Document under review:** `space-cargo-cannon/gdd-v2.html` (Draft Two)
**Predecessor consulted only to judge round-1 fixes:** `gdd-v1.html` (frozen; no findings filed against it)
**Critic remit:** form only — layout, typography, information architecture, findability, tables and figures, theming, accessibility, density. The design is the Function Critic's problem.
**Method:** read against `AUTHORING-CONTRACT.md` §4/§5 (including round 1's `--ink3` amendment and the length-is-advisory amendment), then rendered in Chromium via Playwright at 1280×900, 768×900 and 390×844, in both `prefers-color-scheme` states, with measured contrast ratios, box metrics, tap targets, overflow deltas, caption-clip deltas, `IntersectionObserver` behaviour probed at ten scroll positions, and a static structural audit in `scrap_scripts/python/62_scc_v2_form_r2_audit.py` (new numbered file; `60_`/`61_` read but not modified). Every number below is measured, not taken from §11.

---

## Verdict

**Draft Two is better than Draft One as a document, decisively — not merely different.** The three things round 1 said were wrong with it *as a reference document* are actually fixed, and fixed properly rather than gestured at. Addressability is complete: 72 `id`s, 209 internal links, **zero** dangling targets, 50 visible self-link affordances, and `scroll-margin-top` on every one of them. The heading outline is repaired to H1 → H2 → H3 with **zero** level skips and **zero** `h4`/`h5`/`h6` elements in the file. The tables are now typeset as tables — right-aligned numerics with `tabular-nums`, units hoisted into headers — so Table 7 draws the growth staircase it exists to draw. And the `.hindex` chip rows are a better answer to §12/§13 findability than round 1 asked for.

The author's self-reported numbers are almost all true. I checked the six specific claims the brief flagged and five confirm exactly (72 ids, 209 links, 0 dangling, 50 affordances, no sideways body scroll at 375 or 1280). Tap targets measure 29–38px as claimed. Light `--ink3` measures 4.75:1, not the asserted 4.76:1 — a rounding difference, and it passes AA. Given a chain in which two accessibility fixes were previously asserted before they worked, this is a real improvement in the author's discipline, and it should be said plainly.

What is left divides into three kinds, and it is worth separating them because they mean different things about the draft:

**One class of defect round 1 half-swept.** `FRM.3` fixed `--ink3` and stopped. In light mode `--lamp` measures **3.63:1** and `--phos` **4.42:1** against `--ground` — both below AA for normal-size text — and between them they carry every link on the page, the breadcrumb, every `SCC.n` and `REF.n` handle, every inline `.m` reference, and the entire Disposition column. That is a strictly larger surface than the one round 1 caught. It is the single most valuable thing in this report (`FRM.18`).

**A set of defects that are new because the document got bigger and denser.** At 390px the page is 49,272px tall — 58 screens, up from Draft One's 33 — and pressure shows in places the author did not check: the mobile nav shows 3 of 14 items and never scrolls to the current section (`FRM.19`); six of eight table captions are clipped horizontally (`FRM.20`); Table 7 hides the `Net` column at every viewport width including desktop (`FRM.22`). None of these existed in Draft One because Draft One did not have fourteen nav items, eight tables or a twelve-column table.

**One factual error in the apparatus.** §11's prose states the body "hit the band at ≈3,700 words". It measures **5,152**, and the dochead two screens above says "about 5,000". The section that exists to settle the length argument gets the number wrong by ~1,450 words and contradicts the document's own front matter (`FRM.21`). Per the orchestrator I am not re-filing a length finding, and I explicitly uphold round 1's diagnosis that the overage is apparatus rather than padding — which is exactly why the printed figures have to be right.

**On the skim layer,** which the brief asked about: the body has one now. Fourteen `h2`s carrying real section names with the epigram demoted to a subtitle, sixteen structural `h3`s, and a nav that works at desktop. §12 and §13 have the best skim layer in the musing — the chip rows. §11 has none: 3,338px of disposition table with no index, no row anchors, and thirty rows reading "Accepted" so the six that matter are invisible. That is the one section where the answer to "does it scan at ~10,500 words" is no.

**No blocking findings.** Nothing in Draft Two defeats the document's declared function the way `FRM.1` did. Six majors, five minors, two polish — on a document that doubled in size. That is progress, and the remaining work is roughly forty lines of CSS, one restructured wrapper, six sentences of numbers, and one eight-line script addition.

---

## Round-1 audit

Measured, one row per finding. "Verified" means I reproduced the fix on the artifact, not that I read the claim.

| # | Author's disposition | My judgment | Evidence |
|---|---|---|---|
| `FRM.1` | Accepted | **verified** | 72 `id`s / 209 internal links / **0 dangling** / 50 self-link affordances. `scc-1..21`, `ref-1..20`, `tbl-1..8`, `plate-1` all present. Handle-index chip rows head §12 and §13. Complete. |
| `FRM.2` | Accepted | **verified** | Heading levels `{1:1, 2:14, 3:57}`, **0 skips**, **0** `h4`/`h5`/`h6` in the file. `§ N` + real name + `.epi` subtitle in one `h2`. Panel/cut/instrument titles are `p.h`. |
| `FRM.3` | Accepted | **verified** | Light `--ink3` `#5f6a67` = **4.75:1** on `--ground`, 5.21:1 on `--surface`. AA pass. (Asserted 4.76:1; rounding.) But the token *class* was not swept — see `FRM.18`. |
| `FRM.4` | Accepted | **verified** | `scroll-margin-top:clamp(80px,12vh,104px)` on `section`, `.tbl`, `.plate`, `.claim`, `.ref`. Jump to `#rank` at 768px lands the `h2` at y=155.9 with the nav bottom at 93.6 — **62px clear**. |
| `FRM.5` | Accepted | **partial** | Right-alignment + `tabular-nums` present on `th.num` and `td.num`; units hoisted; Table 7's staircase is now legible. Two residues: Table 3's `Class` **header is left-aligned over right-aligned cells** (the only true alignment mismatch in eight tables), and Table 5's `Lanes` cells still carry the unit in-cell (`Cls 1`, `Cls 2`) instead of hoisted. |
| `FRM.6` | Accepted | **partial** | Nav moved after the hero ✓, marked up as `ol` ✓, 38px targets ✓, skip link ✓, `:focus-visible` on nav/pills/body links ✓, `IntersectionObserver` indicator **logically correct at all ten scroll positions tested**. But round 1 also asked to *reduce* the nav's height and it went **61.1px → 93.6px** at desktop (`FRM.24`), and on mobile the indicator is invisible for 13 of 14 sections (`FRM.19`). Four of six sub-items landed. |
| `FRM.7` | Partial | **rejection sound** | The length rejection is upheld and settled: the overage is apparatus. Measured body 5,152 / apparatus 5,348 / doc 11,022. Reference compression: correctly refused — the mean entry is 75 words and the two long ones (`REF.14`, `REF.20`) are the two doing the most argumentative work. All three named duplications are gone. **But the numbers §11 prints for itself are wrong** — `FRM.21`. |
| `FRM.8` | Accepted | **verified** | All three Cluster-A collisions gone (checked by geometry and by a device-scale crop): pressure sub-label clear of the dials, `SKIN / CORE °C` below both circles, `AMP DRAW · A` clear of its arc. Cell rack labelled. Cluster D given four rack cards. Caption hint + `tabindex="0"` present. Two residues folded into `FRM.30`. |
| `FRM.9` | Accepted | **verified** | `--warn-wash` defined in both themes; `.callout.w` points at it. §5's fault callout now reads as a warning. |
| `FRM.10` | Accepted | **verified** | Table 1 = `Outcome \| What the strip does \| Score (× mass value) \| Rounds \| Heat (°C) \| Consequence`, `.num` on the three numeric columns only, prose free to wrap. |
| `FRM.11` | Accepted | **verified** | All five loop phases on percent-of-transit with a parenthesised Class-2 clock; §2 states the baseline explicitly; §1 no longer names a contradicting duration. |
| `FRM.12` | Accepted | **verified** | Six-row `dl.vitals` present with all six requested rows, values in `--mono`. Placement is a new problem — `FRM.25`. |
| `FRM.13` | Accepted | **verified** | `scope="col"` on every `th`; all eight `.tbl` wrappers carry `role="figure"` + `aria-labelledby` + `tabindex="0"`; `.tbl:focus-visible` outline added. The caption-clipping consequence is new — `FRM.20`. |
| `FRM.14` | Accepted | **verified** | Table 2 = `Rounds/crate \| Crate (₣) \| Per round (₣) \| Crate (m³)`, all right-aligned. `0.80 / 1.40 / 1.80` now visible without division. |
| `FRM.15` | Partial | **rejection sound** | The append-only argument holds: `REF.18`–`20` are game / game / book, so *Games 1–13 / Research 14–16 / Objects 17* would either break its own grouping or force handles out of sequence. Grouping was the wrong prescription. **But the substitute is half-built** — the chips work on the cards and are absent from the index, which is the only place a reader scans instead of scrolling 3,920px. See `FRM.29`. |
| `FRM.16` | Accepted | **regressed** | Literally satisfied — zero instances at 13px in a numeric cell, one in §7 prose. But the eight hoisted instances now sit in `th.num` at **10.5px uppercase Inter**, *smaller* than the 13px the finding complained about, and a device-scale crop shows every money column reading **`FEE (F)`, `SCORE (F)`, `CONSUM. (F)`, `UPKEEP (F)`**. The crossbar is gone. The letter of the fix, the opposite of its intent. See `FRM.28`. |
| `FRM.17` | Accepted | **partial** | The rule is stated in the dochead and §1's four pillars follow it (`l, l, l, p`) instead of alternating. But the rule has no clause for the document's meta blocks, and the phosphor default is still doing an uncoded fourth job — §1's coziness-thesis callout and all twenty `.take` blocks are neither machine state nor human-touched. See `FRM.30`. |

**Tally:** 11 verified · 4 partial · 2 rejections sound · 1 regressed · 0 not done.

Both form rejections survive scrutiny. That is worth stating: the author disagreed twice and was right twice, and in both cases named the rejected half clearly enough for me to test it. The `FRM.15` rejection in particular was the better call — grouping would have damaged the handle scheme to buy findability that a chip on the index row buys for free.

---

## What is working — do not touch these

1. **The `.hindex` chip rows (§12, §13).** Twenty-one `SCC.n` chips and twenty `REF.n` chips, `--ink2` text at 7.79:1, 52×29px targets, four rows at 390px and two at desktop — and the retired `SCC.5` rendered as a dashed, struck-through, non-linking `.gone` span. This is the best new element in the draft. It turns two multi-thousand-pixel scroll-throughs into directories, it makes the append-only scheme visible at a glance, and the `.gone` treatment communicates "this number is permanently spent" without a word of prose. Round 1 asked for a chip row; this is better than what was asked for. Extend the pattern (see `FRM.23`, `FRM.29`); do not redesign it.

2. **The addressability retrofit, in full.** 72 `id`s, 209 internal links, 0 dangling, 50 visible affordances, `scroll-margin-top` on every target, self-linking captions on all eight tables and the plate. The `.caplink` treatment — `--ink3` with a dotted `--line2` underline that goes solid and lamp on hover — is the right restraint for a permalink that must not shout. This is the finding that changed what the document is, and it is done.

3. **The repaired heading system.** `<span class="num">§ 4</span>` block-level above, real name at full weight, epigram as a lighter `.epi` subtitle below. It gives the section its informative name at the largest type on screen *and* keeps the voice. Zero skips, zero `h4`/`h5`/`h6`. Both a sighted skimmer and a heading-list user can now build the outline. Do not revert to epigram-first for any reason.

4. **Theme discipline, still perfect, now including the SVG and the new token.** Dark mode is correct in every element — verified by `emulateMedia`, not assumed: the plate's `.sP`/`.fL`/`.washL` classes re-theme cleanly, `--warn-wash` was added in both blocks following the existing pattern, no hard-coded colour outside the token block, no `background-attachment:fixed`, no `backdrop-filter`. Dark mode has no findings against it at all.

5. **The disposition table's row craft.** Mono handle / small-caps phosphor-or-amber disposition / prose consequence, with generous row padding. Per row it reads well and the three-column shape is right. Only its addressability and the thirty repeated "Accepted" cells need work (`FRM.23`) — the row design itself should survive into Draft Three unchanged.

6. **Table 4 and the new numerics together.** `Fault | The tell (audio first) | Repair | Hands (s)` kept its column order, and the right-aligned `12 / 25 / 8 / 6 / 18 / 15 / 30 / —` column now stacks so a bus fault visibly costs five times a fuse pop. This is what round 1's `FRM.5` was for, and it worked.

---

## Findings

### FRM.18 — Light mode fails WCAG AA on both accent tokens, and between them they carry every link, every handle and the Disposition column
**Severity: major**

Round 1's `FRM.3` measured `--ink3`, fixed it, and stopped one token short. Measured light-mode ratios against `--ground` `#e9edeb` / `--surface` `#f5f7f5`:

| Token | on `--ground` | on `--surface` | Verdict |
|---|---|---|---|
| `--lamp` `#c05f22` | **3.63:1** | **3.98:1** | fails AA (needs 4.5:1) |
| `--phos` `#1f7a63` | **4.42:1** | **4.85:1** | fails on ground |
| `--warn` `#a8452f` | 5.00:1 | 5.48:1 | passes |
| `--ink3` `#5f6a67` | 4.75:1 | 5.21:1 | passes (round 1's fix) |

None of the affected text qualifies as "large" — that needs ≥18.66px bold or ≥24px regular, and the largest offender is 16.5px regular. Confirmed by computed style, element by element:

| Element | Token | Size / weight |
|---|---|---|
| `a` — **every link in the document**, incl. all 209 internal | `--lamp` | 16.5px / 400 |
| `.crumbs a` — the whole breadcrumb | `--lamp` | 14.7px / 500 |
| `.ref .rid` — all 20 reference handles | `--lamp` | 12px / 700 |
| `.lit`, `.eyebrow b`, `.claim .flag` | `--lamp` | 11.5–15px |
| `.claim .id` — all 21 claim handles | `--phos` | 13px / 700 |
| `.m` — every inline `FRM.n`/`FUN.n`/`SCC.n` reference | `--phos` | 13.5px / 600 |
| `.disp .A` / `.disp .P` — §11's whole Disposition column | `--phos` / `--lamp` | 10.5px / 700 |
| `.tbl .k`, `.dochead .stamp` | `--phos` | 12.5–13px |

Dark mode is fine throughout (`--lamp` 9.17:1, `--phos` 9.41:1), so this is again a light-mode-only defect that a dark-editor review will miss — the same trap that produced `FRM.3`.

To be precise about what does *not* fail: `--lamp` measures 3.68:1 against body `--ink`, and body links carry a UA underline, so WCAG 1.4.1 (use of colour) is satisfied. The failure is 1.4.3 (contrast minimum) only. And note the contract conflict: §4 says the palette tokens are the musing's identity and to "use exactly these", so this needs raising as a contract amendment exactly as `FRM.3` was, not a silent edit.

**Prescription — raise both tokens in the light block only, and record it as a second amendment:**
1. `--lamp:#a94f18` measures ~4.6:1 on `--ground` and ~5.0:1 on `--surface`, and reads as the same amber cabin lamp at a glance. `--phos:#1a6b56` measures ~5.2:1 / ~5.7:1.
2. Leave the dark block untouched — it passes comfortably and the bright values are the identity where it matters most.
3. Verify by measurement before asserting the fix in §11. The one thing this chain cannot afford again is a contrast claim that was written before it was rendered.

---

### FRM.19 — The mobile nav shows 3 of 14 sections, never scrolls to the current one, and hides its own scrollbar
**Severity: major**

At 390px the single-row nav is a genuine improvement on the three-row 84px stack it replaced — 52px, one row, no wrap. But measured behaviour:

- `ol.scrollWidth` **1305px** against `clientWidth` **375px** — **930px, 71% of the nav, is off-screen**.
- Exactly **three** items are visible: `0 First transit`, `1 Concept`, `2 Loop`. The fourth is clipped mid-word.
- `scrollbar-width:none` plus `::-webkit-scrollbar{display:none}` removes the only affordance. There is no fade, no gradient edge, no chevron, no count. The clipped "3 CONSOL" is the sole hint that anything exists to the right, and it is an accident.
- **`ol.scrollLeft` stays `0` at every scroll position.** Probed at ten sections with smooth-scroll disabled: the `IntersectionObserver` sets `aria-current` correctly every time (10/10 correct), and the highlighted item sits off the right edge by 27px at §4, 370px at §8, 611px at §11, **808px at §13**.

So the current-section indicator — the entire point of `FRM.6`'s fourth sub-item, on a document that is 58 screens tall at this width — is present in the DOM and **invisible for 13 of 14 sections**. A reader at §13 sees a nav highlighting nothing, listing three items, on a document with fourteen. The reasonable inference is that the document has three sections.

This is the "technically reachable, practically awful" case the brief anticipated. It is not a regression — v1's nav was worse — but it is the largest remaining gap between what §11 claims was delivered and what a reader gets.

**Prescription — two lines and a fade:**
1. In the existing observer, after setting `aria-current`, scroll the nav to it: `links[i].scrollIntoView({block:'nearest', inline:'center', behavior:'smooth'})`. Guard it to the mobile breakpoint (`if (matchMedia('(max-width:760px)').matches)`) so the wrapped desktop nav is not disturbed. This single line makes the indicator observable at all fourteen sections and simultaneously reveals that the list continues in both directions.
2. Restore an affordance rather than hiding it: drop `scrollbar-width:none` and the `::-webkit-scrollbar` rule, or keep them and add a right-edge mask — `nav.sections ol{mask-image:linear-gradient(to right,#000 calc(100% - 24px),transparent)}` under the same media query — so the last item visibly fades off-edge.
3. Consider `scroll-snap-type:x proximity` on the `ol` with `scroll-snap-align:start` on `li`; it makes a fourteen-item swipe strip feel deliberate rather than loose.

---

### FRM.20 — Six of eight table captions are clipped horizontally at 390px, because `<caption>` sits inside the scroll box
**Severity: major**

`.tbl{overflow-x:auto}` wraps the whole `<table>`, and `<caption>` is part of the table — so the caption's layout width is the table's `min-width` (560px, or 440px for `.narrow`), not the visible width. At narrow viewports the caption text lays out to the table's width and is clipped by the scroll container. Measured overflow of the caption's own text past the visible edge:

| Viewport | Captions clipped | Worst |
|---|---|---|
| 1280px | 0 of 8 | — |
| 768px | 1 of 8 | `tbl-7` by **112px** |
| 390px | **6 of 8** | `tbl-7` by **452px**, `tbl-2` by 266px, `tbl-5` by 143px, `tbl-4` by 125px, `tbl-6` by 33px, `tbl-8` by 9px |

Visible in the 768px render: Table 7's caption reads `TABLE 7 · GROWTH BY LANE CLASS — STARTING VALUES, TUNED AGAINST THE LEGIBILITY AND TEMPO` and stops. The words "budgets below" are gone. At 390px Table 2 loses `~50% of gross at any class` — the entire tuning rationale.

This matters more than a normal truncation because of what lives in those captions. They carry (a) the table's number and name, (b) the `FRM.1` self-link, and (c) in five of eight cases a tuning caveat that is the only statement of what the numbers are provisional against — exactly the "state it as a starting value and say what it is tuned against" the contract §5 demands. A phone reader loses the caveat silently. Screen-reader users are unaffected, since `aria-labelledby` still resolves the full text, which means this is invisible to an ARIA audit and visible only to anyone who looks at a phone.

**Prescription — adopt the pattern the document already contains.** `.plate` gets this right: `figcaption` sits *outside* `.plate .scroll`, so it wraps to the visible width while the SVG scrolls independently. Restructure `.tbl` the same way:

```html
<div class="tbl" id="tbl-7">
  <p class="cap" id="tbl-7-cap"><a class="caplink" href="#tbl-7">Table 7</a> · growth by lane class — …</p>
  <div class="scroll" tabindex="0" role="figure" aria-labelledby="tbl-7-cap"><table>…</table></div>
</div>
```

Move `overflow-x:auto`, `tabindex="0"`, `role="figure"` and `:focus-visible` from `.tbl` to the inner `.scroll`; keep `.tbl{scroll-margin-top:…}` on the outer so the permalink still lands right; restyle `.cap` with the existing `.tbl caption` rules. Eight wrappers, one CSS block, and it fixes `FRM.22`'s hint problem in the same pass.

---

### FRM.21 — §11 states the body is "≈3,700 words". It is 5,152, and the dochead says 5,000
**Severity: major**

This is not a length finding. Length is settled, and I uphold round 1's diagnosis: the overage is apparatus, not padding. The problem is that the section written to settle it prints a figure that is wrong, and that disagrees with the document's own front matter two screens earlier.

Measured word counts (`<style>`, `<script>` and SVG text excluded; whitespace-separated tokens containing a letter or digit):

| | Words |
|---|---|
| §0–§10, the body | **5,152** |
| §11 response | 1,725 |
| §12 claims | 2,113 |
| §13 references | 1,510 |
| apparatus subtotal | 5,348 |
| hero + dochead + footer + nav | 522 |
| **document total** | **11,022** |

The three self-descriptions in the document:

- Dochead: "The body (§ 0–§ 10) runs about **5,000 words**" — correct (5,152).
- §11 prose: "the body absorbed the new systems and **hit the band at ≈3,700 words**" — wrong by ~1,450, and it asserts the body is *inside* the contract's 2,500–4,000 band when it is 29% above the top of it.
- §11's `FRM.7` row: "the body grew to **≈5,000**" — correct, and directly contradicts the prose paragraph six inches above it in the same section.

The two §11 statements cannot both be true, and one of them is the sentence a round-2 reader is meant to accept as the resolution of the sharpest disagreement in the chain. As written, §11 argues "the brief's word band governs the body, so the body hit the band" — an argument whose premise is false. The honest version is stronger, and the contract now says so explicitly: the band is advisory, the body is 5,152 words because four demanded systems were added, and a long document that earns its length is not a flaw.

Note also that the apparatus (5,348) is now **larger than the body** (5,152) — a legitimate consequence of the brief, but a fact the dochead's "Beyond that sit the disposition table, 20 live claims and 20 references" understates. A reader deciding whether to commit deserves the real split.

**Prescription:**
1. Delete the "≈3,700 words" clause and rewrite §11's second paragraph to stop claiming band compliance. Say instead: the band is advisory per the contract; the body is ~5,150 words; the growth is four named systems the critique demanded; here they are.
2. Make the dochead's split explicit and correct: "≈5,150 words of body, plus ≈5,350 of apparatus — the disposition table, 20 live claims, 20 references — that the brief mandates and later drafts may not drop."
3. Re-run the counter before printing any figure in Draft Three. `scrap_scripts/python/62_scc_v2_form_r2_audit.py` section A prints all of these.

---

### FRM.22 — Table 7 hides the `Net` column at every viewport width, and the next paragraph opens by discussing it
**Severity: major**

Twelve columns — `Class | Length (Gm) | Transit (min) | Strip (pips) | Contacts | Rocks | Fee (₣) | Score (₣) | Consum. (₣) | Upkeep (₣) | Damage (₣) | Net (₣)` — in a container that is never wide enough. Measured hidden width:

| Viewport | `.tbl` visible | table width | hidden | columns lost |
|---|---|---|---|---|
| 1280px | 848px | 974px | **126px** | `Damage (₣)`, `Net (₣)` |
| 768px | 691px | 989px | **298px** | `Upkeep`, `Damage`, `Net` |
| 390px | 375px | 1013px | **638px** | 8 of 12 columns |

The paragraph immediately beneath it begins: "**Net** grows ×1,222 across the campaign". So the sentence that states the document's headline economic fact points at a column that is off-screen on a 1280px desktop, and the reader has no cue that it exists. This is `FRM.5`'s original complaint in a new shape — the table built to make the growth curve legible does not show the curve's final column — except that alignment is no longer the cause; width is.

Two aggravating details. The `.hint` span ("Scroll sideways to see clusters C and D") exists only inside the plate's `figcaption`, so **no table anywhere in the document has a scroll hint at any width**. And the visible scroll affordance is platform-dependent: Windows Chromium draws a classic scrollbar here, but on any overlay-scrollbar platform the reader gets nothing until they happen to swipe.

The same missing-affordance logic applies in miniature to the plate: measured, `.plate .scroll` begins overflowing at about **782px** while `.hint` is gated at `max-width:700px`, so between ~701px and ~781px the plate scrolls silently. Small (3–66px hidden), but it is the prescribed fix wired to the wrong breakpoint.

**Prescription:**
1. Fold `Consum.`, `Upkeep` and `Damage` into one `Costs (₣)` column, or split Table 7 into two tables — a *lane shape* table (`Class, Length, Transit, Strip, Contacts, Rocks`) and an *economics* table (`Class, Fee, Score, Consumables, Upkeep, Damage, Net`). Two six-column tables both fit 848px with room, both stay readable at 390px, and the second one puts `Net` on screen beside the sentence about it. This also retires `Consum.` — the document's only abbreviated column header, and one that gets clipped to `CONSUM` at 768px.
2. Add a generalised hint: `.tbl` gets a `.hint`-style span in its caption shown by a JS-free rule at the widths where that table overflows, or simply a permanent quiet marker (`— scrolls sideways`) on the two or three tables that ever overflow. Once `FRM.20`'s restructure puts the caption outside the scroll box, this costs one span.
3. Move the plate's hint breakpoint from `max-width:700px` to `max-width:790px` so it appears when the figure actually starts to hide something.

---

### FRM.23 — §11's thirty-five findings are the only numbered handles in the document that are not addressable, and its 3,338px carry no index
**Severity: major**

Draft Two made `SCC.n`, `REF.n`, `Table n` and `Plate I` into permalinks. `FRM.n` and `FUN.n` — the two handle series the contract §3 defines alongside them, and the two a round-2 critic must cite constantly — got nothing. Measured: **zero** `id`s matching `frm-*` or `fun-*` anywhere in the file. The disposition rows are plain `<td>FRM.7</td>`.

The practical consequence is immediate and I hit it writing this report: to cite the author's response to `FRM.7` I have to say "§11, the seventh row of Table 8". `#frm-7` does not exist. The contract's stated purpose for the handle scheme — "this is what makes the three drafts diffable by a reader" — applies to `FRM.n` in exactly the way it applies to `SCC.n`, and `critiques.html` will hold four reports full of these handles with no way to link into the author's answers.

The scanning problem compounds it. Measured: Table 8 is **3,338px** at desktop, **4,914px** at 390px. It has 35 rows, no `<h3>` breaks, no index, and thirty of the thirty-five Disposition cells read "Accepted". So the column occupying a `white-space:nowrap` slot across 3,338px is 86% redundant, while the six values a reader actually wants — the six partials, which §11's own prose promises are "real disagreements, not diplomacy" — are discoverable only by reading every row. The section's introduction tells you six exist and gives you no way to reach them.

**Prescription — reuse what §12 and §13 already do:**
1. `id="frm-7"` on each row (`<tr id="frm-7">`) plus a self-linking handle in the first cell: `<td><a class="id" href="#frm-7">FRM.7</a></td>`. Add `scroll-margin-top` to `.disp tr`. Thirty-five rows, one `sed`-shaped pass, and `FRM.n`/`FUN.n` join the permalink scheme.
2. Head §11 with two `.hindex` rows — `FRM.1 … FRM.17` and `FUN.1 … FUN.18` — and mark the six partials with a distinguishing class the way `.gone` marks a retired claim (a lamp border, say). The reader's first question about §11 is "which ones did he push back on?"; a chip row answers it in one glance and costs ~120px.
3. Recede the thirty "Accepted" cells. A phosphor `●` with `aria-label="accepted"` for Accepted and the full word "**Partial**" spelled out gives the six informative rows the only text in the column. Do not rely on the `.A`/`.P` hue alone — this document commits `SCC.16` to exactly that principle.

---

### FRM.24 — The sticky nav grew from 61px to 94px at desktop, and doubles across the 760px breakpoint
**Severity: minor**

Round 1's `FRM.6` asked for two things: 34px tap targets, and a *shorter* nav — "61px of permanent sticky chrome at desktop … is a lot to pay for a jump list". The first was delivered. The second went backwards. Measured:

| Width | v1 nav | v2 nav | rows |
|---|---|---|---|
| 1280px | 61.1px | **93.6px** | 2 |
| 800px | — | **93.6px** | 2 |
| 760px | — | **52.0px** | 1 |
| 390px | 84px | **52.0px** | 1 |

So the mobile case improved by 38% and the desktop case worsened by 53%. At 900px viewport height 93.6px is **10.4%** of the screen permanently occupied, and it forces `scroll-margin-top` up to 104px, which then costs a further ~62px of dead space above every heading a reader jumps to. On a document that is 29,699px / 33 viewports at desktop, that is a real running cost. There is also a visible discontinuity at 760px where the nav abruptly halves — a reader resizing a window sees the chrome jump.

Two contributing choices, neither wrong alone: 38px targets (round 1 asked for 34, and `padding:8px 4px` plus a 2px `border-bottom` overshot), and a fourteenth item.

**Prescription:**
1. `padding:6px 4px` with `line-height:1.7` on 11.5px gives **34px** exactly — the contract's number, WCAG-compliant, and 8px shorter per row.
2. Drop `gap` to `4px 14px`. Two rows then measure ~76px, and `scroll-margin-top:clamp(72px,10vh,88px)` follows it down.
3. Better still, raise the single-row swipe strip to *all* widths once `FRM.19`'s auto-scroll and edge fade exist. A 52px one-row nav that follows your position is better than a 94px two-row nav at every viewport, and it removes the 760px discontinuity entirely.

---

### FRM.25 — The document's front door is ~230 words about the exercise; the fact sheet a GDD reader wants first sits at the fold
**Severity: minor**

`FRM.12` asked for a vitals block and got a good one. It was then placed beneath four paragraphs of chain metadata. Rendered at 1280×900, the first viewport contains: breadcrumb, eyebrow, `h1`, the one-line premise — and then `.dochead`, whose four paragraphs (~230 words at 15px `--ink2`) fill the rest of the screen. `dl.vitals` starts at y≈879. **The first screen of a game design document contains no design and no fact sheet.**

The fourth paragraph is the specific problem. "Reading notes" carries five unrelated jobs in nine lines:

1. the body word count and its justification (which is also wrong — `FRM.21`),
2. an inventory of the apparatus,
3. an instruction on how permalinks work ("click the handle"),
4. the block-colour legend — the `FRM.17` rule, delivered as sentence four of a paragraph,
5. the v1→v2 table renumbering map.

Of those, (3) and (4) are UI legends, (5) is a diff aid, (1) is provenance, and (2) is a table of contents. They are five different kinds of thing wearing one paragraph. The colour legend in particular was asked for as "one line, in the dochead" and is now findable only by reading past a word count — which means the reader who wonders what a phosphor top-border means will not find the answer.

**Prescription:**
1. Move `dl.vitals` to the **top** of `.dochead`, directly under the `Document status` label. Genre / Platform / Team / Schedule / Session / To credits is what a GDD opens with, it is six short rows, and it puts real content on screen one.
2. Split the "Reading notes" paragraph: keep provenance and the apparatus split as prose; lift the colour legend into its own one-line legend strip with three actual coloured swatches (it is a legend — draw it, do not describe it); lift the v1→v2 table map into a two-line `.m` note or fold it into each renumbered table's caption ("*Table 4 — Draft One's Table 3*"), which is where a reader hits the confusion.
3. Consider collapsing the draft-chain paragraphs behind the `.doclinks` pills that already exist. Three of the four paragraphs are about the exercise; a reader who came for the game needs one sentence of it.

To be fair to the author: the v1→v2 mapping itself is **correct and worth keeping** — I verified all three claims against Draft One (v1 T3 → v2 T4 failure modes, v1 T4 → v2 T5 ladder, v1 T5 → v2 T7 growth). It resolves confusion rather than creating it. It is only in the wrong place.

---

### FRM.26 — §0 is a five-beat timeline set as run-on paragraphs, in a document that owns a timeline component; and it opens on four undefined proper nouns
**Severity: minor**

§0 is new, it is the document's opening, and the brief asked whether it works. Two form problems, both fixable without touching the content.

**It re-implements §2's component, worse.** §0's five beats are `0:00–0:12 boost`, `0:12–1:30 the empty coast`, `1:30–5:00 three rocks then nine`, `5:00–6:00 arrest and the slate` — and the text says outright "The six minutes run the phases of § 2". §2 renders those same phases in `.loop`: a 150px mono phase label with a timing sublabel, then one sentence, five rows, scannable in three seconds. §0 renders them as five body paragraphs whose only structure is a bolded time-and-name lead. Round 1 named `.loop` as one of the five things not to touch, and it is the correct component for this content. §0 should use it — the visual echo would also make the §0 ↔ §2 relationship self-evident instead of asserted.

**It opens on undefined terms.** First sentence: "The wall carries **four** instruments at t=0 — **Bearing Strip**, **Closure Tape**, **Way Drum**, **Pressure Column** — and one driver." Four proper nouns that are defined in §3, a notation (`t=0`) used nowhere else in the document, and a forward link to §3 in the same sentence. §1 — *High concept and pillars*, which explains what the game is — is next. So the document's dependency order is inverted at its most important moment: the cold-open depends on material the reader has not reached, and its own second sentence forward-references §2 as well.

The cold-open *instinct* is right, and I would not lose it. The execution needs one of two things.

**Prescription — pick one:**
1. **Keep §0 first and make it self-supporting.** Give each instrument a three-word gloss on first mention ("the Bearing Strip, a row of 24 lamps"), drop `t=0` for "at the start", and cut the forward links — a reader on screen one should not be sent to §3. Then render the five beats in `.loop`, with a sixth column or a trailing line per row naming the lesson ("gauges have resting states"), which is §0's actual content and currently the thing buried mid-paragraph.
2. **Move it to §2.5**, after the loop it instantiates and the console it names, and retitle it *The first transit, beat by beat*. Renumber nothing else — the nav labels are independent of the anchors.

Either way, the closing paragraph ("The first thing built is not this document… a paper prototype of Cluster B alone") is the strongest thing in the section and is currently the last, dimmest item in it. It deserves a `.callout` of its own.

---

### FRM.27 — The `FALSIFIED IF` line now carries three jobs, and the falsification test is buried mid-run
**Severity: minor**

Round 1 named the `.claim` card the best-designed element on the page, and singled out the `FALSIFIED IF` line: "the falsification line in particular gives every claim a visible test without a table." Draft Two loaded two more jobs onto that same 13px `--ink3` span — revision provenance (asked for by §11) and reciprocal reference links (asked for by `FRM.15`) — separated by `·` middots. The result on `SCC.4`:

> **Falsified if** measured judgement share at Chief is below 35%, or if expert and naive play differ by less than 25% of net at any rank, or if testers describe the late game as watching. · **Revised** under FUN.1, FUN.4, FUN.12: Draft One claimed monotonically rising decision density, which its own tables falsify — the honest claim is a bounded share and a rising kind. · Argued in § 6 · supported by REF.14, REF.15.

~90 words, four clauses, three unrelated kinds of statement, one type size, one colour, wrapping to four lines at desktop. `SCC.9` and `SCC.11` are nearly as long. The falsification condition — the one thing that makes a claim a claim rather than an assertion, and the thing the contract §5 exists to demand — is now the first third of a metadata run and no longer reads as a distinct commitment. The middot is doing structural work it cannot carry.

This is a fix that damaged the element it was applied to. Both additions are right; the container is wrong.

**Prescription:** split `.test` into three stacked lines inside the existing card, in descending prominence — no new colours, no layout change:

```
FALSIFIED IF   measured judgement share at Chief is below 35% …      (--ink2, 13px)
REVISED        under FUN.1, FUN.4, FUN.12 — Draft One claimed …       (--ink3, 12.5px)
SEE            § 6 · REF.14 · REF.15                                   (--ink3, 12.5px, links)
```

Reuse the `.test b` small-caps label style for all three labels. The card grows by ~14px, the test recovers its own line, and the provenance becomes skimmable as a diff — which is what the three-draft exercise wants anyway.

---

### FRM.28 — `₣` now renders as `(F)` in all eight remaining places, at a smaller size than the one round 1 objected to
**Severity: minor**

`FRM.16` said `₣` at 13px in `.tbl .num` was illegible and should be hoisted into column headers. It was hoisted. Measured destination: all eight surviving instances are in `th.num`, which sets `font-family:var(--sans)` at **10.5px** with `text-transform:uppercase` — 2.5px *smaller* than the size the finding complained about.

A device-scale crop of Table 7's header row reads, verbatim: `FEE (F) · SCORE (F) · CONSUM. (F) · UPKEEP (F)`. The crossbar is entirely absent. Table 2 gives `CRATE (F)` and `PER ROUND (F)`. So every money column in the document is labelled with a bare `F`, while §7 introduces the currency as `Freight (₣)`. A reader who has not read §7 has no way to connect them, and `(F)` sitting two columns from `HEAT (°C)` invites reading it as a temperature unit.

§11 reports this as "zero instances remain at 13px in a numeric cell", which is true and is the letter of the finding rather than its point. Round 1 filed it as polish and I am filing the sequel as minor only because it now affects eight headers instead of ten cells.

**Prescription:** stop trying to make the glyph work small. Define the currency once in §7 prose as "**Freight**, written **₣**", then label every column `Fee (Freight)` → shortened to `Fee (Fr)` if width is tight. `Fr` is unambiguous, legible at 10.5px, portable to every font stack the contract's no-webfont rule leaves you exposed to, and reads as an abbreviation rather than a mangled symbol. Zero `₣` glyphs below 16px anywhere in the document.

---

### FRM.29 — The reference chips are on the cards but not on the index, so the kind distinction is missing from the one place a reader scans
**Severity: polish**

Testing the `FRM.15` rejection on the artifact, as the brief asked. The rejection is sound — see the audit table — and the chips themselves work better than I expected: `GAME` / `PAPER` / `BOOK` / `HARDWARE` / `BUILDING` sit at a consistent x-position immediately after the handle, and in the rendered §13 the three non-`GAME` chips at `REF.14`–`16` do catch the eye while scrolling.

But §11 claims "chips do the findability work", and they only do half of it. §13 is **3,920px** at desktop and **7,082px** at 390px. Above it sits a `.hindex` row of twenty chips reading `REF.1 REF.2 … REF.20` — and not one of them says what kind of thing it points at. So the affordance built to save the reader from scrolling carries none of the information the chips were added to provide. To find the research backing, a reader still scrolls 3,920px scanning a 9.5px pill; the directory that could have answered it in one glance declines to.

The prose even states the goal — "so the four non-game entries can be found by scanning" — while the index makes scanning unnecessary for everything except the one distinction it omits.

**Prescription — one line, no reordering, no renumbering:** add a kind line above or beside the existing `.hindex`, stated as ranges:

> **Games** REF.1–13, 18, 19 · **Paper** REF.14 · **Books** REF.15, 20 · **Hardware** REF.16 · **Building** REF.17

Each handle a link, the labels in the `.ref .chip` style. This delivers exactly the grouping `FRM.15` wanted — a reader can see at a glance that §13 contains a paper, two books, a piece of hardware and a building — with zero cost to append-only numbering, because a range list re-sorts freely while the cards stay in handle order. When `REF.21` arrives it joins a range and nothing breaks. This is the fix that makes the rejection fully correct instead of half-correct.

---

### FRM.30 — Three residues: the colour code has no rule for meta blocks, one table header is misaligned over its cells, and the plate codes only half its clusters
**Severity: polish**

Small, verified, cheap. Grouped because none deserves its own handle.

**a. The declared colour rule does not cover the document's fourth block job.** The dochead states: phosphor = the machine's own state, amber = what the human interprets or touches, red = a failure. §1's four pillars now follow it, which was `FRM.17`'s ask. But the phosphor default is still doing uncoded work: §1's "**The coziness thesis, stated so it can be argued with**" callout is a design argument, neither machine state nor human-touched, and it wears the phosphor border; §6's "The metric" callout likewise; and all twenty `.take` blocks in §13 carry a 2px phosphor left border while being editorial commentary. So the rule is stated, mostly obeyed, and silently violated by the default variant — which is the shape of the original complaint. Either extend the rule with a fourth clause (`--phos` also marks the document arguing with itself) or give the meta blocks a neutral `--line2` border and reserve phosphor strictly. One clause in the dochead, or one CSS line.

**b. Table 3's `Class` header is left-aligned over right-aligned cells.** The only true alignment mismatch in eight tables: `<th scope="col">Class</th>` lacks `.num` while its cells are `<td class="num">`. Table 7 gets this right (`<th scope="col" class="num">Class</th>`). Add `class="num"`. Related: Table 5's `Lanes` cells read `Cls 1`, `Cls 2`, `Cls 3–4`, `Cls 5` — the unit repeated in-cell, which is the thing `FRM.5` asked to hoist. Rename the header `Lane class` and reduce the cells to `1 / 2 / 3–4 / 5`.

**c. The plate codes clusters A and B and leaves C and D neutral.** Cluster A is stroked phosphor (the can's own state ✓), B amber (the outside, inferred ✓), and C and D use `--line2`. Under the newly declared rule the drivers board is machine state and the log is mostly human — both have a colour. Leaving two of four uncoded teaches the reader that the plate's colour is decorative, which is the lesson `FRM.17` was raised to stop teaching. Either code all four or code none.

**d. `.hindex .gone` announces "retired" only through `title`.** `SCC.5`'s chip is a `<span class="gone" title="retired in Draft Two">` — the strikethrough is visual-only and `title` is unreliable for touch and inconsistently announced. Add a visually-hidden span or an `aria-label`, so the one place the append-only scheme is made visible is also legible to a screen reader.

---

## Priority note

If Draft Three can act on only three:

1. **`FRM.18`** — raise light-mode `--lamp` and `--phos`, as a recorded contract amendment, and **measure before asserting**. This is the largest defect on the page: every link, the whole breadcrumb, all 41 handles, every inline `FRM.n` reference and §11's entire Disposition column are below AA in the default theme. Round 1 caught the same defect class on `--ink3`, fixed one token, and the sweep stopped there. Two hex values and one contract paragraph.

2. **`FRM.23`** — give the thirty-five disposition rows `id`s and self-links, head §11 with two `.hindex` rows marking the six partials, and recede the thirty repeated "Accepted" cells. `FRM.n` and `FUN.n` are the last handles outside the permalink scheme, in a chain whose whole premise is cross-citation between four critiques and three drafts. It is also the one section of the document with no skim layer, and the pattern to copy is already in the file two sections below.

3. **`FRM.21`** — fix the numbers §11 prints about itself. Length is settled and I am not reopening it; that is precisely why the resolution paragraph cannot rest on a false premise. Delete "≈3,700 words", state the real split (~5,150 body / ~5,350 apparatus), and reconcile the dochead with `FRM.7`'s own row. Six sentences.

Then, cheapest-first, three of the remaining findings are close to free: **`FRM.19`** is one `scrollIntoView` call inside the observer you already wrote plus one `mask-image` line, and it converts the mobile nav from technically-reachable to genuinely usable. **`FRM.20`** is one restructured wrapper copied from `.plate`, applied eight times, and it recovers six clipped captions at phone widths. **`FRM.24`** is two padding values. Together they are under twenty lines and they fix the three places where a phone reader is currently worse off than a desktop one.

And the standing instruction, unchanged in shape from round 1: **the `.hindex` chip rows, the permalink retrofit, the `§ N` / name / epigram heading, the token and dark-mode discipline, `.loop`, `.claim`, `.ref`, and Table 4's column order are what this draft got right.** Every finding above is compatible with leaving all eight intact — `FRM.27` asks for one extra line inside `.claim`, not a redesign, and `FRM.29` extends the chip idea rather than replacing it. If Draft Three loses any of them, it has gone wrong.

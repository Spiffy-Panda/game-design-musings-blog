# SITE.md — spec for the published site (`site/`)

Agent-facing spec for the static directory site. `site/` is now **generated output**: the
landing page and every musing page are built from sources elsewhere in the repo. Read this
to understand the output and the static parts; read `../musing-tech-notes.md` for the build
pipeline and how to author a musing.

## What this is

A static "directory" blog deployed to GitHub Pages
(<https://spiffy-panda.github.io/game-design-musings-blog/>) via
`.github/workflows/pages.yml`. The local preview server `utils/python/serve_site.py` builds
the site, then serves this exact folder.

The site is **built**, not hand-authored: `utils/python/build_site.py` reads
`../MUSING-CONFIG.json`, runs each musing's `build-musing.py`, and writes the output here.

## Structure

```
site/
  style.css       all styling; system-font stack, responsive grid, light/dark. TRACKED (source).
  index.html      landing page: breadcrumb + header + <ul class="musing-list"> of themed
                  rows (one full-width row per musing: inlined emblem SVG + name +
                  description + sublinks, colored by per-musing --m-* vars). GENERATED.
  musings/        one subfolder per musing: musings/<slug>/index.html (+ assets, + optional
                  sub-pages: the React approaches/ tree and the copied explorations/ gallery
                  for Minimalist Space Logistics). GENERATED.
```

- **`style.css` is the only tracked file the build doesn't touch** — edit it directly for
  site-wide styling.
- **`index.html` and `musings/` are generated** (and gitignored). Don't hand-edit them;
  they're overwritten on every build. Change a landing row via `../MUSING-CONFIG.json`
  (name, description, an optional `"links"` array of `{label, href}` sublinks, an optional
  `"emblem"` — an SVG in the musing folder, inlined into the row and colored by the row's
  `--m-*` vars — and an optional `"theme"` block: `"font"`: `serif`|`sans` plus
  `"light"`/`"dark"` token maps emitted as per-row CSS variables); change a page via that
  musing's `MUSING.md`.

## Hard conventions

- **Relative links only.** The site is served at `/` locally but under
  `/game-design-musings-blog/` on Pages. Generated pages link to `../../style.css` and
  `../../index.html`; the renderer enforces this. Never a leading `/` or an absolute
  `…github.io/…` self-link. **One sanctioned exception:** the breadcrumb's root crumb links
  the *separate* portfolio site at the absolute `https://spiffy-panda.github.io/` (a
  cross-site link, not a self-link).
- **Breadcrumbs, everywhere, coherent.** Every page carries the same trail — `Panda's
  Portfolio › Game Design Musings › ‹Musing› › ‹sub-page›` — rendered three ways (the Python
  renderer + landing generator, the self-contained HTML musings' inline copies, the React
  `Page` component) but styled identically (`.crumbs`). Canonical spec:
  `../musing-tech-notes.md` "Navigation: the breadcrumb standard".
- **One build step, two toolchains.** `build_site.py` + `musing_render.py` are pure stdlib
  (no `pip install`) and render the landing page + Markdown musings. The **one exception** is
  the `approaches/` sub-site for Minimalist Space Logistics: a React/Tailwind app
  (`../approaches-app/`) that `build_site.py` builds via `npm` and copies into `site/` (the
  Pages workflow has a Node step). New Python deps or another framework section: record in
  `../PROJECT-PITCH.md` and update `../musing-tech-notes.md`.
- **Public-surface gate (Rule 6).** Everything here is published. No dead names, real last
  names, private paths, secrets, or bulk third-party content. The sources for the gate live
  in the musing folders — review each `MUSING.md`, not the generated HTML.

## How a musing becomes a page

Authoring happens in a top-level `<MUSE-SLUG>/` folder, not under `site/`. The short version:

1. `<MUSE-SLUG>/MUSING.md` is the content; `<MUSE-SLUG>/build-musing.py` renders it.
   *(HTML-first variant: no `MUSING.md` — the folder's hand-authored, self-contained
   `*.html` pages are **copied verbatim**, gallery `index.html` as the entry point.)*
2. `../MUSING-CONFIG.json` lists the musing (folder, slug, name, description, hidden).
3. `build_site.py` renders it to `site/musings/<slug>/` and adds its themed row (emblem +
   description + sublinks) to `index.html`.

Full checklist + the supported Markdown subset + the HTML-first pattern:
`../musing-tech-notes.md`.

## Inventory (what exists now)

- `style.css` — base styling (header, `.crumbs`, the `.musing-row` landing rows, `.prose`
  for musing pages, `.draft` badge). Tracked. Row *colors* are per-musing `--m-*` vars
  generated into `index.html` by the build; only layout lives here.
- `index.html` — generated landing page (one themed row per visible musing, emblem inlined).
- `musings/<slug>/` — generated musing pages. Currently:
  - `minimalist-space-logistics/` — Markdown-rendered main page, whose `approaches/`
    sub-tree mixes a **React-built** hub + three mutation pages (`two-ledgers`,
    `known-war`, `glass-cockpit`) with three **Markdown** approach pages
    (`the-invisible-hand`, `the-tide-line`, `dead-reckoning`); plus an `explorations/`
    sub-tree — a gallery overview + 16 self-contained interactive HTML "explorables",
    **copied** verbatim (not rendered) from the repo-root `explorations/` by the musing's
    `build-musing.py`.
  - `thaumodynamics/` — **HTML-first**: gallery + monograph + worksheet + duel chronicle,
    copied verbatim from `../thaumodynamics/`.
  - `logical-magic/` — **HTML-first**: gallery + the LoMa system-pitch page, copied
    verbatim from `../logical-magic/`; cross-links `../thaumodynamics/` (slug-relative,
    works in-repo and on-site).
  - `space-feudal/` — **HTML-first**: the Space Feudal brief (`index.html`, the entry)
    + the Ledger of Correspondences (`ledger.html`, handles `SF.1`–`SF.27`) + the siege
    page (`sieges.html`, handles `SIEGE.1`–`SIEGE.6`, with the inline-SVG Harrow system
    map at `#map`) + the consequences page (`loom.html`, handles `LOOM.1`–`LOOM.6`),
    copied verbatim from `../space-feudal/`.

## Build & preview

- Local: `python utils/python/serve_site.py` (builds with drafts on, then serves).
- One-shot build: `python utils/python/build_site.py` (add `--drafts` to include hidden musings).
- CI: `.github/workflows/pages.yml` runs the build (no drafts) before uploading `site/`.
- Frontend: the `approaches/` React app is built automatically by `build_site.py` (needs
  Node/npm). `--no-frontend` skips it. See `../approaches-app/README.md`.

**Two files in this folder are not published.** `README.md` and `SITE.md` are the Rule 2
deliverable-spec pair for the site tier — documentation *about* the site, not site content —
so they live here in the repo but are deleted from the runner's copy by the "Stage site for
upload" step in `pages.yml`, immediately before `upload-pages-artifact` takes `path: site`.
Everything else in `site/` reaches the public URL. The local preview still shows them, since
`serve_site.py` serves this folder directly.

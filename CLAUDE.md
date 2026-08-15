# CLAUDE.md — LLM (direct) entry point

This is the LLM entry point for **Game Design Musings**, a repo of miscellaneous
game-design explorations published as a browsable directory (a small static
"blog"). Read this file first, then follow the entry-point chain at the bottom.

> **Note:** If you're using **Copilot CLI**, see [`COPILOT.md`](./COPILOT.md) instead. Both entry
> points share the same core rules (Rules 1–8); `COPILOT.md` adds Copilot-specific
> workflow guidance (sessions, branching, automated commit discipline) while preserving
> the architecture and framing here.

**Repo shape:** prose / knowledge-base + tooling. The deliverables are **musings** —
written game-design explorations, each authored in its own top-level `<MUSE-SLUG>/`
folder and rendered into the static site in `site/` by a small build step. The code is
mostly tooling: a local preview server and the site build in `utils/`, plus a thin
`build-musing.py` inside each musing folder. **One exception:** `approaches-app/` is a
React/Tailwind app (Vite) that renders the *Minimalist Space Logistics → approaches* hub +
mutation pages — the one framework-built part of the site, with its own `README.md` as its
code-doc (the build stays zero-dependency everywhere else; see `PROJECT-PITCH.md`). There is
still no general `src/` product tier and no `CodeDocs/` / `CODE-DESIGN.md` tier — if broader
source code is added, stand that tier up then.

## Musings — the core deliverable

A **musing** is one self-contained game-design exploration: a design note, a mechanics
experiment, a post-mortem, a half-formed idea worth keeping. Each musing is a top-level
`<MUSE-SLUG>/` folder, authored in Markdown, and published as one page in the `site/`
directory (a card on the landing page links to it).

A musing folder holds:

- `MUSING.md` — the published content; the entry point that gets rendered to HTML.
- `<FOLDER-NAME>.md` — the agent-nav spec (the Rule 2 pair, e.g.
  `MINIMALIST-SPACE-LOGISTICS.md`). **Not** published.
- `build-musing.py` — renders `MUSING.md` → `site/musings/<slug>/`. It lives in the musing
  folder — a sanctioned third script location alongside `utils/` and `scrap_scripts/`,
  because it's part of the deliverable — and still anchors to the repo root per Rule 1.

`MUSING-CONFIG.json` (repo root) registers every musing. The site build
(`utils/python/build_site.py`, run by the preview server and by GitHub Pages) reads it,
runs each `build-musing.py`, and regenerates the landing page from each entry's friendly
name + description. **`musing-tech-notes.md` (repo root) is the canonical "how"** — the
build pipeline, the Markdown subset the renderer supports, the per-folder build contract,
and the gotchas, shared across all musings. Read it before adding or changing a musing,
and append to it whenever you learn something the next musing would want.

---

## Rules

### Rule 1 — No inline interpreter calls (shell one-liners are fine)

Hard rule for **interpreters**: no `python -c`, `python3 -c`, `py -c`, `node -e`, etc.

Trigger: if `import` (or `require`, `using`, `#include`) appears in a command line
you are about to send to a shell, **stop**. Create
`scrap_scripts/<lang>/<NN>_<slug>.<ext>` and run that file instead.

Shell is different. Short one-liners in PowerShell / bash / cmd are allowed
(`git status`, a single `grep`, `ls | head`). Escalate to a file the moment the
one-liner grows loops, variables, conditionals, or more than a couple of pipes —
then it goes in `scrap_scripts/<lang>/`.

Every script — scrap or util — must anchor to the repo root so it runs from any
CWD: `Path(__file__).resolve().parents[N]` (Python) or the language equivalent.
Never assume the invocation directory.

Promotion: the moment a scrap file is depended on by anything other than (a) a
human at the CLI or (b) an LLM agent — i.e. it produces a build artifact,
regenerates tracked content, or gets run often enough to justify a stable name —
move it to `utils/<lang>/<descriptive_name>.<ext>`, drop the `NN_` prefix, give it
a human name and a header comment, **and add a row to `utils/README.md`**.

Pass this rule, **verbatim and with a stern warning**, into every subagent prompt.
Sonnet-tier models have ignored it before.

### Rule 2 — Production hierarchy

| Tier | Where | Pattern | Purpose |
|------|-------|---------|---------|
| Plan | `plans/` | `PLAN-<slug>.md`, indexed by `PLAN.md` | Forward-looking. Chat dump. |
| Design | `PROJECT-PITCH.md` | single narrative + decisions table | Why it is built this way. |
| Deliverable | `<MUSE-SLUG>/` (musings); `site/` | `MUSING.md` + `<FOLDER-NAME>.md` pair (musings); `README.md` + `SITE.md` (site) | LLM-authored deliverables. Musings are authored as top-level folders and rendered into `site/`. |
| Code-doc | *(n/a — no `src/`)* | — | Stand up `CodeDocs/` + `CODE-DESIGN.md` only if real source is added. |

`PLAN.md` is an *index only* — one line per slug.

### Rule 3 — Sync discipline

Touching one tier means updating the matching files in the others.

- Change a deliverable folder (`site/...`) → update its `<FOLDER-NAME>.md` spec
  (e.g. `site/SITE.md`) and tick off matching items in the relevant `PLAN-<slug>.md`.
- Change `PROJECT-PITCH.md` → if a decision conflicts with what's already built,
  flag it in `DEV-LOG.md`.
- Change `PLAN-<slug>.md` → update root `PLAN.md` if the change adds or completes a
  top-level item.

If you find an unexpected desync: flag it to the user, say docs need a resync, and
re-raise it at the start of every subsequent phase until handled. Force a sync check
before any `git push`.

### Rule 4 — Entry-point convention

- LLM: `CLAUDE.md` → `PLAN.md` / `PROJECT-PITCH.md` → per-slug plan → deliverable spec → deliverable.
- Human: `README.md` → same downstream chain.

### Rule 5 — DEV-LOG vs git commits

Git commits = *what changed*. `DEV-LOG.md` = *why we chose this, what we tried
first, what would surprise the next person*. Append-only, newest on top, absolute
dates. **Write an entry before every commit** — minimum one line; a short paragraph
for any non-obvious change.

### Rule 6 — Public-surface gate

Everything under `site/` is deployed to GitHub Pages and becomes publicly
redistributed content. Before pushing changes that touch a public surface, run a
content review:

- **Third-party material** (game data, decompiled code, scraped text, copyrighted
  prose): only small, transformative excerpts. No verbatim bulk. For redistributed
  creative work, walk the four fair-use factors — purpose/transformation, nature of
  the work, amount/substantiality, market effect — and note which factor(s) you
  weighed if it isn't obvious.
- **Identity / private data:** no dead names, real last names, private absolute
  paths, secrets, or local-only material (Rule 7) in anything that reaches a public
  surface — and that includes the git commit author identity.

If a deliverable drifts toward "comprehensive reproduction of the source," pull it
back before pushing.

### Rule 7 — Identity & naming rules live in CLAUDE.local.md, never committed

Identity rules that gate public output live in the **gitignored** `CLAUDE.local.md`,
not here. They are applied to every public surface under Rule 6.

### Rule 8 — List enumeration in pages (persistent item handles)

Enumerated items that live in a **repo file** (any page — musing or not) get stable,
referenceable handles. This is the persistent counterpart to the global chat-local
`_<PREFIX>.<n>` rule: because a page is committed, not throwaway, the leading `_` is
**dropped** and the item takes the page's mnemonic.

- **Form:** `<PREFIX>.<n>` — a short uppercase page mnemonic, a `.`, then the item number.
  The Minimalist Space Logistics page's mnemonic is **`MSL`**, so its items are `MSL.1`,
  `MSL.2`, … Chat-local scratch lists still keep the `_` (e.g. `_D.1`); page items never do.
- **Scope is implicit.** Inside that page — or in a chat already scoped to it — the prefix
  is understood: reference items by `.<n>` or the bare number. Qualify with the prefix
  (`MSL.1`) only when crossing scopes (from another page, or an unscoped chat).
- **Where the mnemonic lives.** A page declares its mnemonic in its nav spec
  (`<FOLDER-NAME>.md` for musings) so the handle is stable and discoverable.

Applies to **any page**, not just musing-formatted ones.

### Rule 9 — Top-tier root agents delegate by default

- A **root agent** is an agent instance spawned directly by the user — the top-level
  agent the user is conversing with. Sub-agents are not root agents. Neither are
  scheduled/automated routines: they are top-level (non-sub-agent) but not
  user-spawned, so this rule does not bind them.
- **Top-tier** means the frontier reasoning models — currently **Fable 5** and
  **Opus 5**. Cheaper/faster tiers (Sonnet, Haiku) are not bound by this rule.
- A root agent running a top-tier model should **delegate and oversee** by
  default: farm substantive work out to sub-agents and supervise the results,
  rather than doing the work directly. It works directly only when the user
  explicitly asks it to.
- Top-tier **sub-agents** are unaffected — no additional restrictions apply to
  them under this rule.

---

## Where to look first

- **`PLAN.md`** — index of active/completed plans (`plans/PLAN-<slug>.md`).
- **`PROJECT-PITCH.md`** — why this project exists + decisions table.
- **`DEV-LOG.md`** — append-only decision log (newest on top).
- **`AGENT-FEED.md`** — flavor, not a tier: the moments agentic development got odd enough to retell,
  written as a social feed. **The format is a joke; the facts are not** — every number real, every
  citation resolving, every quote verbatim. Append when something genuinely strange happens (an agent
  auditing its own tools, a green test hiding a dead feature); don't manufacture material for it.
- **`MUSING-CONFIG.json`** — registry of musings the site build reads (folder, slug, name, description, hidden).
- **`musing-tech-notes.md`** — the *how* of musings: build pipeline, Markdown subset, per-folder build contract. Canonical, shared across musings.
- **`site/SITE.md`** — spec for the published site output (structure, the build step, how a musing becomes a page).
- **`utils/README.md`** — catalog of durable tooling (the preview server, the site build, and the Godot test-harness MCP server `utils/dotnet/gth-mcp-server/`).
- **`approaches-app/README.md`** — the React/Tailwind sub-site (MSL approaches hub + mutation pages); the one framework-built part of the site.
- **`scrap_scripts/README.md`** — scratch-script convention + promotion rule.
- **`CLAUDE.local.md`** — *(gitignored)* machine paths + identity rules.
- **`README.md`** — human entry point.

---

## ✅ Security-audit findings — 2026-08-13, all remediated 2026-08-15

A read-only audit of the Pages deploy pipeline found the items below. **All seven are closed** —
fixed in one pass on 2026-08-15 with Panda's go-ahead, including SEC.2's repo-setting half, which
turned out to be checkable through the GitHub API rather than only by eye in Settings. Handles follow Rule 8 (committed file → no
leading `_`). Each finding's **headline is struck**; its body is kept unchanged, because the
reasoning is the durable part and a struck wall of text is unreadable. The **Closed:** line records
what was actually done — which is not always the fix the audit proposed. Line numbers inside the
findings refer to `pages.yml` *as audited*; the file has since been rewritten and they no longer
resolve.

🐼❗ **Agent directive — check in with Panda before fixing any of these.** Do not remediate
unprompted. Raise the specific item, get a go-ahead, then act; strike it here in the same commit that
fixes it. The full cross-repo plan lives outside this repo — ask Panda for the remediation doc.
*(Nothing here is open, so this directive currently binds only if a finding is reopened.)*

**Two things the fix pass established that a future reader should not undo:**

1. `permissions:` in `pages.yml` is **per-job on purpose**. Re-hoisting it to workflow scope to
   "reduce duplication" reintroduces SEC.1 exactly.
2. The `if: github.ref == 'refs/heads/main'` on `deploy` is the deploy gate that lives in this repo.
   The header comment now says so in capitals. It is not redundant with the environment rule; the
   environment rule is a repo setting nobody can verify from a checkout.

- ~~SEC.1 — **The `build` job holds `pages: write` + `id-token: write` it never uses.**~~
  `pages.yml:21-24` declares `permissions:` once at workflow scope, so both jobs inherit it, but only
  `deploy` calls the Pages actions. Meanwhile `build` runs `build_site.py`, which shells out to
  `npm ci` + `vite build` across 152 packages (`esbuild` executes an install script on ubuntu) and
  executes each musing's `build-musing.py` as a subprocess. Any of that code sits in a runner able to
  publish to the live site and mint an OIDC token.
  **The `if: github.ref == 'refs/heads/main'` gate at `:56` does not constrain this** — it gates
  whether the `deploy` *job* runs, not what `build`'s token can do, and `build` runs on every
  `pull_request` and `workflow_dispatch`. Fork PRs are safe (GitHub force-downgrades the token and
  withholds OIDC for fork events), but same-repo branches get the full declared scope.
  Fix: move `permissions:` per-job — `build: {contents: read}`, `deploy: {pages: write, id-token: write}`.
  **Closed:** the workflow-scope `permissions:` block is gone. `build` declares `contents: read` and
  nothing else; `deploy` declares `contents: read` + `pages: write` + `id-token: write`. The job that
  runs third-party code can no longer publish.
- ~~SEC.2 — **The header comment at `:4-6` misattributes the deploy gate.**~~ It credits the
  `github-pages` environment being branch-protected. The enforcement actually in the file is the
  `if:` at `:56`; whether an environment rule exists is a repo setting, unverifiable from here. The
  outcome is correct today — PR runs evaluate `github.ref` as `refs/pull/N/merge`, dispatch on a
  feature branch as `refs/heads/<branch>`, neither matches. The risk is that the comment describes
  the one *real* control as redundant, so a future cleanup could delete it. Fix: correct the comment
  to name `:56`, and separately confirm Settings → Environments → `github-pages` has a Deployment
  branches rule.
  **Closed:** the header now states that the `if:` on the `deploy` job is the control living in this
  file, in capitals, with the environment rule described as a second and unverifiable layer rather
  than the primary one. The audit's second half — confirming Settings → Environments →
  `github-pages` has a Deployment branches rule — **is confirmed present**, via
  `gh api repos/<owner>/<repo>/environments/github-pages/deployment-branch-policies`: one custom
  policy, `{name: "main", type: "branch"}`, with `protected_branches: false`. Not visible from a
  checkout, but readable through the API with the `repo` scope, so any agent can re-verify it.
  **The rule also reports `can_admins_bypass: true`** — so the environment layer is real but
  overridable, while the job-level `if:` is not. That inverts the original comment completely: it
  credited the *bypassable* control and dismissed the absolute one.
- ~~SEC.3 — **Six actions on mutable major tags.**~~ (`:37, 39, 45, 63, 65, 69, 75, 77, 82`). All six are
  first-party `actions/*` — zero third-party, which is the factor that matters most and it is already
  right. Fix: SHA-pin with the tag as a trailing comment; pairs with SEC.7.
  **Closed:** all nine `uses:` lines are SHA-pinned with the tag as a trailing comment. SHAs resolved
  live from the GitHub API at fix time (`gh api repos/actions/<name>/commits/<tag>`), not transcribed
  from memory. Dependabot (SEC.7) keeps them moving.
- ~~SEC.4 — **`persist-credentials: true` on both checkouts.**~~ (`:36-37`, `:62-63`) writes the
  `GITHUB_TOKEN` into `.git/config`, where the Python subprocesses and the npm tree can read it off
  disk. Nothing here pushes with git. Fix: `persist-credentials: false`. Widens SEC.1's reach.
  **Closed:** `persist-credentials: false` on both checkouts, with the reason in a comment on the
  `build` one so it does not read as noise.
- ~~SEC.5 — **`site/README.md` and `site/SITE.md` publish to the site root.**~~ via `path: site`
  (`:77-79`). No secrets and the repo is public anyway, so this is disclosure of already-public
  information — but note `site/README.md:12-13` states "This folder is a **public surface**:
  everything here is world-readable once pushed," which is exactly why these two shouldn't be in it.
  Fix: move to `docs/`, or have `build_site.py` stage a generated-only output dir.
  **Closed — but neither proposed fix was used.** Both collide with Rule 2, which *requires*
  `README.md` + `SITE.md` to be the site tier's deliverable-spec pair living in `site/`; moving them
  to `docs/` would have broken the production hierarchy to fix a disclosure note about
  already-public files. Instead a "Stage site for upload" step deletes the two from the **runner's
  disposable copy** immediately before `upload-pages-artifact`. Repo layout unchanged, local preview
  unchanged, site root clean. Recorded in `site/SITE.md`.
- ~~SEC.6 — **Silent `npm ci` → `npm install` downgrade.**~~ `utils/python/build_site.py:156` picks
  `install` when the lockfile is missing rather than failing. Today the lockfile is committed and
  healthy (152 packages, 152/152 integrity hashes, all `registry.npmjs.org`), so CI takes `ci`. If it
  ever disappears the build silently resolves `^19.0.0` / `^6.0.0` / `^4.0.0` ranges live, unpinned,
  inside the job that per SEC.1 holds `pages: write`. Fix: hard-error in CI; gate the fallback behind
  an explicit local-dev flag.
  **Closed:** a missing lockfile now hard-errors with a message naming the risk. The escape hatch is
  an explicit `--allow-unlocked-install` flag rather than a CI-environment sniff, so the unsafe path
  requires someone to type it. CI never passes it — noted in the workflow comment at the build step.
- ~~SEC.7 — **No `.github/dependabot.yml`.**~~ Neither the 152 npm packages nor the six action pins get
  automated security updates. Fix: add `npm` (path `/approaches-app`) + `github-actions` (path `/`).
  **Closed:** `.github/dependabot.yml` added with both ecosystems, weekly, minor/patch grouped into
  one PR so security bumps still arrive on their own. Without it SEC.3's pins would have frozen the
  actions at their 2026-08-15 SHAs forever, which is worse than the mutable tags were.

**Audited clean, so don't re-litigate:** exactly one `${{ }}` expression in the whole workflow
(`steps.deployment.outputs.page_url` at `:60`, in `environment.url`) — zero attacker-controllable
context anywhere, nothing to inject into. No `pull_request_target` / `workflow_run` / `issue_comment`;
both checkouts are default with no `ref:` override. No `secrets.` reference anywhere in the repo; a
credential-regex sweep over all tracked files returned only game-domain false positives ("completion
token", "design token", `JsonTokenType`). No `curl | sh` and no build-time network calls in the Python
scripts. Rule 6/Rule 7 hygiene held: zero identity hits across all 64 commits, their trailers, every
blob in history, and the built `site/` — structurally, because `.gitignore:1-4` quarantines
`CLAUDE.local.md` and it is genuinely untracked.

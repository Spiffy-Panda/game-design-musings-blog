#!/usr/bin/env python3
"""Build THIS musing (Sorting Game Lab) — an HTML-first set, copied verbatim, with
the authored set descriptions inlined from ``descriptions.json``.

Per-musing build script for the "HTML-first musing" variant (see
``musing-tech-notes.md``): there is no ``MUSING.md`` — the deliverable is a set of
hand-authored, self-contained HTML pages (a hub ``index.html`` + the live
description-to-IL generator), each of which opens straight from disk. Publishing =
copying them into the site, the same verbatim-copy treatment ``crokinole/``,
``logical-magic/`` and ``thaumodynamics/`` get::

    site/musings/<slug>/index.html           <- index.html  (the hub: the musing prose)
    site/musings/<slug>/il.html              <- the generator, descriptions INLINED
    site/musings/<slug>/descriptions.json    <- the authored subjects, copied as-is
    site/musings/<slug>/<page>.html          <- future pages (the toolkit schema, the rack)

One page is not copied verbatim. **``descriptions.json`` is the single authored
source of truth for the subject data** (the dice set and the hand-authored library);
``il.html`` carries it inside a

    <script type="application/json" id="sgl-descriptions"> ... </script>

block, which this script REGENERATES from ``descriptions.json`` on the way out. The
page parses that block with ``JSON.parse`` rather than fetching the file, because
the page must open straight from ``file://`` and a fetch of a sibling file is
blocked there by CORS. So: authored in JSON, inlined at build, and the JSON is
shipped alongside the page so the two can be diffed.

Because the repo copy of ``il.html`` also has to open from ``file://``, its block is
kept in sync too — run::

    py sorting-game-lab/build-musing.py --sync

after editing ``descriptions.json``. A normal build never writes to the source tree;
it warns loudly if the repo copy has gone stale, and the published page is always
built from ``descriptions.json``.

Only ``*.html`` plus ``descriptions.json`` are copied: ``README.md`` (human doc) and
``SORTING-GAME-LAB.md`` (agent-nav spec) are internal and never reach the public
surface.

The site build (``utils/python/build_site.py``) runs this for every musing listed in
``MUSING-CONFIG.json``, passing ``--out``. Also runnable on its own::

    py sorting-game-lab/build-musing.py            # -> site/musings/<slug>/
    py sorting-game-lab/build-musing.py --out DIR
    py sorting-game-lab/build-musing.py --sync     # refresh the repo copy's block

Anchored to the repo root via ``__file__`` so it runs from any CWD. Stdlib only.
Exits non-zero if ``descriptions.json`` is missing, unparseable, structurally wrong,
or the block it is supposed to fill cannot be found in ``il.html``.
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

# <repo>/<musing>/build-musing.py -> parent = musing folder, parents[1] = repo root
_HERE = Path(__file__).resolve()
MUSING_DIR = _HERE.parent
REPO_ROOT = _HERE.parents[1]
SLUG = MUSING_DIR.name.lower()

DESCRIPTIONS_JSON = MUSING_DIR / "descriptions.json"
GENERATOR_PAGE = "il.html"
HUB_PAGE = "index.html"

# The generated block. Matched on the opening tag's id so the page can move it.
_BLOCK_RE = re.compile(
    r'(<script[^>]*\bid="sgl-descriptions"[^>]*>)(.*?)(</script>)',
    re.DOTALL,
)


def load_descriptions() -> tuple[str, int]:
    """The authored subjects, re-serialised. Fails loudly rather than shipping a
    page whose subject data is missing or half-written."""
    if not DESCRIPTIONS_JSON.is_file():
        raise SystemExit(
            f"error: {DESCRIPTIONS_JSON} not found — it is the authored source of the subject data"
        )
    try:
        data = json.loads(DESCRIPTIONS_JSON.read_text(encoding="utf-8"))
    except json.JSONDecodeError as err:
        raise SystemExit(f"error: {DESCRIPTIONS_JSON} is not valid JSON — {err}")

    if not isinstance(data, dict):
        raise SystemExit(f"error: {DESCRIPTIONS_JSON} must be an object with a 'descriptions' array")
    descriptions = data.get("descriptions")
    if not isinstance(descriptions, list) or not descriptions:
        raise SystemExit(
            f"error: {DESCRIPTIONS_JSON} must carry a non-empty 'descriptions' array — "
            f"the page has nothing to seed the editor with otherwise"
        )
    # Cheap structural gate: the page keys presets off `id`/`name`, so a description
    # missing either would render an unlabelled, unselectable button.
    for i, desc in enumerate(descriptions):
        if not isinstance(desc, dict) or not desc.get("id") or not desc.get("name"):
            raise SystemExit(
                f"error: {DESCRIPTIONS_JSON} descriptions[{i}] needs both an 'id' and a 'name'"
            )
        if "collections" not in desc:
            raise SystemExit(
                f"error: {DESCRIPTIONS_JSON} descriptions[{i}] ({desc.get('id')}) has no 'collections' — "
                f"expected an array (hand-authored) or an object (generated)"
            )

    # Re-serialised, not passed through: this guarantees the inlined block is valid
    # JSON by construction and normalises whitespace, so a build is reproducible and
    # a diff against the shipped descriptions.json is meaningful. `</` cannot appear
    # in the values today, but escape it anyway — an author who ever writes one into
    # a title must not be able to close the tag early.
    payload = json.dumps(data, indent=2, sort_keys=False, ensure_ascii=False).replace("</", "<\\/")
    return payload, len(descriptions)


_LOCAL_ONLY_RE = re.compile(
    r"[ \t]*<!--\s*LOCAL-ONLY:start\b.*?LOCAL-ONLY:end\s*-->[ \t]*\n?",
    re.DOTALL,
)


def strip_local_only(page_html: str) -> tuple[str, int]:
    """Remove every ``<!-- LOCAL-ONLY:start ... LOCAL-ONLY:end -->`` block.

    WHY THIS EXISTS. The hub wants to lead with the prototypes, because those are the
    things you can actually pick up and move — but `prototype/` is never copied to the
    site (three.js, a corpus that has not passed the Rule 6 gate, pages that only work
    over http from the musing root). Without this the published hub would carry links
    that 404, and the fix would be to keep two copies of the page in step by hand,
    which never survives contact with a second edit.

    So the local page is the whole page, and publication is a subtraction. The markers
    are HTML comments, so the file still opens correctly from disk with them in.

    The opening marker may carry a comment explaining itself; only the sentinel words
    are matched.
    """
    return _LOCAL_ONLY_RE.subn("", page_html)


def inline(page_html: str, payload: str) -> str:
    """Replace the sgl-descriptions block's contents. Raises if it is not there."""
    if not _BLOCK_RE.search(page_html):
        raise SystemExit(
            f'error: {GENERATOR_PAGE} has no <script type="application/json" id="sgl-descriptions"> '
            f"block to inline descriptions.json into"
        )
    # A JSON block cannot carry a comment, so the "this is generated" note lives in
    # the HTML comment that precedes it in the page. Keep the payload pure JSON.
    return _BLOCK_RE.sub(lambda m: m.group(1) + "\n" + payload + "\n" + m.group(3), page_html, count=1)


def current_block(page_html: str) -> str:
    m = _BLOCK_RE.search(page_html)
    return m.group(2).strip() if m else ""


def main() -> int:
    ap = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ap.add_argument(
        "--out",
        type=Path,
        default=REPO_ROOT / "site" / "musings" / SLUG,
        help="Output directory for the copied pages (default: site/musings/<slug>/)",
    )
    ap.add_argument(
        "--sync",
        action="store_true",
        help="Also rewrite sorting-game-lab/il.html's inlined block from descriptions.json, "
             "so the repo copy opens from file:// with the current subject data.",
    )
    args = ap.parse_args()
    out: Path = args.out

    hub_src = MUSING_DIR / HUB_PAGE
    gen_src = MUSING_DIR / GENERATOR_PAGE
    if not hub_src.is_file():
        print(f"error: {hub_src} not found (the hub page)", file=sys.stderr)
        return 1
    if not gen_src.is_file():
        print(f"error: {gen_src} not found (the description -> IL generator page)", file=sys.stderr)
        return 1

    payload, n_desc = load_descriptions()  # raises SystemExit(non-zero) on any failure
    gen_html = gen_src.read_text(encoding="utf-8")
    inlined = inline(gen_html, payload)

    if args.sync:
        if inlined != gen_html:
            gen_src.write_text(inlined, encoding="utf-8")
            print(f"synced {gen_src.relative_to(REPO_ROOT).as_posix()} <- descriptions.json")
        else:
            print(f"{gen_src.relative_to(REPO_ROOT).as_posix()} already matches descriptions.json")
    elif current_block(gen_html) != payload.strip():
        # Loud, but not fatal: the PUBLISHED page is always built from
        # descriptions.json, so the site is never wrong. What is stale is the repo
        # copy you open from file://.
        print(
            f"warning: {gen_src.relative_to(REPO_ROOT).as_posix()}'s inlined sgl-descriptions block "
            f"is STALE relative to descriptions.json — the published page uses descriptions.json; "
            f"run `py {_HERE.relative_to(REPO_ROOT).as_posix()} --sync` to refresh the repo copy",
            file=sys.stderr,
        )

    out.mkdir(parents=True, exist_ok=True)
    pages = sorted(MUSING_DIR.glob("*.html"))
    stripped = 0
    for page in pages:
        src = inlined if page.name == GENERATOR_PAGE else page.read_text(encoding="utf-8")
        published, n = strip_local_only(src)
        stripped += n
        (out / page.name).write_text(published, encoding="utf-8")
    shutil.copy2(DESCRIPTIONS_JSON, out / DESCRIPTIONS_JSON.name)

    print(
        f"built {SLUG}: {len(pages)} page(s) -> {out} "
        f"({n_desc} subject description(s) inlined into {GENERATOR_PAGE}, "
        f"{DESCRIPTIONS_JSON.name} copied"
        + (f", {stripped} local-only block(s) stripped)" if stripped else ")")
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

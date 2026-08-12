#!/usr/bin/env python3
"""Build THIS musing (Space Cargo Cannon / SCC) — an HTML-first set, copied verbatim.

Per-musing build script for the "HTML-first musing" variant (see
``musing-tech-notes.md``): there is no ``MUSING.md`` — the deliverable is a set of
hand-authored, self-contained HTML pages (a hub ``index.html`` + content pages),
each of which opens straight from disk. Publishing = copying them into the site
unchanged, the same verbatim-copy treatment ``logical-magic/`` gets:

    site/musings/<slug>/index.html      <- index.html  (the hub: four cards + the exercise)
    site/musings/<slug>/gdd-v1.html     <- Draft One, the honest attempt
    site/musings/<slug>/gdd-v2.html     <- Draft Two, rewritten under round-1 critique
    site/musings/<slug>/gdd-v3.html     <- Draft Three, rewritten under round-2 critique
    site/musings/<slug>/critiques.html  <- all four critique reports, verbatim

The point of the set is that nothing is superseded: all three drafts stay
readable side by side, so the drift from v1 to v3 is the artifact.

Only ``*.html`` is copied. ``AUTHORING-CONTRACT.md`` (the shared brief for the
author/critic chain), ``SPACE-CARGO-CANNON.md`` (agent-nav spec) and any other
Markdown are internal and never reach the public surface.

The site build (``utils/python/build_site.py``) runs this for every musing listed
in ``MUSING-CONFIG.json``, passing ``--out``. Also runnable on its own::

    python space-cargo-cannon/build-musing.py            # -> site/musings/<slug>/
    python space-cargo-cannon/build-musing.py --out DIR

Anchored to the repo root via ``__file__`` so it runs from any CWD. Stdlib only.
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

# <repo>/<musing>/build-musing.py -> parent = musing folder, parents[1] = repo root
_HERE = Path(__file__).resolve()
MUSING_DIR = _HERE.parent
REPO_ROOT = _HERE.parents[1]
SLUG = MUSING_DIR.name.lower()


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
    args = ap.parse_args()
    out: Path = args.out

    pages = sorted(MUSING_DIR.glob("*.html"))
    if not (MUSING_DIR / "index.html").is_file():
        print(f"error: {MUSING_DIR / 'index.html'} not found (the hub page)", file=sys.stderr)
        return 1

    out.mkdir(parents=True, exist_ok=True)
    for page in pages:
        shutil.copy2(page, out / page.name)

    print(f"built {SLUG}: {len(pages)} page(s) copied verbatim -> {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

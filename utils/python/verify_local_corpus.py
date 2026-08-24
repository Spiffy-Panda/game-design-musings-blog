#!/usr/bin/env python3
"""Verify a restored `_local/` corpus against the reproduction notes that describe it.

`sorting-game-lab/LOCAL-DATA.md` tells a fresh clone how to rebuild the derived half of the
gitignored corpus. This is the check that the rebuild actually worked — and, when run against
the original, the check that keeps those notes honest rather than aspirational.

    py utils/python/verify_local_corpus.py
    py utils/python/verify_local_corpus.py --corpus sorting-game-lab/_local/spiral-chaos

Two claims, both of which `LOCAL-DATA.md` states as fact and neither of which is safe to
assume:

  1. **The atlas manifest is a live verification target.** Every level's sha256 in the manifest
     matches the PNG on disk. `build_sprite_atlas.py` orders entries by sorted filename and
     stamps a hash per emitted level precisely so a rebuild is checkable; this proves the stamp
     is real rather than decorative.
  2. **The colour index regenerates exactly.** Re-running `build_card_index.py` over the same
     inputs reproduces the committed sidecar byte-for-byte. A "should be identical" in a
     recovery note is a guess until someone runs it.

The only thing written is a temporary file inside the corpus (which is gitignored), and it is
deleted on the way out — including when the check fails.

Anchors to the repo root per CLAUDE.md Rule 1. Stdlib only.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CORPUS = "sorting-game-lab/_local/spiral-chaos"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def check_atlas(manifest_path: Path) -> bool:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    atlas_dir = manifest_path.parent
    ok = True
    for level in manifest["levels"]:
        png = atlas_dir / level["file"]
        if not png.is_file():
            print(f"  MISSING  {level['file']}")
            ok = False
            continue
        actual = sha256(png)
        match = actual == level["sha256"]
        ok &= match
        print(f"  {'ok  ' if match else 'FAIL'} mip{level['level']}  "
              f"{level['width']}x{level['height']}  {actual[:16]}")
    return ok


def check_index(manifest_path: Path, index_path: Path, cube: Path) -> bool:
    if not index_path.is_file():
        print("  skipped — no index on disk (it is optional; Room 02 runs without it)")
        return True
    if not cube.is_file():
        print(f"  skipped — no corpus XML at {cube.name}, so nothing to regenerate from")
        return True
    tmp = index_path.with_name(index_path.stem + ".VERIFY.json")
    try:
        run = subprocess.run(
            [sys.executable, str(ROOT / "utils/python/build_card_index.py"),
             "--xml", str(cube), "--atlas", str(manifest_path), "--out", str(tmp)],
            cwd=ROOT, capture_output=True, text=True)
        if run.returncode != 0:
            print("  build_card_index.py failed:")
            print("   ", (run.stderr or run.stdout).strip().replace("\n", "\n    "))
            return False
        if not tmp.is_file():
            print("  no output written")
            return False
        same = sha256(tmp) == sha256(index_path)
        print(f"  {'ok  ' if same else 'FAIL'} index reproduces "
              f"({tmp.stat().st_size} bytes vs {index_path.stat().st_size})")
        return same
    finally:
        if tmp.is_file():
            tmp.unlink()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--corpus", default=DEFAULT_CORPUS,
                    help=f"repo-relative corpus root (default: {DEFAULT_CORPUS})")
    args = ap.parse_args()

    corpus = ROOT / args.corpus
    if not corpus.is_dir():
        sys.exit(f"no local corpus at {corpus}\n"
                 f"See sorting-game-lab/LOCAL-DATA.md for how to restore it.")

    atlas_dir = corpus / "atlas"
    manifests = sorted(p for p in atlas_dir.glob("*.json") if not p.stem.endswith("-index"))
    if not manifests:
        sys.exit(f"no atlas manifest under {atlas_dir}")
    manifest_path = manifests[0]
    index_path = manifest_path.with_name(manifest_path.stem + "-index.json")
    cubes = sorted(corpus.glob("*.xml"))

    print(f"corpus:   {args.corpus}")
    print(f"manifest: {manifest_path.name}\n")
    print("atlas mip chain vs manifest sha256:")
    atlas_ok = check_atlas(manifest_path)
    print("\ncard index regeneration:")
    index_ok = check_index(manifest_path, index_path, cubes[0] if cubes else corpus / "none.xml")

    print()
    if atlas_ok and index_ok:
        print("BOTH CLAIMS HOLD — the corpus matches its reproduction notes.")
        return 0
    print("A CLAIM FAILED — the restored corpus differs from what LOCAL-DATA.md describes.")
    return 1


if __name__ == "__main__":
    sys.exit(main())

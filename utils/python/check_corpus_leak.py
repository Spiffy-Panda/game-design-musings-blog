#!/usr/bin/env python3
"""Rule 6 / Rule 7 gate: check the staging set for local-corpus data and identity terms.

Run this before any push that touches a public surface. It answers one question — did
anything from a gitignored `_local/` corpus, or any Rule 7 identity term, end up in a file
about to be committed? Reads only; prints and exits non-zero on a hit.

    py utils/python/check_corpus_leak.py
    py utils/python/check_corpus_leak.py --corpus sorting-game-lab/_local/spiral-chaos

The forbidden-term list is built from the corpus itself, not maintained by hand: every
`<name>` in every XML under the corpus root, plus every image filename. Point `--corpus` at
a different `_local/` subfolder and it sweeps for that one instead.

WHY THE IDENTITY TERMS ARE NOT IN THIS FILE
-------------------------------------------
This script is tracked. A tracked Rule 7 checker that spells out the dead name is precisely
the leak it exists to catch. The terms are read from the gitignored `CLAUDE.local.md`, which
is also their canonical home, and only from its "Dead name" / "Last name" bullets — the
"User name" bullet holds the pseudonym, which is allowed everywhere and would otherwise fire
on every DEV-LOG entry in the repo.

WHY SINGLE-WORD NAMES ARE FILTERED AGAINST HISTORY
--------------------------------------------------
A trading-card corpus contains cards called "Green", "Death", "Square" and "Research". Matching
those naively flagged 32 files on the first run — every design document in the repo, plus a
minified three.js bundle — and a check that cries wolf is a check nobody runs. So: a
**single-word** name that already appears somewhere in `git grep HEAD` is ordinary English that
happens to also be a card name, not evidence anything escaped. **Multi-word** names skip the
filter entirely, because a two-word proper noun matching is not a coincidence.

Anchors to the repo root per CLAUDE.md Rule 1. Stdlib only.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CORPUS = "sorting-game-lab/_local/spiral-chaos"

# Shorter than this and a "name" is not evidence of anything.
MIN_TERM_LEN = 5


def identity_terms() -> list[str]:
    """Rule 7 terms, read from the gitignored CLAUDE.local.md rather than hardcoded."""
    local = ROOT / "CLAUDE.local.md"
    if not local.is_file():
        sys.exit("no CLAUDE.local.md — cannot run the Rule 7 half of this sweep")
    section = local.read_text(encoding="utf-8").split("Identity & naming rules", 1)[-1]
    terms: set[str] = set()
    for line in section.splitlines():
        if not re.match(r"\s*[-*]\s*\*\*(Dead name|Last name)", line):
            continue
        terms.update(t for t in re.findall(r"`([^`]{3,40})`", line) if " " not in t)
    if not terms:
        sys.exit("parsed no forbidden identity terms — CLAUDE.local.md's format changed")
    terms.add("C:" + chr(92) + "Users")
    return sorted(terms)


def corpus_terms(corpus: Path) -> set[str]:
    """Every name the corpus knows: XML <name> elements, plus image filenames."""
    names: set[str] = set()
    for xml_path in sorted(corpus.rglob("*.xml")):
        try:
            tree = ET.parse(xml_path)
        except ET.ParseError:
            continue  # a malformed scratch file is not worth failing the sweep over
        for el in tree.iter("name"):
            text = (el.text or "").strip()
            if len(text) >= MIN_TERM_LEN:
                names.add(text)
    for suffix in ("*.png", "*.jpg", "*.jpeg", "*.webp"):
        for image in corpus.rglob(suffix):
            stem = image.stem.strip()
            if len(stem) >= MIN_TERM_LEN:
                names.add(stem)
    return names


_PREEXISTING: dict[str, bool] = {}


def preexisting(word: str) -> bool:
    """True if `word` already appears in committed history, so it cannot be a new leak."""
    if word not in _PREEXISTING:
        found = subprocess.run(["git", "grep", "-qiwF", word, "HEAD"],
                               cwd=ROOT, capture_output=True)
        _PREEXISTING[word] = found.returncode == 0
    return _PREEXISTING[word]


def staging_set() -> list[Path]:
    """Everything git reports modified or untracked, minus any quarantined _local/ tree."""
    porcelain = subprocess.run(["git", "status", "--porcelain", "-uall"],
                               cwd=ROOT, capture_output=True, text=True).stdout
    files = []
    for line in porcelain.splitlines():
        rel = line[3:].strip().strip('"')
        if not rel or "_local/" in rel:
            continue
        path = ROOT / rel
        if path.is_file():
            files.append(path)
    return files


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--corpus", default=DEFAULT_CORPUS,
                    help=f"repo-relative local corpus root (default: {DEFAULT_CORPUS})")
    args = ap.parse_args()

    corpus = ROOT / args.corpus
    identity = identity_terms()
    names = corpus_terms(corpus) if corpus.is_dir() else set()
    files = staging_set()

    if not corpus.is_dir():
        print(f"note: no corpus at {args.corpus} — running the Rule 7 half only.")
    print(f"Rule 7 identity terms: {len(identity)}")
    print(f"Rule 6 corpus terms:   {len(names)}")
    print(f"staging set (excluding _local/): {len(files)} file(s)")
    print()

    hits = 0
    for path in files:
        try:
            text = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        rel = path.relative_to(ROOT).as_posix()
        for term in identity:
            if term in text:
                print(f"  IDENTITY  {rel}: {term!r}")
                hits += 1
        lowered = text.lower()
        for name in names:
            if name.lower() not in lowered:
                continue
            # A standalone occurrence, not a substring accident.
            if not re.search(r"(?<![A-Za-z])" + re.escape(name) + r"(?![A-Za-z])", text, re.I):
                continue
            if " " not in name and preexisting(name):
                continue  # ordinary English that happens to also be a corpus name
            print(f"  CORPUS    {rel}: {name!r}")
            hits += 1

    if hits == 0:
        print("CLEAN — no corpus term and no identity term in the staging set.")
        return 0
    print(f"\n{hits} HIT(S) — resolve before committing.")
    return 1


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Build a colour/type index for a card corpus, keyed to a sprite atlas.

Room 02's binder pages sort by colour, and the sprite atlas carries no colour: it
knows a key, a tile and a UV rect and nothing else. The colour lives in the corpus's
Cockatrice XML, which is local-only. This joins the two and writes a small sidecar
JSON *next to the atlas*, so the page can ask "what colour is this key" without the
renderer ever parsing 200 kB of XML at load.

    py utils/python/build_card_index.py \
        --xml  sorting-game-lab/_local/spiral-chaos/spiral-chaos-cube.xml \
        --atlas sorting-game-lab/_local/spiral-chaos/atlas/spiral-chaos.json

RULE 6. The INPUT and the OUTPUT are both corpus data — card names, colours, types.
Both live under `_local/`, which is gitignored. This script is tracked; it names no
card and embeds no card data. Do not redirect --out anywhere outside `_local/`.

The bucket vocabulary is WUBRG plus two: `multi` for anything with more than one
colour, `colourless` for anything with none (lands and artifacts, mostly). Seven
buckets, seven binders. A card with no XML record at all lands in `colourless` and is
counted separately, because "we could not find it" and "it genuinely has no colour"
are different facts and the play log should not conflate them.
"""

from __future__ import annotations

import argparse
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

BUCKETS = ["W", "U", "B", "R", "G", "multi", "colourless"]
WUBRG = "WUBRG"


def bucket_for(colors: str) -> str:
    """WUBRG letters -> one of the seven binder buckets."""
    letters = [c for c in (colors or "").upper() if c in WUBRG]
    uniq = sorted(set(letters), key=WUBRG.index)
    if not uniq:
        return "colourless"
    if len(uniq) == 1:
        return uniq[0]
    return "multi"


def read_corpus(xml_path: Path) -> dict[str, dict]:
    """name -> {colors, cmc, maintype, rarity, num}. Later records win; none collide here."""
    tree = ET.parse(xml_path)
    out: dict[str, dict] = {}
    for card in tree.iter("card"):
        name_el = card.find("name")
        if name_el is None or not (name_el.text or "").strip():
            continue
        name = name_el.text.strip()
        prop = card.find("prop")

        def prop_text(tag: str) -> str:
            if prop is None:
                return ""
            el = prop.find(tag)
            return (el.text or "").strip() if el is not None else ""

        set_el = card.find("set")
        cmc_raw = prop_text("cmc")
        try:
            cmc = int(cmc_raw)
        except ValueError:
            cmc = None

        out[name] = {
            "colors": prop_text("colors"),
            "cmc": cmc,
            "maintype": prop_text("maintype"),
            "rarity": (set_el.get("rarity") if set_el is not None else "") or "",
            "num": (set_el.get("num") if set_el is not None else "") or "",
        }
    return out


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--xml", required=True,
                    help="Cockatrice card database, repo-root-relative")
    ap.add_argument("--atlas", required=True,
                    help="sprite-atlas manifest whose entry keys this indexes, repo-root-relative")
    ap.add_argument("--out", default=None,
                    help="output json; defaults to <atlas stem>-index.json beside the atlas")
    args = ap.parse_args()

    xml_path = (ROOT / args.xml).resolve()
    atlas_path = (ROOT / args.atlas).resolve()
    for p in (xml_path, atlas_path):
        if not p.is_file():
            print(f"error: no such file: {p}", file=sys.stderr)
            return 2

    out_path = ((ROOT / args.out).resolve() if args.out
                else atlas_path.with_name(atlas_path.stem + "-index.json"))
    if "_local" not in out_path.parts:
        print(f"error: refusing to write corpus data outside a _local/ folder "
              f"(Rule 6): {out_path}", file=sys.stderr)
        return 2

    corpus = read_corpus(xml_path)
    manifest = json.loads(atlas_path.read_text(encoding="utf-8"))
    keys = [e["key"] for e in manifest["entries"]]

    entries = []
    missing = 0
    tally = {b: 0 for b in BUCKETS}
    for key in keys:
        rec = corpus.get(key)
        if rec is None:
            missing += 1
            rec = {"colors": "", "cmc": None, "maintype": "", "rarity": "", "num": ""}
            found = False
        else:
            found = True
        b = bucket_for(rec["colors"])
        tally[b] += 1
        entries.append({
            "key": key,
            "bucket": b,
            "colors": rec["colors"],
            "cmc": rec["cmc"],
            "maintype": rec["maintype"],
            "rarity": rec["rarity"],
            "num": rec["num"],
            "matched": found,
        })

    doc = {
        "version": 1,
        "generator": "utils/python/build_card_index.py",
        "_note": ("Corpus data. Local-only (Rule 6). Joins an atlas manifest's keys to the "
                  "colour/type fields in a Cockatrice XML."),
        "xml": str(xml_path.relative_to(ROOT)).replace("\\", "/"),
        "atlas": str(atlas_path.relative_to(ROOT)).replace("\\", "/"),
        "count": len(entries),
        "unmatched": missing,
        "buckets": BUCKETS,
        "tally": tally,
        "entries": entries,
    }
    out_path.write_text(json.dumps(doc, indent=1, ensure_ascii=False), encoding="utf-8")

    print(f"wrote {out_path.relative_to(ROOT)}")
    print(f"  {len(entries)} atlas keys, {missing} with no XML record")
    print("  " + " · ".join(f"{b} {tally[b]}" for b in BUCKETS))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

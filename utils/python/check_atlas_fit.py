#!/usr/bin/env python3
"""Report how a sprite atlas actually fits its sources, when the render looks wrong.

Written 2026-08-19 because Panda reported the rendered cards looked "quite cropped".
Three suspects, and they need telling apart before anything is rebuilt:

  1. the packer cropped (``fit=contain`` should not, but verify rather than trust);
  2. the packer letterboxed and the CONSUMER stretched the padded tile onto an
     aspect-correct quad, so the art is squeezed and the bars are drawn as sprite;
  3. the source images are themselves tight crops.

It was (2), which is why ``build_sprite_atlas.py`` now emits ink-tight UVs in manifest
version 2. Keep this around: the same three suspects recur for every atlas, and the
difference between them is two per cent of geometry that no amount of squinting at a
screenshot will settle.

Prints, for one entry and for the set: source sizes and aspects, the packed tile's real
ink extent measured off the atlas, the contain-fit that SHOULD be there, the squeeze a
consumer would apply, and the source's own edge luminance (a scan with its border intact
reads near black on all four edges).

Anchors to the repo root per CLAUDE.md Rule 1.

Usage::

    py utils/python/check_atlas_fit.py <atlas-dir>/<name>.json <images-dir>
    py utils/python/check_atlas_fit.py <manifest> <images-dir> --quad-aspect 0.7159
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

try:
    from PIL import Image
except ImportError:
    sys.exit("needs Pillow: py -m pip install pillow")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("manifest", type=Path, help="the atlas's <name>.json")
    ap.add_argument("images", type=Path, help="the source image directory it was packed from")
    ap.add_argument("--quad-aspect", type=float, default=None,
                    help="the w/h your consumer draws the sprite on, to report the squeeze")
    args = ap.parse_args()

    man_path = args.manifest if args.manifest.is_absolute() else ROOT / args.manifest
    IMAGES = args.images if args.images.is_absolute() else ROOT / args.images
    ATLAS = man_path.parent
    if not man_path.is_file():
        sys.exit(f"no manifest at {man_path}")
    if not IMAGES.is_dir():
        sys.exit(f"not a directory: {IMAGES}")

    man = json.loads(man_path.read_text(encoding="utf-8"))
    tile_w, tile_h = man["tile"]
    pad = man["pad"]
    cell_w, cell_h = man["cell"]
    print(f"manifest v{man.get('version', 1)}: tile={tile_w}x{tile_h} pad={pad} "
          f"cell={cell_w}x{cell_h} fit={man['fit']} count={man['count']}")
    print(f"tile aspect  = {tile_w / tile_h:.4f}")
    if args.quad_aspect:
        print(f"quad aspect  = {args.quad_aspect:.4f}   (what the consumer draws on)")

    # Source image geometry across the whole set.
    sizes: dict[tuple[int, int], int] = {}
    for p in sorted(IMAGES.glob("*.png")):
        with Image.open(p) as im:
            sizes[im.size] = sizes.get(im.size, 0) + 1
    print("\nsource sizes:")
    for size, n in sorted(sizes.items(), key=lambda kv: -kv[1]):
        print(f"  {size[0]}x{size[1]}  aspect {size[0] / size[1]:.4f}  x{n}")

    # Pull one packed tile back out of mip0 and measure its real ink extent.
    entry = man["entries"][0]
    lvl0 = ATLAS / man["levels"][0]["file"]
    with Image.open(lvl0) as atlas:
        x, y, w, h = entry["rect"]
        tile = atlas.crop((x, y, x + w, y + h)).convert("RGBA")

    print(f"\ntile for {entry['key']!r}: {tile.size}")
    bbox = tile.getbbox()                      # non-zero alpha extent
    print(f"  alpha bbox        = {bbox}")
    if bbox:
        bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        print(f"  ink size          = {bw}x{bh}  aspect {bw / bh:.4f}")
        print(f"  padding L/R, T/B  = {bbox[0]}/{w - bbox[2]}, {bbox[1]}/{h - bbox[3]}")

    # Compare against a contain-fit of the source, which is what SHOULD be there.
    src = IMAGES / entry["file"]
    with Image.open(src) as im:
        sw, sh = im.size
    scale = min(tile_w / sw, tile_h / sh)
    fit_w, fit_h = round(sw * scale), round(sh * scale)
    print(f"\nexpected contain-fit of {sw}x{sh} into {tile_w}x{tile_h}: {fit_w}x{fit_h}")
    print(f"  => letterbox bars of {(tile_w - fit_w) / 2:.1f}px L/R, "
          f"{(tile_h - fit_h) / 2:.1f}px T/B")

    # The question that actually decides "why does it look cropped": which rect does
    # the consumer address? Drawing the WHOLE TILE puts the letterbox on screen as part
    # of the sprite and squeezes the art to fit; drawing the INK RECT does neither.
    if args.quad_aspect:
        tile_aspect = tile_w / tile_h
        print(f"\nconsumer: quad aspect {args.quad_aspect:.4f} vs tile aspect {tile_aspect:.4f}")
        print(f"  squeeze if it draws the WHOLE TILE = "
              f"{(args.quad_aspect / tile_aspect - 1) * 100:+.2f}%")
        if bbox:
            ink_aspect = (bbox[2] - bbox[0]) / (bbox[3] - bbox[1])
            print(f"  squeeze if it draws the INK RECT  = "
                  f"{(args.quad_aspect / ink_aspect - 1) * 100:+.2f}%"
                  f"   <- manifest v2's 'uv'")

    # And the tightest question: does the SOURCE itself already crop the frame?
    # A real card scan has a black/dark border all the way round; sample the edges.
    with Image.open(src) as im:
        rgb = im.convert("RGB")
        edge = []
        for name, px in (("top", [rgb.getpixel((i, 0)) for i in range(0, sw, max(1, sw // 20))]),
                         ("bottom", [rgb.getpixel((i, sh - 1)) for i in range(0, sw, max(1, sw // 20))]),
                         ("left", [rgb.getpixel((0, j)) for j in range(0, sh, max(1, sh // 20))]),
                         ("right", [rgb.getpixel((sw - 1, j)) for j in range(0, sh, max(1, sh // 20))])):
            mean = sum(sum(p) / 3 for p in px) / len(px)
            edge.append(f"{name}={mean:.0f}")
        print(f"\nsource edge luminance (0=black border intact): {'  '.join(edge)}")


if __name__ == "__main__":
    main()

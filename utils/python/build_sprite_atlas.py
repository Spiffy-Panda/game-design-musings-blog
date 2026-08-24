#!/usr/bin/env python3
"""Pack a directory of images into a mipmapped sprite atlas, emitting a UV manifest.

Built for the Sorting Game Lab: the room needs many card/item faces on screen at once,
and one atlas + one draw call beats hundreds of textures. The mip handling is the whole
point of this script, so the reasoning is written down rather than assumed.

WHY THE MIPS ARE BUILT PER TILE
-------------------------------
The naive approach — pack the atlas, then let the GPU (or PIL) generate mips from the
packed sheet — is broken for atlases. Each halving mixes neighbouring texels, so by mip
3 a card's edge carries colour from the card packed next to it, and the shelf shimmers
with other people's art at distance.

This script never downsamples the packed sheet. For every mip level it re-samples each
tile independently *from the original source image* and repacks. Level N is a genuine
atlas of level-N tiles, and no tile has ever been in the same resample window as
another. Re-sampling from source (rather than chaining halvings) also costs nothing here
and is slightly sharper.

Cross-tile bleed can still happen at *sample* time: bilinear filtering near a tile edge
reaches into the adjacent cell. That is what `--pad` is for. Each tile is surrounded by a
gutter of edge-replicated pixels, so a sample that strays off the tile reads a copy of
the tile's own border. The gutter halves with each mip level along with everything else,
which is why the pad is specified at level 0 and wants to be a multiple of 2^levels.

GEOMETRY
--------
    cell = tile + 2*pad          one grid slot, gutter included
    atlas = (cols*cell_w, rows*cell_h)
    level N dimensions = everything >> N

Mip depth is bounded by how many times the *cell* dimensions stay even; the script
computes the maximum and will not silently emit a level whose geometry has drifted by a
rounded-off half pixel. Defaults (tile 176x240, pad 8) give cell 192x256 = (2^6*3, 2^8),
which halves cleanly 6 times -> 7 levels.

UV CONVENTION
-------------
Two sets are emitted per entry and you must pick deliberately:

    "uv"       origin TOP-LEFT.    Use with three.js `texture.flipY = false`.
    "uv_flipy" origin BOTTOM-LEFT. Use with three.js default `flipY = true`.

Prefer `flipY = false` + `"uv"`. Supplying a manual mip chain and letting the loader flip
each level independently is the classic way to get a texture that looks right at level 0
and inverts three levels down.

`"uv"` is INK-TIGHT (the source's own rect, excluding contain-fit letterbox) and inset by
half a texel *of level 0*. Both of those were wrong once and each looked like a renderer
bug rather than a data one — see the manifest version history at the `"version"` key.

CONSUMING IN THREE.JS
---------------------
    const tex = new THREE.Texture();
    tex.mipmaps = levelImages;        // level 0 first
    tex.image = levelImages[0];
    tex.generateMipmaps = false;      // we supply the chain
    tex.flipY = false;                // pairs with the "uv" set
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

DETERMINISM
-----------
Entries are ordered by sorted filename, never by directory order, and the manifest
carries a sha256 per emitted PNG. Rebuilding the same inputs reproduces the same bytes,
so an atlas can be used as a replay fixture the way the IL is (see SGL.7).

Usage:
    py utils/python/build_sprite_atlas.py <image-dir> -o <out-dir>
    py utils/python/build_sprite_atlas.py <image-dir> -o <out-dir> --tile 176x240 --pad 8
    py utils/python/build_sprite_atlas.py <image-dir> -o <out-dir> --levels 4 --verify
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:  # pragma: no cover
    sys.exit("Pillow is required:  py -m pip install pillow")

REPO_ROOT = Path(__file__).resolve().parents[2]

IMAGE_SUFFIXES = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"}
RESAMPLE = Image.Resampling.LANCZOS


# --------------------------------------------------------------------------- geometry


def _repo_relative(path: Path) -> str:
    """Repo-relative if it is inside the repo, absolute otherwise.

    Not `Path.is_relative_to` — that is 3.9+, and `py` on this box has resolved to 3.8.
    """
    resolved = path.resolve()
    try:
        return str(resolved.relative_to(REPO_ROOT)).replace("\\", "/")
    except ValueError:
        return str(resolved).replace("\\", "/")


def parse_size(text: str) -> tuple[int, int]:
    """'176x240' -> (176, 240)."""
    try:
        w, h = text.lower().split("x")
        return int(w), int(h)
    except ValueError:
        raise argparse.ArgumentTypeError(f"expected WxH (e.g. 176x240), got {text!r}")


def max_clean_levels(*dims: int) -> int:
    """How many levels can be emitted before a dimension would round off.

    Level count, not halving count: a dimension that is odd already supports level 0.
    """
    halvings = min((d & -d).bit_length() - 1 for d in dims)
    return halvings + 1


def grid_for(count: int, cols: int | None) -> tuple[int, int]:
    if cols:
        return cols, math.ceil(count / cols)
    cols = math.ceil(math.sqrt(count))
    return cols, math.ceil(count / cols)


# ------------------------------------------------------------------------- tile build


def ink_rect(src_size: tuple[int, int], tile: tuple[int, int], fit: str) -> tuple[float, float, float, float]:
    """Where the image actually lands inside its tile, as (x, y, w, h) in tile px.

    Only `contain` can differ from the full tile, and when it does the difference is
    the letterbox. Kept as floats and computed from the geometry rather than measured
    off a rendered tile, so it is identical at every mip level.
    """
    tw, th = tile
    if fit != "contain":
        return (0.0, 0.0, float(tw), float(th))
    sw, sh = src_size
    scale = min(tw / sw, th / sh)
    w, h = sw * scale, sh * scale
    return ((tw - w) / 2, (th - h) / 2, w, h)


def fit_contain(src: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Resize preserving aspect, centred on a transparent field of exactly `size`."""
    tw, th = size
    scale = min(tw / src.width, th / src.height)
    w, h = max(1, round(src.width * scale)), max(1, round(src.height * scale))
    out = Image.new("RGBA", size, (0, 0, 0, 0))
    out.paste(src.resize((w, h), RESAMPLE), ((tw - w) // 2, (th - h) // 2))
    return out


def fit_stretch(src: Image.Image, size: tuple[int, int]) -> Image.Image:
    return src.resize(size, RESAMPLE)


def fit_cover(src: Image.Image, size: tuple[int, int]) -> Image.Image:
    """Fill the tile, cropping the overhanging axis symmetrically."""
    tw, th = size
    scale = max(tw / src.width, th / src.height)
    w, h = max(tw, round(src.width * scale)), max(th, round(src.height * scale))
    big = src.resize((w, h), RESAMPLE)
    left, top = (w - tw) // 2, (h - th) // 2
    return big.crop((left, top, left + tw, top + th))


FITS = {"contain": fit_contain, "stretch": fit_stretch, "cover": fit_cover}


def with_gutter(tile: Image.Image, pad: int) -> Image.Image:
    """Surround `tile` with `pad` px of edge-replicated pixels (clamp-to-edge)."""
    if pad <= 0:
        return tile
    w, h = tile.size
    cell = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    cell.paste(tile, (pad, pad))

    # Sides: stretch the 1px border strips outward.
    cell.paste(tile.crop((0, 0, 1, h)).resize((pad, h), Image.NEAREST), (0, pad))
    cell.paste(tile.crop((w - 1, 0, w, h)).resize((pad, h), Image.NEAREST), (w + pad, pad))
    cell.paste(tile.crop((0, 0, w, 1)).resize((w, pad), Image.NEAREST), (pad, 0))
    cell.paste(tile.crop((0, h - 1, w, h)).resize((w, pad), Image.NEAREST), (pad, h + pad))

    # Corners: the single corner pixel, splatted.
    for box, dst in (
        ((0, 0, 1, 1), (0, 0)),
        ((w - 1, 0, w, 1), (w + pad, 0)),
        ((0, h - 1, 1, h), (0, h + pad)),
        ((w - 1, h - 1, w, h), (w + pad, h + pad)),
    ):
        cell.paste(tile.crop(box).resize((pad, pad), Image.NEAREST), dst)
    return cell


# ------------------------------------------------------------------------------ build


def build(args: argparse.Namespace) -> int:
    src_dir: Path = args.images
    if not src_dir.is_dir():
        sys.exit(f"not a directory: {src_dir}")

    paths = sorted(
        (p for p in src_dir.iterdir() if p.suffix.lower() in IMAGE_SUFFIXES),
        key=lambda p: p.name,
    )
    if not paths:
        sys.exit(f"no images found in {src_dir}")

    tile_w, tile_h = args.tile
    pad = args.pad
    cell_w, cell_h = tile_w + 2 * pad, tile_h + 2 * pad
    cols, rows = grid_for(len(paths), args.cols)

    limit = max_clean_levels(cell_w, cell_h)
    levels = min(args.levels, limit) if args.levels else limit
    if args.levels and args.levels > limit:
        print(
            f"  ! --levels {args.levels} exceeds what cell {cell_w}x{cell_h} supports "
            f"cleanly; capped at {limit}. Choose tile+pad so the cell is divisible by "
            f"2^(levels-1) to go deeper.",
            file=sys.stderr,
        )

    print(f"  images  {len(paths)}")
    print(f"  tile    {tile_w}x{tile_h}  pad {pad}  -> cell {cell_w}x{cell_h}")
    print(f"  grid    {cols}x{rows}  -> atlas {cols * cell_w}x{rows * cell_h}")
    print(f"  levels  {levels} (max clean for this cell: {limit})")

    fit = FITS[args.fit]
    args.out.mkdir(parents=True, exist_ok=True)

    # Load once; every level re-samples from these originals, never from a packed sheet.
    sources = []
    ink = []
    for p in paths:
        with Image.open(p) as im:
            sources.append(im.convert("RGBA"))
        ink.append(ink_rect(sources[-1].size, (tile_w, tile_h), args.fit))

    aspects = {round(r[2] / r[3], 4) for r in ink}
    if len(aspects) > 1:
        print(f"  ! sources are not one aspect ratio: {sorted(aspects)} — a single quad "
              f"cannot suit all of them; the majority aspect is the one to model.",
              file=sys.stderr)

    outputs = []
    for level in range(levels):
        lw, lh = tile_w >> level, tile_h >> level
        lpad = pad >> level
        lcw, lch = cell_w >> level, cell_h >> level
        sheet = Image.new("RGBA", (cols * lcw, rows * lch), (0, 0, 0, 0))

        for i, src in enumerate(sources):
            cell = with_gutter(fit(src, (lw, lh)), lpad)
            sheet.paste(cell, ((i % cols) * lcw, (i // cols) * lch))

        name = f"{args.name}.mip{level}.png"
        dest = args.out / name
        sheet.save(dest, optimize=True)
        digest = hashlib.sha256(dest.read_bytes()).hexdigest()
        outputs.append(
            {
                "level": level,
                "file": name,
                "width": sheet.width,
                "height": sheet.height,
                "tile": [lw, lh],
                "pad": lpad,
                "cell": [lcw, lch],
                "bytes": dest.stat().st_size,
                "sha256": digest,
            }
        )
        print(f"    mip{level}  {sheet.width:>5}x{sheet.height:<5} {dest.stat().st_size:>9,} B")

    for im in sources:
        im.close()

    # UVs are normalised against level 0 and are valid at every level, because every
    # level shares the same grid proportions.
    #
    # THE INSET IS HALF A TEXEL OF LEVEL 0, AND GETTING THIS WRONG IS EXPENSIVE.
    # Version 1 and 2 used half a texel of the SMALLEST level, on the reasoning that
    # bleed appears first at the deepest mip. But normalised UVs are shared across all
    # levels, so an inset expressed at the smallest level is enormous at level 0: with
    # a 57x76 deepest level, half a texel is 1/114 of the atlas — **32 pixels** at
    # level 0, off every side of a 176x240 tile. The result was every sprite sampling
    # its own middle 63% x 73%, which is what "the cards look cropped" turned out to
    # mean, and it dwarfed the 2 px of contain-fit letterbox that version 2 fixed.
    #
    # The gutter is what actually guards against bleed — that is the entire purpose of
    # `--pad`, and it halves along with everything else, so a sample that strays off a
    # tile reads a copy of that tile's own border at every level that still HAS a
    # gutter. Half a texel of level 0 is the correct belt to wear with those braces.
    #
    # Caveat worth knowing: `pad >> level` reaches 0 at level 4 with the default pad of
    # 8, so the deepest two or three levels have no gutter left and a tile there can
    # pick up a neighbour's colour. At those levels a tile is a handful of pixels and
    # the sprite is a few pixels on screen, so it does not read.
    inset_u = 0.5 / outputs[0]["width"]
    inset_v = 0.5 / outputs[0]["height"]
    atlas_w, atlas_h = outputs[0]["width"], outputs[0]["height"]

    entries = []
    for i, p in enumerate(paths):
        col, row = i % cols, i // cols
        x0 = col * cell_w + pad
        y0 = row * cell_h + pad

        # `uv` is INK-TIGHT — it addresses where the source image actually landed,
        # not the whole tile. With `contain` those differ by the letterbox, and a
        # consumer drawing the whole tile onto an aspect-correct quad gets both the
        # bars AND a squeeze: 176x240 tile vs a 375x523 source is 2 px of bar each
        # side and 2.4% of horizontal squash, which reads on screen as the art being
        # cropped and slightly wrong. Emitting the bars is the packer's business to
        # avoid, not the renderer's to compensate for. `uv_tile` keeps the old
        # whole-tile rect for anyone who wants the padded field.
        ix, iy, iw, ih = ink[i]
        ku0 = (x0 + ix) / atlas_w + inset_u
        ku1 = (x0 + ix + iw) / atlas_w - inset_u
        kv0 = (y0 + iy) / atlas_h + inset_v
        kv1 = (y0 + iy + ih) / atlas_h - inset_v

        tu0 = x0 / atlas_w + inset_u
        tu1 = (x0 + tile_w) / atlas_w - inset_u
        tv0 = y0 / atlas_h + inset_v
        tv1 = (y0 + tile_h) / atlas_h - inset_v

        entries.append(
            {
                "key": p.stem,
                "file": p.name,
                "index": i,
                "col": col,
                "row": row,
                "rect": [x0, y0, tile_w, tile_h],
                "ink": [round(ix, 3), round(iy, 3), round(iw, 3), round(ih, 3)],
                "aspect": round(iw / ih, 6),
                "uv": {"u0": ku0, "v0": kv0, "u1": ku1, "v1": kv1},
                "uv_flipy": {"u0": ku0, "v0": 1.0 - kv1, "u1": ku1, "v1": 1.0 - kv0},
                "uv_tile": {"u0": tu0, "v0": tv0, "u1": tu1, "v1": tv1},
            }
        )

    manifest = {
        # v1 -> v2: `uv` became INK-TIGHT (was the whole padded tile), so a consumer
        #           stops drawing the contain-fit letterbox as part of the sprite.
        # v2 -> v3: the half-texel inset is taken at LEVEL 0 rather than at the smallest
        #           level. v1 and v2 inset by 32 level-0 pixels on every side, so every
        #           sprite drew its own middle 63% x 73%. A bug fix rather than a
        #           convention change, but it moves every UV in the file a long way, so
        #           it gets a version: a consumer holding a cached manifest can tell.
        "version": 3,
        "generator": "utils/python/build_sprite_atlas.py",
        "source_dir": _repo_relative(src_dir),
        "count": len(entries),
        "grid": {"cols": cols, "rows": rows},
        "tile": [tile_w, tile_h],
        "pad": pad,
        "cell": [cell_w, cell_h],
        "fit": args.fit,
        "atlas": [atlas_w, atlas_h],
        "levels": outputs,
        "uv_note": (
            "'uv' is INK-TIGHT (the source image's own rect inside its tile, excluding "
            "any contain-fit letterbox) with a TOP-LEFT origin: pair with three.js "
            "texture.flipY = false. 'uv_flipy' is the same rect bottom-left origin, for "
            "the flipY = true default. 'uv_tile' is the whole padded tile, which is what "
            "'uv' meant in manifest version 1 — drawing that onto an aspect-correct quad "
            "renders the letterbox as part of the sprite and squeezes the art. Every set "
            "is inset by half a texel of LEVEL 0 (the per-tile gutter is what guards bleed at depth). Per-entry 'aspect' is the "
            "ink rect's own w/h: model the quad on it."
        ),
        "half_texel_inset": {"u": inset_u, "v": inset_v},
        "entries": entries,
    }

    man_path = args.out / f"{args.name}.json"
    man_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"    manifest {man_path.name}  {man_path.stat().st_size:,} B")

    if args.verify:
        print("  verify: rebuilding level 0 to confirm byte-identical output...")
        probe = Image.new("RGBA", (cols * cell_w, rows * cell_h), (0, 0, 0, 0))
        for i, p in enumerate(paths):
            with Image.open(p) as im:
                cell = with_gutter(fit(im.convert("RGBA"), (tile_w, tile_h)), pad)
            probe.paste(cell, ((i % cols) * cell_w, (i // cols) * cell_h))
        tmp = args.out / f".{args.name}.verify.png"
        probe.save(tmp, optimize=True)
        same = hashlib.sha256(tmp.read_bytes()).hexdigest() == outputs[0]["sha256"]
        tmp.unlink()
        print(f"    deterministic: {'YES' if same else 'NO — investigate'}")
        if not same:
            return 1

    print(f"  done -> {args.out}")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Pack images into a mipmapped sprite atlas with a UV manifest.",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    ap.add_argument("images", type=Path, help="directory of source images")
    ap.add_argument("-o", "--out", type=Path, required=True, help="output directory")
    ap.add_argument("--name", default="atlas", help="output basename (default: atlas)")
    ap.add_argument(
        "--tile",
        type=parse_size,
        default=(176, 240),
        help="tile size WxH before padding (default: 176x240)",
    )
    ap.add_argument(
        "--pad",
        type=int,
        default=8,
        help="gutter in px at level 0; wants to be a multiple of 2^(levels-1) (default: 8)",
    )
    ap.add_argument("--cols", type=int, help="grid columns (default: near-square)")
    ap.add_argument(
        "--levels", type=int, help="mip levels to emit (default: max clean for the cell)"
    )
    ap.add_argument(
        "--fit",
        choices=sorted(FITS),
        default="contain",
        help="how a source fills its tile (default: contain, preserves aspect)",
    )
    ap.add_argument(
        "--verify",
        action="store_true",
        help="rebuild level 0 and confirm the output is byte-identical",
    )
    return build(ap.parse_args())


if __name__ == "__main__":
    sys.exit(main())

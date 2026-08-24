// render/atlas.js — loads the sprite atlas built by utils/python/build_sprite_atlas.py
// and hands back one texture plus a key -> UV-rect lookup.
//
// WHY AN ATLAS AT ALL. 361 cards is 361 different faces on screen at once. As
// separate textures that is 361 texture binds and 361 draw calls; as one atlas it
// is one bind and (with per-instance UVs) one draw call. The whole 361-card stress
// run is only meaningful because of this file.
//
// THE MIP CHAIN, AND THE TRAP IT AVOIDS. The atlas ships a hand-built chain: each
// level is a genuine atlas of level-N tiles, every tile re-sampled from its own
// source image, so no tile has ever shared a resample window with its neighbour.
// Letting the GPU generate mips from the packed sheet instead is the classic atlas
// bug — by level 3 a card's edge is carrying colour from whatever was packed next
// to it. So: generateMipmaps = false, and the authored chain is uploaded verbatim.
//
// THE OTHER TRAP, WHICH THIS ONE SIDESTEPS BY LUCK. A manually supplied chain that
// does not reach 1x1 would normally leave the texture mipmap-INCOMPLETE and sample
// as black — three.js sets no TEXTURE_MAX_LEVEL anywhere (checked: zero hits in the
// vendored r180). It works only because r180 allocates with texStorage2D, and an
// immutable texture is complete over exactly the levels it was allocated with.
// Which means: if this ever renders black after a three.js bump, look here first
// and check whether texStorage2D is still in the upload path before looking
// anywhere else.
//
// flipY MUST STAY false. The manifest emits two UV sets; the "uv" set has a
// top-left origin and pairs with flipY = false. The other pairing looks right at
// level 0 and inverts a few levels down, because each level would be flipped
// independently.

import * as THREE from "./vendor/three.module.min.js";

/**
 * @param manifestUrl url of <name>.json emitted by build_sprite_atlas.py
 * @param baseLevel   which mip to use as level 0. 0 is the full 176x240 tile
 *                    (~30 MB of PNG, ~71 MB on the GPU); 1 halves both.
 */
export async function loadAtlas(manifestUrl, baseLevel = 0) {
  const res = await fetch(manifestUrl, { cache: "no-store" });
  if (!res.ok) throw new Error(`atlas manifest ${res.status} at ${manifestUrl}`);
  const man = await res.json();

  const dir = manifestUrl.slice(0, manifestUrl.lastIndexOf("/") + 1);
  const levels = man.levels.slice(Math.max(0, Math.min(baseLevel, man.levels.length - 1)));

  // Assert the chain halves exactly. texStorage2D derives every level's size from
  // level 0, so a chain that has rounded off a half pixel somewhere uploads garbage
  // into the wrong rectangle rather than failing loudly.
  for (let i = 1; i < levels.length; i += 1) {
    const want = { w: levels[i - 1].width >> 1, h: levels[i - 1].height >> 1 };
    if (levels[i].width !== want.w || levels[i].height !== want.h) {
      throw new Error(
        `atlas mip ${i} is ${levels[i].width}x${levels[i].height}, expected ${want.w}x${want.h} — ` +
        `the chain does not halve exactly and cannot be uploaded as one texture`);
    }
  }

  const images = await Promise.all(levels.map(async (lv) => {
    const r = await fetch(dir + lv.file, { cache: "no-store" });
    if (!r.ok) throw new Error(`atlas level ${lv.level} ${r.status} at ${dir + lv.file}`);
    return createImageBitmap(await r.blob());
  }));

  const tex = new THREE.Texture();
  tex.image = images[0];
  tex.mipmaps = images;
  tex.generateMipmaps = false;
  tex.flipY = false;                       // pairs with the manifest's "uv" set
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;                      // cards are viewed at a slant; this earns its cost
  tex.needsUpdate = true;

  if (man.version < 3) {
    console.warn(
      `atlas manifest is version ${man.version}, and its UVs are wrong in a way that reads ` +
      `as the art being cropped: v1 drew the contain-fit letterbox as part of the sprite, ` +
      `and v1/v2 inset by half a texel of the SMALLEST mip level — 32 level-0 pixels off ` +
      `every side, so each sprite showed its own middle 63% x 73%. Rebuild with ` +
      `utils/python/build_sprite_atlas.py.`);
  }

  const uv = new Map();
  const ink = new Map();
  const file = new Map();
  for (const e of man.entries) {
    uv.set(e.key, e.uv);
    ink.set(e.key, e.ink || null);
    file.set(e.key, e.file);
  }

  // The majority ink aspect. Model the card quad on this rather than on nominal card
  // stock: the two differ here by 0.15%, but drawing a 0.7170 image on a 0.7159 quad
  // is a squeeze, and squeezes are exactly what "the cards look cropped" turns out to
  // mean once the letterbox is gone.
  const tally = new Map();
  for (const e of man.entries) {
    const a = e.aspect ? Math.round(e.aspect * 1e4) / 1e4 : null;
    if (a) tally.set(a, (tally.get(a) || 0) + 1);
  }
  let aspect = null, bestN = 0;
  for (const [a, n] of tally) if (n > bestN) { bestN = n; aspect = a; }

  const bytes = levels.reduce((n, lv) => n + lv.bytes, 0);
  const gpuBytes = levels.reduce((n, lv) => n + lv.width * lv.height * 4, 0);

  return {
    texture: tex,
    images,                      // level 0 first; the card-preview overlay draws from these
    keys: man.entries.map((e) => e.key),
    /** { u0, v0, u1, v1 }, INK-TIGHT, top-left origin, half-texel inset at LEVEL 0. */
    uvOf: (key) => uv.get(key),
    /** [x, y, w, h] of the source image inside its tile, in level-0 tile pixels. */
    inkOf: (key) => ink.get(key),
    /** The source image's filename, for anything that wants it at full resolution. */
    fileOf: (key) => file.get(key),
    tile: levels[0].tile,
    /** The majority source aspect (w/h). Build the card quad on this. */
    aspect: aspect || levels[0].tile[0] / levels[0].tile[1],
    manifest: man,
    info: {
      count: man.count,
      baseLevel: levels[0].level,
      levels: levels.length,
      width: levels[0].width,
      height: levels[0].height,
      downloadMB: +(bytes / 1048576).toFixed(1),
      gpuMB: +(gpuBytes / 1048576).toFixed(1),
      sourceDir: man.source_dir,
    },
  };
}

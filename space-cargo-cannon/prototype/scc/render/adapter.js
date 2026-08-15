/* render/adapter.js — the three.js seam.
 *
 * LAYER: render. THIS IS THE ONLY FILE IN THE BUILD ALLOWED TO IMPORT THREE.
 * ARCHITECTURE.md L.4:  grep -rln "vendor/three" render/  must list only this file.
 * PORTING.md puts the whole engine-swap cost here: "rewrite, small".
 *
 * The surface below is DELIBERATE, not a re-export. Everything render/ needs is
 * a named function; three.js types leak out only as the opaque node handles the
 * callers store (meshes, groups, materials) and never as construction calls.
 *
 * THREE PIECES OF THE OLD BUILD ARE FIXED HERE RATHER THAN CARRIED FORWARD:
 *
 *   1. MATERIAL CACHING. The bench's `surf(key)` allocated a fresh
 *      MeshLambertMaterial on EVERY call. The room alone calls it ~400 times, and
 *      because it was unusable as a shared material every mechanism went and
 *      built its own private material map (mech-breech M.*, mech-carousel M.*,
 *      mech-welder M.*) — four independent caches that then drifted. One cache,
 *      here, keyed on the palette key.
 *   2. EULER ORDER. PORTING.md P.2: three.js defaults XYZ, Godot YXZ, Unity ZXY.
 *      `applyPose()` is the single place a C.3 transform record becomes a
 *      rotation, and it states the order explicitly instead of inheriting it.
 *   3. THE UNCACHED ESCAPE FROM THE CACHE. A facet that has to recolour on
 *      damage cannot share a material with seven other facets. `surfUnique()`
 *      exists for exactly that and says so, so the next person does not discover
 *      it by tinting the whole hull at once.
 */

import * as THREE from './vendor/three.module.min.js';
import { ROOM, CAMERA } from '../core/units.js';

/* ── THE RAW ESCAPE HATCH ─────────────────────────────────────────────────────
 * Exported on purpose. An undocumented back door is worse than a documented one:
 * without this, a caller that needs one missing constructor copies the vendor
 * import instead and silently breaks L.4, which is grep-checkable and would then
 * fail. So it is here, and named honestly.
 *
 * REACHING FOR `THREE` IS A SIGNAL THE ADAPTER IS MISSING SOMETHING. The correct
 * fix is to add a named function below and use that. Every use of this export
 * outside adapter.js is a line item for the port, because it is a three.js call
 * that L.4 was supposed to have collected in one file.
 * ────────────────────────────────────────────────────────────────────────────*/
export { THREE };

/* ══════════════════════════════════════════════════════════════════════════════
   COLOUR + MATERIALS
   ══════════════════════════════════════════════════════════════════════════════*/

/* A "key" is a key of ROOM in core/units.js ('hull', 'lamp', 'phos', …). A raw
 * CSS colour string is accepted too — the mechanism renderers carry a few tones
 * that are theirs, not the room's — and caches under its own text. */
const hexFor = (key) => (Object.prototype.hasOwnProperty.call(ROOM, key) ? ROOM[key] : key);

export function colour(key) { return new THREE.Color(hexFor(key)); }

const matCache = new Map();
const cached = (id, make) => {
  let m = matCache.get(id);
  if (!m) { m = make(); matCache.set(id, m); }
  return m;
};

/** The room's default solid: Lambert, double-sided.
 *  DoubleSide is load-bearing, not laziness — the hull facets are single quads
 *  with no thickness and the camera sits INSIDE them, so a back-face cull leaves
 *  you looking at the void. */
export function surf(key = 'hull') {
  return cached('surf|' + key, () => new THREE.MeshLambertMaterial({
    color: colour(key), side: THREE.DoubleSide,
  }));
}

/** Same material, NOT cached — for the handful of meshes that mutate their own
 *  colour. The eight hull facets are the only current users: damage recolours
 *  one facet, and a shared material would recolour all of them. */
export function surfUnique(key = 'hull') {
  return new THREE.MeshLambertMaterial({ color: colour(key), side: THREE.DoubleSide });
}

/** Unlit. The room commits to EXACTLY TWO light sources (core/units.js LIGHTS),
 *  so anything that must appear self-luminous — panel faces, the PD repeater
 *  collars — is an unlit material rather than a third lamp. That is the whole
 *  trick and it is why the two-light rule survives contact with the instruments. */
export function unlit(key = 'ink', { opacity = 1, transparent = false } = {}) {
  const id = `unlit|${key}|${opacity}|${transparent}`;
  return cached(id, () => new THREE.MeshBasicMaterial({
    color: colour(key), transparent: transparent || opacity < 1, opacity,
  }));
}

/** Same, uncached — for collars and pips whose opacity is animated. */
export function unlitUnique(key = 'ink', { opacity = 1, transparent = false } = {}) {
  return new THREE.MeshBasicMaterial({
    color: colour(key), transparent: transparent || opacity < 1, opacity,
  });
}

/** Hairlines. Two light sources means most of this room is lit by raking light
 *  from one overhead lamp or read in near-silhouette, so detail has to be relief
 *  and outline: in the dim aft half the edges are often the only thing separating
 *  one object from another. */
export function lineMat(key = 'line2', opacity = 1) {
  const id = `line|${key}|${opacity}`;
  return cached(id, () => new THREE.LineBasicMaterial({
    color: colour(key), transparent: opacity < 1, opacity,
  }));
}

/** A canvas-texture material — the panel pipeline's mount point. Never cached:
 *  every panel owns its own texture. */
export function texMat(texture) {
  return new THREE.MeshBasicMaterial({ map: texture });   // unlit — the instrument backlight
}

/** Swap a built mesh's material. The primitives below all reach for surf(), and
 *  a handful of solids want an unlit or per-instance material instead (the PD
 *  repeater collars). Named rather than assigned inline so `grep setMaterial`
 *  finds every solid whose material is not what its constructor implies. */
export function setMaterial(mesh, material) { mesh.material = material; return mesh; }

/* ══════════════════════════════════════════════════════════════════════════════
   SCENE / CAMERA / RENDERER
   ══════════════════════════════════════════════════════════════════════════════*/

export function createScene(backgroundKey = 'void') {
  const s = new THREE.Scene();
  s.background = colour(backgroundKey);
  return s;
}

export function createRenderer({ antialias = true, pixelRatioCap = 2 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias });
  /* capped at 2: a 3x display renders 9x the pixels for a room whose detail is
     hairlines, and the panels are already the bandwidth regime (PORTING.md P.5). */
  r.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, pixelRatioCap));
  return r;
}

/** The camera, from core/units.js CAMERA. Aspect is set by the first resize. */
export function createCamera(aspect = 16 / 10) {
  return new THREE.PerspectiveCamera(CAMERA.fov, aspect, CAMERA.near, CAMERA.far);
}

/** Point the camera by yaw/pitch instead of a target.
 *  Kept here because the -cos/+sin decomposition below encodes three.js's
 *  forward = -Z (PORTING.md P.7). Unity flips that sign and Godot does not; this
 *  is the one place that would change. */
export function aimCamera(cam, { yaw = 0, pitch = 0, fov = CAMERA.fov } = {}) {
  cam.fov = fov;
  cam.updateProjectionMatrix();
  const cp = Math.cos(pitch);
  cam.lookAt(cam.position.x + Math.sin(yaw) * cp,
             cam.position.y + Math.sin(pitch),
             cam.position.z - Math.cos(yaw) * cp);
}

export function setCameraPos(cam, x, y, z) { cam.position.set(x, y, z); }

export function resizeRenderer(renderer, cam, width, height) {
  renderer.setSize(width, height, false);
  cam.aspect = width / Math.max(1, height);
  cam.updateProjectionMatrix();
}

export function render(renderer, scene, cam) { renderer.render(scene, cam); }

export function maxAnisotropy(renderer) { return renderer.capabilities.getMaxAnisotropy(); }

/* ── lights. There are only ever three of these in the build; see LIGHTS. ──── */
export function pointLight({ colour: key, intensity, distance, decay, pos }) {
  const l = new THREE.PointLight(colour(key), intensity, distance, decay);
  l.position.set(pos.x, pos.y, pos.z);
  return l;
}
export function ambientLight({ colour: key, intensity }) {
  return new THREE.AmbientLight(colour(key), intensity);
}

/* ══════════════════════════════════════════════════════════════════════════════
   NODES + THE POSE CONTRACT
   ══════════════════════════════════════════════════════════════════════════════*/

export function group(parent = null) {
  const g = new THREE.Group();
  if (parent) parent.add(g);
  return g;
}

export function add(parent, child) { parent.add(child); return child; }

/** Apply a C.3 Transform record — { pos, rot, scale, visible }, all optional —
 *  to a node.
 *
 *  PORTING.md P.2 IS THE REASON THIS FUNCTION EXISTS. `rot` is Euler XYZ
 *  radians, and the order is written out below rather than left to the library
 *  default, because three.js's default (XYZ) is not Godot's (YXZ) and a triple
 *  copied between them is wrong wherever more than one component is non-zero —
 *  wrong in a way that looks like a modelling mistake, not a convention
 *  mismatch. An omitted field means "unchanged from the built pose". */
export function applyPose(node, t) {
  if (!t) return node;
  if (t.pos) node.position.set(t.pos[0], t.pos[1], t.pos[2]);
  if (t.rot) node.rotation.set(t.rot[0], t.rot[1], t.rot[2], 'XYZ');
  if (t.scale) node.scale.set(t.scale[0], t.scale[1], t.scale[2]);
  if (t.visible !== undefined) node.visible = t.visible;
  return node;
}

/* ══════════════════════════════════════════════════════════════════════════════
   MESH PRIMITIVES
   Ported from tincan-pd.html 462-508 and the servicing modules' build helpers.
   Argument order is the source's, so a call site can still be diffed against the
   frozen prototype. The one change: `parent` has no default. In the source it
   defaulted to a module-global `fixtures` group; there are no module globals
   here, and an implicit parent in a file that builds four separate subtrees is a
   bug waiting to be written.
   ══════════════════════════════════════════════════════════════════════════════*/

/** userData.tone records the palette key a solid was built with, so a later pass
 *  can recolour or audit by tone without a parallel table. Carried from source. */
const tag = (m, key, parent) => { m.userData.tone = key; parent.add(m); return m; };

export function box(w, h, d, x, y, z, key = 'hull', parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), surf(key));
  m.position.set(x, y, z);
  return tag(m, key, parent);
}

/** cylinder along 'x' | 'y' | 'z' */
export function cyl(r, len, x, y, z, axis = 'y', key = 'hull', parent, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), surf(key));
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return tag(m, key, parent);
}

/** a tapered cylinder — kettle bodies, funnels, lamp shades, feet */
export function cone(r0, r1, len, x, y, z, axis = 'y', key = 'hull', parent, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, seg), surf(key));
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  m.position.set(x, y, z);
  return tag(m, key, parent);
}

/** a torus — mug handles, hooks, gaskets, hose loops, tie-down rings */
export function ring(R, r, x, y, z, key = 'hull', parent, seg = 10, rad = 16) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(R, r, seg, rad), surf(key));
  m.position.set(x, y, z);
  return tag(m, key, parent);
}

/** a thin bar spanning two points — rails, struts, straps, pipe runs, harnesses.
 *  The quaternion swing from +Y is what lets a caller give two endpoints and not
 *  think about rotation order at all; it is the cheapest possible answer to P.2. */
export function strut(a, b, r, key = 'hull2', parent, seg = 8) {
  const A = new THREE.Vector3(a[0], a[1], a[2]);
  const B = new THREE.Vector3(b[0], b[1], b[2]);
  const d = new THREE.Vector3().subVectors(B, A);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), seg), surf(key));
  m.position.copy(A).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  return tag(m, key, parent);
}

/** Hairline edges, added as a CHILD of the mesh so they inherit its transform.
 *  threshold 24° keeps the facet lines off cylinders and tori while still
 *  outlining every box. */
export function edged(mesh, threshold = 24) {
  mesh.add(new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, threshold), lineMat('line2', 0.5)));
  return mesh;
}

/** Two triangles from four corners, each corner a [x,y,z] array. The hull facets
 *  are these: flat quads with no thickness, which is why surf() is DoubleSide. */
export function quadMesh(p0, p1, p2, p3, material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(
    [...p0, ...p1, ...p2, ...p0, ...p2, ...p3], 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

/** A closed 2-D outline filled at a constant z — a bulkhead. Fanned from the
 *  centroid rather than triangulated, which is correct for any convex outline and
 *  the octagon is convex. */
export function polyMesh(pts2, z, material) {
  const cx = pts2.reduce((s, p) => s + p[0], 0) / pts2.length;
  const cy = pts2.reduce((s, p) => s + p[1], 0) / pts2.length;
  const v = [];
  for (let i = 0; i < pts2.length; i++) {
    const a = pts2[i], b = pts2[(i + 1) % pts2.length];
    v.push(cx, cy, z, a[0], a[1], z, b[0], b[1], z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

/** Line segments from a flat list of [x,y,z] point pairs — seams, grids. */
export function segments(pts3, material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts3.flat(), 3));
  return new THREE.LineSegments(g, material);
}

/** A plane, for panel faces. */
export function plane(w, h, material) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
}

/** A canvas as a texture. sRGB + max anisotropy, both carried from the source:
 *  the panels are read obliquely from a seated eye and without anisotropy the
 *  wall panels turn to mud at the edges. */
export function canvasTexture(canvas, renderer) {
  const t = new THREE.CanvasTexture(canvas);
  t.anisotropy = maxAnisotropy(renderer);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export function markTextureDirty(t) { t.needsUpdate = true; }

/* ── the three geometry APIs with no engine-neutral counterpart ───────────────
 * PORTING.md P.3 names these as the sharp edges of a port. They are wrapped here
 * so the profiles and waypoints stay pure data in core/mech/ and only the sweep
 * is engine work.
 * ────────────────────────────────────────────────────────────────────────────*/

/** Sweep a profile of [r, y] pairs about +Y. The breech's primary primitive.
 *  `close` re-appends the first point so the section is a closed loop — the
 *  bench's lathe() did this unconditionally and every profile in core/mech
 *  assumes it. */
export function lathe(profile, key = 'hull', parent, { segments: segs = 22, close = true } = {}) {
  const v = profile.map((p) => new THREE.Vector2(p[0], p[1]));
  if (close) v.push(v[0].clone());
  const m = new THREE.Mesh(new THREE.LatheGeometry(v, segs), surf(key));
  return tag(m, key, parent);
}

/** An empty outline, and a hole to punch in one. Callers draw into these with
 *  `moveTo` / `lineTo` / `absarc` / `closePath`; that is three.js's Path API and
 *  the carousel and welder outlines in core/mech/ are written against it. */
export function shape() { return new THREE.Shape(); }
export function subPath() { return new THREE.Path(); }

/** Extrude an outline along +Z. bevelEnabled defaults false: a bevel on a 10 mm
 *  pawl is invisible and triples its triangle count. */
export function extrude(sh, key = 'hull', parent,
                        { depth = 0.01, curveSegments = 12, bevelEnabled = false } = {}) {
  const m = new THREE.Mesh(
    new THREE.ExtrudeGeometry(sh, { depth, curveSegments, bevelEnabled }), surf(key));
  return tag(m, key, parent);
}

/** A centripetal Catmull-Rom through [x,y,z] waypoints.
 *  PORTING.md P.3: THIS IS THE COSMETIC PIPE ONLY. Anything that needs a
 *  position ALONG the run — round spacing in the trickle chute, where it crosses
 *  a frame rib — computes it by arc length along its own polyline in
 *  core/mech/trickle.js, because Godot's Curve3D is cubic Bezier and
 *  reparameterising would move every round. Do not start measuring off this
 *  object. */
export function catmullRom(pts, { closed = false, curveType = 'centripetal', tension = 0.5 } = {}) {
  return new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), closed, curveType, tension);
}

export function curveLength(curve) { return curve.getLength(); }
/** u is 0..1 by ARC LENGTH (getPointAt), not by parameter (getPoint). */
export function pointOnCurve(curve, u) {
  const v = curve.getPointAt(u);
  return [v.x, v.y, v.z];
}

/** A tube swept along a curve — springs, hoses, the trickle conduit. */
export function tube(curve, key = 'hull', parent,
                     { segments: segs = 24, radius = 0.003, radialSegments = 6, closed = false } = {}) {
  const m = new THREE.Mesh(
    new THREE.TubeGeometry(curve, segs, radius, radialSegments, closed), surf(key));
  return tag(m, key, parent);
}

/* ── Picking ────────────────────────────────────────────────────────────────
 * The input layer needs to turn a pointer position into "which panel, and
 * where on it". It may not import three.js (L.4) and may not import render/ at
 * all (L.6), so app/boot.js injects a raycast function — and this is the piece
 * that function is built from, kept here so Raycaster stays inside the seam
 * along with every other THREE type.
 *
 * NEAREST HIT WINS, across panels and occluders together in ONE intersect call.
 * That ordering is the whole point: a fixture standing in front of a panel must
 * swallow the click rather than letting it through to the readout behind. The
 * old build declared an occluder array, tested against it, and never put
 * anything in it — so the occlusion it documented had never once happened.
 * Pass real meshes in `occluders` and it does.
 *
 * UV -> panel metres is NOT flipped: the drawing kit is y-up from the bottom
 * left, which is the same convention a three.js plane's UVs use, and that
 * agreement is why hit regions can be authored in the same numbers as the draw
 * calls instead of being mirrored by hand.
 */
/** A line-of-sight test from a fixed point, for placing things where they can
 *  actually be seen instead of asserting that they can.
 *
 *  Returns `unobstructed(points)` — true when EVERY point in the list is
 *  reachable from `eye` with no solid in the way. `ignore` is a subtree the test
 *  pretends is not there, which is how a candidate position can be tested
 *  without the very geometry being placed blocking its own probe.
 *
 *  MESHES ONLY. Hairlines and seams are LineSegments and they do not occlude
 *  anything; counting them would make most of this room look solid.
 *
 *  This is a SETUP-TIME tool. It walks the whole scene per point and is far too
 *  expensive for a frame. */
export function createVisibility(scene, eye, ignore = null) {
  const ray = new THREE.Raycaster();
  const from = new THREE.Vector3(eye.x, eye.y, eye.z);
  const to = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const ignored = (o) => { for (let n = o; n; n = n.parent) if (n === ignore) return true; return false; };

  /* ONCE, HERE, not per call. Refreshing the whole scene's world matrices inside
   * the predicate made a 250-candidate sweep take 158 ms; hoisting it takes the
   * same sweep to ~15 ms. Nothing may move between constructing this and
   * finishing with it — which is true of a setup-time sweep and is the reason
   * this is a factory rather than a bare function. */
  scene.updateMatrixWorld(true);

  return function unobstructed(points, slack = 0.008) {
    for (const p of points) {
      to.set(p[0], p[1], p[2]);
      dir.subVectors(to, from);
      const dist = dir.length();
      if (dist < 1e-4) continue;
      ray.set(from, dir.normalize());
      ray.far = dist;
      for (const h of ray.intersectObject(scene, true)) {
        if (h.distance >= dist - slack) break;      // sorted near-to-far
        if (h.object.isMesh && !ignored(h.object)) return false;
      }
    }
    return true;
  };
}

export function createPicker(camera, { panels = [], occluders = [] } = {}) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  /** @returns null | {panel:null} | {panel, uv:{x,y}, size:{w,h}} */
  return function pick(clientX, clientY, rect) {
    if (!rect || !rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);

    const targets = [];
    for (const p of panels) if (p.node) targets.push(p.node);
    for (const o of occluders) if (o) targets.push(o);
    if (!targets.length) return null;

    const hit = ray.intersectObjects(targets, false)[0];
    if (!hit) return null;

    const rec = panels.find((p) => p.node === hit.object);
    /* Something solid is nearer than any panel. Reported rather than ignored,
     * so the caller can tell "you hit furniture" from "you hit nothing". */
    if (!rec || !hit.uv) return { panel: null };

    return { panel: rec.id, uv: { x: hit.uv.x, y: hit.uv.y }, size: { w: rec.w, h: rec.h } };
  };
}

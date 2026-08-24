// render/dice.js — die geometries and the resting poses that follow from them.
//
// Shape IS the identity here. A d4 is a tetrahedron and a d20 an icosahedron, so
// the player reads the slot from the silhouette; colour reads the series and
// material reads the collection. Nothing is labelled, and nothing needs to be:
// the placement rule is about slot ORDER, and the slot order is the die order.
//
// The one exception is d10 vs d%, which are the same solid. Real percentile dice
// are distinguished by their markings (00/10/20…); with no glyphs, this file
// darkens the d% instead. A stand-in, and a small honest lie about a real object.
//
// RESTING POSES are computed from the mesh rather than authored: dedupe the
// triangle normals down to the polyhedron's true face normals, then a resting
// quaternion is the rotation putting a chosen face normal at -Y. So a settled die
// shows a face that actually exists on that solid — even though it did not get
// there by being solved (see ../core/physics.js).

import * as THREE from "./vendor/three.module.min.js";

const DOWN = new THREE.Vector3(0, -1, 0);

/** Build the geometry for one shape at unit scale. */
function unitGeometry(shape) {
  switch (shape) {
    case "tetrahedron":  return new THREE.TetrahedronGeometry(1, 0);
    case "cube":         return new THREE.BoxGeometry(1.42, 1.42, 1.42);
    case "octahedron":   return new THREE.OctahedronGeometry(1, 0);
    case "dodecahedron": return new THREE.DodecahedronGeometry(1, 0);
    case "icosahedron":  return new THREE.IcosahedronGeometry(1, 0);
    case "trapezo10":    return pentagonalTrapezohedron();
    default: throw new Error(`unknown die shape "${shape}"`);
  }
}

/**
 * The d10 solid: a pentagonal trapezohedron, ten kite faces.
 *
 * Two apexes and two rings of five, the rings offset by 36 degrees. The kites are
 * only planar for one ratio of apex height to ring height — solve the plane through
 * the apex and one lower-ring vertex, require an upper-ring vertex to lie on it,
 * and you get h = c(1+cos36)/(1-cos36), about 9.47c. Get this wrong and the faces
 * crease, which the normal-dedupe below would then report as twenty faces.
 */
function pentagonalTrapezohedron() {
  const N = 5, R = 1, c = 0.105;
  const cos36 = Math.cos(Math.PI / 5);
  const h = c * (1 + cos36) / (1 - cos36);

  const ring = (i, offsetDeg, y) => {
    const a = (i * (360 / N) + offsetDeg) * Math.PI / 180;
    return new THREE.Vector3(R * Math.cos(a), y, R * Math.sin(a));
  };
  const T = new THREE.Vector3(0, h, 0);
  const B = new THREE.Vector3(0, -h, 0);
  const A = Array.from({ length: N }, (_, i) => ring(i, 0, c));      // upper ring
  const L = Array.from({ length: N }, (_, i) => ring(i, 36, -c));    // lower ring

  const pos = [];
  const tri = (p, q, r) => { pos.push(p.x, p.y, p.z, q.x, q.y, q.z, r.x, r.y, r.z); };
  for (let i = 0; i < N; i += 1) {
    const j = (i + 1) % N;
    // Counter-clockwise seen from OUTSIDE. Get this backwards and the solid is
    // built inside-out: with the default FrontSide material it renders as its own
    // interior AND `Raycaster` misses it completely, so the die becomes unclickable
    // while still looking roughly like a die. That shipped once here — the d20 next
    // to it is three.js-built and wound correctly, which masked it.
    // The two halves wind OPPOSITE ways: the bottom apex mirrors the top, so the
    // same vertex cycle that is counter-clockwise from outside up here is
    // clockwise down there. Reversing both together is the obvious wrong fix.
    // upper kite (cycle T -> A_j -> L_i -> A_i)
    tri(T, L[i], A[i]); tri(T, A[j], L[i]);
    // lower kite (cycle B -> L_i -> A_j -> L_j)
    tri(B, L[i], A[j]); tri(B, A[j], L[j]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  assertOutward(g);
  // Normalise the longest half-extent to 1 so `size` in the data means the same
  // thing for every shape.
  g.computeBoundingSphere();
  const s = 1 / Math.max(R, h);
  g.scale(s, s, s);
  return g;
}

/**
 * Fail loudly if any triangle of a convex, origin-centred solid faces inward.
 *
 * The check is cheap and exact for these shapes: for a convex hull around the
 * origin, every outward normal has a positive dot with its own face centroid. It
 * exists because an inverted winding is close to invisible — the die still draws
 * something die-shaped — but it silently breaks picking, which is the kind of bug
 * that gets blamed on the raycaster for an hour.
 */
function assertOutward(geometry) {
  const pos = geometry.getAttribute("position");
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    mid.copy(a).add(b).add(c).multiplyScalar(1 / 3);
    if (n.dot(mid) <= 0) throw new Error(`inward-facing triangle at vertex ${i} — winding is reversed`);
  }
}

/**
 * The polyhedron's true face normals, deduped from its triangles.
 *
 * three.js splits pentagons and kites into triangles, so a dodecahedron arrives as
 * 36 triangles carrying 12 distinct normals. Collapsing them is what makes "pick a
 * face to rest on" mean a real face rather than a triangle of one.
 */
function faceNormals(geometry) {
  const pos = geometry.getAttribute("position");
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  const out = [];
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    ab.subVectors(b, a); ac.subVectors(c, a);
    n.crossVectors(ab, ac).normalize();
    if (!Number.isFinite(n.x)) continue;
    if (!out.some((m) => m.dot(n) > 0.999)) out.push(n.clone());
  }
  return out;
}

/**
 * Build every geometry the scene needs, plus its resting quaternions.
 * Returns a map: item name -> { geometry, restPoses[] }.
 */
export function buildDieKit(diceSpec) {
  const cache = new Map();   // shape -> { geometry (unit), poses }
  const kit = new Map();

  for (const [name, spec] of Object.entries(diceSpec)) {
    if (!cache.has(spec.shape)) {
      const unit = unitGeometry(spec.shape);
      const poses = faceNormals(unit).map((nrm) =>
        new THREE.Quaternion().setFromUnitVectors(nrm, DOWN));
      cache.set(spec.shape, { unit, poses });
    }
    const { unit, poses } = cache.get(spec.shape);
    const geometry = unit.clone().scale(spec.size, spec.size, spec.size);
    geometry.computeBoundingBox();
    kit.set(name, { geometry, poses, spec });
  }
  return kit;
}

/**
 * The pose a die shows at rest, and the pose it shows mid-air.
 *
 * `restFace` is a seeded integer from the item's id, wrapped into the face count —
 * so a die's settled face depends on which die it is, not on the order it spawned.
 */
export function poseFor(entry, body, out) {
  const poses = entry.poses;
  const rest = poses[body.restFace % poses.length];
  if (body.asleep || !body.active) return out.copy(rest);
  const axis = new THREE.Vector3(body.spinAxis[0], body.spinAxis[1], body.spinAxis[2]);
  return out.copy(rest).premultiply(new THREE.Quaternion().setFromAxisAngle(axis, body.spin));
}

/** Material for one item, from the scene's `look` block. Presentation only. */
export function materialFor(look, item, name) {
  const base = new THREE.Color(look.series[item.seriesTitle] || "#888888");
  // d% shares the d10 solid, so it is darkened to stand in for its 00/10/20 face
  // markings. Called out here because it is the one place the render invents a
  // distinction the data does not carry.
  if (name === "d%") base.multiplyScalar(0.62);
  const f = look.collections[item.collectionId] || {};
  return new THREE.MeshStandardMaterial({
    color: base,
    roughness: f.roughness ?? 0.6,
    metalness: f.metalness ?? 0.0,
    // How hard this finish leans on the environment. It is what separates the two
    // collections at a glance: the matte one barely reflects, the gloss one is
    // mostly reflection. Under-tune it and both shelves look like the same dice.
    envMapIntensity: f.env ?? 1.0,
    flatShading: true,
  });
}

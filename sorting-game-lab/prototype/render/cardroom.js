// render/cardroom.js — the three.js side of Room 02. Reads core state, draws it,
// answers picks.
//
// A CARD IS TWO COINCIDENT SINGLE-SIDED QUADS, AND NOTHING ELSE.
//
// The first build gave every card a solid box plus an art plane 18 MICROmetres above
// its top face. Two surfaces that close are a coin toss per pixel per frame, which is
// what the z-fighting was — not a physics problem at all, a modelling blunder. The
// box is gone. What is left is:
//
//   front  a quad with normal +Y, carrying the card art via a per-instance atlas UV
//   back   a quad with normal -Y at the SAME height, carrying a procedural back
//
// They are exactly coplanar and that is safe, because each is single-sided and they
// face opposite ways: whichever one the camera can see, the other is back-face
// culled before it ever reaches the depth test. There is no third surface to fight
// with and thickness stops being geometry — it is purely the per-ordinal spacing in
// core/piles.js, which is an integer step and cannot z-fight either.
//
// THE UVs ARE INK-TIGHT. The atlas contain-fits a 375x523 source into a 176x240 tile,
// which leaves two pixels of letterbox each side. Version 1 of the manifest reported
// the whole tile as the sprite, so the renderer drew the bars as part of the card and
// squeezed the art 2.4% to fit an aspect-correct quad — which on screen reads as the
// card being cropped. The manifest now reports the ink rect, and the quad is built
// from the atlas's own majority aspect rather than from nominal card stock.
//
// THE HAND IS DRAWN IN CAMERA SPACE. Its cards are laid out from the camera's basis
// every frame, so the hand sits at a fixed place on screen and orbiting the table
// does not move it. It is still the same pile object with the same ordinals; only
// where it is drawn differs.

import * as THREE from "./vendor/three.module.min.js";
// render/ may import core/; core/ may never import render/. The pocket geometry is a
// derivation of the card size and belongs with the model, not with the drawing of it.
import { pocketPose, binSeat } from "../core/binders.js";

export function createCardView(canvas, world, atlas) {
  const data = world.data;
  const room = data.room, look = data.look;
  // The DERIVED table, not the authored one: `data.room.table.d` is the playable depth
  // and the real top is that plus the near breathing strip. Drawing the authored figure
  // would put the near edge of the table two card lengths inside where cards can be.
  const t = world.table;

  // The card's on-screen proportions come from the ATLAS, not from the data file:
  // whatever the corpus's real aspect is, that is what must not be squeezed.
  const cardW = data.card.w;
  const cardH = cardW / atlas.aspect;

  // logarithmicDepthBuffer distributes depth precision far more evenly than the
  // default 1/z, which matters here because the whole scene is thin plates a fraction
  // of a millimetre apart. It is the second line of defence: the pile LAYER offsets in
  // core/piles.js are what actually stop two piles being coplanar, and this makes the
  // remaining margins comfortable rather than merely sufficient. Costs early-Z, which
  // is nothing against 1.5k triangles.
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, powerPreference: "high-performance", logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const three = new THREE.Scene();
  three.background = new THREE.Color(look.background);
  three.fog = new THREE.Fog(look.background, 2.4, 6.0);
  three.environment = makeEnvironment(renderer);

  // ————————————————————————————— camera rig —————————————————————————————
  // Orbit / pan / dolly around a target. Room 01 deliberately had no controls; Room
  // 02 does, because a pile is a three-dimensional object and its height IS its
  // ordinal — you cannot judge "how many cards is that" from one fixed angle.
  const camera = new THREE.PerspectiveCamera(data.camera.fov, 1, 0.05, 40);
  const home = {
    target: new THREE.Vector3(...data.camera.target),
    dist: data.camera.dist,
    yaw: data.camera.yaw,
    pitch: data.camera.pitch,
  };
  const rig = { target: home.target.clone(), dist: home.dist, yaw: home.yaw, pitch: home.pitch };

  function applyRig() {
    rig.pitch = clamp(rig.pitch, 0.14, 1.45);
    rig.dist = clamp(rig.dist, 0.35, 4.0);
    const cp = Math.cos(rig.pitch), sp = Math.sin(rig.pitch);
    camera.position.set(
      rig.target.x + rig.dist * cp * Math.sin(rig.yaw),
      rig.target.y + rig.dist * sp,
      rig.target.z + rig.dist * cp * Math.cos(rig.yaw));
    camera.lookAt(rig.target);
    camera.updateMatrixWorld();
  }
  function orbit(dx, dy) { rig.yaw -= dx * 0.006; rig.pitch += dy * 0.005; applyRig(); }
  function dolly(d) { rig.dist *= Math.pow(1.0016, d); applyRig(); }
  function pan(dx, dy) {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    const k = rig.dist * 0.0016;
    rig.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    applyRig();
  }
  /**
   * Pan in the PLANE OF THE TABLE, not the plane of the camera.
   *
   * `pan` slides the target along the camera's own right and up vectors, so at any
   * pitch other than straight down the "up" component has a vertical part: drag upward
   * and the target climbs off the table, which reads as the whole room sinking. That is
   * the right behaviour for framing a scene and the wrong one for working on a flat
   * surface, so both exist — middle-drag keeps `pan`, right-drag gets this.
   *
   * The ground basis is read off the YAW rather than off the camera matrix, because the
   * matrix's up vector is exactly the part that must not contribute. Screen-right maps
   * to the yaw's right `(cos, -sin)`; screen-down maps to "toward the viewer" along the
   * ground forward `(-sin, -cos)`. Both are unit vectors already — no normalising, and
   * no degenerate case at top-down, where a camera-space pan is the one that breaks.
   *
   * Signs match `pan`: the table follows the cursor, rather than the camera flying the
   * other way.
   */
  function panTable(dx, dy) {
    const k = rig.dist * 0.0016;
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
    rig.target.x += k * (-dx * c - dy * s);
    rig.target.z += k * (dx * s - dy * c);
    applyRig();
  }
  function resetView() {
    rig.target.copy(home.target); rig.dist = home.dist; rig.yaw = home.yaw; rig.pitch = home.pitch;
    applyRig();
  }
  applyRig();

  // ————————————————————————————— lighting —————————————————————————————
  three.add(new THREE.HemisphereLight("#d3e0f2", "#39302a", 0.95));
  const key = new THREE.DirectionalLight("#fff3e0", 2.3);
  key.position.set(-0.8, 1.9, 0.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -1.0; sc.right = 1.0; sc.top = 0.9; sc.bottom = -0.9; sc.near = 0.3; sc.far = 3.8;
  // With no solid card body left, the shadow is cast by a zero-thickness quad. The
  // bias has to be small or a card's shadow detaches from the card that made it.
  key.shadow.bias = -0.00018;
  key.shadow.normalBias = 0.0012;
  three.add(key);
  const fill = new THREE.DirectionalLight("#a8c6ea", 0.6);
  fill.position.set(0.95, 0.85, 0.6);
  three.add(fill);

  // ————————————————————————————— the room —————————————————————————————
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: look.floor, roughness: 0.96 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = room.floor;
  floor.receiveShadow = true;
  three.add(floor);

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(t.w, t.thickness, t.d),
    new THREE.MeshStandardMaterial({ color: look.table, roughness: 0.9 }));
  tableTop.position.set(t.cx, t.top - t.thickness / 2, t.cz);
  tableTop.receiveShadow = true;
  tableTop.castShadow = true;
  three.add(tableTop);

  const legMat = new THREE.MeshStandardMaterial({ color: look.tableLeg, roughness: 0.85 });
  const legH = t.top - t.thickness;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.032, legH, 0.032), legMat);
    leg.position.set(t.cx + sx * (t.w / 2 - 0.045), legH / 2, t.cz + sz * (t.d / 2 - 0.045));
    leg.castShadow = true;
    three.add(leg);
  }

  // The breathing strip: the near band of table the deal never puts a card on. Drawn
  // as a slightly different shade rather than a border, because it is not a boundary
  // you are forbidden to cross — you can put whatever you like there, and that is the
  // point of it. It just starts empty and stays empty unless you make it otherwise.
  if (world.breathing > 0) {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(t.w, world.breathing),
      new THREE.MeshStandardMaterial({ color: look.breathing || look.table, roughness: 0.92 }));
    strip.rotation.x = -Math.PI / 2;
    // THE STRIP MUST SIT UNDER THE FIRST CARD, AND THAT IS ARITHMETIC, NOT TASTE.
    //
    // A card at level 0 has its face at `table.top + 1 x pitch` — one card thickness up,
    // because the quad IS the card's face (see the counting-from-1 note in PROTOTYPE.md).
    // At this stock that is 0.37 mm. The strip was authored at a flat 0.0004 = 0.40 mm,
    // which put it THIRTY MICROMETRES ABOVE the first card, so anything set down on the
    // breathing strip was drawn underneath it and vanished. Panda: *"the working lip
    // where cards don't spawn is too high and hides cards dropped on it."*
    //
    // Half a pitch is the answer with the most room on both sides: 0.185 mm clear of the
    // table below and 0.185 mm clear of the lowest card above, which is a hundred times
    // the depth precision at this camera. Deriving it from the same `pitch` core uses
    // means it cannot drift out of agreement when the card stock or the gap changes —
    // an authored constant is exactly how it got wrong in the first place.
    const g = world.geomFor();
    strip.position.set(t.cx, t.top + (g.thickness + g.gap) / 2,
      world.dealZone.maxZ + world.breathing / 2);
    strip.receiveShadow = true;
    three.add(strip);
  }

  // ————————————————————————— the binder shelf —————————————————————————
  //
  // One flat page per binder on a board behind the table. The page is a canvas texture
  // — colour band, label, and a grid of pocket rectangles — regenerated only when its
  // page number or fill changes, which is a handful of redraws in a whole session
  // rather than seven a frame.
  const binderCfg = data.binders || { rail: {}, board: {} };
  const pageMeshes = new Map();
  const pageState = new Map();
  if (world.binders.length) {
    const bd = binderCfg.board || {};
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(bd.w || 1.66, bd.thickness || 0.018, bd.d || 0.34),
      new THREE.MeshStandardMaterial({ color: look.shelf || "#33302c", roughness: 0.88 }));
    const railY = (binderCfg.rail && binderCfg.rail.y) || t.top;
    shelf.position.set(binderCfg.rail?.cx || 0, railY - (bd.thickness || 0.018) / 2,
      binderCfg.rail?.cz || 0);
    shelf.receiveShadow = true;
    shelf.castShadow = true;
    three.add(shelf);

    const shelfLegH = railY - (bd.thickness || 0.018);
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, shelfLegH, 0.03), legMat);
      leg.position.set((binderCfg.rail?.cx || 0) + sx * ((bd.w || 1.66) / 2 - 0.05),
        shelfLegH / 2, binderCfg.rail?.cz || 0);
      leg.castShadow = true;
      three.add(leg);
    }

    for (const b of world.binders) {
      const place = world.binderPlaces.get(b.id);
      // The header depth comes from the LAYOUT, not from a constant here: it is part of
      // the binder's hit region (core/binders.js `pocketUnder` accepts it as "this
      // binder, file at the end"), so a picture that disagreed with it would make the
      // clickable area and the drawn area different shapes.
      const geo = new THREE.PlaneGeometry(place.pageW, place.pageD + place.headD);
      geo.rotateX(-Math.PI / 2);
      const tex = new THREE.CanvasTexture(document.createElement("canvas"));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
      // The header strip is drawn ABOVE the pockets in texture space, which is the far
      // side of the page, so the plane's centre sits back by half the strip.
      mesh.position.set(place.cx, place.y + 0.0006, place.cz - place.headD / 2);
      mesh.receiveShadow = true;
      mesh.userData.binderId = b.id;
      three.add(mesh);
      pageMeshes.set(b.id, mesh);
      drawBinderPage(mesh.material.map, b, look, place);
      pageState.set(b.id, pageKey(b));
    }
  }

  // The page texture draws the EMPTY bins and the frames around the full ones, so it has
  // to be repainted whenever a bin opens or closes — `binCount` — and not merely when a
  // card is added, since a card joining an existing playset changes nothing on the page.
  // `size` is still in the key because the header prints it.
  function pageKey(b) { return `${b.view}/${b.pages}:${b.size}/${b.binCount}/${b.complete}`; }

  // ————————————————————————————— the cards —————————————————————————————
  const frontGeo = new THREE.PlaneGeometry(cardW, cardH);
  frontGeo.rotateX(-Math.PI / 2);                       // lies flat, normal +Y
  const backGeo = new THREE.PlaneGeometry(cardW, cardH);
  backGeo.rotateX(Math.PI / 2);                         // same plane, normal -Y

  const backTexture = makeCardBack(look);

  /**
   * The card materials, as factories, because there are now two sets of them.
   *
   * `onTop` builds the HAND's pair: depth testing and depth writing both off, so the
   * hand cannot be occluded by anything and does not occlude anything either. See
   * "the hand is drawn like an FPS gun" below for why that is a rendering flag rather
   * than a position.
   *
   * Per-instance atlas UVs. `vMapUv` is rebuilt from an instanced vec4 rather than the
   * geometry's own uv attribute. The .xw/.zy swizzle is load-bearing: the manifest's v
   * runs top-down (flipY = false) while the plane's v runs far-to-near, so the two must
   * be crossed or every card lands upside down. It lives in the factory so the hand
   * cannot quietly get a material without it and draw ten identically-wrong faces.
   */
  function faceMaterial(onTop) {
    const m = new THREE.MeshStandardMaterial({
      map: atlas.texture, roughness: 0.5, side: THREE.FrontSide,
      depthTest: !onTop, depthWrite: !onTop });
    m.onBeforeCompile = (shader) => {
      shader.vertexShader = "attribute vec4 aUvRect;\n" + shader.vertexShader.replace(
        "#include <uv_vertex>",
        "#include <uv_vertex>\n\tvMapUv = mix( aUvRect.xw, aUvRect.zy, uv );");
    };
    m.customProgramCacheKey = () => "sgl-card-face-uvrect";
    return m;
  }
  function backMaterial(onTop) {
    return new THREE.MeshStandardMaterial({
      map: backTexture, roughness: 0.58, side: THREE.FrontSide,
      depthTest: !onTop, depthWrite: !onTop });
  }

  const faceMat = faceMaterial(false);
  const backMat = backMaterial(false);

  let faceMesh = null, backMesh = null;
  let instanceOf = new Map();
  let cardOfInstance = [];

  function buildInstances() {
    for (const m of [faceMesh, backMesh]) { if (m) { three.remove(m); m.dispose(); } }
    const n = world.cards.length;

    faceMesh = new THREE.InstancedMesh(frontGeo, faceMat, n);
    backMesh = new THREE.InstancedMesh(backGeo, backMat, n);

    const rects = new Float32Array(n * 4);
    instanceOf = new Map();
    cardOfInstance = new Array(n);
    for (let i = 0; i < n; i += 1) {
      const c = world.cards[i];
      instanceOf.set(c.id, i);
      cardOfInstance[i] = c.id;
      const uv = atlas.uvOf(c.key) || { u0: 0, v0: 0, u1: 0, v1: 0 };
      rects[i * 4] = uv.u0; rects[i * 4 + 1] = uv.v0;
      rects[i * 4 + 2] = uv.u1; rects[i * 4 + 3] = uv.v1;
    }
    frontGeo.setAttribute("aUvRect", new THREE.InstancedBufferAttribute(rects, 4));

    for (const m of [faceMesh, backMesh]) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      three.add(m);
    }
  }

  // ————————————————————— the hand, drawn like an FPS gun —————————————————————
  //
  // THE HAND IS ITS OWN PAIR OF MESHES, AND THAT IS THE WHOLE TRICK.
  //
  // The hand has always been laid out in CAMERA space, so it holds its place on screen
  // while the table is orbited. But it was drawn out of the same instanced mesh as every
  // table card, with ordinary depth testing — so it was only in front of the table when
  // it happened to be nearer the camera than the table. Tilt down, or dolly in, and the
  // table top, a heap, or a binder page cut straight through the cards you are holding.
  // The hand is not in the world; it is held in front of your face, and a first-person
  // game solves this the same way for the same reason.
  //
  // So: a second, tiny pair of instanced meshes with `depthTest` and `depthWrite` OFF
  // and a high `renderOrder`. They draw last, against nothing, and write nothing back.
  //
  // Two things fall out of that and both are wanted:
  //
  //  1. **Instance index IS the fan's paint order.** With no depth buffer to arbitrate,
  //     the GPU draws instances in index order, and instance `k` is hand ordinal `k`. So
  //     later ordinals paint over earlier ones by construction. The per-ordinal nudge
  //     along the view axis in `syncHand` is kept anyway — it costs nothing and it keeps
  //     the layout honest if these ever go back into the depth-tested pass.
  //  2. **The two coincident quads still resolve without depth**, because they are
  //     single-sided and face opposite ways: whichever one the camera can see, the other
  //     is back-face culled before the question of who is in front ever arises. That is
  //     the same property that made a card two quads in the first place.
  //
  // Capacity is the hand's own cap, so this pass is ten instances, not four hundred.
  // Shadows are off: a card held in front of your face is not in the room and must not
  // drop a shadow on the table it is floating over.
  const HAND_CAP = Math.max(1, (data.hand && data.hand.limit) || 10);
  const handFrontGeo = new THREE.PlaneGeometry(cardW, cardH);
  handFrontGeo.rotateX(-Math.PI / 2);
  const handBackGeo = new THREE.PlaneGeometry(cardW, cardH);
  handBackGeo.rotateX(Math.PI / 2);
  const handRects = new Float32Array(HAND_CAP * 4);
  const handRectAttr = new THREE.InstancedBufferAttribute(handRects, 4);
  handFrontGeo.setAttribute("aUvRect", handRectAttr);

  const handFaceMesh = new THREE.InstancedMesh(handFrontGeo, faceMaterial(true), HAND_CAP);
  const handBackMesh = new THREE.InstancedMesh(handBackGeo, backMaterial(true), HAND_CAP);
  /** instance index -> cardId, so a pick on the hand pass resolves to a card. */
  const handCardOfInstance = new Array(HAND_CAP).fill(null);
  for (const m of [handFaceMesh, handBackMesh]) {
    m.castShadow = false;
    m.receiveShadow = false;
    m.frustumCulled = false;
    m.renderOrder = 12;
    m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    three.add(m);
  }

  function makeOutline(colour) {
    const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(cardW * 1.03, data.card.t * 6, cardH * 1.03));
    const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({
      color: colour, depthTest: false, transparent: true, opacity: 0.95 }));
    // Above the hand pass (12), not below it: an outline that the card it outlines draws
    // over is an outline you cannot see, and the hover outline's whole job is the hand.
    o.renderOrder = 20;
    o.visible = false;
    three.add(o);
    return o;
  }
  const hoverOutline = makeOutline(look.highlight);
  const carryOutline = makeOutline(look.carry);

  const ghostGeo = new THREE.PlaneGeometry(cardW * 1.06, cardH * 1.06);
  ghostGeo.rotateX(-Math.PI / 2);
  const ghost = new THREE.Mesh(ghostGeo, new THREE.MeshBasicMaterial({
    color: look.insert, transparent: true, opacity: 0.5, depthWrite: false }));
  ghost.visible = false;
  three.add(ghost);

  buildInstances();

  // ———————————————————————— per-frame sync ————————————————————————
  const dummy = new THREE.Object3D();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const basis = new THREE.Matrix4();
  const vRight = new THREE.Vector3(), vUp = new THREE.Vector3(), vFwd = new THREE.Vector3();
  const vPos = new THREE.Vector3(), vN = new THREE.Vector3(), vX = new THREE.Vector3(), vZ = new THREE.Vector3();
  const handAnchor = new THREE.Vector3();

  let hoverCardId = null;
  /** cardId -> instance index of hand cards, so the app can map a pick to an ordinal. */
  const handOrdinalOf = new Map();

  /**
   * Take an instance off screen without removing it.
   *
   * A card in a binder on a page that is not turned to is genuinely not visible, and
   * `continue`-ing past it is not enough: the instance matrix persists, so the card
   * would keep drawing wherever it was last seen. A zero scale collapses it to a point
   * and — because `hidden` is also checked in the pick — makes it unclickable, which is
   * the behaviour a card inside a closed page should have.
   */
  const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  function hideInstance(i) {
    faceMesh.setMatrixAt(i, zeroMatrix);
    backMesh.setMatrixAt(i, zeroMatrix);
  }

  /**
   * Throw away a cached instance bounding sphere, so the next raycast rebuilds it.
   *
   * `InstancedMesh.raycast` rejects the ray against `this.boundingSphere` before it
   * looks at a single instance, and it computes that sphere ONCE — the first time a ray
   * is thrown — then caches it forever. Nothing invalidates it when the instance
   * matrices move, and these matrices move every frame.
   *
   * That is not a theoretical hazard, it bit twice here:
   *
   *  - The hand meshes cached a sphere of **radius -1** (three's empty sphere), because
   *    the first raycast happened while `count` was still 0. The hand drew perfectly and
   *    was completely unpickable — every ray rejected before it began.
   *  - The main pair cached a 0.7322 m sphere around the dealt table. The outermost
   *    binder sits **0.794 m** from that centre, so a card filed into the White or
   *    Colourless binder was outside the sphere and could not be picked back out either.
   *    That one predates the hand work and had simply never been raycast for.
   *
   * Nulling costs nothing; the recompute is O(instances) and only happens on a frame
   * where something actually casts a ray, which is a pointermove, not every frame.
   */
  function invalidateBounds(...meshes) {
    for (const m of meshes) if (m) m.boundingSphere = null;
  }

  function setMatrix(i, x, y, z, yaw, tiltX, tiltZ, faceUp) {
    // Yaw is NEGATED. core/ uses the mathematical convention (local X = (cos, sin)
    // in world (x, z)); a three.js rotation about +Y sends local +X to (cos, -sin).
    // Getting this wrong mirrors every card against its own picture.
    euler.set(tiltX + (faceUp ? 0 : Math.PI), -yaw, tiltZ);
    dummy.position.set(x, y, z);
    dummy.quaternion.setFromEuler(euler);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    faceMesh.setMatrixAt(i, dummy.matrix);
    backMesh.setMatrixAt(i, dummy.matrix);
    return dummy.matrix;
  }

  /** Lay the hand out in camera space, so it holds its place on screen. */
  function syncHand() {
    handOrdinalOf.clear();
    const hand = world.hand;
    const aiming = world.carry.cardId && world.carry.overPile === "hand";
    const openAt = aiming ? world.carry.overOrdinal : -1;
    // `count` is the whole hiding mechanism for this pass: instances past the hand's
    // size are simply not drawn, so there is no stale-matrix problem to guard against
    // the way there is in the main mesh.
    handFaceMesh.count = 0;
    handBackMesh.count = 0;
    if (hand.size === 0 && !aiming) return;

    const { offsets, slotAt } = world.handLayout(openAt);

    vRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    vUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    vFwd.setFromMatrixColumn(camera.matrixWorld, 2).normalize().negate();

    // The anchor is ordinal 0's seat, at the bottom-left, and the fan grows right.
    // Vertical half-extent at the hand's distance is dist * tan(fov/2); horizontal is
    // that times the aspect. Working in those units keeps the hand in the same place
    // on screen whatever the window is resized to.
    const h = data.hand;
    const halfH = h.distance * Math.tan((camera.fov * Math.PI / 180) / 2);
    const halfW = halfH * camera.aspect;
    handAnchor.copy(camera.position)
      .addScaledVector(vFwd, h.distance)
      .addScaledVector(vRight, h.anchor[0] * halfW)
      .addScaledVector(vUp, h.anchor[1] * halfH);

    // The card faces the camera: its local +Y (the art normal) points back down the
    // view axis. Local X follows the camera's right, so the fan runs across screen.
    vN.copy(vFwd).negate();
    let drawn = 0;
    for (let k = 0; k < hand.size && k < HAND_CAP; k += 1) {
      const id = hand.cards[k];
      const c = world.byId.get(id);
      if (!c) continue;
      handOrdinalOf.set(id, k);
      if (world.carry.cardId === id) continue;

      const along = offsets[k] * h.scale;
      // A shallow arc about the middle of the fan, so the hand reads as held rather
      // than pinned to the glass.
      const mid = (offsets[hand.size - 1] * h.scale) / 2;
      const lift = -Math.abs(along - mid) * h.arc;
      const roll = (along - mid) * h.rollPerMetre;

      vPos.copy(handAnchor).addScaledVector(vRight, along).addScaledVector(vUp, lift);
      vX.copy(vRight).applyAxisAngle(vN, roll);
      vZ.crossVectors(vX, vN).normalize();

      basis.makeBasis(vX, vN, vZ);
      basis.setPosition(vPos.x, vPos.y + k * 0.00004, vPos.z);
      // A hair of separation per ordinal along the view axis so the fan's overlap
      // order is the ordinal order and never a depth coin toss. Belt and braces now
      // that this pass has no depth test at all — instance order already decides it.
      basis.elements[12] += vFwd.x * -k * 0.00035;
      basis.elements[13] += vFwd.y * -k * 0.00035;
      basis.elements[14] += vFwd.z * -k * 0.00035;

      // The hand's own instance slot, so index order is ordinal order. The atlas rect
      // has to be rewritten every frame too: which card sits at ordinal k changes, and
      // the rect lives on the instance rather than on the card.
      const uv = atlas.uvOf(c.key) || { u0: 0, v0: 0, u1: 0, v1: 0 };
      handRects[drawn * 4] = uv.u0; handRects[drawn * 4 + 1] = uv.v0;
      handRects[drawn * 4 + 2] = uv.u1; handRects[drawn * 4 + 3] = uv.v1;
      handCardOfInstance[drawn] = id;
      handFaceMesh.setMatrixAt(drawn, basis);
      handBackMesh.setMatrixAt(drawn, basis);
      drawn += 1;

      if (id === hoverCardId) { hoverOutline.position.setFromMatrixPosition(basis); hoverOutline.quaternion.setFromRotationMatrix(basis); }
    }
    handFaceMesh.count = drawn;
    handBackMesh.count = drawn;
    handRectAttr.needsUpdate = true;
    handFaceMesh.instanceMatrix.needsUpdate = true;
    handBackMesh.instanceMatrix.needsUpdate = true;
    invalidateBounds(handFaceMesh, handBackMesh);

    // The reserved slot: the hand opens a gap where the carried card would land, and
    // the gap closes when it does. This is the whole insertion preview.
    if (aiming && slotAt >= 0) {
      const along = slotAt * h.scale;
      const mid = (offsets.length ? offsets[offsets.length - 1] * h.scale : 0) / 2;
      const lift = -Math.abs(along - mid) * h.arc;
      vPos.copy(handAnchor).addScaledVector(vRight, along).addScaledVector(vUp, lift);
      vX.copy(vRight).applyAxisAngle(vN, (along - mid) * h.rollPerMetre);
      vZ.crossVectors(vX, vN).normalize();
      basis.makeBasis(vX, vN, vZ);
      basis.setPosition(vPos.x, vPos.y, vPos.z);
      ghost.position.setFromMatrixPosition(basis);
      ghost.quaternion.setFromRotationMatrix(basis);
      ghost.visible = true;
      // The gap in the hand has to ride in front with the hand it is a gap in. A binder
      // pocket's marker keeps ordinary depth testing, because that one IS in the world
      // and should be hidden by whatever is genuinely standing in front of it.
      ghost.material.depthTest = false;
      ghost.renderOrder = 14;
    }
  }

  function sync() {
    const n = world.cards.length;
    const carryId = world.carry.cardId;
    const hand = world.hand;

    for (let i = 0; i < n; i += 1) {
      const c = world.cards[i];
      // A hand card is drawn by the HAND pass out of its own mesh, so this one has to
      // let go of it properly. `continue` alone would leave the instance's last matrix
      // in place and the card would keep drawing on the table where it was picked up —
      // the same stale-matrix trap as a card on a closed binder page.
      if (hand.has(c.id)) { hideInstance(i); continue; }

      let x, y, z, yaw, tiltX = 0, tiltZ = 0;
      if (c.id === carryId) {
        const cp = world.carryPose();
        ({ x, y, z, yaw, tiltX, tiltZ } = cp);
      } else {
        // A card's seat is its OWN place raised by its own level — the pile it belongs
        // to does not enter into it. That is what free-form means: joining a pile moves
        // nothing. A FILED card's seat is its pocket instead, and a card filed on a page
        // the binder is not turned to has no seat on screen at all.
        const seat = world.seatOf(c.id);
        if (!seat || seat.hidden) { hideInstance(i); continue; }
        const air = world.flights.poseOf(c.id, seat);
        if (air) { x = air.x; y = air.y; z = air.z; yaw = air.yaw; tiltX = air.tiltX; tiltZ = air.tiltZ; }
        else { x = seat.x; y = seat.y; z = seat.z; yaw = seat.yaw; }
      }

      const m = setMatrix(i, x, y, z, yaw, tiltX, tiltZ, c.faceUp);
      if (c.id === carryId) { carryOutline.position.setFromMatrixPosition(m); carryOutline.quaternion.setFromRotationMatrix(m); }
      if (c.id === hoverCardId) { hoverOutline.position.setFromMatrixPosition(m); hoverOutline.quaternion.setFromRotationMatrix(m); }
    }

    syncHand();

    faceMesh.instanceMatrix.needsUpdate = true;
    backMesh.instanceMatrix.needsUpdate = true;
    invalidateBounds(faceMesh, backMesh);

    carryOutline.visible = !!carryId;
    hoverOutline.visible = !!hoverCardId && hoverCardId !== carryId && instanceOf.has(hoverCardId);

    // The insertion marker serves two destinations now. The HAND places it in syncHand,
    // because the hand lives in camera space. A BINDER POCKET places it here, and it is
    // tinted by the verdict — green if the card belongs in that binder, red if it does
    // not. The binder still accepts it either way; the marker is the last chance to
    // notice, not a refusal.
    if (carryId && world.carry.binderAim && world.carry.binderAim.onView) {
      const aim = world.carry.binderAim;
      const b = world.binderById.get(aim.binderId);
      const place = world.binderPlaces.get(aim.binderId);
      if (b && place) {
        // The marker stands at the SEAT the card would take — its depth in the stack, not
        // the bin's centre. Aim at a bin already holding two copies and the marker is the
        // third card's place, so "this is where it goes" is literally true. `onView`
        // guards the case where the playset it would join is on another page: there is
        // nothing on screen to mark, and the HUD says which page instead.
        const p = binSeat(place, b, aim.row, aim.col, aim.depth);
        ghost.position.set(p.x, p.y + 0.0016, p.z);
        ghost.quaternion.identity();
        ghost.material.color.set(
          world.carry.overVerdict === "wrong" ? (look.wrong || "#ef8b78") : (look.home || look.insert));
        ghost.visible = true;
        // Back to a world marker: this one is standing in the binder and should be
        // hidden by anything genuinely in front of it. `syncHand` turns these off when
        // the same object is being used as the gap in the hand.
        ghost.material.depthTest = true;
        ghost.renderOrder = 0;
      }
    } else if (!(carryId && world.carry.overPile === "hand")) {
      ghost.visible = false;
    } else {
      ghost.material.color.set(look.insert);
    }

    // Repaint any binder page whose number or fill changed. Cheap because it is a
    // comparison against a string, and it fires a handful of times in a session.
    for (const b of world.binders) {
      const k = pageKey(b);
      if (pageState.get(b.id) === k) continue;
      pageState.set(b.id, k);
      const mesh = pageMeshes.get(b.id);
      if (mesh) {
        const place = world.binderPlaces.get(b.id);
        drawBinderPage(mesh.material.map, b, look, place);
      }
    }
  }

  // ————————————————————————— picking —————————————————————————
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tablePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundPoint = new THREE.Vector3();

  function setPointer(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    tablePlane.constant = -(t.top + world.feel.carryHeight);
    if (!raycaster.ray.intersectPlane(tablePlane, groundPoint)) {
      // Looking along or above the plane: fall back to a point in front of the camera
      // so a carried card does not teleport to the origin.
      groundPoint.copy(camera.position).addScaledVector(raycaster.ray.direction, rig.dist);
    }
    return { ndcX: ndc.x, ndcY: ndc.y };
  }

  /**
   * What is under the cursor.
   *
   * THE HAND IS TESTED FIRST, AND NOT BY DISTANCE. It used to rely on being nearer the
   * camera than everything else, which stopped being true the moment the hand started
   * drawing on top regardless of depth: a table card closer to the eye than the hand
   * would win the raycast while the hand was the thing visibly under the cursor, and a
   * pick that disagrees with the picture is the worst kind of input bug. Now the rule
   * matches the drawing — whatever is painted last is what you are pointing at.
   *
   * Below the hand, nearest hit still wins.
   */
  function pickUnderPointer() {
    if (!faceMesh) return { kind: "none", point: groundPoint.clone() };
    const handHits = raycaster.intersectObjects([handFaceMesh, handBackMesh], false);
    for (const h of handHits) {
      const id = handCardOfInstance[h.instanceId];
      if (!id || id === world.carry.cardId) continue;
      const ord = handOrdinalOf.has(id) ? handOrdinalOf.get(id) : -1;
      return { kind: "card", cardId: id, point: h.point, inHand: true, handOrdinal: ord };
    }
    const hits = raycaster.intersectObjects([faceMesh, backMesh], false);
    for (const h of hits) {
      const id = cardOfInstance[h.instanceId];
      if (!id || id === world.carry.cardId) continue;
      const ord = handOrdinalOf.has(id) ? handOrdinalOf.get(id) : -1;
      return { kind: "card", cardId: id, point: h.point, inHand: ord >= 0, handOrdinal: ord };
    }
    if (pageMeshes.size) {
      const pages = raycaster.intersectObjects([...pageMeshes.values()], false);
      if (pages.length) {
        const mesh = pages[0].object;
        const p = pages[0].point;
        const pocket = world.pocketUnder(p.x, p.z);
        return {
          kind: "binder", binderId: mesh.userData.binderId, point: p,
          row: pocket ? pocket.row : -1,
          col: pocket ? pocket.col : -1,
          // -1 means "no particular bin" — a header hit, or a point the layout does not
          // resolve. It is an AIM, and the binder resolves it; see `binderAimFor`.
          slot: pocket ? pocket.slot : -1,
        };
      }
    }
    const table = raycaster.intersectObject(tableTop, false);
    if (table.length) return { kind: "table", point: table[0].point };
    return { kind: "none", point: groundPoint.clone() };
  }

  function setHover(cardId) { hoverCardId = cardId; }

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function setShadows(on) {
    renderer.shadowMap.enabled = on;
    for (const m of [faceMesh, backMesh]) if (m) m.castShadow = on;
    key.castShadow = on;
    faceMat.needsUpdate = true;
    backMat.needsUpdate = true;
  }

  function render() { renderer.render(three, camera); }

  return {
    renderer, three, camera, atlas, rig,
    cardSize: { w: cardW, h: cardH },
    sync, render, resize, setPointer, pickUnderPointer, setHover, setShadows,
    orbit, dolly, pan, panTable, resetView,
    rebuild: buildInstances,
    get groundPoint() { return groundPoint; },
    get info() { return renderer.info.render; },
  };
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/**
 * Paint one binder page onto its canvas texture: a colour band with the bucket's name
 * and bin count, then a grid of BIN wells.
 *
 * A bin is a whole playset deep, so a well is much taller than a card and is drawn with
 * the four copy positions ruled across it — faint lines a title band apart. An empty bin
 * therefore shows what it is FOR before anything is in it, and a bin holding two of four
 * shows the two rules that are still bare. A card in a bin is a real quad sitting above
 * this, so the contents are never painted here; only the well is.
 */
function drawBinderPage(tex, binder, look, place) {
  // The header's share of the texture must match its share of the QUAD, or the band
  // drawn on screen is not the band `pocketUnder` treats as the header. PH follows the
  // BIN's aspect, which now includes the fanned playset — a well drawn one card tall in
  // a bin that is 1.39 cards deep would leave a third of every cell unpainted. Both
  // fractions come from the LAYOUT rather than from constants here, for the same reason
  // the header depth does: the picture and the hit region have to be the same shape.
  const PW = 128;
  const TITLE = place.titleStep / place.cardH;    // the fan step, as a fraction of a card
  const CARD = 178;                               // texture pixels for one card's length
  const PH = Math.round(CARD * (1 + (binder.playset - 1) * TITLE));
  const head = Math.round(PH * (place.headD / place.pocketD));
  const c = tex.image && tex.image.getContext ? tex.image : document.createElement("canvas");
  c.width = binder.cols * PW;
  c.height = head + binder.rows * PH;
  const g = c.getContext("2d");

  g.fillStyle = look.pocket || "#1d232c";
  g.fillRect(0, 0, c.width, c.height);

  // Header: the bucket's colour as a solid band, its name, and which page of how many.
  g.fillStyle = binder.colour;
  g.fillRect(0, 0, c.width, head);
  g.fillStyle = "rgba(0,0,0,.72)";
  g.textBaseline = "middle";

  // The count is drawn first and its width reserved, then the label is shrunk to fit
  // whatever is left. Authoring one font size instead means "Multicolour" and
  // "Colourless" run off the end of the band while "Red" sits in a third of it, and
  // which labels overflow depends on the bucket list — which is data.
  // Playsets completed over bins opened, then the page. Cards filed is the effort and
  // it is already legible from the shelf; PLAYSETS is the progress, so that is the
  // number the band carries.
  const tail = `${binder.complete}/${binder.binCount}  ·  p${binder.view + 1}/${binder.pages}`;
  g.textAlign = "right";
  g.font = "500 25px 'Cascadia Code', Consolas, ui-monospace, monospace";
  g.fillText(tail, c.width - 14, head / 2 + 2);
  const tailW = g.measureText(tail).width;

  g.textAlign = "left";
  const room = c.width - 30 - tailW - 14;
  let size = 34;
  do {
    g.font = `600 ${size}px 'Avenir Next', 'Segoe UI', system-ui, sans-serif`;
    if (g.measureText(binder.label.toUpperCase()).width <= room) break;
    size -= 2;
  } while (size > 14);
  g.fillText(binder.label.toUpperCase(), 16, head / 2 + 2);

  const onView = binder.view * binder.perPage;
  // The one bin that a NEW face would open if it were filed right now. Ticked so "where
  // does this go" has an answer you can see from across the table — and it is the same
  // answer `previewSlot` gives, which is why it is `firstFree` and not a count.
  const next = binder.firstFree(0);
  const step = Math.round(CARD * TITLE);
  for (let row = 0; row < binder.rows; row += 1) {
    for (let col = 0; col < binder.cols; col += 1) {
      const k = onView + row * binder.cols + col;
      const bin = binder.binAt(k);
      const held = bin ? bin.cards.length : 0;
      const x = col * PW + 7, y = head + row * PH + 7;
      const w = PW - 14, h = PH - 14;
      g.fillStyle = "rgba(0,0,0,.30)";
      g.fillRect(x, y, w, h);
      g.strokeStyle = held ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.16)";
      g.lineWidth = 3;
      g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);

      // The playset ruled out: one line per copy position, a title band apart, so a bin
      // says how many cards it is for before it holds any. The rules a copy already
      // covers are drawn faintly — they are hidden behind a real card quad anyway — and
      // the ones still bare are drawn brighter, which makes "two of four" readable on
      // the page itself and not only by counting the cards standing in it.
      for (let d = 1; d < binder.playset; d += 1) {
        const ly = y + d * step;
        g.strokeStyle = d < held ? "rgba(255,255,255,.05)" : "rgba(255,255,255,.13)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + 10, ly); g.lineTo(x + w - 10, ly);
        g.stroke();
      }

      if (k === next) {
        g.strokeStyle = binder.colour;
        g.lineWidth = 5;
        const s = 26;
        g.beginPath();
        g.moveTo(x + 4, y + 4 + s); g.lineTo(x + 4, y + 4); g.lineTo(x + 4 + s, y + 4);
        g.stroke();
      }
    }
  }

  tex.image = c;
  tex.needsUpdate = true;
  return tex;
}

/** A tiny sky/ground gradient as a prefiltered environment — same trick as Room 01. */
function makeEnvironment(renderer) {
  const c = document.createElement("canvas");
  c.width = 8; c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.00, "#eef3fa");
  grad.addColorStop(0.46, "#9aa8ba");
  grad.addColorStop(0.54, "#4c4038");
  grad.addColorStop(1.00, "#191512");
  g.fillStyle = grad; g.fillRect(0, 0, 8, 64);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(tex).texture;
  pmrem.dispose();
  tex.dispose();
  return env;
}

/**
 * The card back, drawn rather than loaded.
 *
 * Deliberately generic geometry — a border, a lattice, a plate. The corpus ships no
 * back image, and inventing one that resembles a real trading-card back would put a
 * frame lookalike into a tracked file for no gain. This back says "face down", and
 * nothing else.
 */
function makeCardBack(look) {
  const W = 256, H = 356;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");

  g.fillStyle = look.cardBack;
  g.fillRect(0, 0, W, H);

  const inset = 16;
  g.strokeStyle = look.cardBackLine;
  g.lineWidth = 5;
  g.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
  g.lineWidth = 1.5;
  g.strokeRect(inset + 9, inset + 9, W - (inset + 9) * 2, H - (inset + 9) * 2);

  g.save();
  g.beginPath();
  g.rect(inset + 14, inset + 14, W - (inset + 14) * 2, H - (inset + 14) * 2);
  g.clip();
  g.strokeStyle = look.cardBackLine;
  g.globalAlpha = 0.28;
  g.lineWidth = 1;
  for (let d = -H; d < W + H; d += 18) {
    g.beginPath(); g.moveTo(d, 0); g.lineTo(d + H, H); g.stroke();
    g.beginPath(); g.moveTo(d, H); g.lineTo(d + H, 0); g.stroke();
  }
  g.restore();

  g.globalAlpha = 1;
  g.fillStyle = look.cardBackLine;
  g.beginPath(); g.ellipse(W / 2, H / 2, 34, 34, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = look.cardBack;
  g.beginPath(); g.ellipse(W / 2, H / 2, 22, 22, 0, 0, Math.PI * 2); g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

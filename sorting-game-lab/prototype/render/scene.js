// render/scene.js — the three.js side. Reads core state, draws it, answers picks.
//
// Fixed camera, no controls: round one is one screen, no camera work. That is a
// deliberate constraint, not a shortcut — a lab wants the room legible in one shot
// so two runs can be compared by looking at them.
//
// This module owns every millimetre of geometry AND the rule that a slot's world
// position is derived from its (row, col), so core/ never learns what a shelf
// looks like. It reads `scene.look` and `scene.room`; it never reads placement
// rules, and it never decides a verdict.

import * as THREE from "./vendor/three.module.min.js";
import { buildDieKit, poseFor, materialFor } from "./dice.js";

const UP = new THREE.Vector3(0, 1, 0);

export function createView(canvas, world) {
  const { scene: data } = world;
  const room = data.room, rack = data.room.rack, look = data.look;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;

  const three = new THREE.Scene();
  three.background = new THREE.Color("#141922");
  three.fog = new THREE.Fog("#141922", 1.8, 4.2);
  // A metal with nothing to reflect renders black, so the whole point of having a
  // gloss collection next to a matte one dies without an environment. This is a
  // two-stop sky/ground gradient through PMREM — no addon, no asset, and enough
  // for copper to read as copper.
  three.environment = makeEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 20);
  camera.position.set(0, 1.35, 1.22);
  camera.lookAt(0, room.table.top + 0.035, -0.07);

  // ————————————————————————————— lighting —————————————————————————————
  three.add(new THREE.HemisphereLight("#cfdcee", "#3a2e21", 1.05));
  const key = new THREE.DirectionalLight("#fff4e2", 2.9);
  key.position.set(-0.55, 1.5, 0.55);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -0.8; sc.right = 0.8; sc.top = 0.8; sc.bottom = -0.8; sc.near = 0.2; sc.far = 3.2;
  key.shadow.bias = -0.0008;
  three.add(key);
  const fill = new THREE.DirectionalLight("#9fc0e8", 0.9);
  fill.position.set(0.9, 0.7, 0.9);
  three.add(fill);
  // Rim from behind the racks: the dice are read by SILHOUETTE (shape is the
  // identity), so the edge that separates a d12 from a d20 needs its own light.
  const rim = new THREE.DirectionalLight("#dce8ff", 1.1);
  rim.position.set(0.1, 0.9, -1.4);
  three.add(rim);

  // ————————————————————————————— the room —————————————————————————————
  const t = room.table;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshStandardMaterial({ color: "#1b212b", roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = room.floor;
  floor.receiveShadow = true;
  three.add(floor);

  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(t.w, t.thickness, t.d),
    new THREE.MeshStandardMaterial({ color: "#7d5f3e", roughness: 0.74 }));
  tableTop.position.set(t.cx, t.top - t.thickness / 2, t.cz);
  tableTop.receiveShadow = true;
  tableTop.castShadow = true;
  three.add(tableTop);

  const legMat = new THREE.MeshStandardMaterial({ color: "#4a3623", roughness: 0.8 });
  const legH = t.top - t.thickness;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.026, legH, 0.026), legMat);
    leg.position.set(t.cx + sx * (t.w / 2 - 0.035), legH / 2, t.cz + sz * (t.d / 2 - 0.035));
    leg.castShadow = true;
    three.add(leg);
  }

  // ——————————————————————— containers, slots, labels ———————————————————————
  // A slot's world position comes from (row, col) and the rack pitch. Row 0 is the
  // BOTTOM shelf, so slot order runs bottom-left to top-right — matching the
  // row-major order core/containers.js assigns, which is the order a run occupies.
  function slotPos(container, slot, out = new THREE.Vector3()) {
    const w = container.cols * rack.slotPitch;
    return out.set(
      container.pose.x - w / 2 + (slot.col + 0.5) * rack.slotPitch,
      t.top + rack.board + slot.row * rack.rowPitch,
      container.pose.z);
  }

  const slotMeshes = [];   // { container, slot, mesh }
  const boardMat = new THREE.MeshStandardMaterial({ color: "#8a6a45", roughness: 0.65 });
  const postMat = new THREE.MeshStandardMaterial({ color: "#5d452c", roughness: 0.7 });

  for (const container of world.containers) {
    const w = container.cols * rack.slotPitch + 0.02;
    const group = new THREE.Group();
    three.add(group);

    for (let r = 0; r < container.rows; r += 1) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(w, rack.board, rack.depth), boardMat);
      board.position.set(container.pose.x, t.top + rack.board / 2 + r * rack.rowPitch, container.pose.z);
      board.castShadow = true; board.receiveShadow = true;
      group.add(board);
    }
    // Side posts, so a two-tier rack reads as one object rather than two planks.
    const postH = (container.rows - 1) * rack.rowPitch + rack.board + 0.014;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(rack.post, postH, rack.depth), postMat);
      post.position.set(container.pose.x + sx * (w / 2 - rack.post / 2), t.top + postH / 2, container.pose.z);
      post.castShadow = true;
      group.add(post);
    }

    // One pickable pad per slot. Kept thin and nearly flat so it reads as a mark
    // on the shelf rather than an object sitting in it.
    const pos = new THREE.Vector3();
    for (const slot of container.slots) {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(rack.slotPitch * 0.36, rack.slotPitch * 0.36, 0.0016, 20),
        new THREE.MeshStandardMaterial({ color: "#c9ad86", roughness: 0.9, transparent: true, opacity: 0.5 }));
      slotPos(container, slot, pos);
      pad.position.set(pos.x, pos.y + 0.0012, pos.z);
      pad.receiveShadow = true;
      pad.userData = { kind: "slot", containerId: container.id, slotIndex: slot.index };
      group.add(pad);
      slotMeshes.push({ container, slot, mesh: pad });
    }

    group.add(makeLabel(container.collectionName || container.id, container.pose.x,
      t.top + (container.rows - 1) * rack.rowPitch + 0.052, container.pose.z));
  }

  // ————————————————————————————— the dice —————————————————————————————
  const kit = buildDieKit(data.dice);
  const dieMeshes = new Map();   // itemId -> mesh
  for (const item of world.il.items) {
    const entry = kit.get(item.name);
    const mesh = new THREE.Mesh(entry.geometry, materialFor(look, item, item.name));
    mesh.castShadow = true;
    mesh.userData = { kind: "die", itemId: item.id };
    three.add(mesh);
    dieMeshes.set(item.id, mesh);
  }

  // ———————————————————————— per-frame state sync ————————————————————————
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const heldPoint = new THREE.Vector3();

  function sync() {
    for (const item of world.il.items) {
      const mesh = dieMeshes.get(item.id);
      const entry = kit.get(item.name);
      const body = world.physics.byId.get(item.id);

      if (world.held.id === item.id) {
        // Held: lifted above the cursor's ground point, slowly turning so the
        // silhouette (which IS the identity) can be read from one angle.
        mesh.position.copy(heldPoint).add(new THREE.Vector3(0, 0.075, 0));
        mesh.quaternion.copy(poseFor(entry, { ...body, asleep: false, active: true, spin: performance.now() * 0.0012 }, q));
        mesh.visible = true;
        continue;
      }

      const placed = findSlotOf(item.id);
      if (placed) {
        slotPos(placed.container, placed.slot, v);
        mesh.position.set(v.x, v.y + entry.spec.radius, v.z);
        mesh.quaternion.copy(poseFor(entry, body, q));
        mesh.visible = true;
        continue;
      }

      mesh.position.set(body.x, body.y, body.z);
      mesh.quaternion.copy(poseFor(entry, body, q));
      mesh.visible = true;
    }
  }

  function findSlotOf(itemId) {
    for (const c of world.containers) {
      for (const s of c.slots) if (s.occupant === itemId) return { container: c, slot: s };
    }
    return null;
  }

  // ————————————————————————— picking + highlight —————————————————————————
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  // The plane the cursor is projected onto while carrying something. Table height,
  // so a held die tracks the surface it would land on.
  const carryPlane = new THREE.Plane(UP.clone(), -(t.top));

  function setPointer(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.x = ((clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    raycaster.ray.intersectPlane(carryPlane, heldPoint);
  }

  /** What is under the cursor: a die, a slot, the table, or nothing. */
  function pickUnderPointer() {
    const targets = [];
    for (const [id, m] of dieMeshes) if (m.visible && world.held.id !== id) targets.push(m);
    for (const s of slotMeshes) if (!s.slot.occupant) targets.push(s.mesh);
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length) return { ...hits[0].object.userData, point: hits[0].point };
    const hit = raycaster.intersectObject(tableTop, false);
    if (hit.length) return { kind: "table", point: hit[0].point };
    return { kind: "none", point: heldPoint.clone() };
  }

  let hovered = null;
  /**
   * Tint the slot pads with what WOULD happen — but only using verdicts the
   * feedback dial actually enables. When `right-container-wrong-slot` is switched
   * off, the hover stops distinguishing them too, because the hover is the same
   * information channel as the placement report and must not leak past it.
   */
  function updateHighlight(hit) {
    for (const s of slotMeshes) {
      const on = hovered && hovered.containerId === s.container.id && hovered.slotIndex === s.slot.index;
      s.mesh.material.opacity = s.slot.occupant ? 0.0 : (on ? 0.95 : 0.5);
    }
    hovered = hit && hit.kind === "slot" ? hit : null;
    if (!hovered) return;
    const target = slotMeshes.find((s) => s.container.id === hovered.containerId && s.slot.index === hovered.slotIndex);
    if (!target) return;
    target.mesh.material.opacity = 0.95;
    const said = world.held.id ? (world.peek(hovered.containerId, hovered.slotIndex) || {}).said : null;
    target.mesh.material.color.set(
      said === "home" ? "#6fd39a"
        : said === "right-container-wrong-slot" ? "#e8c162"
          : said === "wrong-container" ? "#e0715c"
            : said === "not-home" ? "#c98f6a"
              : "#e6d3b2");
  }

  function resize() {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function render() { renderer.render(three, camera); }

  return { renderer, three, camera, sync, render, resize, setPointer, pickUnderPointer, updateHighlight,
           slotPos, heldPoint, dieMeshes };
}

/**
 * A tiny sky/ground gradient as a prefiltered environment.
 *
 * Eight pixels wide by sixty-four tall, stretched equirectangularly: metals get a
 * bright band above and a dark one below, which is all a reflection needs to read
 * as metal. Built here rather than loaded, so the prototype keeps its no-assets
 * promise and the page has nothing to 404 on.
 */
function makeEnvironment(renderer) {
  const c = document.createElement("canvas");
  c.width = 8; c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.00, "#eaf2fb");
  grad.addColorStop(0.46, "#93a3b6");
  grad.addColorStop(0.54, "#584634");
  grad.addColorStop(1.00, "#1b1611");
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
 * A shelf's collection label, drawn to a canvas texture.
 *
 * `reveals: ["collection"]` in the data says the shelf tells you WHICH collection
 * it holds and nothing else — not how many series live there, not how long they
 * are. This label is that promise, rendered.
 */
function makeLabel(text, x, y, z) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 96;
  const g = c.getContext("2d");
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = "#f0e6d4";
  g.font = "600 54px 'Segoe UI', system-ui, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.position.set(x, y, z);
  sprite.scale.set(0.19, 0.036, 1);
  return sprite;
}

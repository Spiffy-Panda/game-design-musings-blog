// app.js — wiring. Loads the scene, runs the loop, turns input into the two verbs.
//
// Round one's whole interaction budget:
//   left click a die      pick it up (from the table, the floor, or out of a slot)
//   left click a slot     place the held die there — right or wrong, it goes in
//   right click           put the held die back on the table, where physics takes it
//
// No throwing, no toolkit, no hand bigger than one. Right-click is wired here
// rather than left for later, because three.js does no input at all and the button
// has to be claimed explicitly: `contextmenu` is cancelled and `pointerdown` reads
// `button === 2`. (There are no OrbitControls to fight over it — the camera is
// fixed, which is also why none are loaded.)

import { createWorld } from "./core/world.js";
import { createView } from "./render/scene.js";

const $ = (id) => document.getElementById(id);

const VERDICT_COPY = {
  "home": ["home", "#6fd39a"],
  "right-container-wrong-slot": ["right shelf, wrong slot", "#e8c162"],
  "wrong-container": ["wrong shelf", "#e0715c"],
  "not-home": ["not home", "#c98f6a"],
};

async function main() {
  const canvas = $("stage");
  let scene;
  try {
    // Served over http, not opened from file://, because ES modules and fetch both
    // need an origin. utils/python/serve_prototype.py --root is the way in.
    const res = await fetch("./data/scene.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    scene = await res.json();
  } catch (err) {
    fail(`could not load data/scene.json — ${err.message}. Serve this folder over http rather than opening it from disk.`);
    return;
  }

  let world, view;
  try {
    world = createWorld(scene);
    world.scatter();
    view = createView(canvas, world);
  } catch (err) {
    fail(`scene failed to build — ${err.message}`);
    console.error(err);
    return;
  }

  buildHud(world);

  // ————————————————————————————— input —————————————————————————————
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  let hit = { kind: "none" };
  canvas.addEventListener("pointermove", (e) => {
    view.setPointer(e.clientX, e.clientY);
    hit = view.pickUnderPointer();
    view.updateHighlight(hit);
    canvas.style.cursor = hit.kind === "die" || hit.kind === "slot" ? "pointer" : "default";
  });

  canvas.addEventListener("pointerdown", (e) => {
    view.setPointer(e.clientX, e.clientY);
    hit = view.pickUnderPointer();

    if (e.button === 2) {
      // Right click: release whatever is held onto the table. Released, not
      // thrown — it is dropped from a few centimetres with no spin imparted.
      if (world.held.id) {
        const p = view.heldPoint;
        world.dropAt(p.x, p.z);
        say(null, "put back on the table");
        refresh(world);
      }
      return;
    }
    if (e.button !== 0) return;

    if (world.held.id && hit.kind === "slot") {
      const r = world.placeAt(hit.containerId, hit.slotIndex);
      if (r.ok) { say(r.said, `${r.item.name} · ${r.item.seriesTitle}`); refresh(world); }
      return;
    }
    if (!world.held.id && hit.kind === "die") {
      const r = world.pick(hit.itemId);
      if (r.ok) { say(null, `holding ${r.item.name} · ${r.item.seriesTitle} (${r.from})`); refresh(world); }
      return;
    }
    if (world.held.id && (hit.kind === "table" || hit.kind === "none")) {
      const p = hit.point || view.heldPoint;
      world.dropAt(p.x, p.z);
      say(null, "put back on the table");
      refresh(world);
    }
  });

  $("btn-reset").addEventListener("click", () => {
    for (const c of world.containers) for (const s of c.slots) s.occupant = null;
    world.held.id = null;
    world.journal.length = 0;
    for (const b of world.physics.bodies) { b.active = true; b.asleep = false; }
    world.physics.bodies.length = 0;
    world.physics.byId.clear();
    world.scatter();
    say(null, "table reset");
    refresh(world);
  });

  // ————————————————————————————— the loop —————————————————————————————
  let last = performance.now();
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    world.physics.advance(dt);
    view.resize();
    view.sync();
    view.render();
    $("settled").textContent = world.physics.settled() ? "settled" : "moving";
    $("settled").style.color = world.physics.settled() ? "var(--ink3)" : "var(--accent2)";
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  refresh(world);
  window.__sgl = { world, view };   // for headless checks and console poking
}

// ————————————————————————————— HUD —————————————————————————————

function buildHud(world) {
  const rules = world.rules;
  $("subject").textContent = world.scene.subject.name;
  $("rules").textContent =
    `${rules.unit} claims a ${rules.span} run · order ${rules.order} · ${rules.scope} · reserve ${rules.reserve}`;

  const fit = world.fit;
  $("fit").textContent = `${fit.slots} slots / ${fit.items} ${world.il.vocab.items}` + (fit.exact ? " — exact" : " — MISMATCH");
  $("fit").style.color = fit.exact ? "var(--ink3)" : "var(--bad)";

  // The feedback dial, live. Unticking a verdict makes it collapse to "not home"
  // everywhere it would have been reported — including the hover preview, which is
  // the same information channel and must not out-report the placement itself.
  const host = $("verdicts");
  for (const v of ["home", "right-container-wrong-slot", "wrong-container"]) {
    const id = `v-${v}`;
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox"; cb.id = id; cb.checked = world.feedback.verdicts.includes(v);
    cb.addEventListener("change", () => {
      const set = new Set(world.feedback.verdicts);
      if (cb.checked) set.add(v); else set.delete(v);
      world.feedback.verdicts = ["home", "right-container-wrong-slot", "wrong-container"].filter((k) => set.has(k));
    });
    label.append(cb, document.createTextNode(" " + (VERDICT_COPY[v] || [v])[0]));
    host.appendChild(label);
  }

  // Set-size ambiguity, measured from the IL rather than asserted. With one
  // item-set in play this is zero, which is a fact about the subject: this scene
  // cannot exercise the guess-the-run-length rule at all.
  const amb = world.ambiguity();
  let ambiguous = 0, total = 0;
  for (const c of world.il.collections) {
    const m = amb.get(c.id);
    for (const s of c.series) for (const n of s.itemNames) { total += 1; if ((m.get(n) || []).length > 1) ambiguous += 1; }
  }
  $("ambiguity").textContent = ambiguous === 0
    ? `0 of ${total} — one run length in play, nothing to guess`
    : `${ambiguous} of ${total} items ambiguous`;
}

function refresh(world) {
  const s = world.score();
  $("score").textContent = `${s.home} home · ${s.placed} placed · ${s.total} total`;
  const held = world.held.id ? world.il.byId.get(world.held.id) : null;
  $("held").textContent = held ? `${held.name} — ${held.seriesTitle}, ${world.il.collectionById.get(held.collectionId).name}` : "empty";
  $("held").style.color = held ? "var(--ink)" : "var(--ink3)";
}

function say(verdict, detail) {
  const [copy, colour] = VERDICT_COPY[verdict] || [null, "var(--ink2)"];
  $("verdict").textContent = copy || "—";
  $("verdict").style.color = copy ? colour : "var(--ink3)";
  $("detail").textContent = detail || "";
}

function fail(msg) {
  const el = $("boot");
  el.hidden = false;
  el.textContent = msg;
  el.style.borderLeftColor = "var(--bad)";
}

main();

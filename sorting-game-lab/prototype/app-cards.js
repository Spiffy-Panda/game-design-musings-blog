// app-cards.js — Room 02's wiring: load, loop, input, HUD, telemetry.
//
// THE INTERACTION BUDGET, COMPLETE.
//
//   click a card                it joins the HAND, on top — capped at ten
//   shift-click a card          open the card preview; the card does not move
//   press and DRAG a card       lift it and move it; release drops or files it
//   release over a pile         it lands on TOP of it — a table pile is scatter
//   release over a POCKET       it files into that binder, right or wrong
//   drag over the hand          the hand opens a gap where the card would go
//   Q                           file the hand's top card wherever the pointer aims
//   shift-Q                     put the whole hand down as one pile, in order
//   [ / ]                       turn the pages of the binder under the pointer
//   right-DRAG                  pan IN THE PLANE OF THE TABLE
//   right-click                 set the carried card down dead (no throw)
//   middle-drag                 orbit · shift+middle-drag pans in the camera plane
//   wheel                       dolly — or scroll the hand, or turn a binder's pages
//   F                           flip the card under the pointer
//   Tab                         hand: fanned out, or collapsed to the top card
//   S / M / X                   square a pile up · mess it · spill it into singles
//   G / D / R                   gather · re-deal · reset the view
//   \                           drop a footage sync marker
//
// EVERY ONE OF THOSE IS BOUND BY event.code, NOT event.key — see KEYS below.
//
// THE PLAIN GESTURE IS THE COMMON ONE (Panda, 2026-08-20: *"swap shift click and
// click, shift click should inspect and click should pickup"*). Picking a card up is
// what you do four hundred times in a run; looking closely at one is what you do when
// something surprises you. Those were the wrong way round — inspect on the bare click,
// pickup behind a modifier — which reads as the left button being broken, because the
// obvious gesture produced a modal overlay instead of the obvious result.
//
// CLICK IS NOT A SHORT DRAG. The grab does not start on pointerdown; it starts on
// the first pointermove that passes a few pixels while the button is held. So a
// click never disturbs the card it takes, and there is nothing to undo when the
// gesture turns out to have been a click. Doing it the other way — grab, then put it
// back if it was a click — is the same thing with a visible twitch in it. The right
// button now works the same way: it pans only once the pointer has actually moved, so
// a right CLICK is still "set that down dead".
//
// SHIFT NO LONGER DIVERTS A DRAG. It selects INSPECT, and inspecting is a click-only
// verb — you cannot drag a close look at something. So shift-drag is just a drag.

import { createCardWorld } from "./core/cardworld.js";
import { createCardView } from "./render/cardroom.js";
import { loadAtlas } from "./render/atlas.js";
import { makeTelemetry } from "./core/telemetry.js";

const $ = (id) => document.getElementById(id);
const DRAG_PX = 5;

// KEYS ARE BOUND BY CODE, NOT BY CHARACTER.
//
// `event.key` is what the layout produced; `event.code` is which physical key was
// pressed. Panda types Dvorak, so binding "s" would put square-up under the key
// labelled O on a QWERTY keycap and move every shortcut somewhere else the moment the
// layout changes. `event.code` names the position — `KeyS` is the key one to the right
// of A on every layout — so the shortcuts stay where the fingers are.
//
// The cost is that the HUD's key legend is a QWERTY drawing of the keyboard. That is
// the right trade: the legend is read a few times and the keys are pressed hundreds.
const KEYS = {
  dropTop: "KeyQ",             // shift: put the whole hand down as a pile
  tidy: "KeyS",
  mess: "KeyM",
  spill: "KeyX",
  gather: "KeyG",
  deal: "KeyD",
  view: "KeyR",
  flip: "KeyF",
  hand: "Tab",
  clap: "Backslash",
  pagePrev: "BracketLeft",
  pageNext: "BracketRight",
  close: "Escape",
};

async function main() {
  const canvas = $("stage");

  let data;
  try {
    const res = await fetch("./data/table.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    data = await res.json();
  } catch (err) {
    return fail(`could not load data/table.json — ${err.message}. This page must be served over http.`);
  }

  let atlas;
  try {
    atlas = await loadAtlas(new URL(data.atlas.manifest, location.href).href, data.atlas.baseLevel);
  } catch (err) {
    return fail(
      `could not load the card atlas — ${err.message}\n\n` +
      `The atlas lives in sorting-game-lab/_local/, which is OUTSIDE the prototype folder, so this ` +
      `page needs the server rooted one level up:\n\n` +
      `    py utils/python/serve_prototype.py --root sorting-game-lab\n\n` +
      `then open /prototype/table.html. If the folder is missing entirely, rebuild it with ` +
      `utils/python/build_sprite_atlas.py.`);
  }

  // The colour index. Optional by design: without it every key is unmatched, every
  // card reads as colourless, and the room still runs — it just has one binder doing
  // all the work. The atlas knows a key and a UV rect; colour lives in the corpus XML,
  // and utils/python/build_card_index.py is what joins the two.
  const corpus = await loadIndex(data.atlas.index, atlas.keys);
  if (!corpus.hasIndex) {
    warn(`no colour index at ${data.atlas.index} — every card will read as colourless. ` +
      `Build one with:\n    py utils/python/build_card_index.py --xml <cube.xml> --atlas <atlas.json>`);
  }

  const log = makeTelemetry({ includeKeys: !!(data.telemetry && data.telemetry.includeKeys) });

  let world, view;
  try {
    world = createCardWorld(data, corpus, (type, fields) => log.event(type, fields));
    // The deck exists before the view does: an InstancedMesh is allocated for a fixed
    // count, so building the view against an empty world would allocate nothing.
    world.makeCards(data.presets[0].distinct, data.presets[0].copies);
    view = createCardView(canvas, world, atlas);
  } catch (err) {
    console.error(err);
    return fail(`room failed to build — ${err.message}`);
  }

  window.__sgl2 = { world, view, atlas, log, corpus };

  let currentPreset = data.presets[0];
  buildHud(world, view, atlas, log);
  startSession(currentPreset);

  // ————————————————————————————— input —————————————————————————————
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  let hit = { kind: "none" };
  let press = null;          // { id, x, y, cardId, button, shift, dragging }

  function repick(e) {
    view.setPointer(e.clientX, e.clientY);
    hit = view.pickUnderPointer();
    return hit;
  }

  canvas.addEventListener("pointerdown", (e) => {
    repick(e);

    if (e.button === 1) {                                  // middle: camera
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, camera: true, pan: e.shiftKey };
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      e.preventDefault();
      return;
    }
    if (e.button === 2) {
      // RIGHT-DRAG PANS IN THE PLANE OF THE TABLE (Panda, 2026-08-20). Not the camera
      // plane — `view.pan` slides along the camera's own right/up, so a tilted view
      // drifts the table up and down the screen while you are trying to move ACROSS it.
      // The table is the thing being worked on and it is flat, so the drag should be
      // flat too. Middle-drag keeps the camera-plane pan; both exist because they are
      // genuinely different moves.
      //
      // Deferred to pointermove, like the card grab: a right CLICK still means "set the
      // carried card down dead". `ox/oy` keep the ORIGIN so the threshold is measured
      // from where the press began, not from the last move.
      press = {
        id: e.pointerId, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY,
        camera: true, tablePan: true, dragging: false,
      };
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      e.preventDefault();
      return;
    }
    if (e.button !== 0) return;

    if (world.carry.cardId) { doRelease(); return; }
    if (hit.kind !== "card") {
      // Left-drag on empty table also orbits: without a middle button there would
      // otherwise be no way to move the camera at all.
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, camera: true, pan: e.shiftKey };
      try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
      return;
    }

    press = {
      id: e.pointerId, x: e.clientX, y: e.clientY,
      cardId: hit.cardId, shift: e.shiftKey, dragging: false,
    };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (press && press.camera) {
      const dx = e.clientX - press.x, dy = e.clientY - press.y;
      press.x = e.clientX; press.y = e.clientY;
      if (press.tablePan) {
        // Promote to a drag only once it has moved, so the right CLICK survives.
        if (!press.dragging &&
            Math.hypot(e.clientX - press.ox, e.clientY - press.oy) < DRAG_PX) return;
        press.dragging = true;
        view.panTable(dx, dy);
        return;
      }
      if (press.pan || e.shiftKey) view.pan(dx, dy); else view.orbit(dx, dy);
      return;
    }

    repick(e);

    // Promote a held press into a drag once it has actually moved. Shift does NOT
    // divert this any more: shift means "inspect", and inspecting is a click-only verb,
    // so a shift-drag is simply a drag.
    if (press && press.cardId && !press.dragging) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_PX) return;
      press.dragging = true;
      const r = world.grab(press.cardId);
      if (!r.ok) { press = null; return; }
      say(`carrying ${short(r.card.key)}`);
    }

    if (world.carry.cardId) {
      world.carryTo(view.groundPoint.x, view.groundPoint.z);
      // The hand lives in camera space, so "over the hand" is a screen question the
      // renderer answers and core cannot. Re-asserted every move; cleared every frame.
      world.aimAtHand(hit.kind === "card" && hit.inHand ? hit.handOrdinal : -1);
      view.setHover(null);
      canvas.style.cursor = "grabbing";
    } else {
      view.setHover(hit.kind === "card" ? hit.cardId : null);
      canvas.style.cursor = hit.kind === "card" ? "grab" : "default";
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    const p = press;
    press = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* already gone */ }
    if (!p) return;
    if (p.camera) {
      // A right press that never moved is a right CLICK: set the carried card down
      // dead. Panning consumed the button's press, not its click.
      if (p.tablePan && !p.dragging && world.carry.cardId) {
        const keep = world.feel.throwScale;
        world.feel.throwScale = 0;                          // no throw, just put it down
        world.release();
        world.feel.throwScale = keep;
        say("set down");
      }
      return;
    }

    if (!p.dragging && p.cardId) {
      // The plain click is the one you do four hundred times, so it is the pickup.
      if (p.shift) {
        openPreview(p.cardId);                              // a close look; nothing moves
      } else {
        const r = world.toHand(p.cardId);
        say(r.ok ? `to hand — ordinal ${r.ordinal} of ${r.size}`
          : `hand is full at ${r.size} — put something down first`);
      }
      return;
    }
    if (world.carry.cardId) doRelease();
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    repick(e);
    if (hit.kind === "card" && hit.inHand) {
      const at = world.scrollHand(e.deltaY > 0 ? 1 : -1);
      say(`hand window from ordinal ${at}`);
    } else if (hit.kind === "binder") {
      // Over a binder the wheel turns its pages. Dollying the camera while pointing at
      // the thing you want to look inside is the less useful of the two readings.
      const b = world.binderById.get(hit.binderId);
      const at = world.turnPage(hit.binderId, e.deltaY > 0 ? 1 : -1);
      say(`${b.label} — page ${at + 1} of ${b.pages}`);
    } else {
      view.dolly(e.deltaY);
    }
  }, { passive: false });

  /**
   * What just happened to a filed card, in one line.
   *
   * Three different events wear the same verb now and they are not the same move:
   * opening a bin for a face the binder has never seen, adding to a playset that is
   * already there, and completing one. The line says which, and says the bin it landed
   * in whenever that is NOT the bin the player aimed at.
   */
  function sayFiled(r) {
    const n = `${r.depth + 1}/${r.binder.playset}`;
    const head = r.complete ? `playset complete in ${r.binder.label}`
      : r.joined ? `joined its playset in ${r.binder.label} — ${n}`
        : `opened a bin in ${r.binder.label}`;
    const moved = r.bumped ? ` (that bin was taken — bin ${r.slot})` : "";
    return `${head}${moved} — ${r.verdict}`;
  }

  function doRelease() {
    const r = world.release();
    if (r && r.stillCarrying) say(`hand is full at ${world.hand.size} — still carrying`);
    else if (r && r.verdict) say(sayFiled(r));
    else if (r && r.filed) say(`filed into ${r.filed} at ordinal ${r.ordinal}`);
    else if (r && r.joined) say(`joined ${r.pile} — now ${world.piles.get(r.pile).size} cards`);
    else say("dropped");
    world.assertNoHoles();
    world.assertOnePlace();
  }

  // ————————————————————————— the card preview —————————————————————————
  // An overlay. The card keeps its place in the world and in its pile — nothing moves
  // and nothing is reordered. Any click outside exits.
  //
  // It draws the ORIGINAL image, not the atlas tile. A tile is 176x240 and this is
  // ~500 px tall, so the atlas could only ever hand it a 2x upscale — which is what
  // "it doesn't seem to use level 0" was actually seeing: level 0 IS the tile, and the
  // tile is small. The sources are 375x523. The atlas bitmap remains the fallback, so
  // a missing or misconfigured source directory costs sharpness and nothing else.
  const overlay = $("preview");
  const sourceCache = new Map();

  async function sourceImage(key) {
    if (sourceCache.has(key)) return sourceCache.get(key);
    const dir = data.atlas.sources;
    const file = atlas.fileOf(key);
    if (!dir || !file) return null;
    const p = fetch(new URL(dir + encodeURIComponent(file), location.href).href, { cache: "force-cache" })
      .then((r) => (r.ok ? r.blob().then(createImageBitmap) : null))
      .catch(() => null);
    sourceCache.set(key, p);
    return p;
  }

  async function openPreview(cardId) {
    const c = world.byId.get(cardId);
    if (!c) return;

    const pile = world.pileOf(cardId);
    const book = world.binderOf(cardId);
    $("preview-name").textContent = c.key;
    // A filed card is in a bin, not a pile, and a bin has no ordinal — it has a playset
    // count. Before the bin rewrite this line said "not in a pile" for every card in a
    // binder, which was true and useless.
    $("preview-where").textContent = book
      ? `${book.label} · bin ${book.slotOf(cardId)} · ${book.binOf(cardId).cards.length} of ${book.playset}`
      : pile
        ? `${pile.kind === "hand" ? "in hand" : pile.id} · ordinal ${pile.ordinalOf(cardId)} of ${pile.size}`
        : "not in a pile";
    overlay.hidden = false;

    const full = await sourceImage(c.key);
    if (overlay.hidden) return;                    // closed while the source loaded

    let img, sx, sy, sw, sh;
    if (full) {
      img = full; sx = 0; sy = 0; sw = full.width; sh = full.height;
    } else {
      img = atlas.images[0];
      const uv = atlas.uvOf(c.key);
      if (!uv || !img) return;
      sx = uv.u0 * img.width; sy = uv.v0 * img.height;
      sw = (uv.u1 - uv.u0) * img.width; sh = (uv.v1 - uv.v0) * img.height;
    }

    const cv = $("preview-canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const h = Math.min(window.innerHeight * 0.82, 900);
    const w = h * (sw / sh);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = `${Math.round(w)}px`; cv.style.height = `${Math.round(h)}px`;
    const g = cv.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    cv.dataset.source = full ? "original" : "atlas";
  }
  function closePreview() { overlay.hidden = true; }
  overlay.addEventListener("pointerdown", (e) => {
    if (e.target.closest("#preview-card")) return;          // clicks on the card itself stay
    closePreview();
  });

  // ————————————————————————————— keys —————————————————————————————
  /**
   * Where a keyboard verb is pointed.
   *
   * Q files the hand's top card, and "where" is wherever the pointer is: a binder
   * pocket if it is over one, a spot on the table if it is not. The mouse chooses the
   * destination and the keyboard commits it, which is what makes filing four hundred
   * cards one keystroke each instead of a drag each.
   */
  function currentAim() {
    if (hit.kind === "binder") {
      // NOT `hit.slot >= 0`. A hit on the binder's header band names no bin and reports
      // -1, and the first version fell through to the table on that — so aiming at a
      // binder's own label and pressing Q threw the card back on the heap. Pointing at a
      // binder is intent; which bin is a detail, and -1 is a legal answer the binder
      // resolves for itself ("its own playset, or the first free bin").
      return { binderId: hit.binderId, slot: hit.slot };
    }
    if (hit.kind === "card") {
      // Aiming at a card that is already filed means "that bin". Which is exactly right
      // for a playset: point at the two copies already in the binder and the third joins
      // them. It would have anyway — the key lookup wins — but the aim should not have
      // to rely on that.
      const b = world.binderOf(hit.cardId);
      if (b) return { binderId: b.id, slot: b.slotOf(hit.cardId) };
    }
    return { x: view.groundPoint.x, z: view.groundPoint.z };
  }

  window.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.code === KEYS.close) { closePreview(); return; }
    if (!overlay.hidden) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;      // leave browser shortcuts alone

    const code = e.code;

    if (code === KEYS.hand) {
      e.preventDefault();
      const open = world.toggleHandSpread();
      say(open ? "hand fanned" : "hand collapsed to the top card");
      log.event("hand-spread", { fanned: open });
      return;
    }

    if (code === KEYS.clap) {
      e.preventDefault();
      clap(e.shiftKey ? "shift-clap" : "clap");
      return;
    }

    // Q — the filing key, and the one this room is now built around.
    if (code === KEYS.dropTop) {
      e.preventDefault();
      if (world.hand.size === 0) { say("the hand is empty"); return; }
      if (e.shiftKey) {
        const r = world.dropHandAsPile(currentAim());
        say(r.ok ? `put the hand down — a pile of ${r.count}` : (r.why || "nothing to put down"));
      } else {
        const r = world.dropTop(currentAim());
        if (!r.ok) say(r.why || "could not put it down");
        else if (r.verdict) say(sayFiled(r));
        else say(`dropped the top card · hand ${world.hand.size}`);
      }
      world.assertOnePlace();
      return;
    }

    if (code === KEYS.pagePrev || code === KEYS.pageNext) {
      const b = hit.kind === "binder" ? world.binderById.get(hit.binderId)
        : hit.kind === "card" ? world.binderOf(hit.cardId) : null;
      if (!b) { say("point at a binder to turn its pages"); return; }
      const at = world.turnPage(b.id, code === KEYS.pageNext ? 1 : -1);
      say(`${b.label} — page ${at + 1} of ${b.pages}`);
      return;
    }

    if (code === KEYS.tidy && hit.kind === "card") {
      const p = world.pileOf(hit.cardId);
      if (p) { world.tidy(p.id); say(`squared ${p.id} up — ${p.size} cards, ordinals 0..${p.size - 1}`); }
    } else if (code === KEYS.spill && hit.kind === "card") {
      const p = world.pileOf(hit.cardId);
      if (p && p.kind !== "hand") { const r = world.spill(p.id); say(`spilled — ${r.count} singles`); }
      else say(p ? "that is the hand" : "not in a pile");
    } else if (code === KEYS.mess && hit.kind === "card") {
      const p = world.pileOf(hit.cardId);
      if (p) { world.mess(p.id); say(`messed ${p.id} up`); }
    } else if (code === KEYS.flip && hit.kind === "card") {
      world.flip(hit.cardId); say("flipped");
      log.event("flip", { cardId: hit.cardId });
    } else if (code === KEYS.gather) { world.gather(); say("gathered"); }
    else if (code === KEYS.deal) { log.event("redeal", { preset: currentPreset.id }); dealPreset(currentPreset); }
    else if (code === KEYS.view) { view.resetView(); say("view reset"); }
  });

  // ————————————————————————————— presets —————————————————————————————
  function dealPreset(p) {
    currentPreset = p;
    const want = p.distinct * Math.max(1, p.copies || 1);
    if (world.cards.length !== want) {
      world.makeCards(p.distinct, p.copies || 1);
      view.rebuild();
    }
    world.deal({ mode: p.deal || "grid", spread: p.spread });
    say(`dealt ${world.cards.length} — ${p.label}`);
  }
  $("presets").addEventListener("click", (e) => {
    const id = e.target.getAttribute("data-preset");
    if (!id) return;
    const p = data.presets.find((x) => x.id === id);
    log.event("preset", { preset: p.id, distinct: p.distinct, copies: p.copies || 1, deal: p.deal });
    dealPreset(p);
  });

  /**
   * Begin a logged run. Everything before this point is loading; everything after is
   * the playthrough, and the two clocks in the log start here.
   */
  function startSession(p) {
    log.start({
      room: "sorting-game-lab / Room 02 — the card table",
      preset: p.id,
      distinct: p.distinct,
      copies: p.copies || 1,
      deal: p.deal || "grid",
      handLimit: world.handLimit(),
      binders: world.binders.map((b) => b.bucket),
      seed: data.room.seed,
      corpus: { count: atlas.info.count, indexed: corpus.hasIndex, unmatched: corpus.unmatched },
      table: { w: world.table.w, d: world.table.d, breathing: +world.breathing.toFixed(4) },
      viewport: { w: canvas.clientWidth, h: canvas.clientHeight, dpr: window.devicePixelRatio || 1 },
    });
    dealPreset(p);
    say("session started — the log is recording");
  }

  // ——————————————————————— the footage sync marker ———————————————————————
  //
  // Two devices, because they answer two different questions when you sit down with the
  // OBS capture and the play log side by side.
  //
  // THE PULSE is a square that flips black/white every `pulseMs`, driven off the render
  // clock. Scrub anywhere in the footage and you can read elapsed time off it, and any
  // drift between the video's clock and performance.now() shows up as the flips sliding
  // against the log's `t`. The frame counter beside it makes a single paused frame
  // self-identifying — no counting flips back to the start.
  //
  // THE CLAP is a whole-screen flash lasting exactly `flashFrames` frames, fired by a
  // key or a button, that writes a `sync` event naming the first flashed frame. That is
  // the frame you cut against. It is deliberately unmistakable: at 60 fps three frames
  // is 50 ms, long enough to survive a re-encode and short enough not to be mistaken
  // for a scene change.
  const syncCfg = { visible: true, pulseMs: 1000, flashFrames: 3, size: 84, digits: true,
    ...(data.sync || {}) };
  const syncEl = $("sync");
  const syncPulse = $("sync-pulse");
  const syncDigits = $("sync-digits");
  const syncFlash = $("sync-flash");
  let flashLeft = 0;
  let clapNo = 0;

  if (syncEl) {
    syncEl.style.setProperty("--sync-size", `${syncCfg.size}px`);
    syncEl.hidden = !syncCfg.visible;
    if (!syncCfg.digits && syncDigits) syncDigits.hidden = true;
  }

  /**
   * TWO FRAME NUMBERS, AND THE DIFFERENCE MATTERS.
   *
   * `frame` on any event is the last frame that finished before it — that is what the
   * telemetry stamps automatically and it is right for everything else. But a clap is
   * fired from a key handler, which runs BETWEEN frames, so the first frame that
   * actually draws white is the next one. Measured: marker at frame 5991, white on
   * 5992–5994.
   *
   * `flashFrame` is that first white frame, and it is the number to cut footage
   * against. Logging only `frame` would put every cut one frame early — 17 ms, which
   * is invisible on its own and becomes a systematic bias across a whole session.
   */
  function clap(label) {
    clapNo += 1;
    flashLeft = Math.max(1, syncCfg.flashFrames);
    const e = log.marker(label || `clap-${clapNo}`, {
      clap: clapNo,
      flashFrame: log.frame + 1,
      flashFrames: flashLeft,
      wallPrecise: new Date().toISOString(),
      census: briefCensus(),
    });
    say(`sync marker ${clapNo} — flash on frame ${e.flashFrame}, t=${(e.t / 1000).toFixed(3)}s`);
    const el = $("sync-last");
    if (el) el.textContent = `#${clapNo} · frame ${e.flashFrame} · ${(e.t / 1000).toFixed(3)} s`;
    return e;
  }

  function briefCensus() {
    const c = world.census();
    return { loose: c.loose, hand: c.hand, filed: c.filed, home: c.home, wrong: c.wrong, piles: c.piles };
  }

  // ————————————————————————————— the loop —————————————————————————————
  const t = { fps: 60, frameMs: 16, simMs: 0, drawMs: 0 };
  let last = performance.now();
  let censusAt = 0;
  let sampleAt = 0;
  let census = world.census();
  const sampleMs = (data.telemetry && data.telemetry.sampleMs) || 500;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    const fno = log.tick();

    const t0 = performance.now();
    world.step(dt);
    const t1 = performance.now();

    view.resize();
    view.sync();
    view.render();
    const t2 = performance.now();

    t.simMs += ((t1 - t0) - t.simMs) * 0.1;
    t.drawMs += ((t2 - t1) - t.drawMs) * 0.1;
    t.frameMs += ((now - (frame.prev || now)) - t.frameMs) * 0.1;
    frame.prev = now;
    t.fps = t.frameMs > 0 ? 1000 / t.frameMs : 0;

    // The pulse is stepped from the render clock, not from a CSS animation: a CSS
    // animation runs on its own timeline and would drift against the log by exactly the
    // amount this marker exists to measure.
    if (syncPulse && !syncEl.hidden) {
      const phase = Math.floor((now - (frame.t0 || (frame.t0 = now))) / syncCfg.pulseMs) % 2;
      syncPulse.dataset.on = phase === 0 ? "1" : "0";
      if (syncDigits && syncCfg.digits) syncDigits.textContent = String(fno).padStart(6, "0");
    }
    if (flashLeft > 0) { flashLeft -= 1; syncFlash.hidden = false; }
    else if (syncFlash && !syncFlash.hidden) syncFlash.hidden = true;

    if (now - censusAt > 400) { censusAt = now; census = world.census(); }
    if (now - sampleAt > sampleMs) {
      sampleAt = now;
      const info = view.info;
      log.sample({
        fps: +t.fps.toFixed(1), frameMs: +t.frameMs.toFixed(2),
        modelMs: +t.simMs.toFixed(2), drawMs: +t.drawMs.toFixed(2),
        calls: info.calls, tris: info.triangles,
        loose: census.loose, hand: census.hand, filed: census.filed,
        home: census.home, wrong: census.wrong,
        piles: census.piles, biggest: census.biggestPile, deepest: census.deepest,
        flying: census.flying,
      });
    }
    paint(world, view, t, census);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ——————————————————————— log controls ———————————————————————
  $("btn-clap").addEventListener("click", () => clap("button"));
  $("btn-sync-show").addEventListener("click", (e) => {
    syncEl.hidden = !syncEl.hidden;
    e.target.textContent = syncEl.hidden ? "Marker: off" : "Marker: on";
    log.event("sync-visible", { visible: !syncEl.hidden });
  });
  $("btn-log-save").addEventListener("click", () => {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    download(`sgl-room02-${stamp}.jsonl`, log.toNDJSON(), "application/x-ndjson");
    download(`sgl-room02-${stamp}.summary.json`,
      JSON.stringify(log.summary({ census: world.census(), telemetry: lastTelemetry }), null, 1),
      "application/json");
    say(`saved ${log.size} events`);
  });
  $("btn-log-keys").addEventListener("click", (e) => {
    log.includeKeys = !log.includeKeys;
    e.target.textContent = log.includeKeys ? "Card names: in the log" : "Card names: withheld";
    e.target.setAttribute("data-on", String(log.includeKeys));
    log.event("log-keys", { includeKeys: log.includeKeys });
  });
  $("btn-log-restart").addEventListener("click", () => startSession(currentPreset));

  say("ready");
}

/** A browser download. The only way anything leaves this page, and it goes to disk. */
function download(name, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Load the colour index and hand back the corpus interface `core/` asks for.
 *
 * Missing or broken is not fatal: every key comes back unmatched and colourless, the
 * page says so, and the room runs with one busy binder. The alternative — refusing to
 * start because a sidecar is absent — would make the whole prototype depend on a Python
 * script having been run, and this page already has one hard local dependency too many.
 */
async function loadIndex(path, keys) {
  const bare = {
    keys, hasIndex: false, unmatched: keys.length, tally: null,
    bucketOf: () => "colourless",
    matched: () => false,
  };
  if (!path) return bare;
  try {
    const res = await fetch(new URL(path, location.href).href, { cache: "no-store" });
    if (!res.ok) return bare;
    const doc = await res.json();
    const bucket = new Map();
    const known = new Set();
    for (const e of doc.entries || []) {
      bucket.set(e.key, e.bucket || "colourless");
      if (e.matched) known.add(e.key);
    }
    return {
      keys, hasIndex: true,
      unmatched: doc.unmatched ?? (keys.length - known.size),
      tally: doc.tally || null,
      bucketOf: (k) => bucket.get(k) || "colourless",
      matched: (k) => known.has(k),
    };
  } catch {
    return bare;
  }
}

// ————————————————————————————— HUD —————————————————————————————

const DIALS = [
  ["Feel", [
    ["carryHeight", "feel", 0.000, 0.060, 0.001, "carry height (m above table)"],
    ["follow", "feel", 0.05, 1.00, 0.01, "follow — 1 rigid, 0 soup"],
    ["bank", "feel", 0.00, 0.20, 0.005, "bank per m/s"],
    ["maxBank", "feel", 0.00, 1.20, 0.02, "bank clamp (rad)"],
    ["throwScale", "feel", 0.00, 0.60, 0.01, "throw reach (s of carry velocity)"],
    ["dropSpin", "feel", 0.00, 6.00, 0.1, "spin on release"],
    ["spillRadius", "feel", 0.02, 0.40, 0.01, "spill radius (m)"],
  ]],
  ["Flight", [
    ["duration", "flightCfg", 0.05, 1.20, 0.01, "base duration (s)"],
    ["minDuration", "flightCfg", 0.05, 0.60, 0.01, "min duration (s)"],
    ["maxDuration", "flightCfg", 0.20, 1.60, 0.02, "max duration (s)"],
    ["hop", "flightCfg", 0.00, 0.30, 0.005, "arc height (m)"],
  ]],
  ["Piles", [
    ["gap", "look", 0.00000, 0.00200, 0.00002, "drawn air per card (m)"],
    ["jitterXZ", "look", 0.000, 0.030, 0.0005, "scatter on deal / gather (m)"],
    ["dealYaw", "look", 0.00, 1.20, 0.02, "scatter yaw (rad)"],
  ]],
  ["Hand", [
    ["handFanStep", "look", 0.008, 0.070, 0.001, "hand pitch (m)"],
    ["handWindow", "look", 2, 20, 1, "cards at full pitch"],
    ["handBunch", "look", 0.02, 1.0, 0.02, "bunching outside the window"],
  ]],
];

function buildHud(world, view, atlas, log) {
  logRef = log;
  const host = $("dials");

  // The binder scoreboard: one row per binder, filled in by paint(). Built from the
  // world's binders rather than from the data file, so a bucket added to table.json
  // shows up here without anything else being touched.
  const board = $("binders");
  for (const b of world.binders) {
    const row = document.createElement("div");
    row.className = "bind";
    row.innerHTML =
      `<span class="swatch" style="background:${b.colour}"></span>` +
      `<span class="bl">${b.label}</span>` +
      `<span class="bv" id="bind-${b.bucket}">&mdash;</span>`;
    board.appendChild(row);
  }
  for (const [title, rows] of DIALS) {
    const block = document.createElement("div");
    block.className = "block";
    block.innerHTML = `<h2>${title}</h2>`;
    for (const [k, bag, lo, hi, step, label] of rows) {
      const wrap = document.createElement("label");
      wrap.className = "dial";
      const out = document.createElement("span");
      out.className = "dv";
      const input = document.createElement("input");
      input.type = "range";
      input.min = lo; input.max = hi; input.step = step;
      input.value = world[bag][k];
      out.textContent = fmt(world[bag][k]);
      input.addEventListener("input", () => {
        world[bag][k] = parseFloat(input.value);
        out.textContent = fmt(world[bag][k]);
      });
      const name = document.createElement("span");
      name.className = "dn";
      name.textContent = label;
      wrap.append(name, out, input);
      block.appendChild(wrap);
    }
    host.appendChild(block);
  }

  const p = $("presets");
  for (const preset of world.data.presets) {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("data-preset", preset.id);
    b.textContent = preset.label;
    p.appendChild(b);
  }

  $("btn-gather").addEventListener("click", () => world.gather());
  $("btn-tidy-all").addEventListener("click", () => {
    let n = 0;
    for (const pile of [...world.piles.values()]) if (pile.kind !== "hand") { world.tidy(pile.id); n += 1; }
    say(`squared up ${n} pile${n === 1 ? "" : "s"}`);
  });
  $("btn-mess-all").addEventListener("click", () => {
    let n = 0;
    for (const pile of [...world.piles.values()]) if (pile.kind !== "hand") { world.mess(pile.id); n += 1; }
    say(`messed up ${n} pile${n === 1 ? "" : "s"}`);
  });
  $("btn-view").addEventListener("click", () => { view.resetView(); say("view reset"); });
  $("btn-shadows").addEventListener("click", (e) => {
    const on = e.target.getAttribute("data-on") !== "false";
    view.setShadows(!on);
    e.target.setAttribute("data-on", String(!on));
    e.target.textContent = !on ? "Shadows: on" : "Shadows: off";
  });
  $("btn-copy").addEventListener("click", async () => {
    const blob = JSON.stringify(lastTelemetry, null, 2);
    try { await navigator.clipboard.writeText(blob); say("telemetry copied"); }
    catch { say("clipboard refused — see console"); console.log(blob); }
  });

  $("atlas").textContent =
    `${atlas.info.count} faces · v${atlas.manifest.version} · level ${atlas.info.baseLevel} · ` +
    `aspect ${atlas.aspect.toFixed(4)} · ${atlas.info.downloadMB} MB down / ${atlas.info.gpuMB} MB GPU`;
}

function warn(msg) {
  const el = $("boot");
  if (!el) return;
  el.hidden = false;
  el.dataset.level = "warn";
  el.textContent = msg;
}

let lastTelemetry = {};
/** paint() runs sixty times a second and is not handed the log; this is that handle. */
let logRef = null;

function paint(world, view, t, census) {
  const info = view.info;

  lastTelemetry = {
    cards: census.cards,
    fps: +t.fps.toFixed(1),
    frameMs: +t.frameMs.toFixed(2),
    modelMs: +t.simMs.toFixed(2),
    drawMs: +t.drawMs.toFixed(2),
    piles: census.piles,
    biggestPile: census.biggestPile,
    deepestStack: census.deepest,
    widestPile_m: census.widestPile,
    loose: census.loose,
    hand: census.hand,
    handLimit: census.handLimit,
    filed: census.filed,
    home: census.home,
    wrong: census.wrong,
    binders: census.binders,
    inFlight: census.flying,
    drawCalls: info.calls,
    triangles: info.triangles,
    note: "drawCalls excludes the shadow pass (three r180 resets info after it)",
  };

  // Playsets over bins first, cards second. The binder's unit is the BIN now, and
  // "7 bins, 4 of them complete" is the sentence a player is actually working on;
  // the card count is the effort behind it.
  for (const b of census.binders) {
    set(`bind-${b.bucket}`, b.bins === 0 ? "empty"
      : `${b.complete}/${b.bins} sets · ${b.size}c ${b.wrong ? `${b.home}✓ ${b.wrong}✗` : "✓"} · p${b.view + 1}/${b.pages}`);
  }
  const sorted = census.filed;
  set("c-sorted", census.cards === 0 ? "—"
    : `${census.playsets} playsets · ${sorted}/${census.cards} filed · ${census.wrong} misfiled`);
  set("c-loose", `${census.loose} on the table`);
  if (logRef) set("log-count", `${logRef.size} rows · frame ${logRef.frame}`);

  set("t-fps", `${t.fps.toFixed(0)} fps · ${t.frameMs.toFixed(1)} ms`);
  set("t-split", `model ${t.simMs.toFixed(2)} · draw ${t.drawMs.toFixed(2)} ms`);
  set("t-flying", census.flying === 0 ? "nothing in the air" : `${census.flying} in flight`);
  set("t-draw", `${info.calls} calls · ${(info.triangles / 1000).toFixed(1)}k tris`);

  set("c-piles", census.piles === 0 ? "none" : `${census.piles} · biggest ${census.biggestPile}`);
  set("c-tidy", `${census.deepest} deep · widest ${(census.widestPile * 100).toFixed(0)} cm`);
  set("c-hand", census.hand === 0 ? `empty · max ${census.handLimit}`
    : `${census.hand}/${census.handLimit} · ordinals 0..${census.hand - 1}`);

  const c = world.carry;
  set("c-carry", c.cardId
    ? (c.binderAim ? carryAimLine(world, c)
      : c.overPile === "hand"
        ? (c.overOrdinal < 0 ? "hand is full" : `hand → ordinal ${c.overOrdinal}`)
        : c.overPile ? `would join ${c.overPile}${c.overMerges > 1 ? ` (+${c.overMerges - 1} merged)` : ""}`
          : "clear table")
    : "nothing");
}

/**
 * Where the carried card would land in a binder, in one line.
 *
 * This is the only readout for the case the marker cannot draw: the face already has a
 * playset open on a page the binder is not turned to, so the card will jump to a bin
 * that is not on screen. Saying "p3" is not as good as showing it, but it is much better
 * than a marker sitting on the bin under the pointer, which is not where it goes.
 */
function carryAimLine(world, c) {
  const aim = c.binderAim;
  const b = world.binderById.get(aim.binderId);
  if (!b) return `binder — ${c.overVerdict}`;
  const where = aim.onView ? `bin ${aim.slot}` : `bin ${aim.slot} on p${aim.page + 1}`;
  const what = aim.joined ? `joins its playset (${aim.depth + 1}/${b.playset})`
    : aim.bumped ? "opens the first free bin" : "opens a bin";
  return `${b.label}: ${what}, ${where} — ${c.overVerdict}`;
}

function set(id, text) { const el = $(id); if (el && el.textContent !== text) el.textContent = text; }

function fmt(v) {
  const a = Math.abs(v);
  if (a === 0) return "0";
  if (a < 0.001) return v.toFixed(5);
  if (a < 0.01) return v.toFixed(4);
  if (a < 1) return v.toFixed(3);
  if (a < 10) return v.toFixed(2);
  return v.toFixed(0);
}

/** Card keys are corpus data. Truncated in the HUD, never written to a tracked file. */
function short(key) { return key.length > 28 ? key.slice(0, 27) + "…" : key; }

function say(text) {
  const el = $("said");
  if (el) el.textContent = text;
}

function fail(msg) {
  const el = $("boot");
  el.hidden = false;
  el.textContent = msg;
}

main();

/* render/fixtures.js — everything solid that is not the hull.
 *
 * LAYER: render. Three.js only through adapter.js (ARCHITECTURE.md L.4).
 * Dimensions that units.js carries are imported; everything else is a measured
 * or invented local number and carries its reason next to it.
 *
 * WHAT THIS ROOM IS FURNISHED FROM. Two constraints do most of the work and both
 * are worth knowing before moving anything:
 *
 *   · TEN-PLUS G AT LAUNCH. A room that gets fired out of a barrel is a room
 *     where every surface is a tie-down, every run is clipped down, and nothing
 *     is merely resting on anything. That is why the restraint grammar below is
 *     four keepers instanced everywhere rather than decoration.
 *   · TWO LIGHT SOURCES. Most of this room is lit by raking light from one
 *     overhead lamp or read in near-silhouette, so detail has to be RELIEF AND
 *     OUTLINE. Hence `edged()` on anything the player handles: in the dim aft
 *     half the hairlines are often the only thing separating one object from
 *     another.
 *
 * AN OBJECT CAUGHT BETWEEN STATES — an unbuckled harness, a latch hanging open
 * on an empty slot, a cell sitting proud because it was swapped in a hurry, a
 * strap coiled on its hook — is how the room tells time, and it costs no new
 * geometry. Every "one of these is different" below is that, not an accident.
 */

import { H, L, EYE, RIB_Z, RIB_W, RIB_D, LIGHTS, PANELS } from '../core/units.js';

/* ── panel frames ─────────────────────────────────────────────────────────────
 * Wall furniture is authored in its PANEL's coordinates (metres, origin
 * bottom-left of the drawn face). The wall mounts rotate local x onto world z,
 * so hand-authoring world positions for wall furniture silently MIRRORS it
 * against the readout drawn behind it. Going through the panel frame makes the
 * two align by construction. THAT is why this file reads a panel table at all:
 * the furniture and the readout drawn behind it have to be placed off ONE set
 * of numbers or they drift apart by a wall thickness and nobody notices until
 * a fixture is sitting on top of a gauge.
 *
 * That table is core/units.js PANELS now — geometry only, engine-free, read by
 * both renderers (render/panels/ draws these faces, this file furnishes them).
 * It used to be duplicated here as a local `DEPTH` + `PANEL_FRAMES`, with a
 * `createFixtures(A, room, { panelFrames })` injection option so a caller could
 * override the copy with the real one. The option is gone with the duplicate:
 * there is one authority and no way left to pass a second.
 * ────────────────────────────────────────────────────────────────────────────*/

/** panel coords → the mount's local frame. `px, py` is the point's place on the
 *  drawn face; `d` is how far it stands off the wall. `fr` is a units.js PANELS
 *  row, whose standoff field is `dz`. */
const pPt = (fr, px, py, d = 0) => [fr.x - fr.w / 2 + px, fr.y - fr.h / 2 + py, fr.dz + d];

/* ── the room's ring frames ───────────────────────────────────────────────────
 * RIB_W (0.055) is the frame's width ACROSS the section — identical to the
 * number both prototypes wrote here. RIB_D (0.022) is its depth in z. Both come
 * from units.js; this file used to import a single `RIB_T` that no longer
 * exists, and to restate the 0.022 locally as `RIB_WEB_Z`.
 *
 * ⚠ The two axes are named separately in units.js precisely because the word
 * "thickness" collapsed them: the servicing bench modelled this same rib 0.050
 * to 0.055 deep IN Z, 2.3x what the room draws, and the two bench mechanisms
 * disagreed with each other as well. NOT reconciled here — taking 0.055 for the
 * z depth rebuilds the room's whole interior silhouette, and the room is the
 * thing being ported. See the ⚠ block in core/units.js, which is now the one
 * place that argument lives. */

const LAMP_Z = LIGHTS.cabinLamp.pos.z;   // 0.10 — the fixture hangs on the light

/** Build every solid that is not the hull, into `room.root`.
 *  Returns the handles anything animated needs, plus the small setters that own
 *  the animation curves — those coefficients belong next to the geometry they
 *  were measured against, not in the frame loop. */
export function createFixtures(A, room) {
  const M = room.mounts;
  const PF = PANELS;          // core/units.js — the one panel table

  /* `structure` is bolted to the hull; `fixtures` is what is bolted to the
     structure. Split kept from the source so a section cut or a hull-only
     render can drop one without the other. */
  const structure = A.group(room.root);
  const fixtures = A.group(room.root);

  /* ════════════════════════════════════════════════════════════════════════════
     THE RESTRAINT GRAMMAR
     Four keepers, instanced everywhere, and the room's real vocabulary. On a
     boat or in a van "everything has its place" is not an aesthetic — it is what
     a latch MEANS, and the scuffed one is the dent you put there. The cam latch
     (rigid, high-use), the spring clip (small, frequent), the net (bulk and
     irregular), the tether (things in use that must not leave).
     ══════════════════════════════════════════════════════════════════════════*/

  /** a cam latch. `open` swings the lever — the state that tells the time. */
  const camLatch = (x, y, z, open, key = 'hull2', parent = fixtures, scale = 1) => {
    const g = A.group(parent);
    g.position.set(x, y, z);
    A.edged(A.box(0.042 * scale, 0.030 * scale, 0.016 * scale, 0, 0, 0.008 * scale, key, g));
    const lev = A.box(0.014 * scale, 0.062 * scale, 0.011 * scale, 0, 0, 0.022 * scale, 'hull', g);
    lev.rotation.x = open ? -1.15 : 0;
    lev.position.y = open ? 0.020 * scale : 0;
    return g;
  };

  /** a spring clip — a U of wire that grips what it is holding */
  const springClip = (x, y, z, r = 0.030, key = 'hull2', parent = fixtures) => {
    const g = A.group(parent);
    g.position.set(x, y, z);
    A.ring(r, 0.0045, 0, 0, 0, key, g, 6, 14).rotation.y = Math.PI / 2;
    A.box(0.014, 0.014, 0.012, 0, -r, 0, key, g);
    return g;
  };

  /** a tether or slack strap — three segments with a sag, so it reads as line
   *  rather than as a rod. Deliberately sagging in -y: whether coast is
   *  ballistic (and therefore weightless, and therefore nothing sags) is a
   *  question the design has never answered. */
  const tether = (a, b, sag = 0.05, r = 0.006, key = 'hull', parent = fixtures) => {
    const pts = [a.slice()];
    for (let i = 1; i <= 2; i++) {
      const f = i / 3;
      pts.push([a[0] + (b[0] - a[0]) * f,
                a[1] + (b[1] - a[1]) * f - Math.sin(f * Math.PI) * sag,
                a[2] + (b[2] - a[2]) * f]);
    }
    pts.push(b.slice());
    for (let i = 0; i < 3; i++) A.strut(pts[i], pts[i + 1], r, key, parent, 6);
  };

  /** a cargo net: a tube frame with crossed lacing */
  const cargoNet = (x, y, z, w, h, rotY, parent = fixtures) => {
    const g = A.group(parent);
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const r = 0.010;
    A.strut([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], r, 'hull2', g);
    A.strut([-w / 2, h / 2, 0], [w / 2, h / 2, 0], r, 'hull2', g);
    A.strut([-w / 2, -h / 2, 0], [-w / 2, h / 2, 0], r, 'hull2', g);
    A.strut([w / 2, -h / 2, 0], [w / 2, h / 2, 0], r, 'hull2', g);
    for (let i = 1; i < 4; i++) {
      const f = i / 4;
      A.strut([-w / 2 + w * f, -h / 2, 0.012], [-w / 2 + w * f + 0.10, h / 2, 0.012], 0.0045, 'hull', g);
      A.strut([-w / 2 + w * f, h / 2, 0.012], [-w / 2 + w * f + 0.10, -h / 2, 0.012], 0.0045, 'hull', g);
    }
    return g;
  };

  /* ════════════════════════════════════════════════════════════════════════════
     THE ROOM'S OWN STRUCTURE — the deck, the ceiling, the frames.
     These are the two biggest surfaces in the pod and the design says nothing
     about either. Everything here is invented, but invented from the one
     constraint the design IS explicit about: ten-plus g at launch.
     ══════════════════════════════════════════════════════════════════════════*/
  {
    /* ring frames — the pod is a pressure hull and shows its ribs inside */
    for (const z of RIB_Z) {
      for (let i = 0; i < 8; i++) {
        room.chordPlate(i, (i + 1) % 8, z, RIB_W, RIB_D, 'hull2', structure);
      }
    }

    /* the walkway grating: the only part of the deck you stand on, so it is the
       only part that is grating. Bars run ACROSS the walk, the way you'd want
       them under a boot. 21 bars at a 0.126 m pitch from z -1.16 to +1.36 — an
       integer count, because the source accumulated the float and whether it
       drew 20 or 21 depended on rounding. */
    const walk = A.group(structure);
    const BAR_PITCH = 0.126, BAR_Z0 = -1.16, BAR_N = 21;
    for (let i = 0; i < BAR_N; i++) {
      A.box(1.06, 0.038, 0.058, 0, 0.024, BAR_Z0 + i * BAR_PITCH, 'hull', walk);
    }
    A.box(0.055, 0.058, 2.66, -0.555, 0.030, 0.10, 'hull2', walk);   // walkway stringers
    A.box(0.055, 0.058, 2.66, 0.555, 0.030, 0.10, 'hull2', walk);

    /* kick strips where the deck meets the lower chamfers — every camper has
       them and they are the first thing to get scuffed */
    A.box(0.10, 0.06, 3.02, -0.80, 0.030, 0, 'hull2', structure);
    A.box(0.10, 0.06, 3.02, 0.80, 0.030, 0, 'hull2', structure);

    /* deck tie-downs. Six, because the crates and drums the chandler sells
       arrive on this floor and have to be strapped down before the next shot.
       The design has the player stow purchases by hand and never says into
       what — this is the what. */
    for (const [x, z] of [[-0.34, -0.90], [0.34, -0.90], [-0.34, 0.10],
                          [0.34, 0.10], [-0.34, 1.10], [0.34, 1.10]]) {
      A.ring(0.036, 0.008, x, 0.026, z, 'hull2', structure, 8, 12)
        .rotation.x = Math.PI / 2 - 0.35;      // lying over, the way an unused ring does
    }
    /* a floor drain, off the walkway, under the plant where a loop would weep */
    A.cyl(0.055, 0.014, 0.72, 0.008, 0.34, 'y', 'hull2', structure, 12);

    /* ceiling: two conduit runs and a bundle, clipped down at the ring frames.
       The bus has to get from the board to twelve breeches somehow, and the
       design costs 0.12 m³ per tube without ever routing the cable. */
    A.cyl(0.040, 2.90, -0.58, 1.935, 0.05, 'z', 'hull2', structure, 10);
    A.cyl(0.040, 2.90, 0.58, 1.935, 0.05, 'z', 'hull2', structure, 10);
    for (const dx of [-0.03, 0, 0.03]) {
      A.cyl(0.016, 2.90, -0.80 + dx, 1.905 + Math.abs(dx), 0.05, 'z', 'hull2', structure, 6);
    }
    for (const z of RIB_Z) {
      for (const x of [-0.58, 0.58, -0.80]) {
        A.box(0.11, 0.030, 0.036, x, 1.895, z, 'hull', structure);
      }
    }

    /* the grab rail. In a room that pulls ten g and has nothing to look out of,
       this is the handhold you use to get out of the chair and cross to the
       rack — and the piece of the room that will be worn smoothest. */
    A.cyl(0.022, 2.10, 0.40, 1.855, 0.20, 'z', 'hull', structure, 10);
    for (const z of [-0.80, 0.30, 1.20]) {
      A.strut([0.40, 1.855, z], [0.40, 1.985, z], 0.014, 'hull2', structure);
    }
  }

  /* ── the chair — "not an instrument"; a haptic channel ────────────────────── */
  {
    const c = A.group(fixtures);
    const cx = EYE.x, cz = EYE.z + 0.06;
    A.edged(A.box(0.48, 0.075, 0.44, cx, 0.455, cz, 'hull2', c));            // pan
    /* A LOW back, not an armchair. Partly because a 2.4 m room gets a work stool
       rather than a seat, and partly MEASURED: a full backrest 0.28 m from the
       eye subtends ±40° and blanks the entire aft half of the room the moment
       you turn your head. The camera has a fixed head position and no torso to
       twist. */
    A.edged(A.box(0.42, 0.30, 0.070, cx, 0.655, cz + 0.215, 'hull2', c));
    A.box(0.115, 0.30, 0.115, cx, 0.29, cz, 'deck', c);                     // post
    A.cyl(0.19, 0.035, cx, 0.145, cz, 'y', 'hull2', c, 14);                 // base plate
    for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
      A.strut([cx + dx * 0.2, 0.145, cz + dz * 0.2], [cx + dx, 0.030, cz + dz], 0.020, 'hull2', c);
    }
    for (const dx of [-0.285, 0.285]) {
      A.box(0.055, 0.045, 0.30, cx + dx, 0.655, cz - 0.02, 'hull', c);      // armrests
      A.strut([cx + dx, 0.635, cz + 0.10], [cx + dx, 0.500, cz + 0.16], 0.016, 'hull2', c);
    }
    /* the harness, off the low back's top corners. Ten g with hands unusable
       means you are strapped in for BOOST and ARRESTOR — implied throughout the
       design and never stated. The buckle rides LEFT because the right hand is
       the one on the pad. */
    A.strut([cx - 0.19, 0.800, cz + 0.20], [cx - 0.06, 0.535, cz - 0.13], 0.018, 'hull', c);
    A.strut([cx + 0.19, 0.800, cz + 0.20], [cx + 0.02, 0.535, cz - 0.13], 0.018, 'hull', c);
    A.edged(A.box(0.080, 0.070, 0.050, cx - 0.050, 0.522, cz - 0.135, 'hull2', c));  // buckle
  }

  /* ── THE PD REPEATER LAMPS ────────────────────────────────────────────────────
     The MVE build's firing pads are gone: nothing in this game is fired by hand.
     The cast block on the STARBOARD armrest stays, carrying two collar rings —
     one per PD — that brighten when that PD's cycle discharges.

     UNLIT MeshBasic in ROOM.phosLight, the same trick the panels use, so the
     room still has exactly two light sources and no new material class. Flavour:
     it puts the cycle in peripheral vision when you are looking at the rack.

     This block exists ONLY in tincan-pd, not the soundstage. It is kept.
     ────────────────────────────────────────────────────────────────────────────*/
  const pdLamps = [];
  {
    A.edged(A.box(0.100, 0.018, 0.130, 0.285, 0.6865, -0.395, 'hull2', fixtures));
    [0.258, 0.312].forEach((px, k) => {
      A.edged(A.box(0.040, 0.010, 0.070, px, 0.7005, -0.395, 'hull', fixtures));
      const collar = A.ring(0.028, 0.0035, px, 0.6960, -0.395, 'phosLight', fixtures, 8, 20);
      /* per-collar material: the opacity is what animates, so it cannot be the
         shared cached one. 0.20 is the resting state, 1.0 the discharge. */
      A.setMaterial(collar, A.unlitUnique('phosLight', { opacity: 0.20, transparent: true }));
      collar.rotation.x = Math.PI / 2;
      pdLamps.push({ k, collar, flash: 0 });
    });
  }

  /* the carcass under the desk shelf — every surface does two jobs, so it is a
     drawer, and the drawer is the one that is never quite shut */
  {
    A.edged(A.box(2.12, 0.30, 0.30, 0, 0.40, -L + 0.20, 'hull2', fixtures));
    const dr = A.edged(A.box(0.86, 0.17, 0.26, -0.30, 0.405, -L + 0.245, 'hull', fixtures));
    dr.position.z += 0.035;                                                  // left proud
    A.cyl(0.014, 0.34, -0.30, 0.405, -L + 0.385, 'x', 'hull2', fixtures, 8); // drawer pull
    A.edged(A.box(0.60, 0.17, 0.26, 0.62, 0.405, -L + 0.245, 'hull', fixtures));
    A.cyl(0.014, 0.24, 0.62, 0.405, -L + 0.360, 'x', 'hull2', fixtures, 8);
  }

  /* the cabin lamp fixture — a shade, because a bare source in a 2 m room is a
     glare source, and because the dimmer is the coziness dial and a dial wants a
     fixture. The light itself lives in room.js; this is only its body. */
  {
    A.cyl(0.022, 0.10, 0, H - 0.05, LAMP_Z, 'y', 'hull2', fixtures, 8);           // stem
    A.cone(0.055, 0.155, 0.11, 0, H - 0.135, LAMP_Z, 'y', 'hull', fixtures, 16);  // shade
    A.edged(A.box(0.20, 0.035, 0.20, 0, H - 0.018, LAMP_Z, 'hull2', fixtures));   // ceiling rose
    A.ring(0.145, 0.010, 0, H - 0.192, LAMP_Z, 'hull2', fixtures, 8, 20)
      .rotation.x = Math.PI / 2;
  }

  /* ════════════════════════════════════════════════════════════════════════════
     THE PORT-WALL RACK
     The drums are ammunition and ammunition is gone from this game, so the rack
     is now what a rack looks like WITH THE STORES STILL IN IT — furniture, not a
     readout. (The soundstage animated each drum's visibility off its tube's seat
     state; that whole coupling is deliberately not carried forward, and neither
     are the drum handles.) An OPEN frame — posts and rails, not a cabinet: you
     have to see which slot is empty from across the room, and the felt liner has
     to show.
     ══════════════════════════════════════════════════════════════════════════*/
  {
    const PORT = M.PORT, fp = PF.PORT;
    const [rx, ry, rz] = pPt(fp, 0.50, 0.42, 0);
    const fr = A.group(PORT);
    for (const dy of [-0.17, 0.17]) A.box(0.90, 0.030, 0.150, rx, ry + dy, rz + 0.075, 'hull2', fr);
    for (let i = 0; i < 7; i++) A.box(0.024, 0.34, 0.150, rx - 0.45 + i * 0.15, ry, rz + 0.075, 'hull2', fr);
    A.box(0.90, 0.34, 0.014, rx, ry, rz + 0.007, 'felt', fr);        // the felt liner, inset

    for (let i = 0; i < 6; i++) {
      if (i === 3) continue;                                          // one slot out, in use
      const [dx, dy, dz] = pPt(fp, 0.10 + i * 0.14, 0.42, 0.075);
      /* drums are CYLINDERS with a coloured end cap per round type — amber slug
         / phosphor canister, and never red. A short capping CYLINDER, not a
         ring: a floating torus reads as a doughnut and was the brightest thing
         in the room. */
      A.cyl(0.052, 0.130, dx, dy, dz, 'z', 'hull', PORT, 14);
      A.cyl(0.046, 0.018, dx, dy, dz + 0.070, 'z', i % 2 ? 'canCap' : 'slugCap', PORT, 14);
      A.strut([dx - 0.030, dy + 0.062, dz], [dx + 0.030, dy + 0.062, dz], 0.008, 'hull2', PORT);
      camLatch(dx, dy - 0.185, dz - 0.030, false, 'hull2', PORT);
    }
    /* the empty slot's latch hangs OPEN — the rack's physical state mirrors what
       is in use, which is this room's whole epistemology expressed as furniture */
    camLatch(...pPt(fp, 0.52, 0.235, 0.045), true, 'hull2', PORT);

    /* the tool roll — canvas, with the tool handles standing out of it */
    {
      const [tx, ty, tz] = pPt(fp, 0.22, 0.13, 0);
      A.cyl(0.065, 0.42, tx, ty, tz + 0.070, 'x', 'hull', PORT, 12);
      for (let i = 0; i < 5; i++) {
        A.cyl(0.010, 0.085, tx - 0.155 + i * 0.078, ty + 0.085, tz + 0.070, 'y', 'hull2', PORT, 6);
      }
      for (const dx of [-0.13, 0.13]) {                               // the roll straps
        A.strut([tx + dx, ty - 0.068, tz + 0.070], [tx + dx, ty + 0.068, tz + 0.070], 0.007, 'hull2', PORT);
      }
    }
    /* patch mats, four of them, under a bungee */
    {
      const [px2, py2, pz2] = pPt(fp, 0.72, 0.13, 0);
      for (let i = 0; i < 4; i++) {
        A.box(0.185, 0.022, 0.115, px2, py2 - 0.033 + i * 0.026, pz2 + 0.060, 'hull', PORT);
      }
      A.strut([px2 - 0.10, py2 + 0.055, pz2 + 0.050], [px2 + 0.10, py2 + 0.055, pz2 + 0.050], 0.006, 'hull2', PORT);
    }
    /* the spares locker — piano hinge, two toggle latches, and one dented
       corner: the dent you put there, in geometry rather than in a texture */
    {
      const [lx, ly, lz] = pPt(fp, 1.45, 0.26, 0);
      A.edged(A.box(0.44, 0.44, 0.30, lx, ly, lz + 0.15, 'hull2', PORT));
      A.cyl(0.010, 0.42, lx - 0.215, ly, lz + 0.29, 'y', 'hull', PORT, 8);   // piano hinge
      camLatch(lx + 0.185, ly + 0.11, lz + 0.30, false, 'hull2', PORT, 1.3);
      camLatch(lx + 0.185, ly - 0.11, lz + 0.30, false, 'hull2', PORT, 1.3);
      A.box(0.075, 0.075, 0.075, lx + 0.205, ly - 0.205, lz + 0.30, 'deck', PORT)
        .rotation.set(0.6, 0.5, 0.4, 'XYZ');                                 // a clipped corner
    }
  }

  /* ════════════════════════════════════════════════════════════════════════════
     THE PLANT, STARBOARD — tap handles, pipe runs, cells with stirrups
     ══════════════════════════════════════════════════════════════════════════*/
  let kettleBail, mug, mugHomeZ;
  {
    const STBD = M.STBD, fs = PF.STBD;

    /* pump and scrubber as cylindrical bodies with flanges — round because hands
       touch them, and because a pump is a pump */
    const [ux, uy, uz] = pPt(fs, 0.62, 0.16, 0);
    A.cyl(0.135, 0.28, ux, uy, uz + 0.14, 'z', 'hull2', STBD, 14);
    A.ring(0.140, 0.014, ux, uy, uz + 0.27, 'hull', STBD, 6, 18);
    const [sx, sy, sz] = pPt(fs, 0.98, 0.16, 0);
    A.edged(A.box(0.34, 0.28, 0.30, sx, sy, sz + 0.15, 'hull2', STBD));
    A.cyl(0.062, 0.10, sx + 0.09, sy, sz + 0.32, 'z', 'hull', STBD, 12);     // cartridge door
    camLatch(sx - 0.10, sy, sz + 0.31, false, 'hull2', STBD);
    const [spx, spy, spz] = pPt(fs, 1.20, 0.12, 0);
    A.cyl(0.055, 0.16, spx, spy, spz + 0.09, 'z', 'hull', STBD, 12);         // a spent cartridge
    springClip(spx, spy + 0.075, spz + 0.09, 0.026, 'hull2', STBD);

    /* the sixteen taps get T-handles, and the four that are OPEN sit at a
       different angle — tap angle is state you can read from the doorway */
    for (let i = 0; i < 16; i++) {
      const [tx, ty, tz] = pPt(fs, 0.135 + (i % 4) * 0.1665, 0.905 - Math.floor(i / 4) * 0.0865, 0);
      A.cyl(0.020, 0.055, tx, ty, tz + 0.028, 'z', 'hull2', STBD, 8);
      A.cyl(0.008, 0.070, tx, ty, tz + 0.062, 'y', 'hull', STBD, 6)
        .rotation.z = i < 4 ? Math.PI / 2 : 0;                               // open vs shut
    }
    /* pipe runs, pump → manifold → wall glands. The design costs a cooling loop
       at 1.5 A and 0.03 m³ and never routes one. */
    A.strut(pPt(fs, 0.62, 0.32, 0.10), pPt(fs, 0.62, 0.60, 0.05), 0.018, 'hull2', STBD);
    A.strut(pPt(fs, 0.62, 0.60, 0.05), pPt(fs, 0.30, 0.60, 0.05), 0.018, 'hull2', STBD);
    for (const px3 of [0.30, 0.62, 0.90]) springClip(...pPt(fs, px3, 0.60, 0.05), 0.026, 'hull', STBD);

    /* four cells in an open frame with stirrup handles — and one sitting proud,
       the one swapped in a hurry */
    for (let i = 0; i < 4; i++) {
      const [cx2, cy2, cz2] = pPt(fs, 0.108 + i * 0.090, 0.395, 0);
      const proud = i === 2 ? 0.030 : 0;
      A.edged(A.box(0.072, 0.145, 0.110, cx2, cy2, cz2 + 0.055 + proud, 'hull', STBD));
      A.ring(0.026, 0.006, cx2, cy2 + 0.085, cz2 + 0.055 + proud, 'hull2', STBD, 6, 12)
        .rotation.y = Math.PI / 2;
    }

    /* the kettle: body, spout, folding bail, and a heater base it latches into.
       Near-boiling water in a vehicle that pulls ten g needs that base, and the
       latches are the room saying so. */
    const [kx, ky, kz] = pPt(fs, 1.45, 0.30, 0);
    A.edged(A.box(0.16, 0.028, 0.16, kx, ky - 0.085, kz + 0.080, 'hull2', STBD));   // heater base
    A.cone(0.058, 0.068, 0.135, kx, ky, kz + 0.080, 'z', 'hull', STBD, 14);
    A.cyl(0.014, 0.075, kx + 0.062, ky + 0.030, kz + 0.080, 'x', 'hull2', STBD, 6); // spout
    kettleBail = A.ring(0.058, 0.007, kx, ky + 0.055, kz + 0.080, 'hull2', STBD, 6, 14);
    kettleBail.rotation.y = Math.PI / 2;
    camLatch(kx - 0.070, ky - 0.062, kz + 0.090, false, 'hull2', STBD);
    camLatch(kx + 0.070, ky - 0.062, kz + 0.090, false, 'hull2', STBD);
    tether([kx + 0.055, ky - 0.070, kz + 0.030], [kx + 0.150, ky - 0.010, kz + 0.020], 0.035, 0.005, 'hull', STBD);

    /* the mug on its hook, and the seating ring on the shelf below it — geometry
       doing the coffee-ring's job. Per the g-axis note on setMugG(), the hook's
       throat opens AFT, so boost presses the mug into it rather than out of it. */
    const [mx, my, mz] = pPt(fs, 1.68, 0.28, 0);
    mug = A.cyl(0.043, 0.095, mx, my, mz + 0.058, 'z', 'hull', STBD, 14);
    mugHomeZ = mug.position.z;
    A.ring(0.032, 0.006, mx + 0.052, my, mz + 0.058, 'hull2', STBD, 6, 12)
      .rotation.y = Math.PI / 2;                                             // the handle
    A.cyl(0.008, 0.055, mx, my + 0.075, mz + 0.040, 'y', 'hull2', STBD, 6);  // the hook post
    A.ring(0.020, 0.006, mx, my + 0.052, mz + 0.062, 'hull2', STBD, 6, 12)
      .rotation.x = Math.PI / 2;                                             // throat opening aft
    A.ring(0.048, 0.005, mx, my - 0.085, mz + 0.020, 'hull2', STBD, 6, 18)
      .rotation.x = Math.PI / 2;                                             // the seating ring
    A.edged(A.box(0.16, 0.022, 0.14, mx, my - 0.098, mz + 0.070, 'hull2', STBD));  // the shelf
  }
  /* the hatch is flush with the aft bulkhead, so it is DRAWN on the aft panel
     rather than built — see render/panels/draw-aft.js. */

  /* ════════════════════════════════════════════════════════════════════════════
     THE DESK'S OWN CLUTTER — the things in use
     ══════════════════════════════════════════════════════════════════════════*/
  let cozyKnob, cozyPointer;
  const KNOB = { x: -0.92, y: 0.70, z: -L + 0.30 };
  {
    /* THE COZINESS DIAL. The design calls the lamp dimmer "the coziness dial"
       and it is the most thematically loaded control in the game; before this it
       existed only as a percentage on a ceiling panel. It gets an oversized knob
       with a detent arc, at the PORT end of the desk, inside seated reach. Nine
       detents at 0.225 rad spacing centred on 0 — which is where setDimmer()'s
       ±0.9 rad sweep comes from. */
    cozyKnob = A.cyl(0.038, 0.030, KNOB.x, KNOB.y, KNOB.z, 'y', 'hull', fixtures, 16);
    cozyPointer = A.box(0.010, 0.034, 0.052, KNOB.x, KNOB.y + 0.004, KNOB.z - 0.024, 'lamp', fixtures);
    for (let i = 0; i < 9; i++) {
      const a = -0.9 + i * 0.225;
      A.box(0.006, 0.010, 0.006,
            KNOB.x + Math.sin(a) * 0.052, KNOB.y - 0.012, KNOB.z - Math.cos(a) * 0.052,
            'hull2', fixtures);
    }

    /* The clipboard sits over the desk panel's own MANIFEST CLIP block and
       nowhere else: the desk shelf is a readout surface, and a prop parked over
       the fault strip is the same legibility bug as a wall tinting itself. The
       physical clutter is confined to the two places the drawing leaves empty —
       the manifest block, and the near lip below the fault strip. */
    A.edged(A.box(0.22, 0.012, 0.27, -0.885, 0.680, -L + 0.335, 'hull', fixtures))
      .rotation.x = -1.05;
    A.box(0.14, 0.016, 0.028, -0.885, 0.735, -L + 0.245, 'hull2', fixtures);       // the clip bar
    A.cyl(0.007, 0.15, -0.720, 0.694, -L + 0.320, 'z', 'hull2', fixtures, 6);      // the pencil
    tether([-0.720, 0.694, -L + 0.395], [-0.640, 0.615, -L + 0.450], 0.040, 0.004, 'hull');

    /* three paper slips under a spring-clip rail, on the near lip, each at a
       slightly different skew — one crooked thing is human, ten is a shipwreck */
    A.cyl(0.008, 0.34, 0.10, 0.578, -L + 0.318, 'x', 'hull2', fixtures, 6);
    for (let i = 0; i < 3; i++) {
      A.edged(A.box(0.080, 0.005, 0.085, -0.03 + i * 0.105, 0.566, -L + 0.352, 'hull', fixtures))
        .rotation.set(-1.05, (i % 2 ? 1 : -1) * (0.045 + i * 0.02), 0, 'XYZ');
    }
    /* the roll of spent tape. Loose on the floor it is a projectile under ten g,
       so a careful person wedges it under the bungee on the desk carcass — which
       is also what makes it a career rather than litter. */
    A.strut([-0.06, 0.545, -L + 0.36], [0.34, 0.545, -L + 0.36], 0.006, 'hull2', fixtures);
    A.cyl(0.072, 0.075, 0.06, 0.520, -L + 0.345, 'x', 'tape', fixtures, 14);
    A.cyl(0.070, 0.070, 0.22, 0.515, -L + 0.345, 'x', 'tape', fixtures, 14);
  }

  /* ── the human aft wall ──────────────────────────────────────────────────── */
  {
    const AFT = M.AFT, fa = PF.AFT;

    /* the taped photograph, three degrees off square. The skew is the human, and
       it is the ONLY image in the room — one is a life, three is set dressing. */
    const [px, py, pz] = pPt(fa, 0.185, 0.815, 0.004);
    A.box(0.26, 0.20, 0.006, px, py, pz, 'hull', AFT).rotation.z = 0.052;
    for (const [ax, ay] of [[-0.13, 0.10], [0.13, 0.10], [-0.13, -0.10], [0.13, -0.10]]) {
      A.box(0.045, 0.030, 0.003, px + ax, py + ay, pz + 0.004, 'tape', AFT);
    }

    /* the slate's chalk ledge — two sticks, one a stub, and an eraser */
    const [sx, sy, sz] = pPt(fa, 1.32, 0.545, 0.004);
    A.box(0.30, 0.016, 0.045, sx, sy, sz + 0.022, 'hull2', AFT);
    A.cyl(0.010, 0.075, sx - 0.090, sy + 0.018, sz + 0.024, 'x', 'hull', AFT, 8);
    A.cyl(0.010, 0.032, sx - 0.005, sy + 0.018, sz + 0.024, 'x', 'hull', AFT, 8);
    A.edged(A.box(0.060, 0.030, 0.038, sx + 0.095, sy + 0.024, sz + 0.024, 'felt', AFT));

    /* the cargo net, port of the hatch. Under arrest the aft wall becomes a
       launcher pointed at the chair, so it is rightly the most disciplined
       surface in the room — and the rolled jacket in it is the entire answer to
       "where does the body live", without a bunk falsifying the 40-minute clock. */
    const [nx, ny, nz] = pPt(fa, 0.185, 0.330, 0.10);
    cargoNet(nx, ny, nz, 0.42, 0.44, 0, AFT);
    A.cyl(0.070, 0.30, nx, ny, nz - 0.045, 'x', 'canvas', AFT, 14);
    for (const dx of [-0.09, 0.09]) {
      A.ring(0.074, 0.007, nx + dx, ny, nz - 0.045, 'hull2', AFT, 6, 14)
        .rotation.y = Math.PI / 2;
    }
  }

  /* ── one old hull patch, port lower chamfer, visible from the chair when you
     turn toward the hatch. A patch is proud of the surface by nature, so it
     reads as relief rather than as a decal — and it is the first entry in the
     wear layer the design says is never auto-cleared.

     The indices come from room.facetEdgeIndices('H8'), NOT from the source: both
     prototypes wrote chordPlate(7, 0) against a SECT rotated one step from
     units.js's, and copying that literal here would put the patch on the DECK.
     ─────────────────────────────────────────────────────────────────────────── */
  {
    const [ai, bi] = room.facetEdgeIndices('H8');        // 'port chamfer low'
    const p = room.chordPlate(ai, bi, 0.82, 0.30, 0.020, 'hull', structure);
    p.position.x *= 0.965; p.position.y *= 0.965;        // sunk slightly into the facet
    for (const d of [-0.10, 0.10]) {
      A.box(0.036, 0.055, 0.030, p.position.x * 0.99, p.position.y * 0.99, 0.82 + d,
            'hull2', structure).rotation.z = p.rotation.z;
    }
  }

  /* ── the deck kit. THE CENTRE STAYS EMPTY: it is the loading floor where a
     carried drum and a berth-bought crate exist, and that negative space is the
     room's lung. ──────────────────────────────────────────────────────────── */
  {
    /* the tread path — chair → rack → locker → hatch, 2 mm proud, and the two
       most-trafficked plates in a different tone because they were REPLACED, not
       painted. "Used in the places their hands go", for feet. */
    const tread = [[-0.30, -0.35, 0], [-0.34, 0.05, 1], [-0.30, 0.45, 1],
                   [-0.16, 0.85, 0], [0.02, 1.20, 0]];
    for (const [x, z, worn] of tread) {
      A.box(0.42, 0.012, 0.34, x, 0.049, z, worn ? 'hull2' : 'deck', structure);
    }

    /* foot restraints at the three work stations — heel hoops. They answer a
       ballistic (and therefore weightless) coast if that is ever the ruling, and
       read as deliberate in silhouette either way. */
    for (const [x, z, rot] of [[0.0, -0.62, 0], [-0.42, 0.10, Math.PI / 2], [0.46, -0.10, Math.PI / 2]]) {
      A.ring(0.062, 0.010, x, 0.052, z, 'hull2', structure, 6, 14)
        .rotation.set(0, rot, 0, 'XYZ');
    }
    /* a clip bin of spent rolls in the forward-port corner: a career, not litter */
    A.edged(A.box(0.20, 0.16, 0.20, -0.62, 0.105, -1.28, 'hull2', structure));
    A.cyl(0.062, 0.070, -0.62, 0.150, -1.31, 'x', 'tape', structure, 12);
    A.cyl(0.060, 0.070, -0.62, 0.150, -1.24, 'x', 'tape', structure, 12);

    /* the grab rail gets a tape wrap where the hand actually lands — the Chief's
       own grip repair, and the piece of this room that will wear smoothest */
    A.cyl(0.030, 0.26, 0.40, 1.855, 0.32, 'z', 'tape', structure, 10);

    /* one authored duct run: scrubber → starboard chamfer → forward bulkhead,
       with pipe clamps at the ring frames, one of them replaced by a tape wrap.
       One duct with a story beats ten greebles, and the ceiling's real job is to
       hold the light. */
    const duct = A.box(0.13, 0.11, 2.30, 0.94, 1.63, -0.10, 'hull2', structure);
    duct.rotation.z = -0.42;
    for (const z of RIB_Z) {
      A.box(0.16, 0.030, 0.040, 0.94, 1.63, z, 'hull', structure).rotation.z = -0.42;
    }
    A.cyl(0.078, 0.10, 0.94, 1.63, 0.70, 'z', 'tape', structure, 10);
  }

  /* ════════════════════════════════════════════════════════════════════════════
     ANIMATED HANDLES + THE CURVES THAT DRIVE THEM
     The source left these as module globals reached from the frame loop. They
     are returned instead, and the three coefficient sets live here rather than
     in app/boot.js because each was measured against geometry in this file.
     ══════════════════════════════════════════════════════════════════════════*/

  /** The coziness dial. `level` 0..1 drives the knob, its pointer AND the cabin
   *  lamp together, because they are one control and splitting them is how they
   *  drift apart.
   *  · knob sweep ±0.9 rad — the outer detents of the arc built above.
   *  · pointer rides a 24 mm radius on the knob's face.
   *  · lamp 0.14 … 2.09. The floor is not zero: full-off in a windowless pod
   *    leaves only the phosphor backlight and the panels, which reads as a power
   *    failure rather than as a dim room. */
  const setDimmer = (level) => {
    const a = -0.9 + level * 1.8;
    cozyKnob.rotation.y = a;
    cozyPointer.position.x = KNOB.x + Math.sin(a) * 0.024;
    cozyPointer.position.z = KNOB.z - Math.cos(a) * 0.024;
    room.lights.cabinLamp.intensity = 0.14 + level * 1.95;
  };

  /** One PD repeater collar. `on` is the discharge flash (~0.15 s in the source
   *  build); resting opacity is 0.20 so the ring is still legible as a ring. */
  const setPdLamp = (k, on) => {
    const pl = pdLamps[k];
    if (pl) pl.collar.material.opacity = on ? 1.0 : 0.20;
  };

  /** The mug chatters against its hook under 10 g — ALONG THE FLIGHT AXIS, not
   *  downward. The pod is accelerated up a barrel, so apparent gravity at boost
   *  points at the aft bulkhead and reverses toward the console under arrest.
   *  "Down" during both violent phases is horizontal, and the whole restraint
   *  grammar in this room follows from that: hooks open aft, latch bars run
   *  athwartships, the net is on the aft wall because arrest turns that wall into
   *  a launcher aimed at the chair. The design never says which way the g goes.
   *  `gDir` is +1 at boost, -1 at arrest, 0 otherwise; `t` is show time, seconds.
   *  (tincan-pd built this mug and never moved it. The motion is the
   *  soundstage's, restored here — it is nearly free.) */
  const setMugG = (gDir, t) => {
    mug.position.z = mugHomeZ + gDir * 0.010 + (gDir ? Math.sin(t * 40) * 0.008 : 0);
  };

  return {
    structure,
    fixtures,
    handles: {
      cozyKnob, cozyPointer,       // the coziness dial
      cabinLamp: room.lights.cabinLamp,   // owned by room.js; driven by setDimmer
      pdLamps,                     // [{ k, collar, flash }] — two, one per PD
      kettleBail,                  // NOT animated by either source; kept because
                                   // a folding bail is the obvious next hinge
      mug, mugHomeZ,
    },
    setDimmer, setPdLamp, setMugG,
  };
}

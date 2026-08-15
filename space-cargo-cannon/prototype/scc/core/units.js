/* core/units.js — the room, as plain numbers.
 *
 * LAYER: core. No imports. No THREE. See ARCHITECTURE.md L.1-L.3.
 *
 * Every dimension in the build traces to this file. The three source prototypes
 * each redeclared these constants; two mechanisms had drifted values. Nothing
 * redeclares them now — import from here.
 *
 * AXES. Right-handed, metres. +x starboard, +y up, +z aft (toward the hatch).
 * The seated player faces -z.
 *
 * HALF-EXTENTS ARE NOT UNIFORM AND THIS HAS CAUSED A FACTOR-OF-TWO ERROR BEFORE:
 *   W and L are HALF-extents  -> the room is 2W across and 2L fore-aft.
 *   H is a FULL extent        -> the deck is y=0 and the ceiling is y=H.
 * The named spans below exist so nothing has to remember which is which.
 */

/* ── The four constants everything else derives from ───────────────────────── */
export const W = 1.2;      // half-width   -> 2.4 m across
export const H = 2.0;      // deck to ceiling (FULL extent)
export const L = 1.55;     // half-length  -> 3.1 m fore-aft
export const CHAM = 0.42;  // chamfer on all four long corners

/* Named spans, so callers never have to double or halve by hand. */
export const SPAN_X = 2 * W;   // 2.40
export const SPAN_Y = H;       // 2.00
export const SPAN_Z = 2 * L;   // 3.10

/* ── The seated eye ────────────────────────────────────────────────────────── */
/* Plain object, not a vector type — core/ is engine-free. render/ converts. */
export const EYE = { x: 0, y: 1.16, z: -0.35 };

/* ── Anthropometry ─────────────────────────────────────────────────────────── */
/* The manikin the bench draws, and the reach chain the servicing plates hang
 * off. SHOULDER_SEATED is an ASSUMPTION, never a measurement — it was 1.010 in
 * the trickle mechanism and 0.954 in the bench manikin, a 56 mm disagreement
 * that made every seated-reach figure printed by the trickle optimistic.
 * 0.954 wins here because it is the one derived from a body: hip 0.450 plus
 * torso 0.504. Anything quoting a seated reach must quote this number.
 */
export const MAN_H = 1.750;           // standing manikin height
export const HIP_SEATED = 0.450;
export const TORSO = 0.504;
export const SHOULDER_SEATED = HIP_SEATED + TORSO;   // 0.954
export const SHOULDER_STANDING = 1.420;
export const ARM_REACH = 0.806;       // shoulder to fingertip

/* ── Fixed room features the mechanisms attach to ──────────────────────────── */
export const BREECH_FACE_Y = 1.800;   // underside of both ceiling breech heads
export const BREECH_AXIS_X = 0.440;   // |x| of each head; PD-1 port, PD-2 stbd
export const BREECH_AXIS_Z = 0.300;
export const RIB_Z = [-1.020, -0.400, 0.340, 1.060];  // frame ribs, fore to aft
/* The ring frame, as the ROOM actually draws it: a chord plate per facet,
 * RIB_W across the section and RIB_D deep in z. Both axes are named because
 * the single word "thickness" is what caused the mess below. */
export const RIB_W = 0.055;   // across the section (the visible web width)
export const RIB_D = 0.022;   // depth in z (how far it stands proud fore-aft)

/* ⚠ UNRESOLVED, and it is a real disagreement rather than a naming slip.
 * The servicing bench modelled this same rib as 0.050 (breech) and 0.055
 * (welder) deep IN Z — 2.3x the 0.022 the room draws. The two mechanisms also
 * disagreed with each other, which is how it surfaced.
 * This matters beyond tidiness: the bench's rib-clash finding (a breech head's
 * 0.130 OD passing through "the rib's whole web") was computed against a rib
 * more than twice as deep as the room has. The clash may be smaller than
 * reported, or absent.
 * NOT ADJUDICATED HERE — deciding it is a design call, and the room's own
 * numbers are the ones that render. Mechanisms should import RIB_D and stop
 * redeclaring, which will at least make the next disagreement loud. */

export const STANDING_Z = 0.550;      // the one place there is headroom to stand

/* ── The octagonal section ─────────────────────────────────────────────────── */
/* Eight facets, counter-clockwise from the deck, in the x-y plane. Extruded
 * along z between -L and +L. Ids are stable and are what hull damage is keyed
 * on (core/sim/hull.js) — do not renumber.
 */
export const FACET_IDS = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'H8'];
export const FACET_NAMES = [
  'deck', 'stbd chamfer low', 'stbd wall', 'stbd chamfer high',
  'ceiling', 'port chamfer high', 'port wall', 'port chamfer low',
];

/* The section outline, as [x, y] pairs, counter-clockwise.
 *
 * FACET i SPANS SECT[i] -> SECT[(i+1) % 8]. SECT[0] is the deck's PORT corner,
 * so facet 0 is the deck and the names above line up index for index.
 *
 * Getting this rotation wrong is silent and expensive: an outline started one
 * vertex round still closes, still looks like the same octagon, and still
 * renders correctly — it just shifts every facet's IDENTITY by one, so the
 * deck answers to 'stbd chamfer low' and anything placed by facet index lands
 * 45 degrees off. It was wrong here in exactly that way and was caught only by
 * checking a chord plate against its expected wall. If you touch this array,
 * verify facet 0 is still the deck. */
export const SECT = [
  [-W + CHAM, 0        ],
  [ W - CHAM, 0        ],
  [ W,        CHAM     ],
  [ W,        H - CHAM ],
  [ W - CHAM, H        ],
  [-W + CHAM, H        ],
  [-W,        H - CHAM ],
  [-W,        CHAM     ],
];

/* ── Palette ───────────────────────────────────────────────────────────────── */
/* Amber is for human things, phosphor green for machine things, red is reserved
 * for faults. Deliberately NOT tied to the page's CSS: the room is lit its own
 * way and does not follow the reader's colour scheme.
 */
export const ROOM = {
  hull: '#4a534f', hull2: '#3e4744', deck: '#333b38', void: '#070a09',
  panel: '#1e2523', panelwall: '#181e1c',
  ink: '#e6ede9', ink2: '#a9b4b0', ink3: '#8b9893',
  line: '#2a3331', line2: '#46524e',
  lamp: '#ff9a4d', phos: '#55c99f', warn: '#ff8a70',
  lampLight: '#ffd8b4', phosLight: '#c6e9da',
  felt: '#554a41', canvas: '#6a6156', tape: '#7a7266',
  slugCap: '#a4642e', canCap: '#3d8770',
};

/* ── Lighting ──────────────────────────────────────────────────────────────── */
/* EXACTLY TWO SOURCES, plus a low ambient. This is a hard rule of the room's
 * look: everything reads as relief and outline. Panels are self-lit by using an
 * unlit material, which is not a third source. Do not add a light.
 */
export const LIGHTS = {
  cabinLamp: { colour: ROOM.lampLight, intensity: 1.0,  distance: 8.5, decay: 1.0,
               pos: { x: 0, y: H - 0.17, z: 0.10 } },
  backlight: { colour: ROOM.phosLight, intensity: 0.45, distance: 3.4, decay: 1.4,
               pos: { x: 0, y: 1.30, z: -L + 0.42 } },
  ambient:   { colour: '#ffffff', intensity: 0.17 },
};

/* ── Camera ────────────────────────────────────────────────────────────────── */
export const CAMERA = { fov: 76, near: 0.02, far: 40, cant: 0.26 };

/* ── Forward panel cluster ─────────────────────────────────────────────────── */
/* The game viewport (BV) sits inside a plate (B). Both numbers below are
 * measured, not chosen: the plate is capped by the desk shelf occluding the
 * forward bulkhead below y 0.754 from the seated eye, and the split into two
 * meshes exists because redrawing an unchanged bezel as part of one big texture
 * halved the frame rate. See render/panels/host.js for the bandwidth note.
 */
export const PLATE = { w: 0.724, h: 1.246, y: 1.362 };
export const VIEWPORT = { w: 0.664, h: 1.180, ox: 0.030, oy: 0.020 };
export const VIEWPORT_Y = PLATE.y + (VIEWPORT.oy + VIEWPORT.h / 2) - PLATE.h / 2;

/* ── Mounts ────────────────────────────────────────────────────────────────── */
/* Eight local frames that instruments and wall furniture hang off. Everything
 * mounted to a wall is authored in ITS frame, never in world coordinates —
 * authoring in world silently mirrors a fixture against the readout behind it,
 * because the port and starboard frames face opposite ways.
 * `ry` / `rx` are radians; the mount applies rotation order (rx, ry, 0). */
export const MOUNTS = {
  FWD:  { x: 0, y: 0,    z: -L,    ry: 0,             rx: 0 },
  FA:   { x: 0, y: 0,    z: -L,    ry: CAMERA.cant,   rx: 0 },  // port wing, cluster A
  FC:   { x: 0, y: 0,    z: -L,    ry: -CAMERA.cant,  rx: 0 },  // stbd wing, cluster C
  DESK: { x: 0, y: 0.63, z: -1.36, ry: 0,             rx: -1.05 },
  AFT:  { x: 0, y: 0,    z:  L,    ry: Math.PI,       rx: 0 },
  PORT: { x: -W, y: 0,   z: 0,     ry: Math.PI / 2,   rx: 0 },
  STBD: { x:  W, y: 0,   z: 0,     ry: -Math.PI / 2,  rx: 0 },
  OVHD: { x: 0, y: H,    z: 0,     ry: 0,             rx: Math.PI / 2 },
};

/* How far a bezel stands off its wall. Three depths, because the forward
 * cluster is a deep instrument box, the desk band is a shallow strip, and the
 * side walls are nearly flush. */
export const DEPTH = { cluster: 0.045, band: 0.032, wall: 0.028 };

/* ── The nine panel faces — WHERE THEY ARE ─────────────────────────────────── */
/* Position and size only, in each panel's MOUNT frame, metres.
 *
 * This is deliberately HALF the panel table. The other half — pixels per metre,
 * the redraw tier, the change signature, the draw function — lives in
 * render/panels/host.js, because those are rendering decisions and this file is
 * engine-free. A port replaces host.js and keeps this.
 *
 * It lives here rather than in render/ because TWO renderers read it:
 * render/panels/ draws these faces, and render/fixtures.js places wall
 * furniture relative to them. Wall furniture authored in world coordinates
 * silently mirrors itself against the readout behind it, so both must agree,
 * and the way to make two files agree is to give them one source. */
export const PANELS = {
  A:    { mount: 'FA',   w: 0.64,      h: 0.86,      x: -0.75, y: 1.28,        dz: DEPTH.cluster + 0.001 },
  B:    { mount: 'FWD',  w: PLATE.w,   h: PLATE.h,   x: 0,     y: PLATE.y,     dz: DEPTH.cluster + 0.001 },
  BV:   { mount: 'FWD',  w: VIEWPORT.w, h: VIEWPORT.h, x: 0,   y: VIEWPORT_Y,  dz: DEPTH.cluster + 0.002 },
  C:    { mount: 'FC',   w: 0.58,      h: 0.86,      x: 0.78,  y: 1.28,        dz: DEPTH.cluster + 0.001 },
  D:    { mount: 'DESK', w: 2.08,      h: 0.34,      x: 0,     y: 0,           dz: DEPTH.band + 0.001 },
  PORT: { mount: 'PORT', w: 1.90,      h: 1.10,      x: 0.05,  y: 1.00,        dz: DEPTH.wall },
  STBD: { mount: 'STBD', w: 1.90,      h: 1.10,      x: 0,     y: 1.00,        dz: DEPTH.wall },
  AFT:  { mount: 'AFT',  w: 1.50,      h: 1.10,      x: 0,     y: 0.92,        dz: 0.010 },
  OVHD: { mount: 'OVHD', w: 0.62,      h: 0.26,      x: 0,     y: 0.34,        dz: 0.030 },
};

/* Bezel plates behind the forward cluster and the desk band. Sized larger than
 * the panel they frame; B's is 0.764 x 1.270 against a 0.724 x 1.246 plate. */
export const BEZELS = [
  { mount: 'FA',   w: 0.68,  h: 0.90,  d: DEPTH.cluster, x: -0.75, y: 1.28 },
  { mount: 'FWD',  w: 0.764, h: 1.270, d: DEPTH.cluster, x: 0,     y: PLATE.y },
  { mount: 'FC',   w: 0.62,  h: 0.90,  d: DEPTH.cluster, x: 0.78,  y: 1.28 },
  { mount: 'DESK', w: 2.12,  h: 0.38,  d: DEPTH.band,    x: 0,     y: 0 },
];

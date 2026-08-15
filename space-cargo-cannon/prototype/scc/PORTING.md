# PORTING.md — the engine boundary

What it would actually cost to move this build to Godot or Unity, and which
traps are already disarmed. Written so a later agent does not have to
rediscover any of it.

**Nothing here is a plan to port.** No effort is being spent in pursuit of
another engine. This file exists because the *structure* was chosen for
portability, and a structure chosen for a reason nobody records decays into a
structure nobody maintains.

---

## The shape of the cost

| Layer | Port cost | Why |
|---|---|---|
| `core/` | **transliteration** | No imports, no engine types, plain numbers. The step function, the tuning, the mechanism kinematics all move essentially line for line. |
| `render/adapter.js` | **rewrite, small** | This is the seam. Every three.js call in the build is here. |
| `render/mech/`, `render/room.js`, `render/fixtures.js` | **rebind** | Mesh construction against the adapter. Dimensions come from `core/`, so this is "build these shapes at these numbers", not "work out the numbers again". |
| `render/panels/` + `gui-wireframe.js` | **rewrite** | Canvas2D. See `P.5`. |
| `audio/` | **rewrite** | Web Audio graph. See `P.6`. |
| `input/` | **rewrite, small** | Raycast onto a panel and convert to panel-local metres. Every engine has this; none has it the same way. |

The simulation is not the expensive part and never was. The expensive parts are
the two places the build talks to a browser: Canvas2D panels and Web Audio.

---

## The traps

### `P.1` — The layer law is the port contract

`ARCHITECTURE.md` `L.1`–`L.3` are not style rules. They are the statement "this
directory contains no browser and no three.js", and they are grep-checkable
precisely so the claim can be verified rather than believed. A port begins by
running those three greps. If they are clean, `core/` moves; if they are not,
whatever broke them is the first thing to fix.

### `P.2` — Euler order differs, and it is silent

Three.js `Object3D.rotation` defaults to **XYZ** order. Godot `Node3D.rotation`
defaults to **YXZ**. Unity's inspector Euler angles are **ZXY**. A rotation
triple copied between them is wrong wherever more than one component is
non-zero, and wrong in a way that looks like a modelling mistake rather than a
convention mismatch.

Mitigation already in place: `pose()` returns `rot` as **Euler XYZ radians**
(`ARCHITECTURE.md` `C.3`), stated in the contract rather than assumed, and
almost every moving part in the four mechanisms rotates on a **single axis** —
where only one component is non-zero, order is irrelevant and the triple is
safe. When adding a part that genuinely needs two axes, prefer decomposing it
into nested single-axis parts. That is also better modelling.

### `P.3` — Three geometry APIs have no direct counterpart

These carry most of the mechanism geometry:

| three.js | used by | Godot analogue | note |
|---|---|---|---|
| `LatheGeometry` | breech (its primary primitive: housing, plating, throat, kicker seat) | `CSGPolygon3D` in Spin mode, or a generated `ArrayMesh` | The **profiles are pure data** — arrays of `[r, y]` pairs living in `core/mech/`. They survive intact; only the sweep is rewritten. |
| `Shape` + `ExtrudeGeometry` | carousel (drum plate, shroud, backstop, pawls), welder (jaws, cradle) | `CSGPolygon3D` in Depth mode | Same: the outlines are data in `core/mech/`, the extrusion is engine work. |
| `CatmullRomCurve3` + `TubeGeometry` | trickle (the entire chute), carousel and welder (springs, hoses) | `Curve3D` | **This is the sharp one — see below.** |

**The curve trap.** The trickle's chute is a centripetal Catmull-Rom spline, and
every published number about the trickle — its 2.06 m length, its feed latency,
where it crosses each frame rib — is measured off *that curve's arc length*.
Godot's `Curve3D` is cubic Bézier with baked sampling, not Catmull-Rom.
Reparameterising changes the spacing of every round in the chute and therefore
changes the numbers.

Mitigation: `core/mech/trickle.js` holds the waypoints and computes positions by
**arc length along its own polyline**, not by handing a parameter to an engine
curve object. The engine curve is used for the *visible tube* only. So the
round spacing is core's arithmetic and ports exactly; only the cosmetic pipe
shape is the engine's.

### `P.4` — The RNG ports, with one caveat

`core/rng.js` is sfc32 seeded through splitmix32. Both use only 32-bit integer
add, xor, shift and multiply, all of which exist in GDScript and C#. The
caveat is JavaScript-specific: `Math.imul` is used for 32-bit multiply because
plain `*` on large integers loses precision in a double. In GDScript and C#,
integer multiply is already 32-bit-correct — replace `Math.imul(a, b)` with
`a * b` and mask, and drop the `>>> 0` unsigned coercions in favour of the
language's own unsigned type.

A ported run reproduces a JS run bit for bit if these substitutions are done
correctly. That is worth checking once with a known seed, because getting it
subtly wrong yields a generator that still *looks* random.

### `P.5` — The panels are the real work

Nine instrument faces are drawn with Canvas2D through `gui-wireframe.js`, a
~750-line drawing kit with its own coordinate convention (**metres, origin
bottom-left, +y up**) that is flipped into canvas pixels internally. Each panel
is a canvas uploaded as a texture onto a quad.

In Godot the shape is the same — a `SubViewport` with `Control` nodes, or a
custom `_draw()` — but every drawing call is rewritten. The kit's API is small
and regular (`frame`, `text`, `rule`, `bar`, `dial`, `tiles`, `segments`,
`rows`, `chalk`), so the rewrite is mechanical rather than creative, but there
is no shortcut.

Two things to carry over rather than rediscover:

- **The wobble is deterministic.** `chalk()` and `greek()` hash their jitter
  from the coordinates (FNV-1a over values quantised to 0.1 mm) rather than
  calling a random source, so a redraw is identical to the previous one. Drawing
  kits usually get this wrong and the result shimmers.
- **Texture upload bandwidth is the performance regime, not triangle count.**
  Every panel redraw re-uploads the whole canvas. One 0.90 m panel at 900 px/m
  is 2.07 MB a frame and halved the frame rate re-sending an unchanged bezel.
  Hence the split of the forward face into a static plate and an animating
  viewport, and hence a dirty-flag scheduler rather than redrawing everything.
  A port that draws all nine panels every frame will be slow for this reason and
  the reason will not be obvious.

### `P.6` — The audio graph is a rewrite, and the room is in it

`audio/` builds a Web Audio graph: a master chain with a **generated** impulse
response (0.20 s of decaying noise plus ten explicit early-reflection taps,
synthesised to match a 2.4 × 3.1 × 2.0 m hard box), a resonator bus of five
bandpass filters standing in for the can's body, **seventeen** shared `PannerNode`
positions, and eight ambient layers.

Godot has `AudioStreamPlayer3D`, reverb buses and effect chains, but no
convolver taking an arbitrary generated buffer and no equivalent of scheduling
sample-accurate one-shots against an audio clock. The mapping is:

- the seventeen panner positions become seventeen `AudioStreamPlayer3D` nodes —
  these are already **data**, a table of world coordinates in `audio/stage.js`,
  so they move over directly. Nine are the fixed furniture spots; the other
  eight are the hull facets, and those are *computed* from `SECT` rather than
  written out, which ports even better — the same arithmetic reproduces them.
  **Keeping them as fixed nodes was the point.** The alternative considered was
  one shared damage panner moved per strike, which would need sample-accurate
  position automation; Godot's `AudioStreamPlayer3D` moves on the frame clock
  and could not reproduce it. See the reversal note in `audio/stage.js`;
- the body resonator becomes a bus with band-pass effects;
- the convolver becomes `AudioEffectReverb`, which is not the same thing and
  will not sound identical;
- the synthesised voices become either generated `AudioStreamGenerator` buffers
  or baked samples. Baking is the honest answer, and it means the synthesis
  parameters in `audio/voices.js` become a build step rather than runtime code.

**Scheduling is the part that bites.** Web Audio schedules against
`ctx.currentTime` with a fixed 50 ms lead, which is why a burst of shots lands
as separate impacts. An engine that plays sounds on the frame clock will
collapse them. Keep the lead.

### `P.7` — Handedness: Godot free, Unity not

| | up | forward | handedness |
|---|---|---|---|
| three.js | +Y | −Z | right |
| Godot | +Y | −Z | right |
| Unity | +Y | **+Z** | **left** |

Godot needs **no coordinate conversion at all** — this build's axes are already
Godot's axes, which is why `core/units.js` can be read straight into a Godot
project. Unity needs a Z flip, and flipping Z also reverses the sense of every
rotation about X and Y. If Unity is ever the target, do the flip once at the
adapter and never in `core/`.

### `P.8` — The section cut is a renderer global

The servicing bench cuts the room open with `renderer.clippingPlanes`, a
renderer-level global that clips every material at once. Godot has no such
thing; it would become a shader parameter on every material in the build.

This is a **bench feature, not a game feature** — it exists to inspect
mechanisms. If it is not carried over, nothing in the game is lost.

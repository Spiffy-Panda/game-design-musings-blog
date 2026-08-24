// core/physics.js — the deterministic solver the loose dice live in.
//
// WHAT THIS IS, PLAINLY. Each die is simulated as a BOUNDING SPHERE with a
// per-shape radius, integrated at a fixed step, resting on one of two support
// planes (the table top inside its footprint, the floor outside it). Sphere-sphere
// separation keeps dice from interpenetrating, so placing one nudges its
// neighbours and a crowded table behaves like a crowded table.
//
// WHAT THIS IS NOT. There is no rigid-body solver here: no inertia tensor, no
// contact manifold, no angular dynamics. Orientation is KINEMATIC — a die spins
// while airborne and snaps to a real face-down pose when it sleeps (the pose is
// computed from the actual mesh, so a settled die shows a true face, but it did
// not get there by being solved). For round one, where the only interactions are
// pick and place, the difference is not observable. It will be the moment anything
// is thrown, and that is the seam: replace this module, keep the interface.
//
// Determinism: fixed step, stable iteration order, and all randomness seeded
// upstream. Same seed and same inputs give the same table, which is what makes a
// toolkit change measurable rather than merely felt.
//
// Layer law: no three.js, no DOM, no unseeded randomness.

export function makeWorldPhysics(cfg, room) {
  const bodies = [];
  const byId = new Map();

  const tableMinX = room.table.cx - room.table.w / 2;
  const tableMaxX = room.table.cx + room.table.w / 2;
  const tableMinZ = room.table.cz - room.table.d / 2;
  const tableMaxZ = room.table.cz + room.table.d / 2;

  /** Which surface holds up a body at (x, z) — the table, or the floor beyond it. */
  function supportY(x, z) {
    const onTable = x >= tableMinX && x <= tableMaxX && z >= tableMinZ && z <= tableMaxZ;
    return onTable ? room.table.top : room.floor;
  }

  function add(body) {
    const b = {
      id: body.id,
      x: body.x, y: body.y, z: body.z,
      vx: 0, vy: 0, vz: 0,
      r: body.r,
      spin: 0,               // radians accumulated while airborne; render consumes it
      spinAxis: body.spinAxis || [0, 1, 0],
      spinRate: body.spinRate || 0,
      restFace: body.restFace || 0,
      asleep: false,
      sleepFor: 0,
      active: true,          // false once the item is slotted — slots are kinematic
    };
    bodies.push(b);
    byId.set(b.id, b);
    return b;
  }

  /** A slotted item leaves the simulation entirely. Shelves are not physics. */
  function deactivate(id) { const b = byId.get(id); if (b) { b.active = false; b.asleep = true; } }
  function activate(id, x, y, z) {
    const b = byId.get(id);
    if (!b) return null;
    b.active = true; b.asleep = false; b.sleepFor = 0;
    b.x = x; b.y = y; b.z = z; b.vx = b.vy = b.vz = 0;
    return b;
  }

  function wake(b) { b.asleep = false; b.sleepFor = 0; }

  /** One fixed step. Called only by `advance`; exposed so a test can drive it. */
  function step(dt) {
    // 1 — integrate
    for (const b of bodies) {
      if (!b.active || b.asleep) continue;
      b.vy += cfg.gravity * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      b.spin += b.spinRate * dt;
    }

    // 2 — support planes
    for (const b of bodies) {
      if (!b.active || b.asleep) continue;
      const floorY = supportY(b.x, b.z) + b.r;
      if (b.y <= floorY) {
        b.y = floorY;
        if (b.vy < 0) b.vy = -b.vy * cfg.restitution;
        if (Math.abs(b.vy) < 0.05) b.vy = 0;
        b.vx *= cfg.friction; b.vz *= cfg.friction;
        b.spinRate *= cfg.friction;
      }
    }

    // 3 — pairwise separation. n^2 over a few dozen bodies; a grid would be
    //     premature here and would also have to be made order-stable.
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (!a.active) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (!b.active) continue;
        if (a.asleep && b.asleep) continue;
        let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const minD = a.r + b.r;
        let d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= minD * minD) continue;
        let d = Math.sqrt(d2);
        if (d < 1e-6) {
          // Exactly coincident: push apart along a fixed axis rather than a random
          // one, so a degenerate spawn still resolves the same way every run.
          dx = 1; dy = 0; dz = 0; d = 1;
        }
        const nx = dx / d, ny = dy / d, nz = dz / d;
        const overlap = minD - d;
        wake(a); wake(b);
        // Equal-mass positional correction, then an impulse along the normal.
        const push = overlap * 0.5;
        a.x -= nx * push; a.y -= ny * push; a.z -= nz * push;
        b.x += nx * push; b.y += ny * push; b.z += nz * push;
        const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
        if (rvn < 0) {
          const jimp = -(1 + cfg.restitution) * rvn * 0.5;
          a.vx -= nx * jimp; a.vy -= ny * jimp; a.vz -= nz * jimp;
          b.vx += nx * jimp; b.vy += ny * jimp; b.vz += nz * jimp;
        }
      }
    }

    // 4 — sleep. A settled table must actually be settled, or the lab's "same
    //     seed, same room" claim quietly stops being true between frames.
    for (const b of bodies) {
      if (!b.active || b.asleep) continue;
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      const grounded = b.y <= supportY(b.x, b.z) + b.r + 1e-4;
      if (speed < cfg.sleepSpeed && grounded) {
        b.sleepFor += 1;
        if (b.sleepFor >= cfg.sleepFrames) {
          b.asleep = true;
          b.vx = b.vy = b.vz = 0; b.spinRate = 0;
        }
      } else {
        b.sleepFor = 0;
      }
    }
  }

  let acc = 0;
  /**
   * Advance by real elapsed time, in fixed substeps.
   *
   * The clamp at `maxSubsteps` is a spiral-of-death guard, and it is also the one
   * place frame rate can leak into the result: a tab that stalls for a second
   * drops steps rather than simulating them. Acceptable for a viewer, NOT
   * acceptable for a measured run — a headless run should call `step` directly.
   */
  function advance(elapsed) {
    acc += Math.min(elapsed, cfg.step * cfg.maxSubsteps * 4);
    let n = 0;
    while (acc >= cfg.step && n < cfg.maxSubsteps) { step(cfg.step); acc -= cfg.step; n += 1; }
    if (n === cfg.maxSubsteps) acc = 0;
    return n;
  }

  /** True once nothing is moving — the point a screenshot is reproducible. */
  function settled() {
    return bodies.every((b) => !b.active || b.asleep);
  }

  return { bodies, byId, add, step, advance, settled, deactivate, activate, wake, supportY,
           bounds: { tableMinX, tableMaxX, tableMinZ, tableMaxZ } };
}

/* scc_mech_rest_pose.mjs — what does a mechanism look like when nothing is
 * happening, and does app/mech-driver.js park it there?
 *
 * Run:  node utils/js/scc_mech_rest_pose.mjs
 *
 * Anchors to the repo root off its own location (CLAUDE.md Rule 1).
 *
 * THE QUESTION. mech-driver's carouselPhases computes `elapsed = act.total -
 * act.t` and falls back to Infinity when there is no clip exchange, so the
 * resting phase is clamp01(Infinity / CAROUSEL_INDEX_S) = 1, not 0. The drum's
 * cycle is documented as seamless (six-fold symmetry), which would make phase 1
 * and phase 0 the same picture. This checks whether that is actually true, part
 * by part, and does the same for the other three mechanisms.
 */

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SCC = path.join(ROOT, 'space-cargo-cannon', 'prototype', 'scc');
const mod = (rel) => import(pathToFileURL(path.join(SCC, rel)).href);

const IDS = ['breech', 'carousel', 'trickle', 'welder'];
const OPTS = { gravity: 'thrust' };

const fmt = (v) => (Array.isArray(v) ? `[${v.map((n) => n.toFixed(5)).join(', ')}]` : String(v));

function diffPose(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out = [];
  for (const k of [...keys].sort()) {
    const ta = a[k] || {}, tb = b[k] || {};
    for (const f of ['pos', 'rot', 'scale', 'visible']) {
      const va = ta[f], vb = tb[f];
      if (va === undefined && vb === undefined) continue;
      let same;
      if (Array.isArray(va) && Array.isArray(vb)) same = va.every((n, i) => Math.abs(n - vb[i]) < 1e-6);
      else same = va === vb;
      if (!same) out.push(`${k}.${f}:  ${fmt(va)}  ->  ${fmt(vb)}`);
    }
  }
  return out;
}

for (const id of IDS) {
  const def = await mod(`core/mech/${id}.js`);
  const chans = def.CHANNELS.map((c) => c.name);
  const all = (v) => Object.fromEntries(chans.map((c) => [c, v]));
  const p0 = def.pose(all(0), OPTS);
  const p1 = def.pose(all(1), OPTS);
  const d = diffPose(p0, p1);
  console.log(`── ${id}  channels [${chans.join(', ')}]  parts ${def.PARTS.length}`);
  if (!d.length) {
    console.log('   phase 0 and phase 1 are the SAME pose — resting at either end is identical.');
  } else {
    console.log(`   phase 0 and phase 1 DIFFER in ${d.length} transform field(s):`);
    for (const line of d.slice(0, 24)) console.log(`     ${line}`);
    if (d.length > 24) console.log(`     ... and ${d.length - 24} more`);
  }
  /* per channel, with the others parked at 0 — which channel does not close its
   * own loop is the useful question, not whether all of them together do */
  for (const c of chans) {
    const one = def.pose({ ...all(0), [c]: 1 }, OPTS);
    const dc = diffPose(p0, one);
    console.log(`   ${c}: 0 -> 1 changes ${dc.length} field(s)`
      + (dc.length && dc.length <= 6 ? `\n     ${dc.join('\n     ')}` : ''));
  }
  console.log('');
}

/* ── what the driver actually hands them, sim-side ─────────────────────────── */
const { phasesFor } = await mod('app/mech-driver.js');
const { createState } = await mod('core/sim/state.js');
const { createBus } = await mod('core/events.js');
const { step } = await mod('core/sim/step.js');
const { setTrickle, startClip } = await mod('core/sim/servicing.js');
const { FIXED_DT } = await mod('core/tuning.js');

const defs = {};
for (const id of IDS) defs[id] = await mod(`core/mech/${id}.js`);

const bus = createBus();
const S = createState({ seed: 20260815 });

const show = (label) => {
  const parts = IDS.map((id) => {
    const ph = phasesFor(id, defs[id], S, S.t);
    return `${id} { ${Object.entries(ph).map(([k, v]) => `${k}:${v.toFixed(3)}`).join(', ')} }`;
  });
  console.log(`${label.padEnd(34)} ${parts.join('   ')}`);
};

console.log('PHASES THE DRIVER HANDS EACH MECHANISM');
show('t=0, trickle OFF, no action');
setTrickle(S, true, 0);
show('trickle ON (what boot.js does)');
for (let i = 0; i < 12; i++) step(S, FIXED_DT, bus);
show('after 12 steps (0.1 s)');
startClip(S, 1, bus);
show('clip exchange just started');
for (let i = 0; i < 80; i++) step(S, FIXED_DT, bus);
show('0.67 s into the exchange');
for (let i = 0; i < 400; i++) step(S, FIXED_DT, bus);
show('exchange over');

/* ── how often does the trickle actually advance? ──────────────────────────── */
const { TRICKLE_S, TRICKLE_CAPACITY } = await mod('core/tuning.js');
const T = createState({ seed: 20260815 });
setTrickle(T, true, 0);
const b2 = createBus();
let firstDeliver = -1, advances = 0, lastRes = T.trickle.resident;
for (let i = 0; i < 120 * 200; i++) {
  step(T, FIXED_DT, b2);
  b2.clear();
  if (T.trickle.resident !== lastRes) { advances++; lastRes = T.trickle.resident; }
  if (firstDeliver < 0 && T.trickle.delivered > 0) firstDeliver = T.t;
}
console.log('');
console.log(`TRICKLE  capacity ${TRICKLE_CAPACITY}, one advance per ${TRICKLE_S}s`);
console.log(`  priming advances in the first 200 s: ${advances}`);
console.log(`  first round delivered to the breech at t = ${firstDeliver.toFixed(2)}s`);
console.log(`  feed/meter phase is a sawtooth from the first frame because boot.js calls setTrickle(S, true, 0)`);

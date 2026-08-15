/* scc_gunfire_cue_sync.mjs — does one fired round produce one gun report?
 *
 * Run:  node utils/js/scc_gunfire_cue_sync.mjs
 *
 * Anchors to the repo root off its own location (CLAUDE.md Rule 1), so it runs
 * from any CWD.
 *
 * WHAT IT MEASURES. It runs the real sim for a transit, captures every
 * `gun.fire` event, then plays those events through the REAL cue table in
 * audio/cues.js with a stub voice kit that records the time and destination of
 * every `thunk` instead of synthesising one. No AudioContext is needed because
 * the cue table only ever calls S.v.*; the graph is never touched.
 *
 * Reported:
 *   · events vs thunk voices (1:1 is the target)
 *   · the distribution of thunks-per-event
 *   · shot cadence vs report cadence
 *   · peak thunk density in a 1 s sliding window, per side and overall
 */

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');            // scrap_scripts/js -> repo root
const SCC = path.join(ROOT, 'space-cargo-cannon', 'prototype', 'scc');
const mod = (rel) => import(pathToFileURL(path.join(SCC, rel)).href);

const { step } = await mod('core/sim/step.js');
const { createState } = await mod('core/sim/state.js');
const { createBus, EVENTS } = await mod('core/events.js');
const { setTrickle, startClip, handsFree } = await mod('core/sim/servicing.js');
const { CYCLE, FIXED_DT } = await mod('core/tuning.js');
const { TRANSIT_S } = await mod('core/lane.js');
const { CUES } = await mod('audio/cues.js');
const { RNG } = await mod('audio/voices.js');

const SEED = 20260815;

/* ── run the sim, capture gun.fire ─────────────────────────────────────────── */
const bus = createBus();
const S = createState({ seed: SEED });
const fires = [];
const dry = [];
bus.on(EVENTS.GUN_FIRE, (d) => fires.push({ ...d }));
bus.on(EVENTS.GUN_DRY, (d) => dry.push({ ...d }));
setTrickle(S, true, 0);
while (S.t < TRANSIT_S) {
  step(S, FIXED_DT, bus);
  bus.drain();
  /* keep PD-2 fed by hand so the sample is not dominated by a dry gun.
   * `mag` is the internal magazine under the two-pool ammo model; it was
   * `rounds` before 2026-08-15. */
  if (handsFree(S) && S.pds[1].mag <= 0 && S.pds[1].spares > 0) startClip(S, 1, bus);
}

/* ── play them through the real cue table ──────────────────────────────────── */
const thunks = [];   // { t, side }
const stubSpot = (name) => ({ in: { name } });
const stubS = {
  rng: RNG('cue-sync'),
  spots: {
    tubesPort: stubSpot('port'), tubesStbd: stubSpot('stbd'),
    knob: stubSpot('knob'), plant: stubSpot('plant'), ann: stubSpot('ann'),
    tapeB: stubSpot('tapeB'), aft: stubSpot('aft'), duct: stubSpot('duct'),
    busSrc: stubSpot('bus'),
  },
  v: new Proxy({}, {
    get: (_, k) => (k === 'thunk'
      ? ((when, dest) => { thunks.push({ t: when, side: dest.name }); })
      : (() => {})),
  }),
  stage: { setCharacter() {} },
  setPhase() {},
};

const fireCue = CUES[EVENTS.GUN_FIRE];
/* `when` is the event's own sim `t`. In the live build schedTime() adds a
 * constant lead and a per-batch anchor; both are affine and identical for every
 * event in a batch, so relative spacing — the only thing this measures — is
 * unchanged by leaving them out. */
const hist = {};
for (const f of fires) {
  const before = thunks.length;
  fireCue(stubS, f, f.t);
  const n = thunks.length - before;
  hist[n] = (hist[n] || 0) + 1;
}

/* ── report ────────────────────────────────────────────────────────────────── */

const gaps = [];
for (let i = 1; i < fires.length; i++) if (fires[i].pd === fires[i - 1].pd) gaps.push(fires[i].t - fires[i - 1].t);
gaps.sort((a, b) => a - b);
const median = (arr) => (arr.length ? arr[Math.floor(arr.length / 2)] : NaN);

function peakDensity(times, win = 1.0) {
  const t = times.slice().sort((a, b) => a - b);
  let best = 0, lo = 0;
  for (let hi = 0; hi < t.length; hi++) {
    while (t[hi] - t[lo] > win) lo++;
    best = Math.max(best, hi - lo + 1);
  }
  return best;
}

const portT = thunks.filter((x) => x.side === 'port').map((x) => x.t);
const stbdT = thunks.filter((x) => x.side === 'stbd').map((x) => x.t);

console.log(`seed ${SEED}   ${TRANSIT_S}s transit   CYCLE ${CYCLE}s`);
console.log('');
console.log(`gun.fire events        ${fires.length}   (one per ROUND fired)`);
console.log(`gun.dry  events        ${dry.length}`);
console.log(`thunk voices scheduled ${thunks.length}`);
console.log(`ratio                  ${(thunks.length / fires.length).toFixed(3)} thunks per round fired`);
console.log('');
console.log('thunks per gun.fire event:');
for (const k of Object.keys(hist).sort((a, b) => a - b)) {
  console.log(`  ${k} thunk(s)  ${String(hist[k]).padStart(6)} events`);
}
console.log('');
console.log('rounds-remaining payload seen by the cue:');
const rhist = {};
for (const f of fires) { const r = Math.min(5, f.rounds); rhist[r] = (rhist[r] || 0) + 1; }
for (const k of Object.keys(rhist).sort((a, b) => a - b)) {
  console.log(`  rounds=${k === '5' ? '>=5' : k}  ${String(rhist[k]).padStart(6)} events`);
}
console.log('');
console.log(`shot cadence   median same-gun gap ${median(gaps).toFixed(3)}s  (CYCLE ${CYCLE}s)`);
console.log(`report spread  a single event spans up to ${(2 * 0.48).toFixed(2)}s of thunks`);
console.log('');
console.log(`peak thunk density, 1 s window:  port ${peakDensity(portT)}   stbd ${peakDensity(stbdT)}   both ${peakDensity(thunks.map((x) => x.t))}`);
console.log(`peak SHOT  density, 1 s window:  port ${peakDensity(fires.filter((f) => f.pd === 0).map((f) => f.t))}   stbd ${peakDensity(fires.filter((f) => f.pd === 1).map((f) => f.t))}   both ${peakDensity(fires.map((f) => f.t))}`);
console.log('');

/* Overlap: how many thunks are still ringing (0.34 s tail, the longest node in
 * the thunk voice) when the next one starts, per side. */
function overlap(times) {
  const t = times.slice().sort((a, b) => a - b);
  let n = 0;
  for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] < 0.34) n++;
  return t.length ? n / (t.length - 1) : 0;
}
console.log(`fraction of thunks starting inside the previous one's 0.34 s tail:`);
console.log(`  port ${(overlap(portT) * 100).toFixed(1)}%   stbd ${(overlap(stbdT) * 100).toFixed(1)}%`);
console.log('');
console.log('a one-thunk-per-round cue would give:');
console.log(`  voices ${fires.length}  ratio 1.000  peak/s both ${peakDensity(fires.map((f) => f.t))}`);
console.log(`  overlap port ${(overlap(fires.filter((f) => f.pd === 0).map((f) => f.t)) * 100).toFixed(1)}%  stbd ${(overlap(fires.filter((f) => f.pd === 1).map((f) => f.t)) * 100).toFixed(1)}%`);

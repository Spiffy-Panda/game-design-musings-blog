/* utils/js/scc_ammo_two_pool_drive.mjs
 *
 * Drives the SCC unified prototype's simulation headlessly to check the
 * two-pool ammunition model (_AM.1-_AM.5) and to MEASURE the balance
 * consequences rather than reason about them.
 *
 * core/ is pure — no THREE, no DOM, no AudioContext — so it imports straight
 * into node and the loop below is the same fixed step app/boot.js runs.
 *
 * Run:  node utils/js/scc_ammo_two_pool_drive.mjs
 *
 * Anchors to the repo root per Rule 1, so it runs from any CWD.
 */

import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');
const SCC = resolve(ROOT, 'space-cargo-cannon', 'prototype', 'scc');
const load = (rel) => import(new URL('file://' + resolve(SCC, rel).replace(/\\/g, '/')).href);

const { createBus } = await load('core/events.js');
const { createState } = await load('core/sim/state.js');
const { step } = await load('core/sim/step.js');
const { setTrickle, startClip, handsFree } = await load('core/sim/servicing.js');
const T = await load('core/tuning.js');
const { TRANSIT_S } = await load('core/lane.js');

const { FIXED_DT, CLIP, CYCLE, TRICKLE_S, TRICKLE_CAPACITY, SPARES, EXCHANGE_S } = T;

/* ── ⛔ STALE — THIS HARNESS MODELS A STATE SHAPE THAT NO LONGER EXISTS ───────
 *
 * It fails loudly rather than running, because the failure it would otherwise
 * produce is the dangerous kind: every dead field reads `undefined`, every
 * comparison against it is false, and the script prints a full, well-formatted,
 * entirely fictional balance table. That exact thing already happened once here
 * (see ARCHITECTURE.md's warning on what check-contracts.mjs does NOT cover) —
 * a stale `S.pds[1].rounds` silently disabled a whole branch and nobody noticed
 * until the numbers were checked by hand.
 *
 * What changed: the one-chute-one-gun model became ONE TRUNK WITH A FORK.
 *   S.trickle.resident  -> S.trickle.legs[k].resident   (one per gun)
 *   S.trickle.loose     -> S.trickle.clip + trunkLoose(S)
 *   S.trickle.pd        -> gone; the fork is round-robin
 *   S.pds[k].spares     -> gone; one shared S.rack.clips[] with per-clip counts
 *   setTrickle(S,on,k)  -> setTrickle(S,on)
 *
 * NOT REWRITTEN ON PURPOSE. This is a pure balance-measurement tool, and Panda
 * has suspended all timing/cost/balance work until further notice. Rewriting it
 * would mean deciding what the new numbers should be measured against, which is
 * exactly the suspended question. Revive it when balance work resumes.
 */
/* Detect the NEW shape rather than the absence of the old one: a missing field
 * is exactly what this whole guard exists to stop us reasoning from. */
const stale = Array.isArray(createState({ seed: 1 }).trickle?.legs);
if (stale) {
  console.error(
    '\n⛔ scc_ammo_two_pool_drive.mjs is STALE and will not run.\n\n'
    + '   It models S.trickle.resident / .loose / .pd and S.pds[k].spares, all of\n'
    + '   which were removed by the trunk-and-fork rebuild. Left un-rewritten\n'
    + '   deliberately: it is a balance tool, and balance work is suspended.\n\n'
    + '   See the comment block at the top of this file for the field mapping.\n');
  process.exit(2);
}

/* ── a run harness ─────────────────────────────────────────────────────────
 * `policy(S, bus)` is the player. It is called once per step with hands
 * already ticked, which is the same point input/regions.js would act at.
 */
function run({ seed, trickleOn, tricklePd = 0, policy = () => {},
               until = TRANSIT_S, preload = 0 }) {
  const bus = createBus();
  const S = createState({ seed });
  if (trickleOn) setTrickle(S, true, tricklePd);
  if (preload) S.trickle.resident = preload;

  const fired = [0, 0];          // rounds discharged, per PD
  const fromTube = [0, 0];
  const fromMag = [0, 0];
  const dry = [0, 0];
  const exchanges = [0, 0];
  let firstMagDraw = [null, null];   // sim time each gun first ate its reserve
  let magEmptyAt = [null, null];     // ...and first ran its reserve to zero

  bus.on('gun.fire', (d) => {
    fired[d.pd]++;
    if (d.src === 'tube') fromTube[d.pd]++;
    else {
      fromMag[d.pd]++;
      if (firstMagDraw[d.pd] === null) firstMagDraw[d.pd] = d.t;
    }
  });
  bus.on('gun.dry', (d) => { dry[d.pd]++; });
  bus.on('serv.clipStart', (d) => { exchanges[d.pd]++; });

  const samples = [];
  while (S.t < until) {
    step(S, FIXED_DT, bus);
    bus.drain();
    policy(S, bus);
    for (let k = 0; k < 2; k++) {
      if (S.pds[k].mag <= 0 && magEmptyAt[k] === null) magEmptyAt[k] = S.t;
    }
    samples.push({ t: S.t, res: S.trickle.resident, m0: S.pds[0].mag, m1: S.pds[1].mag });
  }
  return { S, fired, fromTube, fromMag, dry, exchanges, firstMagDraw, magEmptyAt, samples };
}

/* the "ideal servant" player: exchange the moment a magazine is empty and the
 * hands are free. It is the LOWER bound on exchanges — a real player is later. */
const servant = (S, bus) => {
  if (!handsFree(S)) return;
  for (let k = 0; k < 2; k++) if (S.pds[k].mag <= 0) { startClip(S, k, bus); return; }
};

const f2 = (x) => (x === null ? '  —  ' : x.toFixed(2));
const line = (s) => console.log(s);

line('══ CONSTANTS ══════════════════════════════════════════════════════════');
line(`CYCLE ${CYCLE}  TRICKLE_S ${TRICKLE_S}  TRICKLE_CAPACITY ${TRICKLE_CAPACITY}`);
line(`CLIP ${CLIP}  SPARES ${SPARES}  EXCHANGE_S ${EXCHANGE_S}  TRANSIT_S ${TRANSIT_S}`);
line(`gun rate ${(1 / CYCLE).toFixed(3)}/s   chute rate ${(1 / TRICKLE_S).toFixed(3)}/s`);
line(`net drain under continuous fire ${((1 / CYCLE) - (1 / TRICKLE_S)).toFixed(3)}/s`);
line('');

/* ── 1. THE FALL-THROUGH, on a driven run ──────────────────────────────────
 * Chute on PD-1 (index 0). Watch resident fall while PD-1 fires and mag hold;
 * then starve the chute and watch mag start to move.
 */
line('══ 1. TUBE -> MAGAZINE FALL-THROUGH (seed 4242, chute on pd 0) ════════');
{
  const bus = createBus();
  const S = createState({ seed: 4242 });
  setTrickle(S, true, 0);

  let starvedAt = null;
  const log = [];
  const mark = (why) => log.push({
    why, t: +S.t.toFixed(2), res: S.trickle.resident,
    loose: S.trickle.loose, spares: S.pds[0].spares, mag: S.pds[0].mag,
  });

  let lastTube = 0, lastMag = 0;
  bus.on('gun.fire', (d) => {
    if (d.pd !== 0) return;
    if (d.src === 'tube') lastTube = d.t; else lastMag = d.t;
  });

  mark('start');
  /* phase A: let the column fill and the gun work off it */
  while (S.t < 90) { step(S, FIXED_DT, bus); bus.drain(); }
  mark('t=90, fed');
  const magAt90 = S.pds[0].mag;
  const tubeFiresBy90 = lastTube > 0;

  /* phase B: STARVE THE CHUTE. Empty the locker and the column the way a run
   * that outspent its spares would, and keep stepping. */
  S.trickle.loose = 0;
  S.pds[0].spares = 0;
  starvedAt = S.t;
  mark('starved');
  while (S.t < 90 + 60) { step(S, FIXED_DT, bus); bus.drain(); }
  mark('t=150, starved');

  for (const r of log) {
    line(`  ${String(r.why).padEnd(16)} t=${String(r.t).padStart(6)}  ` +
         `tube=${String(r.res).padStart(3)}  loose=${String(r.loose).padStart(3)}  ` +
         `spares=${r.spares}  mag=${String(r.mag).padStart(3)}`);
  }
  line(`  magazine at t=90 (fed):        ${magAt90} / ${CLIP}` +
       `   ${magAt90 === CLIP ? 'HELD — untouched' : 'MOVED'}`);
  line(`  magazine at t=150 (starved):   ${S.pds[0].mag} / ${CLIP}`);
  line(`  tube-fed shots seen before starve: ${tubeFiresBy90 ? 'yes' : 'no'}` +
       `   last mag-fed shot at t=${f2(lastMag || null)}`);
  line(`  starved at t=${f2(starvedAt)}`);
}
line('');

/* ── 2. BALANCE, measured over 180 s transits ──────────────────────────────
 * Three seeds so a number is not one seed's accident. Two conditions:
 *   FED   chute on pd 0 for the whole transit
 *   BARE  no chute at all
 * Player policy: the ideal servant above, so exchanges are the MINIMUM the
 * model demands rather than a guess.
 */
line('══ 2. A 180 s TRANSIT, ideal-servant player ═══════════════════════════');
const SEEDS = [1, 7, 4242];
const acc = { fedFired: 0, unfedFired: 0, fedTube: 0, fedMag: 0,
              fedExch: 0, unfedExch: 0, dryFed: 0, dryUnfed: 0,
              firstMag: [], magEmpty: [], residentEnd: [], spares0: [], spares1: [] };

for (const seed of SEEDS) {
  const r = run({ seed, trickleOn: true, tricklePd: 0, policy: servant });
  acc.fedFired += r.fired[0]; acc.unfedFired += r.fired[1];
  acc.fedTube += r.fromTube[0]; acc.fedMag += r.fromMag[0];
  acc.fedExch += r.exchanges[0]; acc.unfedExch += r.exchanges[1];
  acc.dryFed += r.dry[0]; acc.dryUnfed += r.dry[1];
  acc.firstMag.push(r.firstMagDraw[0]);
  acc.magEmpty.push(r.magEmptyAt[1]);
  acc.residentEnd.push(r.S.trickle.resident);
  acc.spares0.push(r.S.pds[0].spares); acc.spares1.push(r.S.pds[1].spares);

  line(`  seed ${String(seed).padStart(5)}  ` +
       `PD-1(fed)  fired ${String(r.fired[0]).padStart(3)} ` +
       `(tube ${String(r.fromTube[0]).padStart(3)} / mag ${String(r.fromMag[0]).padStart(3)})  ` +
       `exch ${r.exchanges[0]}  dry ${r.dry[0]}  ` +
       `1st-mag t=${f2(r.firstMagDraw[0])}  tube-end ${r.S.trickle.resident}`);
  line(`  ${''.padStart(11)}PD-2(bare) fired ${String(r.fired[1]).padStart(3)} ` +
       `(tube ${String(r.fromTube[1]).padStart(3)} / mag ${String(r.fromMag[1]).padStart(3)})  ` +
       `exch ${r.exchanges[1]}  dry ${r.dry[1]}  ` +
       `mag-empty t=${f2(r.magEmptyAt[1])}  spares ${r.S.pds[1].spares}`);
}

const n = SEEDS.length;
line('');
line(`  MEAN over ${n} seeds, denominator = one 180 s transit:`);
line(`    fed gun   fired ${(acc.fedFired / n).toFixed(1)}  ` +
     `= tube ${(acc.fedTube / n).toFixed(1)} + mag ${(acc.fedMag / n).toFixed(1)}`);
line(`    bare gun  fired ${(acc.unfedFired / n).toFixed(1)}`);
line(`    exchanges fed ${(acc.fedExch / n).toFixed(2)}  bare ${(acc.unfedExch / n).toFixed(2)}` +
     `  TOTAL ${((acc.fedExch + acc.unfedExch) / n).toFixed(2)} per transit`);
line(`    dry clicks fed ${(acc.dryFed / n).toFixed(1)}  bare ${(acc.dryUnfed / n).toFixed(1)}`);
line(`    fed gun first ate its magazine at t = ` +
     acc.firstMag.map((x) => f2(x)).join(', '));
line(`    bare gun first ran its magazine to zero at t = ` +
     acc.magEmpty.map((x) => f2(x)).join(', '));
line(`    spares left: fed ${acc.spares0.join('/')}   bare ${acc.spares1.join('/')}`);
line('');

/* ── 3. THE WALK BUDGET, against HANDOFF.md §7.2's 10.17 s per exchange ──── */
const WALK_S = 10.17;    // HANDOFF.md §7.2, itemised: 3.87 walk + 2.40 up/down
                         // + 1.50 drum + 2.40 breech
const totalExch = (acc.fedExch + acc.unfedExch) / n;
line('══ 3. HANDS-OFF BUDGET vs HANDOFF.md §7.2 ═════════════════════════════');
line(`  §7.2 baseline: 13 exchanges x ${WALK_S} s = ${(13 * WALK_S).toFixed(1)} s ` +
     `= ${((13 * WALK_S) / TRANSIT_S * 100).toFixed(0)} % of a ${TRANSIT_S} s transit`);
line(`  measured now:  ${totalExch.toFixed(2)} exchanges x ${WALK_S} s = ` +
     `${(totalExch * WALK_S).toFixed(1)} s = ` +
     `${((totalExch * WALK_S) / TRANSIT_S * 100).toFixed(1)} % of the transit`);
line(`  in-seat cost only (EXCHANGE_S, no walk): ` +
     `${(totalExch * EXCHANGE_S).toFixed(1)} s = ` +
     `${((totalExch * EXCHANGE_S) / TRANSIT_S * 100).toFixed(1)} %`);
line('');

/* ── 4. CLOSED-FORM CROSS-CHECK (an INDEPENDENT source for §5) ─────────────
 * Nothing here reads the simulation. If these disagree with section 2 by more
 * than the firing pattern explains, one of the two is wrong.
 */
line('══ 4. CLOSED FORM, no simulation involved ═════════════════════════════');
const netDrain = 1 / CYCLE - 1 / TRICKLE_S;
line(`  continuous fire, fed gun:`);
line(`    tube empties in TRICKLE_CAPACITY / netDrain = ` +
     `${(TRICKLE_CAPACITY / netDrain).toFixed(1)} s`);
line(`    then magazine drains at netDrain, lasting CLIP / netDrain = ` +
     `${(CLIP / netDrain).toFixed(1)} s per clip`);
line(`    one full magazine + ${SPARES} spares = ` +
     `${((CLIP * (1 + SPARES)) / netDrain / 60).toFixed(1)} min of continuous fire`);
line(`  continuous fire, bare gun:`);
line(`    magazine lasts CLIP * CYCLE = ${(CLIP * CYCLE).toFixed(1)} s`);
line(`    magazine + ${SPARES} spares = ${(CLIP * (1 + SPARES) * CYCLE).toFixed(1)} s` +
     ` = ${(CLIP * (1 + SPARES) * CYCLE / TRANSIT_S * 100).toFixed(0)} % of a transit`);
line(`    exchanges demanded by continuous fire over ${TRANSIT_S} s = ` +
     `${Math.max(0, Math.ceil((TRANSIT_S / CYCLE - CLIP) / CLIP))}`);
line('');
line('  tube depth as time: TRICKLE_CAPACITY * CYCLE = ' +
     `${(TRICKLE_CAPACITY * CYCLE).toFixed(1)} s of UNINTERRUPTED fire from full`);
line('');

/* ── 5. DUTY CYCLE — how much of the transit is a gun actually firing? ──────
 * This is the denominator the closed form in 4 is silently assuming is 1.0.
 * Rounds fired * CYCLE is the time the gun spent on cycles that produced a
 * shot, over the 180 s transit.
 */
line('══ 5. FIRING DUTY CYCLE (why the tube never fills) ════════════════════');
line(`  fed gun  ${(acc.fedFired / n * CYCLE).toFixed(1)} s of ${TRANSIT_S} s = ` +
     `${(acc.fedFired / n * CYCLE / TRANSIT_S * 100).toFixed(1)} % firing`);
line(`  bare gun ${(acc.unfedFired / n * CYCLE).toFixed(1)} s of ${TRANSIT_S} s = ` +
     `${(acc.unfedFired / n * CYCLE / TRANSIT_S * 100).toFixed(1)} % firing`);
line(`  the chute delivers ${(TRANSIT_S / TRICKLE_S).toFixed(0)} rounds over the ` +
     `whole transit; the fed gun fired ${(acc.fedFired / n).toFixed(0)}.`);
line(`  idle time available to build the column: ` +
     `${(TRANSIT_S - acc.fedFired / n * CYCLE).toFixed(1)} s = ` +
     `${((TRANSIT_S - acc.fedFired / n * CYCLE) / TRICKLE_S).toFixed(0)} rounds of headroom` +
     ` against a ${TRICKLE_CAPACITY}-round column`);
line('');

/* ── 6. THE SAME TRANSIT WITH THE TUBE PRELOADED ───────────────────────────
 * The chute starting FULL rather than empty is the one tuning lever this
 * measurement argues for. Proposed, not applied — the code still starts at 0.
 */
line('══ 6. IF THE TUBE STARTED FULL (proposal, NOT applied) ════════════════');
const pre = { fired: 0, tube: 0, mag: 0, exch: 0, first: [] };
for (const seed of SEEDS) {
  const r = run({ seed, trickleOn: true, tricklePd: 0,
                  policy: servant, preload: TRICKLE_CAPACITY });
  pre.fired += r.fired[0]; pre.tube += r.fromTube[0]; pre.mag += r.fromMag[0];
  pre.exch += r.exchanges[0]; pre.first.push(r.firstMagDraw[0]);
  line(`  seed ${String(seed).padStart(5)}  fed gun fired ${r.fired[0]} ` +
       `(tube ${r.fromTube[0]} / mag ${r.fromMag[0]})  exch ${r.exchanges[0]}  ` +
       `1st-mag t=${f2(r.firstMagDraw[0])}  tube-end ${r.S.trickle.resident}`);
}
line(`  MEAN: fired ${(pre.fired / n).toFixed(1)} = tube ${(pre.tube / n).toFixed(1)} ` +
     `+ mag ${(pre.mag / n).toFixed(1)}, exchanges ${(pre.exch / n).toFixed(2)}`);
line(`  first magazine draw moves from t=` +
     `${f2(acc.firstMag[0])} (empty start) to t=${f2(pre.first[0])} (full start)`);

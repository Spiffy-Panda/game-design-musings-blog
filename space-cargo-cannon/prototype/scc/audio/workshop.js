/* audio/workshop.js — the audio layer, described as data.
 *
 * LAYER: audio. Imports its three siblings for the tables they publish and
 * nothing else. IT MUST NOT IMPORT core/events.js — ARCHITECTURE.md L.5 reserves
 * the catalogue for cues.js, and check-layers.mjs enforces it. The event types
 * below are therefore written as bare strings and CHECKED AGAINST `CUES` at
 * module load (see `verify` at the bottom), which is the same guarantee by a
 * different route: a typo or a renamed event fails loudly here rather than
 * showing up as a source that auditions silence.
 *
 * ── WHAT THIS FILE IS FOR ───────────────────────────────────────────────────
 * The audio layer is the one part of this build with no picture. The room shows
 * you the guns, the trickle, the hull and the ledger; the thing that turns an
 * event into eleven scheduled nodes is four files of prose and arithmetic with
 * no surface at all. This is that surface: every source in the mix, how each one
 * is made, what its parameters are, and — the part that is actually hard to hold
 * in your head — WHICH OF THOSE PARAMETERS ARE TIED TO SOMETHING ELSE.
 *
 * It is DATA, not behaviour. render/panels/draw-workshop.js draws it and
 * input/regions.js hangs hit regions off it, and neither of them may import this
 * file (L.6) — app/boot.js injects it, exactly as it injects the draw files'
 * geometry into the hit-test layer.
 *
 * ── THE ONE RULE FOR EDITING THIS FILE ──────────────────────────────────────
 * A NUMBER THAT THE CODE ALSO USES MUST BE IMPORTED, NEVER RETYPED. Every
 * quantity a reader might check against the mix comes in through an import:
 * BED_LEVELS, BED_RATES, HULLSKIN_LP and the field terms from bed.js, BODY_MODES
 * and LEAD from stage.js and cues.js. bed.js's phase arrays and stage.js's mode
 * table were literals inside their closures until this file needed them; they
 * were hoisted rather than copied, and that is the pattern to follow.
 *
 * Where a number is NOT imported it is because it is a voice-internal literal
 * (thunk's 58-80 Hz sub, the tape's 26 ms mark step) that has no name in
 * voices.js to import. Those live in `sub` and `detail` strings, which are
 * DESCRIPTIONS and are labelled as such — never in a `params` row, where they
 * would read as a live reading. If voices.js ever names one, import it.
 */

import { CUES } from './cues.js';
import {
  BED_LEVELS, BED_RATES, HULLSKIN_LP,
  TICK_FIELD_RATE, TICK_FIELD_BIG, TAPE_FIELD_MARKS,
} from './bed.js';
import { BODY_MODES } from './stage.js';

/* ── Formatting helpers ──────────────────────────────────────────────────────
 * The panels print these strings verbatim, so the rounding decisions are here
 * rather than in render/. A four-element phase array is the single most common
 * shape in this file and it always prints the same way. */
const arr4 = (a, dp = 3) => a.map((v) => Number(v.toFixed(dp))).join(' · ');
const hz = (v) => (v >= 1000 ? (v / 1000).toFixed(2) + ' kHz' : v + ' Hz');

/** Standard link strings, so the same tie reads identically wherever it appears
 *  and a reader can scan the column for repeats. */
const LINK = {
  phase: 'lane phase → core/lane.js phaseAt(t)',
  field: 'field 0..1 → lane.intensity(t), polled in cues.frame',
  lamp: "lamp dial → ui.detent{control:'lamp'} → stage.setCharacter",
  camera: 'camera eye + forward, jolted — app/boot.js frame()',
  pdIndex: 'payload.pd — EVEN IS PORT (cues.js sideOf)',
  facet: 'payload.facet → that facet’s own panner (stage.js facetSpotTable)',
  none: null,
};

/* ════════════════════════════════════════════════════════════════════════════
   THE BED — eight continuous or self-pumping layers. audio/bed.js.
   Each is a source that is always running once the context is live; none of
   them is triggered by anything, which is what makes them the bed.
   ═══════════════════════════════════════════════════════════════════════════ */

/* Level rows are identical in shape for all eight, so they are built rather
 * than typed eight times — this also makes it impossible for one layer's row to
 * quietly index a different table. */
const levelRow = (name) => ({
  name: 'level [4]',
  value: arr4(BED_LEVELS[name]),
  link: LINK.phase,
});

const BED = [
  {
    id: 'bed.hullskin', group: 'BED', name: 'hull skin', where: 'aft',
    file: 'audio/bed.js', layer: 'hullskin',
    blurb: 'Brown noise under a slow lowpass: BOOST rumble and ARRESTOR structure, '
         + 'near-silent through coast — which is the point of coast. It also pumps '
         + 'sparse pink hisses, the skin flexing against the frame.',
    graph: {
      nodes: [
        { id: 'nz', label: 'brown noise', sub: 'loop · rate 0.62', col: 0, row: 0 },
        { id: 'lp', label: 'lowpass', sub: 'f per phase · Q 1.1', col: 1, row: 0 },
        { id: 'lfo', label: 'drift LFO', sub: '0.041 Hz · ±30 Hz', col: 0, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 0 },
        { id: 'pump', label: 'pump: hissV', sub: '260–960 Hz · pink', col: 1, row: 2 },
        { id: 'spot', label: 'spot “aft”', sub: 'panner 0, 1.05, +1.45', col: 3, row: 0 },
      ],
      edges: [['nz', 'lp'], ['lp', 'g'], ['g', 'spot'],
              ['lfo', 'lp', { dash: true, label: 'f' }], ['pump', 'g']],
    },
    params: [
      levelRow('hullskin'),
      { name: 'lowpass f [4]', value: arr4(HULLSKIN_LP, 0) + ' Hz', link: LINK.phase },
      { name: 'hiss rate [4]', value: BED_RATES.hullskin.map((r) => (1 / r).toFixed(1)).join(' · ') + ' s apart',
        link: LINK.phase },
      { name: 'drift', value: '0.041 Hz, ±30 Hz on the corner', link: 'free-running — never resets' },
    ],
  },
  {
    id: 'bed.air', group: 'BED', name: 'air handler', where: 'duct',
    file: 'audio/bed.js', layer: 'air',
    blurb: 'The base coat. It is the layer that means “habitable”, and the one whose '
         + 'absence you notice rather than its presence.',
    graph: {
      nodes: [
        { id: 'nz', label: 'pink noise', sub: 'loop · rate 0.85', col: 0, row: 0 },
        { id: 'lp', label: 'lowpass', sub: '250 Hz · Q 0.7', col: 1, row: 0 },
        { id: 'mot', label: 'motor', sub: 'triangle 43 Hz · 0.016', col: 1, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 0 },
        { id: 'lfo', label: 'drift LFO', sub: '0.0071 Hz — 2m20s', col: 0, row: 1 },
        { id: 'spot', label: 'spot “duct”', sub: 'panner +0.94, 1.63, +0.55', col: 3, row: 0 },
      ],
      edges: [['nz', 'lp'], ['lp', 'g'], ['mot', 'g'], ['g', 'spot'],
              ['lfo', 'lp', { dash: true, label: 'f' }]],
    },
    params: [
      levelRow('air'),
      { name: 'lowpass', value: '250 Hz · Q 0.7', link: LINK.none },
      { name: 'motor', value: '43 Hz triangle at 0.016', link: LINK.none },
      { name: 'drift', value: '0.0071 Hz — slower than any transit phase', link: LINK.none },
    ],
  },
  {
    id: 'bed.fan', group: 'BED', name: 'scrubber fan', where: 'plant',
    file: 'audio/bed.js', layer: 'fan',
    blurb: 'A fan you could sleep next to. Bright fan noise is the fastest way to '
         + 'make a small room exhausting, so this one is soft and low.',
    graph: {
      nodes: [
        { id: 'nz', label: 'pink noise', sub: 'loop · rate 1.0', col: 0, row: 0 },
        { id: 'bp', label: 'bandpass', sub: '460 Hz · Q 0.9', col: 1, row: 0 },
        { id: 'bl', label: 'blade rate', sub: 'triangle 84 Hz · 0.022', col: 1, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 0 },
        { id: 'spot', label: 'spot “plant”', sub: 'panner +1.06, 0.62, −0.33', col: 3, row: 0 },
      ],
      edges: [['nz', 'bp'], ['bp', 'g'], ['bl', 'g'], ['g', 'spot']],
    },
    params: [
      levelRow('fan'),
      { name: 'band', value: '460 Hz · Q 0.9, drifting 0.0117 Hz ±60', link: LINK.none },
      { name: 'blade', value: '84 Hz triangle, detune drift ±10 ¢', link: LINK.none },
    ],
  },
  {
    id: 'bed.pump', group: 'BED', name: 'pump', where: 'plant',
    file: 'audio/bed.js', layer: 'pump',
    blurb: 'The room’s heartbeat, and the only layer with a rhythm. Deliberately '
         + 'just below a resting pulse, which reads as calm rather than urgency.',
    graph: {
      nodes: [
        { id: 'o1', label: '62 Hz tri', sub: '× 0.42', col: 0, row: 0 },
        { id: 'o2', label: '124 Hz tri', sub: '× 0.151', col: 0, row: 1 },
        { id: 'o3', label: '186 Hz tri', sub: '× 0.063', col: 0, row: 2 },
        { id: 'p', label: 'pulse gain', sub: 'LFO 0.92 Hz · depth 0.12', col: 1, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 1 },
        { id: 'spot', label: 'spot “plant”', sub: 'panner +1.06, 0.62, −0.33', col: 3, row: 1 },
      ],
      edges: [['o1', 'p'], ['o2', 'p'], ['o3', 'p'], ['p', 'g'], ['g', 'spot']],
    },
    params: [
      levelRow('pump'),
      { name: 'pulse', value: '0.92 Hz — 55 bpm, under a resting pulse', link: LINK.none },
      { name: 'detune drift', value: '±4 ¢ at 0.023 Hz on the fundamental', link: LINK.none },
    ],
  },
  {
    id: 'bed.bus', group: 'BED', name: 'bus hum', where: 'busSrc',
    file: 'audio/bed.js', layer: 'bus',
    blurb: 'An electrical room with no mains hum has nothing for an electrical event '
         + 'to interrupt. Every fault sound in the vocabulary depends on the contrast '
         + 'with a floor that is already there.',
    graph: {
      nodes: [
        { id: 'o1', label: '50 Hz tri', sub: '× 0.30', col: 0, row: 0 },
        { id: 'o2', label: '100 Hz tri', sub: '× 0.09', col: 0, row: 1 },
        { id: 'o3', label: '150 Hz tri', sub: '× 0.033', col: 0, row: 2 },
        { id: 'lp', label: 'lowpass', sub: '380 Hz · Q 0.8', col: 1, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 1 },
        { id: 'spot', label: 'spot “busSrc”', sub: 'panner 0, 1.30, −1.45', col: 3, row: 1 },
      ],
      edges: [['o1', 'lp'], ['o2', 'lp'], ['o3', 'lp'], ['lp', 'g'], ['g', 'spot']],
    },
    params: [
      levelRow('bus'),
      { name: 'partials', value: '50 / 100 / 150 Hz at 1 · 0.30 · 0.11', link: LINK.none },
      { name: 'lowpass', value: '380 Hz · Q 0.8 — no drift, on purpose', link: LINK.none },
    ],
  },
  {
    id: 'bed.tape', group: 'BED', name: 'closure tape', where: 'tapeB',
    file: 'audio/bed.js', layer: 'tape',
    blurb: 'One quiet printed row a second. In FIELDS the row gets longer with the '
         + 'density, so the paperwork audibly keeps up with the work.',
    graph: {
      nodes: [
        { id: 'pump', label: 'pump', sub: '1.0 s ± 3% jitter', col: 0, row: 0 },
        { id: 'pv', label: 'printV', sub: 'n marks · 26 ms apart', col: 1, row: 0 },
        { id: 'nz', label: 'mark: nzV', sub: '2.1 kHz ±8% · Q 9 · 9 ms', col: 2, row: 0 },
        { id: 'adv', label: 'paper advance', sub: '3.6→2.2 kHz sweep', col: 2, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 3, row: 0 },
        { id: 'spot', label: 'spot “tapeB”', sub: 'panner −0.11, 1.28, −1.50', col: 4, row: 0 },
      ],
      edges: [['pump', 'pv'], ['pv', 'nz'], ['pv', 'adv'], ['nz', 'g'], ['adv', 'g'], ['g', 'spot']],
    },
    params: [
      levelRow('tape'),
      { name: 'interval', value: '1.0 s, σ 3% — an exact printer is a clock', link: LINK.none },
      { name: 'marks / row', value: `1, or 1 + ⌊field · ${TAPE_FIELD_MARKS} + rand·2⌋ in FIELDS`,
        link: LINK.field },
    ],
  },
  {
    id: 'bed.ticks', group: 'BED', name: 'hull ticks', where: 'aft',
    file: 'audio/bed.js', layer: 'ticks',
    blurb: 'Micrometeoroid ticks whose rate follows the field. The 5–19% that are '
         + '“big” send into the can body — which is what ties the ambient layer to '
         + 'the impact vocabulary, so a hull strike sounds like a very large one of '
         + 'these rather than like a different game.',
    graph: {
      nodes: [
        { id: 'pump', label: 'pump', sub: 'Poisson at rate[phase]', col: 0, row: 0 },
        { id: 'nz', label: 'nzV tick', sub: '2.6 kHz small · 1.4 kHz big', col: 1, row: 0 },
        { id: 'ring', label: 'ringV', sub: 'big ticks only · 0.7–1.3 kHz', col: 1, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 0 },
        { id: 'body', label: 'can body', sub: 'big ticks send 0.15', col: 2, row: 2 },
        { id: 'spot', label: 'spot “aft”', sub: 'panner 0, 1.05, +1.45', col: 3, row: 0 },
      ],
      edges: [['pump', 'nz'], ['pump', 'ring'], ['nz', 'g'], ['ring', 'g'], ['g', 'spot'],
              ['nz', 'body', { dash: true, label: 'send' }]],
    },
    params: [
      levelRow('ticks'),
      { name: 'rate [4]', value: arr4(BED_RATES.ticks, 2) + ' /s', link: LINK.phase },
      { name: 'field term', value: `+ field · ${TICK_FIELD_RATE} /s — FIELDS only`, link: LINK.field },
      { name: 'big chance', value: `0.05 + field · ${TICK_FIELD_BIG}`, link: LINK.field },
    ],
  },
  {
    id: 'bed.charge', group: 'BED', name: 'charge hum', where: 'both breech heads',
    file: 'audio/bed.js', layer: 'charge',
    blurb: 'The demoted charge tell: felt more than heard, and the only bed layer '
         + 'about the guns rather than about the room. One source feeds both heads — '
         + 'they share a charge bus in the fiction.',
    graph: {
      nodes: [
        { id: 'o1', label: '71 Hz tri', sub: '× 0.5 · detune drift ±3 ¢', col: 0, row: 0 },
        { id: 'o2', label: '142 Hz tri', sub: '× 0.24 — bends flat when sour', col: 0, row: 1 },
        { id: 'o3', label: '192.4 Hz sine', sub: '2.71× — the inharmonic one', col: 0, row: 2 },
        { id: 'lp', label: 'lowpass', sub: '260 Hz · Q 1.2', col: 1, row: 1 },
        { id: 'g', label: 'level gain', sub: 'ramped on phase', col: 2, row: 1 },
        { id: 'sp1', label: 'spot “tubesPort”', sub: 'panner −0.44, 1.66, +0.30', col: 3, row: 0 },
        { id: 'sp2', label: 'spot “tubesStbd”', sub: 'panner +0.44, 1.66, +0.30', col: 3, row: 2 },
      ],
      edges: [['o1', 'lp'], ['o2', 'lp'], ['o3', 'lp'], ['lp', 'g'], ['g', 'sp1'], ['g', 'sp2']],
    },
    params: [
      levelRow('charge'),
      { name: 'sour 0..1', value: 'detunes the 2nd partial −38 ¢, lifts the 2.71 to 0.17, opens the lowpass to 350 Hz',
        link: 'PARKED AT ZERO — this build has no thermal model, and driving it off '
            + 'an adjacent quantity would be a tell that fires for the wrong reason' },
      { name: 'gain drift', value: '0.4 Hz, ±0.008', link: LINK.none },
    ],
  },
];

/* ════════════════════════════════════════════════════════════════════════════
   THE CUES — one per event the catalogue voices. audio/cues.js.
   `event` is the trigger and the audition target. The payload an audition uses
   is auditionPayload(event), derived from SELFTEST_SCRIPT.
   ═══════════════════════════════════════════════════════════════════════════ */

const CUE = [
  {
    id: 'cue.gun.fire', group: 'CUE', name: 'gun fire — thunk', where: 'tubesPort / tubesStbd',
    file: 'audio/voices.js thunk()', event: 'gun.fire',
    blurb: 'THE STAR. One round, one report, at that round’s own time and its own '
         + 'firing head. Explicitly not a gun crack — a rail launcher inside a sealed '
         + 'can is a body blow, and the crack happens outside the hull where nobody '
         + 'is listening.',
    graph: {
      nodes: [
        { id: 'ev', label: 'gun.fire', sub: 'one per round', col: 0, row: 1 },
        { id: 'sub', label: 'thumpV', sub: 'sine 58–80 → ×0.42 · 240 ms', col: 1, row: 0 },
        { id: 'cl', label: 'nzV clack', sub: '1.25 kHz · Q 3.5 · 20 ms', col: 1, row: 1 },
        { id: 'rg', label: 'ringV plate', sub: '170 Hz · 2 partials', col: 1, row: 2 },
        { id: 'sw', label: 'EM swell', sub: 'saw 84 Hz → lp 210 · 300 ms', col: 1, row: 3 },
        { id: 'ex', label: 'excite()', sub: 'energy 0.8 → loose parts', col: 1, row: 4 },
        { id: 'body', label: 'can body', sub: 'sends 0.55 / 0.30', col: 2, row: 0 },
        { id: 'spot', label: 'side spot', sub: 'pd 0 → port, 1 → stbd', col: 3, row: 2 },
      ],
      edges: [['ev', 'sub'], ['ev', 'cl'], ['ev', 'rg'], ['ev', 'sw'], ['ev', 'ex'],
              ['sub', 'body', { dash: true, label: '0.55' }],
              ['cl', 'body', { dash: true, label: '0.30' }],
              ['sub', 'spot'], ['cl', 'spot'], ['rg', 'spot'], ['sw', 'spot']],
    },
    params: [
      { name: 'sub f0', value: '58–80 Hz, drawn fresh per shot', link: 'stage RNG — no two reports identical' },
      { name: 'destination', value: 'tubesPort or tubesStbd', link: LINK.pdIndex },
      { name: 'body send', value: '0.55 on the sub, 0.30 on the clack', link: LINK.lamp },
      { name: 'excite energy', value: '0.8 → up to two ticks elsewhere in the room', link: LINK.lamp },
      { name: 'payload.rounds', value: 'READ BY NOTHING — deliberately', link:
        'an ammunition readout; a report that changed character for a reason the '
        + 'player cannot see is the tell that lies. Panel C carries the number.' },
    ],
  },
  {
    id: 'cue.hull.strike', group: 'CUE', name: 'hull strike', where: 'the struck facet',
    file: 'audio/cues.js', event: 'hull.strike',
    blurb: 'The hardest body send anything makes (0.9). A small strike drops the '
         + 'groan and two thirds of the level — the groan is what makes a hit feel '
         + 'structural, so spending it on every pebble spends it.',
    graph: {
      nodes: [
        { id: 'ev', label: 'hull.strike', sub: '{facet, plates, big}', col: 0, row: 1 },
        { id: 'th', label: 'thumpV', sub: '88 → 30 Hz · 300 ms', col: 1, row: 0 },
        { id: 'nz', label: 'nzV smash', sub: '900 Hz · pink · 60 ms', col: 1, row: 1 },
        { id: 'gr', label: 'groanV', sub: 'big only · 1.6 s, lp RISES', col: 1, row: 2 },
        { id: 'ex', label: 'excite()', sub: 'energy 1.0 big / 0.55 small', col: 1, row: 3 },
        { id: 'body', label: 'can body', sub: 'sends 0.9 / 0.4', col: 2, row: 0 },
        { id: 'spot', label: 'facet spot', sub: 'one panner per H1..H8', col: 3, row: 1 },
      ],
      edges: [['ev', 'th'], ['ev', 'nz'], ['ev', 'gr'], ['ev', 'ex'],
              ['th', 'body', { dash: true, label: '0.9' }],
              ['nz', 'body', { dash: true, label: '0.4' }],
              ['th', 'spot'], ['nz', 'spot'], ['gr', 'spot']],
    },
    params: [
      { name: 'destination', value: 'facet<H1..H8>, else aft', link: LINK.facet },
      { name: 'size scale k', value: 'big 1.0 · small 0.62', link: 'payload.big' },
      { name: 'groan', value: 'big strikes only, 1.6 s', link: 'payload.big' },
      { name: 'listener', value: 'the ears follow the jolted eye', link: LINK.camera },
    ],
  },
  {
    id: 'cue.hull.breach', group: 'CUE', name: 'hull breach', where: 'the breached facet',
    file: 'audio/cues.js', event: 'hull.breach',
    blurb: 'The strike already carried the bang. THIS IS THE LOSS: air leaving, over '
         + 'three seconds. The hiss starts 150 ms after the event because the plate '
         + 'has to fail before it can leak.',
    graph: {
      nodes: [
        { id: 'ev', label: 'hull.breach', sub: '{facet}', col: 0, row: 0 },
        { id: 'hi', label: 'hissV', sub: '1.9 → 1.4 kHz · 3.1 s total', col: 1, row: 0 },
        { id: 'bp', label: 'beep ×3', sub: 'at +0.5 s, once the strip catches up', col: 1, row: 1 },
        { id: 'spot', label: 'facet spot', sub: 'where the hole is', col: 2, row: 0 },
        { id: 'ann', label: 'spot “ann”', sub: 'desk-shelf annunciator', col: 2, row: 1 },
      ],
      edges: [['ev', 'hi'], ['ev', 'bp'], ['hi', 'spot'], ['bp', 'ann']],
    },
    params: [
      { name: 'onset', value: '+150 ms — the plate fails first', link: LINK.none },
      { name: 'envelope', value: 'a 0.3 · s 1.6 · d 1.2 s, amp 0.11', link: LINK.none },
      { name: 'beeps', value: '3 — a breach is news', link: LINK.none },
      { name: 'destination', value: 'facet spot + annunciator', link: LINK.facet },
    ],
  },
  {
    id: 'cue.hull.patched', group: 'CUE', name: 'hull patched', where: 'the patched facet',
    file: 'audio/cues.js', event: 'hull.patched',
    blurb: 'One beep and not three: a breach is news, a repair is a receipt.',
    graph: {
      nodes: [
        { id: 'ev', label: 'hull.patched', sub: '{facet, lost}', col: 0, row: 0 },
        { id: 'cl', label: 'clackV', sub: '1.4 kHz · ring 380 · body 0.35', col: 1, row: 0 },
        { id: 'hi', label: 'hissV', sub: '2.1 → 0.9 kHz — the arc dying', col: 1, row: 1 },
        { id: 'bp', label: 'beep ×1', sub: 'at +360 ms', col: 1, row: 2 },
        { id: 'spot', label: 'facet spot', sub: 'the plate is part of the can again', col: 2, row: 0 },
      ],
      edges: [['ev', 'cl'], ['ev', 'hi'], ['ev', 'bp'], ['cl', 'spot'], ['hi', 'spot']],
    },
    params: [
      { name: 'body send', value: '0.35 on the clack', link: LINK.lamp },
      { name: 'destination', value: 'facet spot', link: LINK.facet },
      { name: 'payload.lost', value: 'READ BY THE ROOM, NOT BY THIS CUE', link:
        'app/boot.js repaints the facet as sound only when lost reaches 0' },
    ],
  },
  {
    id: 'cue.gun.reseat', group: 'CUE', name: 'clip reseat', where: 'that gun’s head',
    file: 'audio/cues.js', event: 'gun.reseat',
    blurb: 'A latch closing, then the mass of the clip settling 240 ms later. The '
         + 'delay is the sound of something heavy arriving after the mechanism that '
         + 'moved it; removing it makes the exchange feel weightless.',
    graph: {
      nodes: [
        { id: 'ev', label: 'gun.reseat', sub: '{pd}', col: 0, row: 0 },
        { id: 'cl', label: 'clackV', sub: '1.5 kHz · ring 340 · second 90 ms', col: 1, row: 0 },
        { id: 'th', label: 'thumpV', sub: '96 → 40 Hz, at +240 ms', col: 1, row: 1 },
        { id: 'body', label: 'can body', sub: 'sends 0.3 / 0.4', col: 2, row: 1 },
        { id: 'spot', label: 'side spot', sub: 'port or stbd head', col: 3, row: 0 },
      ],
      edges: [['ev', 'cl'], ['ev', 'th'], ['cl', 'spot'], ['th', 'spot'],
              ['th', 'body', { dash: true, label: '0.4' }]],
    },
    params: [
      { name: 'settle delay', value: '240 ms', link: LINK.none },
      { name: 'destination', value: 'tubesPort or tubesStbd', link: LINK.pdIndex },
      { name: 'reachability', value: 'NOTHING EMITS THIS IN THE RUNNING BUILD', link:
        'the exchange latch came off panel C (_R.1); startClip has no caller. '
        + 'Reachable by hand: __scc.sim.startClip(__scc.S, 0, __scc.bus)' },
    ],
  },
  {
    id: 'cue.serv.clipStart', group: 'CUE', name: 'clip exchange start', where: 'that gun’s head',
    file: 'audio/cues.js', event: 'serv.clipStart',
    blurb: 'The latch releasing. The same clackV family as the reseat that closes it, '
         + 'but lighter, brighter and with no settling mass, so the pair reads as '
         + 'open-then-shut rather than as two of the same event.',
    graph: {
      nodes: [
        { id: 'ev', label: 'serv.clipStart', sub: '{pd}', col: 0, row: 0 },
        { id: 'cl', label: 'clackV', sub: '1.75 kHz · ring 520 · body 0.18', col: 1, row: 0 },
        { id: 'spot', label: 'side spot', sub: 'port or stbd head', col: 2, row: 0 },
      ],
      edges: [['ev', 'cl'], ['cl', 'spot']],
    },
    params: [
      { name: 'destination', value: 'tubesPort or tubesStbd', link: LINK.pdIndex },
      { name: 'reachability', value: 'same orphan as gun.reseat — no caller', link:
        'input/regions.js was the only producer of S.act.kind === "clip"' },
    ],
  },
  {
    id: 'cue.serv.trickleFeed', group: 'CUE', name: 'trickle feed', where: 'that gun’s head',
    file: 'audio/cues.js', event: 'serv.trickleFeed',
    blurb: 'THE MOST FREQUENT CUE IN THE BUILD — roughly every 0.70 s for as long as '
         + 'the trickle is feeding, and the level is set by that fact and nothing '
         + 'else. It is meant to be noticed when it STOPS. Anything with a transient, '
         + 'a ring or a pitch would be a metronome inside thirty seconds.',
    graph: {
      nodes: [
        { id: 'ev', label: 'serv.trickleFeed', sub: '{pd} · ~0.70 s', col: 0, row: 0 },
        { id: 'nz', label: 'nzV', sub: '1.75 kHz ±10% · Q 7 · 8 ms', col: 1, row: 0 },
        { id: 'body', label: 'can body', sub: 'token send 0.05', col: 2, row: 1 },
        { id: 'spot', label: 'side spot', sub: 'the leg that got the round', col: 2, row: 0 },
      ],
      edges: [['ev', 'nz'], ['nz', 'spot'], ['nz', 'body', { dash: true, label: '0.05' }]],
    },
    params: [
      { name: 'amp', value: '0.05 — quieter than the hull ticks it plays against', link: LINK.none },
      { name: 'pitch scatter', value: '±10%, per delivery', link: 'stage RNG' },
      { name: 'destination', value: 'tubesPort or tubesStbd', link: LINK.pdIndex },
    ],
  },
  {
    id: 'cue.serv.carouselIndex', group: 'CUE', name: 'carousel index', where: 'aft (the drum)',
    file: 'audio/voices.js detent()', event: 'serv.carouselIndex',
    blurb: 'The drum stepping 60°. A detent IS this sound — a spring-loaded ball '
         + 'dropping into the next notch — so it is the knob’s voice moved to the '
         + 'drum and pitched down for the larger mechanism.',
    graph: {
      nodes: [
        { id: 'ev', label: 'serv.carouselIndex', sub: '{station}', col: 0, row: 0 },
        { id: 'nz', label: 'nzV', sub: '1.75 kHz · Q 5 · 14 ms', col: 1, row: 0 },
        { id: 'rg', label: 'ringV', sub: '430 Hz · 2.62× partial', col: 1, row: 1 },
        { id: 'ex', label: 'excite()', sub: 'energy 0.34', col: 1, row: 2 },
        { id: 'body', label: 'can body', sub: 'send 0.40', col: 2, row: 0 },
        { id: 'spot', label: 'spot “aft”', sub: 'the drum is bolted to that bulkhead', col: 3, row: 0 },
      ],
      edges: [['ev', 'nz'], ['ev', 'rg'], ['ev', 'ex'], ['nz', 'spot'], ['rg', 'spot'],
              ['nz', 'body', { dash: true, label: '0.40' }]],
    },
    params: [
      { name: 'destination', value: 'aft — 0.10 m in z, 0.55 in x from the drum axis',
        link: 'FIXED 2026-08-15: it read a d.pd that is not in the payload and fell '
            + 'back to 1, so every index arrived at the starboard head. There is ONE drum.' },
      { name: 'payload.station', value: 'carried, deliberately unused', link:
        'pitching by station would invent a mechanism in which the stations differ' },
      { name: 'reachability', value: 'no consumer drives the drum from this event',
        link: 'app/mech-driver.js poses the drum from S.act instead' },
    ],
  },
  {
    id: 'cue.rock.killed', group: 'CUE', name: 'rock killed', where: 'aft (hull skin)',
    file: 'audio/cues.js', event: 'rock.killed',
    blurb: 'A kill happens outside a sealed hull, so what reaches the ear is not an '
         + 'explosion — it is the skin being pushed. Kept quiet on purpose: a '
         + 'satisfying kill sound becomes a machine gun of satisfaction in ten seconds.',
    graph: {
      nodes: [
        { id: 'ev', label: 'rock.killed', sub: '{kind, value, x, y}', col: 0, row: 0 },
        { id: 'nz', label: 'nzV', sub: '760 Hz · pink · 55 ms', col: 1, row: 0 },
        { id: 'rg', label: 'ringV', sub: '300 Hz · 2 partials', col: 1, row: 1 },
        { id: 'body', label: 'can body', sub: 'send 0.16', col: 2, row: 0 },
        { id: 'spot', label: 'spot “aft”', sub: 'the room has no exterior panner', col: 3, row: 0 },
      ],
      edges: [['ev', 'nz'], ['ev', 'rg'], ['nz', 'spot'], ['rg', 'spot'],
              ['nz', 'body', { dash: true, label: '0.16' }]],
    },
    params: [
      { name: 'size multiplier', value: '1.25 for big, 1.0 for small', link:
        'payload.kind — FIXED 2026-08-15. It used to test value > 1, but value is the '
        + 'CREDIT AWARD (4 small, 30 big), so the multiplier was permanently on.' },
      { name: 'payload.x / y', value: 'unused', link: 'no exterior panner exists' },
    ],
  },
  {
    id: 'cue.rock.diverted', group: 'CUE', name: 'rock diverted', where: 'aft',
    file: 'audio/cues.js', event: 'rock.diverted',
    blurb: 'A divert is a glance, not a hit: brighter, shorter, and no body send at '
         + 'all. The absence of the can answering is the whole tell — it did not '
         + 'touch us.',
    graph: {
      nodes: [
        { id: 'ev', label: 'rock.diverted', sub: '{kind}', col: 0, row: 0 },
        { id: 'nz', label: 'nzV sweep', sub: '1.5 → 2.4 kHz · 45 ms', col: 1, row: 0 },
        { id: 'spot', label: 'spot “aft”', sub: '—', col: 2, row: 0 },
      ],
      edges: [['ev', 'nz'], ['nz', 'spot']],
    },
    params: [
      { name: 'body send', value: 'NONE — and that is the design', link:
        'the can not answering is how you know it missed' },
    ],
  },
  {
    id: 'cue.gun.dry', group: 'CUE', name: 'gun dry', where: 'ann',
    file: 'audio/cues.js', event: 'gun.dry',
    blurb: 'One relay tick on the desk strip, 10 ms, amp 0.05, no fanfare. Running a '
         + 'gun empty deserves a tick.',
    graph: {
      nodes: [
        { id: 'ev', label: 'gun.dry', sub: '{pd}', col: 0, row: 0 },
        { id: 'nz', label: 'nzV', sub: '3.0 kHz · Q 4 · 10 ms · 0.05', col: 1, row: 0 },
        { id: 'spot', label: 'spot “ann”', sub: 'desk-shelf relay strip', col: 2, row: 0 },
      ],
      edges: [['ev', 'nz'], ['nz', 'spot']],
    },
    params: [
      { name: 'lead-in', value: 'NOT CARRIED OVER from the bench', link:
        'the bench snapped a relay two seconds early; nothing in this build knows '
        + 'a gun is about to run dry, and inventing the prediction would invent a mechanic' },
    ],
  },
  {
    id: 'cue.serv.patchStart', group: 'CUE', name: 'welder arc', where: 'the facet being patched',
    file: 'audio/cues.js', event: 'serv.patchStart',
    blurb: 'A contact closing before current flows — the same relay-tick-then-tone '
         + 'construction the annunciator uses, because it is the same physical fact.',
    graph: {
      nodes: [
        { id: 'ev', label: 'serv.patchStart', sub: '{facet}', col: 0, row: 0 },
        { id: 'nz', label: 'nzV contact', sub: '2.6 kHz · 12 ms', col: 1, row: 0 },
        { id: 'hi', label: 'hissV arc', sub: '2.4 → 2.0 kHz · 850 ms', col: 1, row: 1 },
        { id: 'spot', label: 'facet spot', sub: 'where the welder is working', col: 2, row: 0 },
      ],
      edges: [['ev', 'nz'], ['ev', 'hi'], ['nz', 'spot'], ['hi', 'spot']],
    },
    params: [
      { name: 'destination', value: 'facet spot', link: LINK.facet },
      { name: 'arc hold', value: '450 ms sustain — shorter than PATCH_S', link:
        'the arc is the start of the patch, not its duration; panel A carries the bar' },
    ],
  },
  {
    id: 'cue.ui.detent', group: 'CUE', name: 'console detent', where: 'knob',
    file: 'audio/voices.js detent()', event: 'ui.detent',
    blurb: 'One click of a detented control, and the ONLY cue that writes back into '
         + 'the mix: the lamp knob also sets the can’s character.',
    graph: {
      nodes: [
        { id: 'ev', label: 'ui.detent', sub: '{control, index 0..8}', col: 0, row: 1 },
        { id: 'nz', label: 'nzV', sub: '2.1 kHz · Q 5 · 14 ms', col: 1, row: 0 },
        { id: 'rg', label: 'ringV', sub: '540 Hz · 2.62× partial', col: 1, row: 1 },
        { id: 'ex', label: 'excite()', sub: 'energy 0.4 × amp', col: 1, row: 2 },
        { id: 'ch', label: 'setCharacter', sub: 'lamp only — index / 8', col: 1, row: 3 },
        { id: 'body', label: 'can body', sub: 'send 0.40 · Q × 0.8–1.2', col: 2, row: 1 },
        { id: 'spot', label: 'spot “knob”', sub: 'port end of the desk', col: 3, row: 1 },
      ],
      edges: [['ev', 'nz'], ['ev', 'rg'], ['ev', 'ex'], ['ev', 'ch'],
              ['nz', 'body', { dash: true, label: '0.40' }],
              ['ch', 'body', { dash: true, label: 'Q' }],
              ['nz', 'spot'], ['rg', 'spot']],
    },
    params: [
      { name: 'character', value: 'index / 8 → body Q × (0.8 + 0.4·lvl)', link:
        'THE FEEDBACK EDGE — this cue changes the resonator every other sound passes through' },
      { name: 'settle beep', value: 'one beep 280 ms after the hand stops', link:
        'a wall-clock debounce, deliberately OUTSIDE the cue table — it could not '
        + 'render deterministically offline' },
      { name: 'detent count', value: '16 over full travel', link: 'input/regions.js DETENTS' },
    ],
  },
  {
    id: 'cue.lane.phase', group: 'CUE', name: 'lane phase', where: 'the whole bed',
    file: 'audio/cues.js', event: 'lane.phase',
    blurb: 'The transit crossing a boundary. Every bed level crosses to the new phase '
         + 'over 1.4 s, and one quiet beep marks it — suppressed when the change came '
         + 'from a resync rather than from the transit actually crossing.',
    graph: {
      nodes: [
        { id: 'ev', label: 'lane.phase', sub: '{from, to}', col: 0, row: 0 },
        { id: 'bed', label: 'bed.setPhase', sub: '8 level ramps · 1.4 s', col: 1, row: 0 },
        { id: 'bp', label: 'beep ×1', sub: 'unless skipBeep', col: 1, row: 1 },
        { id: 'all', label: 'all 8 layers', sub: 'and the hull-skin lowpass', col: 2, row: 0 },
      ],
      edges: [['ev', 'bed'], ['ev', 'bp'], ['bed', 'all']],
    },
    params: [
      { name: 'crossfade', value: '1.4 s musical · 0.08 s on a resync', link: LINK.phase },
      { name: 'cross-check', value: 'frame() re-derives the phase from the clock every frame',
        link: 'the bus drops events above its queue ceiling; a boundary crossed during '
            + 'a stall would otherwise leave the bed wrong for the rest of the run' },
    ],
  },
  {
    id: 'cue.run.start', group: 'CUE', name: 'run start', where: 'ann',
    file: 'audio/cues.js', event: 'run.start',
    blurb: 'Two beeps and nothing else — the bed coming up under it is the actual '
         + '“we are away”.',
    graph: {
      nodes: [
        { id: 'ev', label: 'run.start', sub: '—', col: 0, row: 0 },
        { id: 'rs', label: 'resync()', sub: 'SUBSCRIBED FIRST, on purpose', col: 1, row: 1 },
        { id: 'bp', label: 'beep ×2', sub: '840 Hz + relay tick', col: 1, row: 0 },
        { id: 'ann', label: 'spot “ann”', sub: '—', col: 2, row: 0 },
      ],
      edges: [['ev', 'rs'], ['ev', 'bp'], ['bp', 'ann']],
    },
    params: [
      { name: 'ordering', value: 'resync runs BEFORE the cue table', link:
        'otherwise kill() removes the beep the cue just made. The bus delivers in '
        + 'subscription order, so that registration goes first.' },
    ],
  },
  {
    id: 'cue.run.end', group: 'CUE', name: 'run end', where: 'tapeB',
    file: 'audio/cues.js', event: 'run.end',
    blurb: 'The berth settling the bill. Six rows on the tape, then three beeps — the '
         + 'only place in the run where the tape is the loudest thing in the room.',
    graph: {
      nodes: [
        { id: 'ev', label: 'run.end', sub: '{credits, platesLost}', col: 0, row: 0 },
        { id: 'pv', label: 'printV ×6', sub: '30 ms step · amp 0.55', col: 1, row: 0 },
        { id: 'bp', label: 'beep ×3', sub: 'at +420 ms', col: 1, row: 1 },
        { id: 'tp', label: 'spot “tapeB”', sub: '—', col: 2, row: 0 },
      ],
      edges: [['ev', 'pv'], ['ev', 'bp'], ['pv', 'tp']],
    },
    params: [
      { name: 'amp', value: '0.55 against the bed layer’s 0.05', link:
        'the same printV voice the tape layer runs at ambient level' },
    ],
  },
];

/* ════════════════════════════════════════════════════════════════════════════
   THE STAGE — what every source above passes through. audio/stage.js.
   ═══════════════════════════════════════════════════════════════════════════ */

const STAGE = [
  {
    id: 'stage.master', group: 'STAGE', name: 'master chain', where: 'no position',
    file: 'audio/stage.js',
    blurb: 'The limiter sits AFTER the master gain, so lowering the volume does not '
         + 'change how hard it works — which is why the mix does not audibly change '
         + 'character with the volume. The analyser is after the limiter, so RMS '
         + 'reports what actually left the graph.',
    graph: {
      nodes: [
        { id: 'dry', label: 'dry', sub: 'gain 0.85', col: 0, row: 0 },
        { id: 'wetIn', label: 'wetIn', sub: 'gain 1.0', col: 0, row: 1 },
        { id: 'conv', label: 'convolver', sub: 'generated cabin IR', col: 1, row: 1 },
        { id: 'wet', label: 'wet', sub: 'gain 0.28', col: 2, row: 1 },
        { id: 'mas', label: 'masterG', sub: '0.30', col: 3, row: 0 },
        { id: 'cmp', label: 'compressor', sub: '−10 dB · 10:1 · 4 ms', col: 4, row: 0 },
        { id: 'an', label: 'analyser', sub: 'fftSize 1024', col: 5, row: 0 },
        { id: 'out', label: 'destination', sub: '—', col: 6, row: 0 },
      ],
      edges: [['dry', 'mas'], ['wetIn', 'conv'], ['conv', 'wet'], ['wet', 'mas'],
              ['mas', 'cmp'], ['cmp', 'an'], ['an', 'out']],
    },
    params: [
      { name: 'master', value: '0.30', link: 'createAudio({master}) — no UI control today' },
      { name: 'threshold', value: '−10 dB = 0.3162 linear', link:
        'MEASURED: the worst frame the build can produce peaks 0.1054, i.e. 9.55 dB '
        + 'of headroom, and zero samples reach the knee' },
      { name: 'wet', value: '0.28 of a 200 ms generated IR', link: LINK.none },
    ],
  },
  {
    id: 'stage.body', group: 'STAGE', name: 'the can body', where: 'no position — it IS the room',
    file: 'audio/stage.js',
    blurb: 'The shared resonator every impact sends into. Its ring-down IS the hull '
         + 'answering, and one shared body means two impacts an hour apart are '
         + 'recognisably the same object being hit. It has NO panner: the can you are '
         + 'sitting inside is not at a position in the room.',
    graph: {
      nodes: [
        { id: 'in', label: 'bodyIn', sub: 'every impulsive voice sends here', col: 0, row: 2 },
        ...BODY_MODES.map(([f, q, lvl], i) => ({
          id: 'm' + i, label: hz(f), sub: `Q ${q} · ${lvl}`, col: 1, row: i,
        })),
        { id: 'mix', label: 'bodyMix', sub: 'sum', col: 2, row: 2 },
        { id: 'sat', label: 'saturator', sub: 'tanh k=1.6 · 2× oversample', col: 3, row: 2 },
        { id: 'out', label: 'bodyOut', sub: '0.8 → dry AND wet', col: 4, row: 2 },
      ],
      edges: [
        ...BODY_MODES.map((_, i) => ['in', 'm' + i]),
        ...BODY_MODES.map((_, i) => ['m' + i, 'mix']),
        ['mix', 'sat'], ['sat', 'out'],
      ],
    },
    params: [
      { name: 'modes', value: BODY_MODES.map(([f]) => f).join(' · ') + ' Hz', link:
        'NOT harmonic — a harmonic stack is a musical note and a plate is not musical' },
      { name: 'Q', value: BODY_MODES.map(([, q]) => q).join(' · ') + ', × (0.8 + 0.4·lamp)', link: LINK.lamp },
      { name: 'looseness', value: 'scales excite() amplitude and probability', link: LINK.lamp },
      { name: 'panner', value: 'NONE, and never', link:
        'putting the resonance on a panner localises the can to a point and the '
        + 'illusion dies instantly' },
    ],
  },
  {
    id: 'stage.spots', group: 'STAGE', name: 'the seventeen spots', where: 'nine fixed + eight facets',
    file: 'audio/stage.js',
    blurb: 'Nine measured furniture positions plus one panner per hull facet, each on '
         + 'that facet’s own chord, derived from the same SECT / FACET_IDS that '
         + 'render/room.js builds the meshes from. So the sound and the hole you can '
         + 'see are at the same coordinates by construction.',
    graph: {
      nodes: [
        { id: 'v', label: 'a voice', sub: 'connects to spot.in, never the panner', col: 0, row: 1 },
        { id: 'in', label: 'spot.in', sub: 'trim gain — facets ×0.55', col: 1, row: 1 },
        { id: 'p', label: 'PannerNode', sub: 'equalpower · inverse · ref 0.7', col: 2, row: 1 },
        { id: 'dry', label: 'dry', sub: '—', col: 3, row: 0 },
        { id: 'wet', label: 'wetIn', sub: '—', col: 3, row: 2 },
      ],
      edges: [['v', 'in'], ['in', 'p'], ['p', 'dry'], ['p', 'wet']],
    },
    params: [
      { name: 'panning model', value: 'equalpower — HRTF available via setPanningModel', link:
        'the room is a 2.4 m box where interaural time is worth less than distance rolloff' },
      { name: 'refDistance', value: '0.7 m ≈ head to console; maxDistance 12', link: LINK.none },
      { name: 'facet trim', value: '0.55 — DERIVED, not dialled', link:
        'the strike used to land at aft (1.80 m, 0.37 of unity); the facet spots '
        + 'average 0.70, and 0.37 / 0.70 = 0.53' },
      { name: 'facet inset', value: '0.18 m along the inward normal', link:
        'so the source is not welded to the wall' },
      { name: 'facet z', value: '0 — the honest answer, not a placeholder', link:
        'core/sim/hull.js carries lateral offset and no fore-aft information at all' },
    ],
  },
  {
    id: 'stage.listener', group: 'STAGE', name: 'the listener', where: 'the seated eye',
    file: 'audio/stage.js',
    blurb: 'Polled every rendered frame from the camera, not event-driven — head '
         + 'movement is continuous and there is no event that could carry it. The '
         + 'camera’s CANT is deliberately not applied: rolling the listener tips the '
         + 'whole room and reads as a fault in the mix rather than as a lean.',
    graph: {
      nodes: [
        { id: 'cam', label: 'cam.yaw / pitch', sub: 'input/pointer.js writes these', col: 0, row: 0 },
        { id: 'dec', label: 'decompose', sub: 'forward = −Z at yaw 0', col: 1, row: 0 },
        { id: 'jolt', label: 'jolted eye', sub: 'EYE.y + S.jolt·sin(112t)', col: 1, row: 1 },
        { id: 'gd', label: 'finite3 guard', sub: 'rejects a non-finite pose', col: 2, row: 0 },
        { id: 'lis', label: 'ctx.listener', sub: 'position + forward + up', col: 3, row: 0 },
      ],
      edges: [['cam', 'dec'], ['dec', 'gd'], ['jolt', 'gd'], ['gd', 'lis']],
    },
    params: [
      { name: 'forward', value: 'a UNIT VECTOR, never the angles', link:
        'passing {yaw, pitch} yields three undefineds and Web Audio throws from inside '
        + 'the render loop; the guard reports once and then skips' },
      { name: 'position', value: 'the JOLTED eye', link: LINK.camera },
      { name: 'up', value: 'world up — the camera cant is NOT applied', link: LINK.none },
    ],
  },
];

/* ════════════════════════════════════════════════════════════════════════════
   THE CATALOGUE
   ═══════════════════════════════════════════════════════════════════════════ */

export const AUDIO_SOURCES = [...BED, ...CUE, ...STAGE];

export const SOURCE_BY_ID = Object.fromEntries(AUDIO_SOURCES.map((s) => [s.id, s]));

/** Group order for the list panel. Bed first: it is what you hear with nothing
 *  happening, so it is the floor everything else is judged against. */
export const GROUPS = ['BED', 'CUE', 'STAGE'];

/* ── The self-check ──────────────────────────────────────────────────────────
 * Runs at module load, costs one pass over 28 records, and exists because the
 * event ids above are STRINGS (L.5 keeps core/events.js out of this file). A
 * renamed event would otherwise leave a source that silently auditions nothing.
 *
 * It WARNS rather than throwing. A dev panel that is one row out of date must
 * not be able to stop the room from booting — the room is the deliverable and
 * this is the instrument looking at it. The warning names the id, which is
 * enough to fix it.
 *
 * IT ALSO CHECKS THE OTHER DIRECTION: a cue in the table with no source record
 * here is a sound the workshop cannot show you, which is the failure that
 * actually happens, because adding a cue and forgetting the catalogue is easier
 * than deleting one.
 */
(function verify() {
  const described = new Set(AUDIO_SOURCES.filter((s) => s.event).map((s) => s.event));
  const voiced = new Set(Object.keys(CUES));

  for (const id of described) {
    if (!voiced.has(id)) {
      console.warn(`[workshop] source describes '${id}', which audio/cues.js does not voice`);
    }
  }
  for (const id of voiced) {
    if (!described.has(id)) {
      console.warn(`[workshop] audio/cues.js voices '${id}' with no source record — add one`);
    }
  }
  /* Every bed source must name a layer that createBed actually builds. The layer
   * names are not importable without constructing a bed (they live on the
   * closures), so this checks against BED_LEVELS, which is the same list by
   * construction — every layer indexes it. */
  for (const s of AUDIO_SOURCES) {
    if (s.layer && !(s.layer in BED_LEVELS)) {
      console.warn(`[workshop] source '${s.id}' names bed layer '${s.layer}', which has no level row`);
    }
  }
}());

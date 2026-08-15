/* core/events.js — the event bus, and the catalogue of what crosses it.
 *
 * LAYER: core. No imports. No THREE. See ARCHITECTURE.md L.1-L.3.
 *
 * WHY THIS EXISTS. The soundstage was built against a simulation the current
 * game had already removed. Four of its six sound triggers had no source left:
 * they came from tube temperatures, drum states and a fault system that the
 * point-defence build does not have. Pointing the audio layer at the game meant
 * re-deriving its triggers from the game's own state, and the only way to do
 * that once — rather than once per consumer — is a named catalogue.
 *
 * DIRECTION. The simulation EMITS and never subscribes. render/, audio/ and
 * input/ SUBSCRIBE and never emit into the sim. If a subscriber needs to change
 * the world it calls a sim function directly; it does not post an event back.
 * That keeps the bus a one-way announcement channel, which is what makes the
 * event sequence a function of (state, dt) and therefore replayable.
 *
 * TIMING. The bus is drained once per rendered frame, after every fixed sim
 * step for that frame has run (ARCHITECTURE.md C.4). Several steps may have
 * elapsed, so events carry `t` — the sim time at which they happened. A
 * consumer that schedules precisely (the audio layer does) must use `t`, not
 * "now". Assuming "now" is what makes a burst of shots land as one thud.
 *
 * PAYLOADS are plain numbers and strings. Never pass an object the sim owns:
 * the bus outlives the drain, and a held reference to a rock that has since
 * been recycled is a bug that only shows under load.
 *
 * A FIELD NAME IS NOT A DEFINITION, and this table is where the definition
 * lives. Three payload fields were being read at the consumer with a different
 * meaning than they are written with, all three silently (2026-08-15):
 * `gun.fire.rounds` as a volley length when it is the clip count remaining,
 * `rock.killed.value` as a size when it is a credit award, and
 * `serv.carouselIndex.pd` — a field that does not exist at all, so the reader
 * took its own fallback every time. None of them threw, none of them logged,
 * and the first was audible as a permanent drone. If you add a field, say what
 * it MEANS below, not just what it is called.
 */

/* ── The catalogue ─────────────────────────────────────────────────────────────
 * Every event type, its payload, and who currently listens. Keep this table
 * accurate — it is how the next agent finds out whether removing an emit will
 * silence something.
 *
 * type                 payload                          consumers
 * ──────────────────── ──────────────────────────────── ─────────────────────────
 * run.start            { seed, t }                      audio, render
 * run.end              { credits, platesLost, t }       audio, render
 * lane.phase           { from, to, t }                  audio (bed levels)
 *
 * gun.fire             { pd, rounds, src, bearing, t }  audio, render (lamps)
 * gun.dry              { pd, t }                        audio, render (panel C)
 * gun.reseat           { pd, t }                        audio
 *
 * rock.killed          { kind, value, x, y, t }         audio, render (burst)
 * rock.diverted        { kind, t }                      audio
 * rock.passed          { kind, t }                      render (ledger)
 *
 * hull.strike          { facet, plates, big, lost, t }  audio, render (jolt + scars)
 * hull.breach          { facet, lost, t }               audio, render (facet)
 * hull.patched         { facet, lost, t }               audio, render (facet + scars)
 *
 * serv.clipStart       { pd, t }                        audio, render (mech)
 * serv.patchStart      { facet, t }                     audio, render (mech)
 * serv.trickleFeed     { pd, t }                        audio (a round joins a leg)
 * serv.carouselIndex   { station, t }                   audio, render (mech)
 *
 * ui.detent            { control, index, t }            audio
 * ──────────────────── ──────────────────────────────── ─────────────────────────
 *
 * `lost` on the three hull events is the struck facet's plate counter AFTER the
 * change, not the delta — `plates` on hull.strike is the delta. It is absolute
 * on purpose: the view draws one damage scar per lost plate, and a consumer that
 * accumulated deltas would keep a hole forever the first time an event was
 * dropped at MAX_QUEUED. An absolute count re-converges on the next event.
 *
 * FIELDS WHOSE NAME UNDERSELLS THEM. Each of these has already been misread
 * once; the note is the fix that outlives the fix.
 *
 *   gun.fire.pd          ZERO-BASED index into S.pds. EVEN IS PORT — pd 0 is
 *                        "PD-1", which is the port gun. The names are 1-based
 *                        and the payload is not. Same for every other `pd`.
 *   gun.fire.rounds      what is left in the pool THIS SHOT CAME OUT OF, counted
 *                        AFTER the shot. One `gun.fire` is emitted PER ROUND
 *                        FIRED, so it is never a burst length, a rate, or a
 *                        number of anything about to happen. Read as a volley
 *                        length it produced 2.67 gun reports per round fired and
 *                        a continuous drone — the bug that cost this note.
 *   gun.fire.src         'tube' | 'mag', which pool fed the shot, and therefore
 *                        which pool `rounds` counts. THE TWO MUST BE READ
 *                        TOGETHER: `rounds` alone cannot tell a nearly-empty
 *                        chute from a nearly-empty magazine, and the two mean
 *                        opposite things to a player.
 *                        'tube' is S.trickle.legs[pd].resident, the rounds
 *                        standing in THAT GUN'S LEG of the chute; 'mag' is the
 *                        gun's internal magazine. Ranges differ with it:
 *                        `rounds` is 0..TRICKLE_CAPACITY for 'tube' and 0..CLIP
 *                        for 'mag'. A run of 'mag' on a gun whose leg is
 *                        supposedly being fed is the audible form of "you have
 *                        fallen behind", and is worth a distinct sound.
 *                        ~~'tube' is the gun's FIRST choice, and 'mag' means the
 *                        chute was empty, stalled, or pointed at the other
 *                        gun.~~ SUPERSEDED by the per-gun feed policy (_R.2,
 *                        core/sim/servicing.js sourceFor): which source is
 *                        preferred is now a setting, and there is no "pointed at
 *                        the other gun" state left — every gun has its own leg.
 *                        'tube' first is only the DEFAULT. A consumer must not
 *                        infer that 'mag' means something went wrong.
 *   serv.trickleFeed.pd  WHICH LEG THE ROUND WENT INTO, which is the same number
 *                        as the gun it is for (legs[k] belongs to pds[k]). The
 *                        event means a round has JOINED THAT LEG, which under
 *                        the two-pool model is the same moment it becomes
 *                        firable — there is no second hop to the breech to
 *                        announce. It is emitted at most once per
 *                        TRICKLE_S = 0.70 s, TOTAL ACROSS BOTH LEGS: one trunk,
 *                        one clock, one round.
 *                        ⚠ IT NOW ALTERNATES. Under the old one-chute-one-gun
 *                        model consecutive feeds carried the same `pd` until the
 *                        player switched the chute; the fork (_R.9) hands rounds
 *                        to the legs in rotation, so successive events normally
 *                        carry DIFFERENT `pd` values. Anything panning this
 *                        sound by `pd` will now hear it hop side to side at
 *                        0.70 s — that is the mechanism being audible, not a
 *                        bug, but it was not true yesterday.
 *   gun.fire.bearing     radians FROM STRAIGHT UP, +ve to starboard, where the
 *                        gun actually pointed — not atan2's convention. See
 *                        core/math.js angFromUp.
 *   rock.killed.value    the CREDIT AWARD for the rock (core/tuning.js KIND:
 *                        4 small, 30 big), not a size, a count or an index. It
 *                        is > 1 for every rock the game can spawn, so any test
 *                        of the form `value > n` for small n is always true.
 *                        SIZE IS `kind`: 'small' | 'big', the KIND[].id.
 *   serv.carouselIndex   carries NO `pd`, and must not grow one: there is one
 *                        rack and both feed routes draw from it. It is `station`
 *                        — which of CAROUSEL_STATIONS is now at the port.
 *                        ⚠ ITS VALUE SEQUENCE IS NO LONGER MONOTONIC. It used to
 *                        be `(station + 1) % CAROUSEL_STATIONS`, a counter, so a
 *                        consumer could have assumed +1 per event. It is now
 *                        READ OFF THE CLIP BEING DRAWN, and _R.7 lets the trunk
 *                        pick a partially-used clip out of turn, so the station
 *                        can jump or repeat. The MEANING is unchanged — which
 *                        station is at the port — and that is the only thing it
 *                        ever guaranteed.
 *   ui.detent.index      THE SCALE DEPENDS ON `control`, which is why the two
 *                        must always be read together. control 'lamp' comes from
 *                        the dock slider in app/boot.js and is 0..8; controls
 *                        'ARC0'/'ARC1'/'PRI0'/'PRI1' come from input/regions.js
 *                        and are 0..DETENTS (16). Only 'lamp' has a consumer
 *                        that reads the number today (audio/cues.js divides by
 *                        8); a second reader that ignored `control` would be
 *                        wrong by 2x on four of the five controls.
 *
 * Two mappings inherited from the soundstage are worth stating, because the
 * name no longer matches the source:
 *   its `reseat` fired when a drum ran empty and reseated itself. Here it is
 *     `gun.reseat`, fired when a clip exchange COMPLETES — the same sound
 *     serving the same moment.
 *   its `fault` / `faultCue` pair had no analogue at all. `gun.dry` takes the
 *     `fault` voice: a bare relay tick with no fanfare, which is what running a
 *     gun empty deserves. The two-stage cue-then-apply lead is not carried
 *     over; nothing here needs announcing two seconds early.
 */
export const EVENTS = {
  RUN_START: 'run.start',
  RUN_END: 'run.end',
  LANE_PHASE: 'lane.phase',

  GUN_FIRE: 'gun.fire',
  GUN_DRY: 'gun.dry',
  GUN_RESEAT: 'gun.reseat',

  ROCK_KILLED: 'rock.killed',
  ROCK_DIVERTED: 'rock.diverted',
  ROCK_PASSED: 'rock.passed',

  HULL_STRIKE: 'hull.strike',
  HULL_BREACH: 'hull.breach',
  HULL_PATCHED: 'hull.patched',

  SERV_CLIP_START: 'serv.clipStart',
  SERV_PATCH_START: 'serv.patchStart',
  SERV_TRICKLE_FEED: 'serv.trickleFeed',
  SERV_CAROUSEL_INDEX: 'serv.carouselIndex',

  UI_DETENT: 'ui.detent',
};

/* Queue ceiling. A frame that generates more than this is either stalled or
 * looping; dropping the excess is better than growing without bound, and the
 * drop is counted so it can be seen rather than guessed at. */
const MAX_QUEUED = 256;

/* createBus() -> bus
 *
 *   bus.emit(type, data)   called by the sim. `t` should be in `data`.
 *   bus.on(type, fn)       subscribe; returns an unsubscribe function.
 *   bus.onAny(fn)          subscribe to everything (used by the dev log).
 *   bus.drain()            deliver everything queued, in emission order.
 *   bus.clear()            discard without delivering — used when time is
 *                          being rebuilt (a seek or a restart) so a rebuilt
 *                          run does not replay every sound it passed through.
 *   bus.dropped            count of events discarded at the ceiling.
 */
export function createBus() {
  const listeners = new Map();   // type -> Set<fn>
  const anyListeners = new Set();
  let queue = [];
  let dropped = 0;
  let muted = false;

  const bus = {
    get dropped() { return dropped; },
    get queued() { return queue.length; },

    /* While muted, emits are discarded rather than queued. The sim runs
     * normally — this is for catching time up silently, not for pausing. */
    setMuted(v) { muted = !!v; if (muted) queue.length = 0; },
    get muted() { return muted; },

    emit(type, data) {
      if (muted) return;
      if (queue.length >= MAX_QUEUED) { dropped++; return; }
      queue.push({ type, data });
    },

    on(type, fn) {
      let set = listeners.get(type);
      if (!set) { set = new Set(); listeners.set(type, set); }
      set.add(fn);
      return () => set.delete(fn);
    },

    onAny(fn) {
      anyListeners.add(fn);
      return () => anyListeners.delete(fn);
    },

    drain() {
      if (queue.length === 0) return;
      /* Swap the queue out before delivering. A listener that emits during
       * delivery must not extend the batch it is inside, or a cascade can
       * spin the drain forever. Its events land in the next frame's batch. */
      const batch = queue;
      queue = [];
      for (const ev of batch) {
        const set = listeners.get(ev.type);
        if (set) for (const fn of set) {
          /* One listener throwing must not silence the others, and must not
           * strand the rest of the batch. */
          try { fn(ev.data, ev.type); }
          catch (err) { console.error(`[bus] listener for ${ev.type} threw`, err); }
        }
        for (const fn of anyListeners) {
          try { fn(ev.data, ev.type); }
          catch (err) { console.error('[bus] onAny listener threw', err); }
        }
      }
    },

    clear() { queue.length = 0; },
  };

  return bus;
}

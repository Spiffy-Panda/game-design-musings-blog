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
 * gun.fire             { pd, rounds, bearing, t }       audio, render (lamps)
 * gun.dry              { pd, t }                        audio, render (panel C)
 * gun.reseat           { pd, t }                        audio
 *
 * rock.killed          { kind, value, x, y, t }         audio, render (burst)
 * rock.diverted        { kind, t }                      audio
 * rock.passed          { kind, t }                      render (ledger)
 *
 * hull.strike          { facet, plates, big, t }        audio, render (jolt)
 * hull.breach          { facet, t }                     audio, render (facet)
 * hull.patched         { facet, t }                     audio, render (facet)
 *
 * serv.clipStart       { pd, t }                        audio, render (mech)
 * serv.patchStart      { facet, t }                     audio, render (mech)
 * serv.trickleFeed     { pd, t }                        audio (a round arrives)
 * serv.carouselIndex   { station, t }                   audio, render (mech)
 *
 * ui.detent            { control, index, t }            audio
 * ──────────────────── ──────────────────────────────── ─────────────────────────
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

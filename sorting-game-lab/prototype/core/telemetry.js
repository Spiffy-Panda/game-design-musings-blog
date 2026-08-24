// core/telemetry.js — the play log. What happened, when, and how the frame was doing.
//
// WHY THIS EXISTS. Room 02 has been measured, but only ever by a script that deals and
// then counts. That is not play, and v3 learned the hard way that it misses everything
// which needs a card to have been MOVED first. A playthrough is the instrument now, so
// the playthrough has to leave a trace.
//
// TWO CLOCKS, ON PURPOSE.
//
//   t      milliseconds since the session started, from performance.now(). Monotonic,
//          sub-millisecond, and immune to the wall clock being adjusted mid-session.
//          This is the one to align footage against.
//   wall   an ISO timestamp. Coarse and re-settable, but it is what a file's mtime and
//          an OBS recording's name are in, so it is what gets you to the right take.
//
// Plus `frame`, the render frame index. A video is a sequence of frames, and a marker
// that names a frame is exact in the only unit the footage actually has. See the sync
// marker in app-cards.js: it flashes for a whole number of frames and logs the index of
// the first one.
//
// RULE 6. Card KEYS are corpus data. An event carries a card's id and its colour bucket
// always, and its key only when `includeKeys` is on — off by default, and the download
// button says so. Nothing here writes to a tracked file; the export is a browser
// download, into the user's own Downloads folder.
//
// Layer law: no three.js, no DOM. Handing out a Blob would be a DOM dependency, so this
// hands out strings and lets the app do the download.

const CAP = 200000;

export function makeTelemetry(opts = {}) {
  const events = [];
  let t0 = 0;
  let wall0 = null;
  let frame = 0;
  let seq = 0;
  let dropped = 0;
  let includeKeys = !!opts.includeKeys;
  let meta = {};

  const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

  function start(info = {}) {
    events.length = 0;
    seq = 0; frame = 0; dropped = 0;
    t0 = now();
    wall0 = new Date();
    meta = { ...info, startedWall: wall0.toISOString() };
    event("session", { ...info });
    return meta;
  }

  /** The app calls this once per rendered frame, before anything else logs. */
  function tick() { frame += 1; return frame; }

  function event(type, fields = {}) {
    if (events.length >= CAP) { dropped += 1; return null; }
    const t = now() - t0;
    const e = {
      n: seq++,
      t: +t.toFixed(2),
      frame,
      wall: new Date((wall0 ? wall0.getTime() : Date.now()) + t).toISOString(),
      type,
    };
    for (const [k, v] of Object.entries(fields)) {
      if (v === undefined) continue;
      if (k === "key" && !includeKeys) continue;
      e[k] = v;
    }
    events.push(e);
    return e;
  }

  /**
   * A sync marker. Same shape as any event, but it is the one the footage is cut
   * against, so it is worth being able to find: `label` is free text and `flashFrames`
   * records how long the on-screen flash lasted, in frames, so a scrubber can confirm
   * it found the right one.
   */
  function marker(label, fields = {}) {
    return event("sync", { label, ...fields });
  }

  /** A periodic performance + census sample. Cheap; the app throttles it. */
  function sample(fields) { return event("perf", fields); }

  function counts() {
    const by = new Map();
    for (const e of events) by.set(e.type, (by.get(e.type) || 0) + 1);
    return Object.fromEntries([...by].sort((a, b) => b[1] - a[1]));
  }

  function summary(extra = {}) {
    const perf = events.filter((e) => e.type === "perf" && typeof e.fps === "number");
    const fps = perf.map((e) => e.fps).sort((a, b) => a - b);
    const pct = (p) => (fps.length ? fps[Math.min(fps.length - 1, Math.floor(fps.length * p))] : null);
    return {
      ...meta,
      ...extra,
      includeKeys,
      events: events.length,
      droppedEvents: dropped,
      durationMs: events.length ? +events[events.length - 1].t.toFixed(1) : 0,
      frames: frame,
      byType: counts(),
      // `flashFrame` is the first frame drawn white, and it is the one to cut against;
      // `frame` is the last frame that finished before the key was pressed. They differ
      // by one, always, and the summary carries both rather than picking.
      markers: events.filter((e) => e.type === "sync")
        .map((e) => ({ n: e.n, t: e.t, frame: e.frame, flashFrame: e.flashFrame,
          flashFrames: e.flashFrames, wall: e.wall, label: e.label })),
      fps: fps.length ? { min: fps[0], p05: pct(0.05), median: pct(0.5), max: fps[fps.length - 1] } : null,
    };
  }

  return {
    get events() { return events; },
    get frame() { return frame; },
    get size() { return events.length; },
    get includeKeys() { return includeKeys; },
    set includeKeys(v) { includeKeys = !!v; },
    start, tick, event, marker, sample, summary, counts,
    /** One JSON object per line: appendable, greppable, and streams into anything. */
    toNDJSON() { return events.map((e) => JSON.stringify(e)).join("\n") + "\n"; },
    toJSON(extra) { return JSON.stringify({ summary: summary(extra), events }, null, 1); },
    clear() { events.length = 0; seq = 0; dropped = 0; },
  };
}

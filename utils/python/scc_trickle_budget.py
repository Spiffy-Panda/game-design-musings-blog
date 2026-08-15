#!/usr/bin/env python3
"""
scc_trickle_budget.py  —  sizing the seated reload route ("the trickle").

    python utils/python/scc_trickle_budget.py

Promoted out of scrap_scripts on 2026-08-15 under Rule 1's promotion rule — the
committed design docs cite these numbers and `scrap_scripts/*` is gitignored.

THE DESIGN, IN ONE LINE
  Standing gives you a magazine.  Seated gives you a drip.
A clip pushed into a console feed port trickles rounds up a chute to the gun at
TRICKLE_S per round against the gun's native CYCLE_S.  The gun stays live and
degraded; to get back to full rate you stand.

WHAT THIS SCRIPT IS FOR
Every number below is a proposal that must survive two checks the rest of this
project has been burned by skipping:

  1. Never check a number against itself.  The transit's ammunition demand is
     derived TWO independent ways -- forward from the gun's cycle time, and
     backward from the build's own tuned "~13 exchanges a transit" -- and the
     two are printed side by side.  If they disagree, the design is being
     flattered by its own arithmetic.
  2. Reach is not asserted, it is ranked.  The feed port is placed so it is
     NEARER to the seated shoulder than a control the player already operates
     seated every run.  That makes it reachable by the game's own precedent
     rather than by the 0.750 reach sphere, which scc_reach_audit.py shows the
     built console already violates six times over.
"""

from pathlib import Path
import math

ROOT = Path(__file__).resolve().parents[2]

# ── given by the build (HANDOFF section 4, tincan-pd.html) ──────────────────
CYCLE_S = 0.42          # PD firing cycle, native
CLIP_ROUNDS = 60
BREECH_EXCHANGE_S = 2.4  # the stated at-the-breech figure
SPARE_CLIPS = 6          # the carousel drum
EXCHANGES_TUNED = 13     # "~13 exchanges a transit"
TRANSIT_S = 180.0
N_PD = 2

# ── extracted from the plates by the spec agents, verified in 87_*.py ───────
BREECH = (-0.440, 1.800, 0.300)          # port head; stbd mirrors in x
CAROUSEL = (-0.550, 1.050, 1.550)        # aft bulkhead, port side
WALK_LOOP_M_PRINTED = 3.540              # Fig 3.4's label
WALK_LOOP_M_DERIVED = 3.482              # same loop, off the drawn positions

# ── proposed here, and argued with ─────────────────────────────────────────
TRICKLE_S = 0.70        # one round every 0.70 s up the chute
PORT_LOAD_S = 1.4       # one hand, off the knobs, to push a clip into the port
RACK_CLIPS_PER_PD = 2   # console-side ready rack

# the walk, itemised rather than asserted
WALK_SPEED = 0.90       # m/s, indoor, with two turns in a 2.4 m room
STAND_UP_S = 1.2
SIT_DOWN_S = 1.2
CAROUSEL_WITHDRAW_S = 1.5

SEATED_SHOULDER = (0.0, 1.010, -0.350)
# the furthest control the build already requires you to work from the chair
FURTHEST_EXISTING_CONTROL = ("PD1 CLIP latch", (0.880, 1.367, -1.268))
# where the feed port is proposed: outboard cheek of the starboard console wing
FEED_PORT = (0.960, 0.920, -1.180)


def dist(a, b):
    return math.sqrt(sum((p - q) ** 2 for p, q in zip(a, b)))


def rule(title):
    print(f"\n{title}\n" + "-" * len(title))


def main():
    rule("1. THE STANDING ROUTE, ITEMISED")
    walk_s = WALK_LOOP_M_DERIVED / WALK_SPEED
    standing_total = (STAND_UP_S + walk_s + CAROUSEL_WITHDRAW_S
                      + BREECH_EXCHANGE_S + SIT_DOWN_S)
    print(f"  loop length          {WALK_LOOP_M_DERIVED:.3f} m derived "
          f"({WALK_LOOP_M_PRINTED:.3f} printed on Fig 3.4)")
    print(f"  walking              {walk_s:5.2f} s  at {WALK_SPEED} m/s")
    print(f"  stand up / sit down  {STAND_UP_S + SIT_DOWN_S:5.2f} s")
    print(f"  withdraw from drum   {CAROUSEL_WITHDRAW_S:5.2f} s")
    print(f"  at the breech        {BREECH_EXCHANGE_S:5.2f} s  "
          f"(the build's stated figure, sized for a console latch)")
    print(f"  TOTAL hands-off      {standing_total:5.2f} s   for "
          f"{CLIP_ROUNDS} rounds")
    print(f"  HANDOFF section 7 item 2 called this 8-11 s: "
          f"{'inside that band' if 8 <= standing_total <= 11 else 'OUTSIDE that band'}")

    rule("2. THE SEATED ROUTE, ITEMISED")
    print(f"  push a clip in       {PORT_LOAD_S:5.2f} s   for "
          f"{CLIP_ROUNDS} rounds, one hand")
    print(f"  gun rate while fed   1 round / {TRICKLE_S:.2f} s "
          f"= {1/TRICKLE_S:.2f} rounds/s")
    print(f"  native rate          1 round / {CYCLE_S:.2f} s "
          f"= {1/CYCLE_S:.2f} rounds/s")
    print(f"  you keep             {CYCLE_S/TRICKLE_S*100:.0f} % of the gun; "
          f"you give up {(1-CYCLE_S/TRICKLE_S)*100:.0f} %")
    print(f"  attention ratio      standing costs "
          f"{standing_total/PORT_LOAD_S:.1f}x the hands-off time of seated, "
          f"for the same {CLIP_ROUNDS} rounds")

    rule("3. HOW LONG A CLIP LASTS (the clock, not the ammunition)")
    print(f"  in the breech        {CLIP_ROUNDS*CYCLE_S:5.1f} s of fire")
    print(f"  on the trickle       {CLIP_ROUNDS*TRICKLE_S:5.1f} s of fire")
    print("  same rounds either way -- the trickle stretches the clock, "
          "it does not stretch the ammunition")

    rule("4. AMMUNITION DEMAND -- TWO INDEPENDENT DERIVATIONS")
    # (a) forward, from the cycle time, assuming continuous fire
    fwd_clips = TRANSIT_S / (CLIP_ROUNDS * CYCLE_S) * N_PD
    # (b) backward, from the build's own tuned exchange count
    back_clips = float(EXCHANGES_TUNED)
    duty = fwd_clips and back_clips / fwd_clips
    print(f"  (a) forward  from cycle {CYCLE_S} s, {N_PD} PDs firing "
          f"continuously for {TRANSIT_S:.0f} s:")
    print(f"        {fwd_clips:.1f} clips")
    print(f"  (b) backward from the build's tuned figure:")
    print(f"        {back_clips:.1f} clips  ('~13 exchanges a transit')")
    print(f"  -> implied duty cycle {duty*100:.0f} %.  The two agree to within "
          f"{abs(fwd_clips-back_clips)/fwd_clips*100:.0f} %, so 'continuous "
          f"fire' is close to how the build is actually tuned.")
    print(f"     DENOMINATORS: (a) is rounds/transit over cycle time; (b) is "
          f"exchanges counted in the game loop. Independent.")

    rule("5. WHAT THE TRICKLE DOES TO THE TRANSIT")
    trickle_clips = TRANSIT_S / (CLIP_ROUNDS * TRICKLE_S) * N_PD * duty
    rack = RACK_CLIPS_PER_PD * N_PD
    onboard = SPARE_CLIPS + rack
    print(f"  clips needed, breech-fed   {back_clips:5.1f}")
    print(f"  clips needed, trickle-fed  {trickle_clips:5.1f}   "
          f"(you fire {CYCLE_S/TRICKLE_S*100:.0f} % as fast, so you burn "
          f"{CYCLE_S/TRICKLE_S*100:.0f} % as much)")
    print(f"  carried: drum {SPARE_CLIPS} + console rack {rack} "
          f"= {onboard}")
    print(f"  -> breech-fed  {onboard - back_clips:+.1f} clips of margin  "
          f"{'(SHORT -- this is SKS.5)' if onboard < back_clips else ''}")
    print(f"  -> trickle-fed {onboard - trickle_clips:+.1f} clips of margin  "
          f"{'(SHORT)' if onboard < trickle_clips else '(covers the run)'}")
    print("  READ THIS AS THE TENSION, NOT AS A FIX: the pod carries exactly")
    print("  enough for a cautious run and not enough for an aggressive one.")

    rule("6. HOW MANY WALKS")
    walks_breech = back_clips
    walks_trickle = math.ceil(max(0.0, trickle_clips - rack) / max(rack, 1)) + 1
    print(f"  breech-fed   {walks_breech:.0f} walks  "
          f"= {walks_breech*standing_total:.0f} s hands-off "
          f"({walks_breech*standing_total/TRANSIT_S*100:.0f} % of the transit)")
    print(f"  trickle-fed  ~{walks_trickle} walks to refill a "
          f"{rack}-clip rack, plus {trickle_clips:.0f} port loads "
          f"= {walks_trickle*standing_total + trickle_clips*PORT_LOAD_S:.0f} s "
          f"hands-off "
          f"({(walks_trickle*standing_total + trickle_clips*PORT_LOAD_S)/TRANSIT_S*100:.0f} % "
          f"of the transit)")

    rule("7. IS THE FEED PORT REACHABLE? -- ranked, not asserted")
    d_port = dist(SEATED_SHOULDER, FEED_PORT)
    name, pos = FURTHEST_EXISTING_CONTROL
    d_ctrl = dist(SEATED_SHOULDER, pos)
    d_breech = dist(SEATED_SHOULDER, BREECH)
    for label, d in sorted([
        (f"proposed FEED PORT {FEED_PORT}", d_port),
        (f"ceiling breech (plates: 'unreachable')", d_breech),
        (f"{name} (worked seated, every run)", d_ctrl),
    ], key=lambda r: r[1]):
        print(f"  {d:6.3f} m   {label}")
    ok = d_port < d_ctrl
    print(f"\n  feed port is {'NEARER' if ok else '*** FURTHER ***'} than "
          f"{name} by {abs(d_ctrl-d_port):.3f} m")
    print("  -> reachable by the build's own precedent." if ok else
          "  -> NOT justified; move it inboard.")


if __name__ == "__main__":
    main()

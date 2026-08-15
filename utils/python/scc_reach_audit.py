#!/usr/bin/env python3
"""
scc_reach_audit.py  —  is the pod's own console within the seated reach that the
servicing sketches use to prove servicing cannot be done seated?

    python utils/python/scc_reach_audit.py

Promoted out of scrap_scripts on 2026-08-15 under Rule 1's promotion rule: DEV-LOG,
HANDOFF §3/§7 and PLAN-space-cargo-cannon all cite its numbers, and `scrap_scripts/*`
is gitignored, so as a scrap file it was a citation to something nobody else had.

WHY THIS EXISTS
sketches-servicing.html Fig 2.1 argues that no servicing is reachable from the
chair, from three numbers: seated shoulder 1.010 (itself an assumption, stated
as eye - 0.150), comfortable seated reach 0.750, and a ceiling breech face at
1.800.  HANDOFF.md repeats REACH = 0.75 as if it were one of the room's given
constants.  It is not: `grep -n REACH tincan-pd.html` returns nothing.

So this script measures, from tincan-pd.html's OWN geometry, how far the
controls the player operates continuously actually sit from that same shoulder
point.  If the knobs are further away than the breech, the "cannot be done
seated" conclusion is resting on a reach figure the build already violates.

TWO INDEPENDENT SOURCES, kept apart on purpose:
  A. the built room  — panel C's mount transform + the KNOB[]/EXCH() panel-local
     coordinates, both read out of tincan-pd.html.
  B. the drawings    — the shoulder point and the 0.750 reach, from the plates.
The comparison is A against B.  Neither is derived from the other.
"""

from pathlib import Path
import math

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "space-cargo-cannon" / "prototype" / "tincan-pd.html"

# ── SOURCE A — straight out of tincan-pd.html ───────────────────────────────
W, H, L = 1.2, 2.0, 1.55          # :219
EYE = (0.0, 1.16, -0.35)          # :221
CANT = 0.26                       # :223   inward cant on the console wings
FC_ROT_Y = -CANT                  # :360   FC = mount(0, 0, -L, -CANT)
FC_ORIGIN = (0.0, 0.0, -L)

# PN.C = addPanel(FC, 'C', 0.58, 0.86, 0.78, 1.28, DEPTH.cluster + 0.001, 900)
PANEL_W, PANEL_H = 0.58, 0.86     # :451
PANEL_LOCAL = (0.78, 1.28, 0.045 + 0.001)   # DEPTH.cluster = 0.045  (:392)

BLOCK_Y = lambda i: 0.455 - i * 0.345       # :1492
CONTROLS = []
for i in range(2):                           # :1494-1499
    y0 = BLOCK_Y(i)
    CONTROLS.append((f"PD{i+1} ARC knob",      0.135,  y0 + 0.132))
    CONTROLS.append((f"PD{i+1} PRIORITY knob", 0.265,  y0 + 0.132))
    CONTROLS.append((f"PD{i+1} CLIP latch",    0.330 + 0.205 / 2, y0 + 0.036 + 0.052 / 2))

# ── SOURCE B — straight out of sketches-servicing.html / HANDOFF.md ─────────
SHOULDER_Y = 1.010                # eye - 0.150, stated as an assumption
REACH = 0.750                     # "comfortable seated reach"
BREECH_FACE_Y = 1.800
BREECH_DIST_CLAIM = 1.023         # plates: distance shoulder -> real breech
HIGHEST_SEATED_HAND = 1.760       # plates: SHOULDER_Y + REACH


def panel_local_to_world(u, v):
    """Panel-local metres (origin bottom-left, +y up) -> world metres.

    The panel mesh sits at PANEL_LOCAL inside group FC, which is rotated
    FC_ROT_Y about +y and translated to FC_ORIGIN.  Local +x on the plane maps
    to world (cos t, 0, -sin t); local +y stays world +y.
    """
    t = FC_ROT_Y
    du = u - PANEL_W / 2          # offset from panel centre, along panel +x
    dv = v - PANEL_H / 2
    # panel centre, in FC-local space
    cx, cy, cz = PANEL_LOCAL
    lx = cx + du
    ly = cy + dv
    lz = cz
    # rotate about y, then translate
    wx = lx * math.cos(t) + lz * math.sin(t) + FC_ORIGIN[0]
    wy = ly + FC_ORIGIN[1]
    wz = -lx * math.sin(t) + lz * math.cos(t) + FC_ORIGIN[2]
    return wx, wy, wz


def dist(a, b):
    return math.sqrt(sum((p - q) ** 2 for p, q in zip(a, b)))


def main():
    if not SRC.exists():
        raise SystemExit(f"missing source: {SRC}")
    text = SRC.read_text(encoding="utf-8", errors="replace")
    print(f"source A: {SRC.relative_to(ROOT)}")
    print(f"  'REACH' appears in it {text.count('REACH')} time(s)  "
          f"-> the 0.750 reach is NOT a build constant\n")

    # two candidate shoulder points: centred, and the right shoulder displaced
    # outboard toward the starboard wing the console is on.
    shoulders = {
        "centred  (0.000, 1.010, -0.350)": (0.000, SHOULDER_Y, EYE[2]),
        "right    (0.200, 1.010, -0.350)": (0.200, SHOULDER_Y, EYE[2]),
    }

    for label, sh in shoulders.items():
        print(f"shoulder {label}")
        print(f"  {'control':<22} {'world x/y/z':<26} {'dist':>7} {'x reach':>8}")
        for name, u, v in CONTROLS:
            w = panel_local_to_world(u, v)
            d = dist(sh, w)
            print(f"  {name:<22} "
                  f"({w[0]:+.3f},{w[1]:+.3f},{w[2]:+.3f})   "
                  f"{d:6.3f}  {d / REACH:6.2f}x")
        print()

    print("SOURCE B, for comparison (from the plates, not derived above):")
    print(f"  comfortable seated reach          {REACH:.3f}")
    print(f"  highest seated hand               {HIGHEST_SEATED_HAND:.3f}"
          f"   (= {SHOULDER_Y:.3f} + {REACH:.3f}, checks: "
          f"{abs(SHOULDER_Y + REACH - HIGHEST_SEATED_HAND) < 5e-4})")
    print(f"  ceiling breech face               {BREECH_FACE_Y:.3f}")
    print(f"  shortfall directly overhead       "
          f"{BREECH_FACE_Y - HIGHEST_SEATED_HAND:.3f}")
    print(f"  plates' shoulder->breech distance {BREECH_DIST_CLAIM:.3f}"
          f"   ({BREECH_DIST_CLAIM / REACH:.2f}x reach)")

    # ── independent check of the extracted breech position ──────────────────
    # A subagent read (-+0.440, 1.800, +0.300) off Fig 2.2/2.1 and claimed the
    # plates' printed 1.023 is a PROJECTION that drops the 0.440 lateral
    # offset, the true seated distance being 1.1136.  Do not relay that —
    # re-derive it, and demand that the same coordinates reproduce BOTH of the
    # plates' printed distances (0.633 standing and 1.023 seated).  Two printed
    # numbers, one coordinate triple: that is a real check, not a self-check.
    print("\nCHECKING the extracted breech position against the plates' own labels:")
    breech = (-0.440, BREECH_FACE_Y, 0.300)
    seated_sh = (0.0, SHOULDER_Y, EYE[2])
    standing_sh = (0.0, 1.420, 0.550)          # the plates' standing spot

    d_seat_3d = dist(seated_sh, breech)
    d_seat_yz = math.hypot(breech[1] - seated_sh[1], breech[2] - seated_sh[2])
    d_stand_3d = dist(standing_sh, breech)

    for label, got, printed in (
        ("standing shoulder -> breech, 3-D", d_stand_3d, 0.633),
        ("seated shoulder -> breech, y-z projection", d_seat_yz, 1.023),
    ):
        ok = "MATCHES" if abs(got - printed) < 5e-4 else "*** DISAGREES ***"
        print(f"  {label:<42} {got:.4f}  vs printed {printed:.3f}   {ok}")
    print(f"  {'seated shoulder -> breech, TRUE 3-D':<42} {d_seat_3d:.4f}"
          f"  ({d_seat_3d / REACH:.2f}x reach)  <- not printed on any plate")

    # ── STANDING reach, measured at the RIGHT PLANE ─────────────────────────
    # The servicing bench drew its standing reach ring on the CEILING (y 2.000)
    # and concluded the breech was a fingertip-stretch job.  That is the wrong
    # plane: nobody presses a palm flat on the ceiling.  The hand goes to the
    # breech FACE at y 1.800, and to the lever ball a little below that.  The
    # sweep radius grows fast as the target plane drops, so the plane choice is
    # the whole answer.  Print the sweep at several planes and let it show.
    print("\nSTANDING sweep radius, by the plane the hand actually works at:")
    print("  (standing spot z +0.550; breech axis is 0.506 m away horizontally)")
    stand_sh_y_man, arm_max = 1.4315, 0.772      # the bench manikin's own body
    stand_sh_y_plate, arm_comf = 1.420, 0.750    # the plates' figures
    breech_off = math.hypot(0.440, 0.550 - 0.300)
    print(f"  {'plane':<34} {'max(0.772)':>11} {'comf(0.750)':>12}  verdict")
    for label, plane in (("ceiling                    y 2.000", 2.000),
                         ("breech FACE  <- the target y 1.800", 1.800),
                         ("eject lever ball           y 1.825", 1.825)):
        def sweep(sh, arm):
            v = arm * arm - (plane - sh) ** 2
            return math.sqrt(v) if v > 0 else 0.0
        rmax = sweep(stand_sh_y_man, arm_max)
        rcom = sweep(stand_sh_y_plate, arm_comf)
        verdict = ("REACHES both" if breech_off < min(rmax, rcom)
                   else "max only" if breech_off < rmax else "neither")
        print(f"  {label:<34} {rmax:11.4f} {rcom:12.4f}  {verdict}")
    rface_max = math.sqrt(arm_max ** 2 - (1.800 - stand_sh_y_man) ** 2)
    rface_com = math.sqrt(arm_comf ** 2 - (1.800 - stand_sh_y_plate) ** 2)
    print(f"  breech offset {breech_off:.4f} — margin at the face: "
          f"+{rface_max - breech_off:.3f} (max), "
          f"+{rface_com - breech_off:.3f} (comfortable)")
    print("  => the plates were RIGHT that standing works. The ceiling-plane")
    print("     ring was a red herring of my own making.")

    # the punchline: rank what the seated shoulder must reach
    print("\nRANKED by distance from the seated shoulder (centred):")
    ranked = [("ceiling breech (plates call this unreachable)", d_seat_3d)]
    for name, u, v in CONTROLS:
        ranked.append((name + " (operated seated, every run)",
                       dist(seated_sh, panel_local_to_world(u, v))))
    for name, d in sorted(ranked, key=lambda r: r[1]):
        print(f"  {d:6.3f}  {d / REACH:5.2f}x   {name}")


if __name__ == "__main__":
    main()

# ONRAMP-SPEC.md — the approachable shot (INTERNAL, never published)

**Status: DRAFT 1.** Mnemonic (Rule 8): **`ONR`**. Items `ONR.1`… append-only.

**This is deliberately not in the GDD.** Draft Three has no on-ramp: §0's tutorial lane teaches
the whole Rider verb — read the tape's slope, convert it to a rate, dial it, commit early or late —
inside the first ninety seconds, and calls that the tutorial. That is a flight-sim opening on a game
pitched as *a relaxing incremental*. `ONR` is the missing bottom rung, and the claim it makes is
that the bottom rung and the top rung are **the same object at different resolutions**.

Where this contradicts a `SCC.n` claim it says so. It is an exploration, not an amendment.

---

## 1. The pitch, in one line

**`ONR.1` — The lamp is the button.** A rock lights a socket on the bearing strip. The socket
fills. You tap it while it is fat. It breaks. The number goes up.

That is the entire game on your first run. No dial, no tape, no lead, no closure, no phases, no
resource. One verb, and it is the verb every incremental player already owns: **watch a bar fill,
press the thing.**

---

## 2. Why this is the same game as the deep one

**`ONR.2` — the on-ramp is the deep system with one instrument withheld.**

The built MVE resolves a shot as `lead error = 4 × closure-read error × earliness`. Withhold the
LEAD dial and pin the closure read at the lane's nominal, and the whole model collapses to a single
term: **earliness**. Which is to say — *when you tapped*. The outcome bands survive untouched:

| When you tap | What the socket looks like | What happens | The deep name |
|---|---|---|---|
| too early | thin | the round wastes; nothing bad happens | earliness 4.0, error unmanaged |
| **the fat middle** | **full and steady** | **break** | earliness 2.2 |
| very late | fat, and the room is already humming | break, **but the debris reaches you** | earliness 1.0 + cone |
| never | fills, then goes out | it hits the hull | strike |

**Nothing is faked and nothing is a tutorial mode.** A beginner is playing the real simulation with
one control missing, which is exactly what "you have not bought that instrument yet" already means
in this fiction (§3: *"Everything else in the game is bought and bolted on."*). When the tape and
the dial arrive, they do not replace the timing verb — they **widen the fat middle**, so the thing
you already know how to do gets easier at the same time as it gets deeper.

That is the property I want and the reason to build this one rather than a separate easy mode:
**there is no second game to unlearn.**

---

## 3. The spine — run length is the progress number

**`ONR.3` — you do not buy upgrades with money, you buy them with distance.** The number that goes
up, and never goes down, is **how long you can stay out there**. Every incremental player reads that
instantly, and it is the user's own framing: more systems become necessary as runs get longer.

Each rung adds **exactly one** system, and each is introduced by *running out of the previous
answer* rather than by a tutorial:

| Rung | Run | Contacts | The new system | What forces it |
|---|---|---|---|---|
| **1** | 90 s | ~6 | *nothing* — tap lit sockets | — |
| **2** | 3 min | ~20 | **heat** — a driver you spam gets slow | you tap fast, and the fat middle stops working |
| **3** | 6 min | ~28 | **rounds** — the drum empties | a socket you tap does nothing, and the rack is across the room |
| **4** | 12 min | ~90 | **faults** — things break | a driver dies mid-lane and the other one is not enough |
| **5** | 20 min | ~200 | **policy** — more contacts than hands | you physically cannot tap them all |
| **6** | 40 min | ~500 | **the tape and the dial** — quality, not quantity | policy answers *everything* badly; you take a band back by hand |

**`ONR.4` — the ladder is the automation inversion, entered from the bottom.** The GDD's most
distinctive and most dangerous idea is that progression takes the shooting away and leaves the
chores. Entered from rung 6 that reads as a demotion, which is what critique round 1 caught
arithmetically. Entered from rung 1 it reads as **relief** — the machine takes the tapping when
tapping has become the boring part, and hands you back the one band you actually want. Same
transition, opposite feeling, and the only difference is which end you started at.

**`ONR.5` — no prestige, no reset, no offline.** Keeps `SCC.10`/`SCC.12`. The spine does not need
them: the ratchet is *lane length*, and it only ever goes up.

---

## 4. What the first ninety seconds actually are

**`ONR.6`** — the whole of rung 1, with nothing else on the wall:

```
0:00   the hatch thumps shut. one lamp. the strip is dark.
0:12   a socket lights, alone, and slowly fills.
       nothing else on the wall is moving. there is nothing else to look at.
0:18   you tap it — or you do not. either is fine.
       break: the room gives a short knock and a counter on the desk turns over.
       missed: it fills, goes out, and something bumps the hull. the counter does not turn.
0:25   another one. then two. then two at once, and one of them is fatter.
1:30   the arrestor. a number on the desk. the hatch opens onto the same room.
```

**`ONR.7` — the failure state on rung 1 is a bump, not a loss.** A strike knocks the room and
scuffs a tile. It cannot end the run (`SCC.13`), and at rung 1 it does not even cost anything you
can measure. **The first thing the game teaches is that it is safe**, because a relaxing incremental
whose first lesson is punishment is neither.

**`ONR.8` — there is no tutorial text.** The strip is dark, one socket lights, and it is the only
thing in the room that is moving. §0's instinct was right and its content was too advanced; keep
the empty-room pedagogy and put one lit lamp in it.

---

## 5. The three rules this must not break

**`ONR.9`** — no external view. A socket is still a scalar per bearing; tapping it is designating a
bearing, not clicking a rock. **You never see the asteroid**, and the on-ramp must not smuggle one
in by making the socket feel like a target sprite. It is a lamp on a strip, and the room is sealed.

**`ONR.10`** — the fat middle is **never drawn**. No green zone, no marked band, no timing arc. You
learn where it is by feel across a dozen rocks, and the instrument that eventually *marks* it is a
purchase (rung 6). Drawing it on day one would make the deep system redundant on arrival.

**`ONR.11`** — the counter counts **rocks broken**, not value (§3). Keep it. The least informative
readout on the wall is the right one for the on-ramp, because it makes the number legible and keeps
the interesting number somewhere you have to go and read.

---

## 5a. Built and measured — 2026-08-13

Rungs 1–6 exist in `prototype/mve/mve-run.html`; 1–3 are tuned, 4–6 run at real scale and are
unbalanced. `ONR.2` is honoured literally: **no second resolver.** Withholding the dial pins the
closure read at **−16 %**, collapsing `MVE.12` to `leadErr = 0.64 × earliness(φ)`.

**Why −0.16 and not gentler:** below **0.15625** (= 2.5 ÷ 16) the *miss* band is empty at every
commit, so an early tap **fragments** instead of wasting — and a fragment is two contacts, each
worth its own rock on the counter. Tapping early would then *outscore* tapping well. 0.16 is the
most forgiving pin the outcome table permits while keeping "too early wastes" true. The pin is
**negative** so a hot coil's sag compounds rather than cancels, which shrinks the fat middle under
a spammed driver — `ONR.3`'s rung-2 forcing function, with no new code.

Naive tap-at-mid-fill, measured on two independent harnesses:

| | Rung 1 (90 s) | Rung 2 (3 min) | Rung 3 (6 min) |
|---|---|---|---|
| Contacts | 7 | 21 | 29 |
| Break rate | **100 %** | **92 %** | **66 %** |
| Strikes | **0** | **0** | 5 |
| Rounds per contact | 1.0 | 1.2 | **2.2** |

The ladder bites in the designed order: naive tapping is *sufficient* at rung 1, *adequate* at
rung 2, and starts leaking at rung 3 where fragments outpace two hands. Rung 1 is inert as
specified — the coil never leaves base temperature, the drum never decrements, zero fault-seconds,
zero dropped presses.

**A defect this measurement caught:** `tapFire()` took no argument, so every scripted tap fired at
whatever bearing the drivers were last slewed to. It returned `true` — correctly, since a round
*did* leave the tube, and firing at an empty bearing is legal — while engaging nothing. Two
harnesses disagreed by 100 % vs 14 % until it was found. Fixed; `tally.shots − (clean+frag+miss)`
is now kept as a standing instrument for **rounds that hit nothing**, which no readout had.

## 6. What this costs, honestly

**`ONR.12`** — the GDD's *"you never shoot at a rock, you shoot at a bearing"* survives the on-ramp
technically and is weakened in feel. Tapping a lit lamp is closer to shooting the rock than dialling
a rate ever was. The mitigation is `ONR.9` and the fact that the lamp tells you **nothing** about
what is behind it — a big one far away and a small one close are the same lamp, so the moment two
rocks behave differently under the same lamp, the abstraction reasserts itself hard. **That moment
is rung 6 and it should be a small shock.**

**`ONR.13`** — rung 1 is not a game. Six taps in ninety seconds is a demo. It is *supposed* to be —
it is the handshake, and the actual game starts at rung 2 when heat makes the tapping cost
something. Worth stating so nobody tunes rung 1 into being interesting.

**`ONR.14`** — this makes lane length carry two jobs at once: difficulty *and* progression *and*
session length. Three, in fact. The GDD already ties lane class to rank (`SCC.4`), so it is
consistent; but a player who only has ten minutes is now locked out of the top rungs by the clock
rather than by skill, and §8's short-lane tier is the existing answer that this spine has not yet
been reconciled with.

# P16 Plan (proposal)

> **Waits for the user**: card N0 first (which of three directions), then the cards of that direction in section 6. Written 2026-12-31 by a cloud run (inbox 2026-12-31 21:25, item 3: "the proposal for the next phase"). Planning only: no code and no tasks until the cards are answered.
>
> P14 Plan section 8 says: after P14 "only the PC items and polish remain". P15 (smooth driving) is in work. This page says what could come after, so that you can choose in one go.

## Index

- [1. Where We Are](#1-where-we-are)
- [2. Three Directions](#2-three-directions)
- [3. Features](#3-features)
- [4. Order and Lanes](#4-order-and-lanes)
- [5. Risks](#5-risks)
- [6. Decision Cards](#6-decision-cards)
- [7. Phase Exit](#7-phase-exit)
- [8. Where This Fits](#8-where-this-fits)
- [9. References](#9-references)

---

## 1. Where We Are

Plain idea: much is built and little of it has reached `main`; the pictures, not the tests, now find the flaws.

- On `main`: P0 to P12, P10-F1 (off-road areas).
- Open and stacked (2026-12-31): PR #26 (P13, fix of finding 2 in work), #29 (P14, on #26), #31 (P15, on #26), #27 (P10-F12 light, `reviewed`), #30 (P10-F3 evaluation). Nothing of P13 to P15 is tagged.
- Waiting for the PC: pictures of P13-F4-T3, P13-F5-T2, P14-F1-T3, F2-T2, F3-T2; zone checks P14-F4-T2; GPU frame times P15-F1-T6; road data (five findings of PR #12).
- What the last pictures taught (P14-F5): five flaws, none of which a headless test had seen. Each now has a test that was red first.
- Left out so far by your cards: people crossing streets (S6 = A), traffic lights that work, interiors (P13, P14 "not in").
- Requirements section 4 still says no: missions, money, score, traffic rules for the player, damage, multiplayer.

## 2. Three Directions

| | Direction | Player sees | Cost (guess) | Needs the PC |
|---|---|---|---|---|
| A | **Land it**: merge the stack, take the pictures, fix what they show, tag P13 to P15 | nothing new; what is built becomes playable on `main` | 3 to 5 sessions, most on the PC | yes, nearly all |
| B | **The road to Rainier**: the towns on the hero route (Puyallup, Eatonville, Elbe, Ashford, Longmire) get the street detail of P13, and the five picture-flaw checks run on each | a drive of 168 km that looks cared for all the way, not only at both ends | 5 to 7 sessions, most in the cloud | pictures only |
| C | **Living streets**: traffic lights that switch and NPC cars that obey them; people cross at crosswalks and NPC cars wait (S6 = B) | the city moves like a city | 6 to 8 sessions; changes traffic, so every traffic replay is recorded again | frame times only |

- A is not a feature phase: it is the debt of three phases built faster than they were reviewed.
- B reuses rules that exist; its risk is low and its checks exist (`tests/unit/*` of P13, the flaw tests of P14-F5).
- C is the largest change to behaviour since P4: lights are state that a replay must carry.

## 3. Features

Written for all three; only the chosen direction becomes tasks.

### A. Land it

- F1 Merge order: #26, then #29 and #31 re-based onto `main` by merging `main` in (never a rebase), then #27, #30. Check: `npm run verify` and the locked tests green on `main` after each merge.
- F2 Pictures: one PC session takes every waiting picture (13 tasks) at noon, dusk and night. Check: the play-test report lists them; you have looked.
- F3 Flaw round 2: each flaw the new pictures show becomes a task with a test that is red first (as P14-F5). Check: those tests.
- F4 Tags `p13-done`, `p14-done`, `p15-done` after the review of another vendor on the PC.

### B. The road to Rainier

- F1 Town list from the road data: which stretches of the hero route are town streets by the rule of `createCurbed` today, and which real towns the rule misses. Check: a unit test lists them; no new data.
- F2 Street detail there: paint, crosswalks, street trees, furniture, lamps already follow the rules; this feature fixes what is wrong in small towns (one main street, no grid). Check: the P13 tests run at five more places.
- F3 One landmark a town where the road data shows a place for it (Elbe's church, Longmire's inn), from OSM outlines by the rule of `createParadise`. Check: as `paradise.test.ts`; needs the PC once for the outlines.
- F4 The drive as a whole: the hero bot drives Space Needle to Paradise with all layers on; no frame over 50 ms (P15's check), memory under 1.5 GB. Check: on the PC.

### C. Living streets

- F1 Traffic lights at junctions of two streets of `secondary` or more: a fixed cycle from a seed per junction; drawn as posts with three lamps. Check: a unit test of the cycle; the lights of one junction never show green to crossing roads.
- F2 NPC cars stop at red and go at green; the player is not bound (Requirements: no traffic rules for the player). Check: a traffic test: no NPC enters a junction on red in 10 minutes of simulation.
- F3 People cross at crosswalks on green; NPC cars wait for them. Check: no NPC car within 2 m of a person on a crosswalk.
- F4 Replays: the light's state is a function of the tick and the seed, so a recording needs no new field. Check: `replay-traffic.test.ts` green with lights on.

## 4. Order and Lanes

- A first in every case, at least F1 and F2: B and C would stack a fourth and fifth phase on PR #26.
- B and C do not touch the same files (B: scenery rules and landmarks; C: `engine/traffic`), so two lanes can run at once after A.
- The cloud can do B's F1 to F3 and C's F1 to F4; the PC does A and the measurements.

## 5. Risks

| Risk | Where | What limits it |
|---|---|---|
| The stack grows while nothing merges | A skipped | the phase gate already refuses a third unmerged phase on one branch; N0 = A removes the cause |
| Small towns look empty with city rules | B F2 | F1 lists the towns first; you look at one town before the others are done |
| Lights make traffic jam | C F2 | a fixed cycle of 40 s, at most one light every 150 m; measured in the traffic test before it is drawn |
| A 50 ms stall comes back with more layers | B F4, C | P15's benchmark runs in the check of every feature that adds work per chunk |

## 6. Decision Cards

| Card | Question | Options (cost) | Recommendation |
|---|---|---|---|
| N0 | What comes after P15? | A: land it (PC sessions). B: the road to Rainier. C: living streets. | **A, then B**: nothing of three phases is on `main`; B is the cheapest thing that makes the long drive better |
| N1 | (A) Who merges the stack when the PC is off? | A: as today, the cloud after 60 minutes on green, review pending. B: only after a PC review, because three phases are at stake | **B for #26 only**, A for the rest: #26 carries the fix to the road profile under every later phase |
| N2 | (B) Landmarks in the towns? | A: one a town where OSM has the outline. B: none, rules only | **A**: a drive is remembered by what stands beside it; the rule exists |
| N3 | (C) Do lights bind the player? | A: no (Requirements section 4). B: yes, a red light run is shown on the screen, no penalty | **A** |
| N4 | (C) People crossing, S6 again | A: still no. B: yes, with F3 | **B only with N0 = C**: without lights they would cross into traffic |

## 7. Phase Exit

- A: `main` holds P13 to P15, the three tags exist, no open pull request is older than a day.
- B: the hero drive passes F4 on the PC; you have driven it once from end to end.
- C: the traffic tests of F2 to F4 are green, the frame time with lights on is within P15's limit, you have watched one junction for two cycles.

## 8. Where This Fits

- Place: after P15; the first phase that is not in the Detail Plan.
- Time it deserves: A about a week of PC evenings; B or C about two weeks of cloud runs. These are guesses.
- I should be able to say: why landing comes before building, and why lights cost more than they look (state in replays).

## 9. References

- `docs/proposals/P14 Plan.md` section 8 (what remains after P14), `docs/proposals/P13 Plan.md` card S6.
- `docs/Requirements.md` section 2.8 (cars and people) and section 4 (not doing).
- `AGENTS.md` section 9 (review, then merge; the phase gate).
- `.agents/state/INBOX.md` on `claude/p14-f1-zones`, entry 2026-12-31 21:25.

# P14 Plan (proposal)

> **Approved 2026-12-29** (user: Z0 = A, Z1 = A, Z2 = A, Z3 = B, Z4 = A, Z5 = B). Tasks: `docs/Tasks.md` section 17. Lane `claude/p14-f1-zones`, stacked on `claude/p13-plan` (not from `main` as section 4 says: the user asked not to wait for PR #26).
>
> Was: **Waits for the user**: first card Z0 (more zones, or stop), after you have looked at the P13 pictures and driven round the Space Needle. Then cards Z1 to Z5 in section 6. Written 2026-12-25 by a cloud run, when every cloud task of P13 was done. Planning only: no code and no tasks until the cards are answered.
>
> The Detail Plan ends with "after S3 the user looks and decides: more zones, or stop" (card D2 = A: Space Needle slice first, then Downtown + Pike Place, SeaTac, Paradise). This page says what "more zones" would be, so that you can answer both in one go.

## Index

- [1. Goal and Scope](#1-goal-and-scope)
- [2. What P13 Already Gives Every Zone](#2-what-p13-already-gives-every-zone)
- [3. Features](#3-features)
- [4. Order and Lanes](#4-order-and-lanes)
- [5. Risks](#5-risks)
- [6. Decision Cards](#6-decision-cards)
- [7. Phase Exit](#7-phase-exit)
- [8. Where This Fits](#8-where-this-fits)
- [9. References](#9-references)

---

## 1. Goal and Scope

Plain idea: the three other hero zones get what makes the Space Needle slice special: their landmarks look right from the street, and each zone is checked and looked at, as the slice was.

- Zones (card D2 = A): Downtown + Pike Place, SeaTac terminal, Paradise (Mount Rainier).
- Same style and rules as P13 (D1, D3 = A): low-poly, plain colours, made at runtime from a seed.
- Not in P14: new map data unless card Z3 says so, interiors, working traffic lights, people crossing streets (S6 = A).

## 2. What P13 Already Gives Every Zone

Read in the code, 2026-12-25. The P13 rules are not limited to the slice: they run wherever their input is.

| Part | Where it runs today | Gap for the zones |
|---|---|---|
| Road paint, crosswalks (F1) | every road; crosswalks in towns | ✅ none known; Paradise has no town streets, so no crosswalks (right) |
| Street trees, furniture (F2) | town streets | 🟡 the 1 m building rule has no footprints without the PC cache |
| Parked cars (F3) | town streets of 14 m or more | 🟡 Downtown avenues are mostly `primary`: no parked cars there |
| Facades, gable roofs (F4) | every building within 600 m | 🟡 unseen in the cloud; Paradise Inn and the visitor centre are not in the building cells |
| Landmarks | Space Needle (6,008 triangles), Great Wheel, SeaTac tower, Pike Place, Lumen Field, T-Mobile Park | ❌ all but the Needle are a few boxes and cylinders |

So most of "more zones" is landmarks and checks, not new rules.

## 3. Features

### F1 Downtown and Pike Place

- Player sees: the Pike Place Market sign and clock over the corner of Pike Street, the arcade along Pike Place, the Great Wheel with its gondolas and lights.
- Approach: finer parts for `pike-place` and `great-wheel` in `landmarks.ts`, merged by colour (`mergeByColor`, as the Needle); the sign is a plain box with the words painted by canvas (no logo, the market's own lettering is not copied).
- Acceptance: at most 15,000 triangles per landmark; `landmarks.test.ts` unchanged and green; parked cars on Downtown avenues decided by card Z2.

### F2 SeaTac Terminal

- Player sees: the terminal front with its glass wall, the parking garage, the drop-off road with its canopy.
- Approach: a compound model on the terminal's footprint (excluded from the OSM boxes as the Needle is); the canopy is a band over the drop-off lanes, drawn above the road wall height so the car passes under it.
- Acceptance: the P2 loop and the SeaTac teleport drive pass unchanged; the canopy is at least 5 m above the road everywhere.

### F3 Paradise

- Player sees: Paradise Inn and the visitor centre at the end of the hero route, among snow and firs.
- Approach: two compound models at their real places (OSM ids as seeds), snow on their roofs at the colour of the ground there.
- Acceptance: the hero route (P10-F10) ends 50 to 150 m from the inn; no model on the road.

### F4 Zone Checks and Review

- For each zone: a playtest checkpoint (noon, dusk, night), the triangle count, frame time and memory measured on the PC (card D5 = A: 25 ms, 1.5 GB).
- Review by another vendor on the PC; you drive each zone for 5 minutes; then `p14-done`.

## 4. Order and Lanes

| Order | Feature | Cloud or PC | Size (guess) |
|---|---|---|---|
| 1 | F1 Downtown and Pike Place | cloud builds, PC pictures | 2 sessions |
| 2 | F2 SeaTac terminal | cloud builds, PC pictures | 1 to 2 sessions |
| 3 | F3 Paradise | cloud builds, PC pictures | 1 session |
| 4 | F4 checks and review | PC | 1 session |

- One lane, `claude/p14-f1-zones`, from `main` after PR #26 merges (at most two unmerged phases on a branch).

## 5. Risks

| Risk | Level | Answer |
|---|---|---|
| No picture of a landmark in the cloud (landmarks are a layer of the open-data scenery) | 🟡 | The cloud checks counts and bounds; every picture comes from the PC, as in P13 |
| Real places look "off" when made from boxes | 🟡 | You look at each zone's pictures before the next zone starts |
| Downtown avenues get no parked cars (they are `primary`) | 🟡 | Card Z2 |
| Draw calls grow with each landmark | 🟡 | `mergeByColor`: about 10 calls per landmark |

## 6. Decision Cards

| Card | Question | Options (cost) | Recommendation |
|---|---|---|---|
| Z0 | After the P13 pictures: more zones, or stop? | A: more zones, this plan. B: stop detail work; the next work is the PC items (P10-F1 areas, P10-F12 light, road data). C: more of the slice first (things the pictures show missing), then decide again | **C if the pictures show gaps, else A**: the slice is the proof; fix it before copying it |
| Z1 | Order of the zones | A: Downtown, SeaTac, Paradise (D2). B: Paradise first, the end of the hero route | **A**: Downtown is next to the slice, so its streets reuse the most |
| Z2 | Parked cars on Downtown avenues (`primary`, 14 m or more) | A: no, as P13 (S3 = A). B: yes on `primary` streets with 4 lanes or more and a speed limit of 30 mph or less (fewer driving lanes there) | **A**: the avenues carry the traffic and the autopilot routes |
| Z3 | Building data with `roof:shape`, `building:material`, `building:colour` (P13 card S5 = B) | A: not now, rules only. B: the PC fetches the buildings again with those tags (cache format: 3 optional fields) | **B when the PC is on for road data anyway**, else A |
| Z4 | Landmark lettering (Pike Place Market sign) | A: our own plain lettering of the words, no logo. B: no lettering | **A**: the words are what people recognise; no logo is drawn |
| Z5 | Light (P10-F12) before P14? | A: yes, the PC does P10-F12-T1 first. B: no, in parallel | **B**: the cloud builds models, the PC measures light; they touch different files |

## 7. Phase Exit

- The checks of F1 to F3 are green, and all locked tests too, unchanged.
- The PC has measured frame time and memory in each zone: at most 25 ms and 1.5 GB (card D5 = A).
- Play-test PASS with noon, dusk and night pictures of each zone.
- Review by another vendor on the PC; you have driven each zone; then the tag `p14-done`.

## 8. Where This Fits

- Place: after P13; the last detail phase of the Detail Plan. After it, only the PC items and polish remain.
- Time it deserves: about 5 to 7 sessions, most in the cloud. These are guesses.
- I should be able to say: why most of "more zones" is landmarks and not rules, and why each zone waits for the pictures of the one before.

## 9. References

1. [Detail Plan](Detail%20Plan.md): strategy, zones (D2) and budget (D5)
2. [P13 Plan](P13%20Plan.md): the slice, its rules and cards S1 to S8
3. [OSM wiki: Simple 3D Buildings](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings): `roof:shape`, `building:material`

# P13 Plan (proposal)

> **Waits for the user**: cards S1 to S8 in section 7. Written 2026-12-16 by a cloud run; corrected the same day after the Codex review of PR #22 (parking in F1 and F3, order of F2 and F3). Planning only: no code and no tasks until the cards are answered.
>
> Street detail: the steps S2 and S3 of the [Detail Plan](Detail%20Plan.md), which the user approved as a phase on 2026-12-15 (inbox 17:15). This page cuts them into features with checks, from the code and the road data as they are today.

## Index

- [1. Goal and Scope](#1-goal-and-scope)
- [2. What Is Ready, What Is Missing](#2-what-is-ready-what-is-missing)
- [3. What the Road Data Allows](#3-what-the-road-data-allows)
- [4. Features](#4-features)
- [5. Order and Lanes](#5-order-and-lanes)
- [6. Risks](#6-risks)
- [7. Decision Cards](#7-decision-cards)
- [8. Phase Exit](#8-phase-exit)
- [9. Where This Fits](#9-where-this-fits)
- [10. References](#10-references)

---

## 1. Goal and Scope

Plain idea: around the Space Needle the streets get the things a street has: paint, trees, parked cars, shop fronts. Everything is placed by rules from the map, nothing by hand.

- Slice: 500 m around the Space Needle (Detail Plan section 5, card D2 = A). The rules run everywhere; only the slice is checked and looked at.
- Style: clean low-poly, plain colours (D1 = A). Made at runtime from a seed, no data files (D3 = A).
- Not in P13: shadows and ambient occlusion (P10-F12), traffic lights that work, interiors, other hero zones.

## 2. What Is Ready, What Is Missing

Read in the code, 2026-12-16.

| Part | Today | For P13 |
|---|---|---|
| Road surface | One grey mesh per road chunk; white lines only along its outer edges (`city-scene.ts`, `chunks.ts`) | ❌ no centre line, lane line, stop line or crosswalk anywhere |
| Street trees | Firs and cedars beside country roads; the rule gives 0 in a city centre (`forest.ts`) | ❌ no tree on a city street |
| Placing things beside roads | Lamps, trees and rails each have a finder (seeded, per map square) and a layer of instanced meshes | ✅ the same pattern carries benches, hydrants and parked cars |
| Sidewalk | 2.8 m wide and drivable, with the wall behind it; people walk 1.05 m from the road edge, lamps stand at 0.7 m | 🟡 about 1 m is left for furniture |
| Parked cars | NPC cars keep clear of parked cars (a list of places), and a pool of boxes blocks the player | 🟡 both were made for a few cars, not hundreds |
| Car models | 9 models for the player; NPC cars are instanced boxes (body, cabin, lamps), so more cars cost no more draw calls | ✅ |
| Buildings | Walls pushed up from the footprint, one window pattern above 25 m, a flat roof | ❌ no door, shop or roof shape |
| Building data | The cache keeps id, height, footprint and kind only | ❌ `roof:shape` and `building:material` are dropped when fetching; getting them needs the PC |

## 3. What the Road Data Allows

Plain idea: before drawing parked cars, see whether a car fits. On most streets it does not.

Computed 2026-12-16 from the game's own road graph, 500 m around each point, without bridges, tunnels and motorways.

| | Space Needle | Pike Place |
|---|---|---|
| Street length | 11.7 km | 12.0 km |
| Places where 3 or more streets meet | 71 | 64 |
| Street ends at those places (upper limit for crosswalks) | 256 | 237 |
| Streets at least 14 m wide | 4.0 km | 3.8 km |
| Parking places on those, 6.5 m each, 10 m free at both ends | 654 | 772 |
| The same without `primary` streets | 342 | 498 |

What follows from it:

- **A parked car fits only on streets of 14 m or more.** An NPC drives at a fixed distance from the middle line. Beside it stay 0.66 m to a parked car on a 14 m two-way street, and 0.95 m on a one-way one. On a 7 m street the two would overlap by 1 m, on a 10.5 m street they would touch.
  - Reason: the road width is lanes times 3.5 m. OSM counts driving lanes only, so the parking lane of a real street is not in our width.
- **Hundreds of solid cars need no hundreds of boxes.** The player can touch only the near ones: the pool that NPC cars use holds 12.
- The count of crosswalks is an upper limit: where two carriageways cross a street, one real junction is several places in the graph.

## 4. Features

Every feature is one lane and one pull request. Limits until the PC has measured (card S1): each feature adds at most 4 draw calls and 60,000 triangles in view, and 0.2 s to the city's start.

### F1 Paint

- Player sees: a yellow centre line, white lane lines, stop lines and crosswalks.
- Approach:
  - `src/engine/scenery/road-paint.ts` (new): flat strips from the middle line of each road edge, one mesh per road chunk, made when the chunk loads. No collider.
  - Crosswalks and stop lines only in towns (the rule that gives sidewalks), where at least 3 streets meet, on street ends longer than 25 m.
  - Two carriageways beside each other get no yellow line between them.
  - One cross-section rule per street, used by paint and by parked cars (F3): which strip is a driving lane, which is parking. With S3 = A the outer 2.2 m on each side of a parking street are parking: a white line marks them, and what is between them is painted as lanes. Example: John Street, 14 m and 4 lanes in the data, gets 1 lane each way and parking on both sides.
- Acceptance:
  - A street with n driving lanes by the cross-section rule has n - 1 lines between them; checked on 5 named streets of the slice, one of them with parking.
  - No painted driving lane overlaps a parking strip (every street in the slice).
  - No point of a strip lies off its own road or inside a junction (every strip in the slice).
  - No two crosswalks overlap.
  - Corridor, walls and colliders are the same to the bit; the locked tests of P0 to P9 stay green.
- Touches: `road-paint.ts`, `city-scene.ts`, tests.

### F2 Street Trees and Furniture

- Player sees: round city trees in rows, benches, bins, hydrants, bus stops.
- Approach:
  - Trees stand behind the sidewalk's wall, 3.2 m from the road, every 12 m (at most about 1,700 in the slice). So no car can reach a trunk, and no collision is needed.
  - Where a building stands closer than 1 m, there is no tree.
  - Furniture stands 2.2 to 2.6 m from the road, behind the people. It is not solid (Detail Plan section 5).
  - Three kinds of city tree from the maker of today's firs; one instanced mesh per kind.
- Acceptance:
  - Same place, same things, in every run.
  - No tree within 15 m in front of a road sign.
  - Nothing within 10 m of a junction, on a road, or within 0.5 m of a line that people walk on.
  - The country keeps its trees: `trees.test.ts` stays green.
- Touches: `trees.ts` (add-only: kinds), `street-furniture.ts` (new), `forest.ts`, `city-scene.ts`, tests.

### F3 Parked Cars

- Player sees: rows of parked cars on wide streets, with gaps. Hitting one stops the car.
- Approach (card S3 = A):
  - Places only on streets of 14 m or more that are not `primary`; about 60 % are taken, by seed.
  - Drawn with the NPC car shapes. Solid through a pool of 12 boxes for the nearest ones, as NPC cars have.
  - NPC cars pull over for an oncoming player today. Beside parked cars they may move only by what is free there less 0.4 m: 0.26 m on a 14 m two-way street, 0.55 m on a one-way one.
  - Today's list of parked cars (the player's car after getting out) makes an NPC stop when one is within 3.2 m beside its line. Cars at the side stand 2.4 m beside it, so this list cannot carry them: for them an NPC stops only when its own box would touch theirs on its way.
- Acceptance:
  - In 10 minutes of traffic in the slice no NPC comes closer than 0.4 m to a parked car, also while the player's car comes towards it on the middle line of a 14 m street.
  - NPCs drive past: in the same 10 minutes as many pass a row of taken places as pass it when the places are empty (at most 10 % fewer).
  - The player's car at 25 m/s stops at a parked car: 100 hits, none flips, none goes through.
  - The P2 lap and the P4 acceptance tests stay green without an edit. The autopilot's line must be free: if it is not, those streets get no cars.
  - A recording from before P13 ends where it ended: the cars are an optional field, and without it the replay runs with no parked car and no effect of one on the traffic. Tested with an old recording that drives through a place that is taken now.
- Touches: `src/engine/traffic/parked.ts` (new), `vehicles.ts` (add-only: limit for pulling over), `traffic-mesh.ts`, `city-scene.ts`, tests.

### F4 Facades and Roofs

- Player sees: shop fronts and doors at street level, floors above, an edge around the roof; gable roofs on houses.
- Approach:
  - Four styles (glass tower, brick, wood house, warehouse), picked by kind, height and id, for buildings within 600 m. Farther away today's boxes stay.
  - The wall keeps its place: parts are at most 0.3 m deep, drawn in front of it.
  - A roof gets a gable only where the footprint has 4 corners and the building is at most 12 m high. With `roof:shape` from OSM (card S5 = B) the data decides.
- Acceptance:
  - On 8 hand-made footprints (with a hole, concave, 3 corners, very thin): no gap between parts, every face looks outwards.
  - Building one map cell takes at most twice today's time, and no single frame waits for it longer than 50 ms.
  - Pictures from 3 spots for your review. The cloud has no building data, so these come from the PC.
- Touches: `src/engine/scenery/facades.ts` (new), `buildings.ts` (add-only), `open-data.ts`, tests.

### F5 Space Needle and Review

- Player sees: a Space Needle that also looks right from its foot: curved legs, the ring of windows, the lifts.
- Approach: more and finer parts in `landmarks.ts`, today's height and place.
- Acceptance: at most 15,000 triangles; `landmarks.test.ts` stays green; before and after pictures at noon, dusk and night; then you decide: more zones, or stop.

## 5. Order and Lanes

| Order | Feature | Where | Needs | Guess |
|---|---|---|---|---|
| 0 | Faster start (card S8 = A) | cloud | nothing | 1 session |
| 1 | F1 Paint | cloud | nothing | 1 session |
| 2 | F2 Trees and furniture | cloud | F1 (both change `city-scene.ts`) | 1 to 2 |
| 3 | F3 Parked cars | cloud | F2 (the same file again, and F1's cross-section rule) | 2 |
| 4 | F4 Facades and roofs | cloud, pictures on the PC | the light of P10-F12-T2 to judge it | 3 |
| 5 | F5 Space Needle, review | cloud, then you | F4 | 1 |

- F1 first: paint is the cheapest change, and it is on screen in every second of driving.
- F1 to F3 need nothing from the PC. If card S1 is A, the hourly cloud runs have work again at once.

## 6. Risks

| Risk | Level | Answer |
|---|---|---|
| No speed is measured yet (P10-F12-T1 needs the PC) | 🟡 | Fixed limits per feature (section 4); the PC measures F1 to F3 together |
| Paint flickers, because it lies just above the road | 🟡 | Lift it as today's edge lines (5 cm); check a picture at 5, 50 and 200 m |
| Parked cars make streets tight, less fun to drive fast | 🟡 | Only streets of 14 m or more; one number sets how many |
| Parked cars change the locked drives | 🔴 | F3's check: these tests stay as they are and green, or F3 is not done |
| The start in the city is at its limit: the test allows 10 s, the cloud needs 8 to 12 s | 🔴 | Card S8; F1 to F3 would each add a little |
| Trees hide signs | 🟡 | No tree within 15 m in front of a sign |

## 7. Decision Cards

| Card | Question | Options (cost) | Recommendation |
|---|---|---|---|
| S1 | May F1 to F3 start before the PC has measured speed (S0) and light (S1) is done? | A: yes, with the fixed limits of section 4 (may need trimming after the measurement). B: no, wait for the PC (the order of card D7). | **A**: the three are cheap to draw, and the cloud has nothing else to do |
| S2 | Lane and centre lines: not in the Detail Plan's list, found missing here | A: everywhere, motorways too. B: only in towns. C: only crosswalks and stop lines, as listed. | **A**: same code, and the drive to Rainier gains most |
| S3 | Where do cars park? | A: on streets of 14 m or more, no arterials (342 places in the slice; a parking street is painted with fewer driving lanes, nothing else changes). B: as A, and 7 m streets get a 2.3 m parking lane on each side (every wall there moves; all locked drives must be checked again; about 3 sessions more). C: half on the sidewalk (people have no way through). | **A**; B later if the small streets feel empty |
| S4 | Are parked cars solid? | A: yes, they stop the car and do not move. B: they can be pushed (hundreds of moving bodies, recordings get bigger). C: no, one drives through. | **A**, as the Detail Plan says |
| S5 | Roof and wall data from OSM | A: rules only, no new data. B: the PC fetches the buildings again with `roof:shape`, `building:material` and `building:colour` (the cache format gets 3 optional fields). | **A** first; B when the PC is on anyway for the road data |
| S6 | Does rule "people cross at crosswalks" belong here? Today nobody crosses a street | A: no, people stay on their sidewalk. B: yes, NPC cars then stop for them (about 2 sessions, changes the traffic). | **A** |
| S7 | Off-road areas (P10-F1-T2) wait for a data file only the PC can make. Start without it? | A: yes, build and test it on 3 hand-drawn areas; the task stays open until it passes with the real file. B: no, wait. | **A**: it is the first link of a chain of 4 tasks |
| S8 | The city's start: the 10 s test is red on a slow cloud machine (10.8 s, 2026-12-16) | A: road squares of 1 km instead of 2 km (changes Design Doc section 11, P6). B: leave it; the cloud runs the test again when it is just over. C: allow 12 s. | **A**, before F1 (about 1 session) |

More on S8:

- Measured 2026-12-16 in headless Chromium on a cloud machine, 6 warm starts each, taken in turn: 2 km squares 10.3 to 11.0 s (median 10.7), 1 km squares 7.0 to 8.5 s (median 7.8). So about 2.9 s less.
- Why: the square under the Space Needle also holds all of Downtown. Building it takes 4.4 s in Node, and it must be ready before the first frame.
- It is not a recent loss: the five last merges start equally fast (medians 9.1 to 10.3 s, each with a spread of 2 to 4 s).
- What A must solve: plain ground in the country is laid per square, so it would end nearer to some roads; the far terrain is pressed down under at most 49 squares, and 81 or more would be loaded.

## 8. Phase Exit

- The checks of F1 to F5 are green, and all locked tests too, unchanged.
- The PC has measured the five spots of P10-F12-T1 again: at most 25 ms a frame and 1.5 GB (card D5 = A).
- Play-test PASS; pictures of the slice at noon, dusk and night are in the report.
- You have driven and walked around the Space Needle for 10 minutes; then the tag `p13-done`.

## 9. Where This Fits

- Place: the last planned phase. P10-F12 gives the light, P13 gives it something to fall on; walking (P11) gains most.
- Time it deserves: F1 to F3 about 4 to 5 sessions, F4 and F5 about 4. These are guesses.
- I should be able to say: why a car cannot park on a 7 m street here, why the trees stand behind the wall, and why paint comes first.

## 10. References

1. [Detail Plan](Detail%20Plan.md): strategy, module list and cards D1 to D7
2. [OSM wiki: Lanes](https://wiki.openstreetmap.org/wiki/Key:lanes): which lanes the number counts
3. [OSM wiki: Simple 3D Buildings](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings): `roof:shape`, `building:material`
4. [P10 Plan](P10%20Plan.md): F1 off-road areas, for card S7

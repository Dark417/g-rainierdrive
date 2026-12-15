# P12 Plan (proposal)

> **Approved 2026-12-15** (inbox 17:15): G1, G3, G4, G6 = A, G2 = B (F1 is task P10-F10-T4), G5 = A if F3 feels good. Tasks are written when the phase starts.
>
> Paraglider: take off from a mountain and look at the land from above. Planning only, written 2026-12-15 by a cloud run (inbox 2026-12-15 12:20, item 6). No code and no tasks until the cards in section 7 are answered.

## Index

- [1. Goal and Scope](#1-goal-and-scope)
- [2. What Is Ready, What Is Missing](#2-what-is-ready-what-is-missing)
- [3. Can the Mountains Carry It?](#3-can-the-mountains-carry-it)
- [4. Features](#4-features)
- [5. Order and Lanes](#5-order-and-lanes)
- [6. Risks](#6-risks)
- [7. Decision Cards](#7-decision-cards)
- [8. Phase Exit](#8-phase-exit)
- [9. Where This Fits](#9-where-this-fits)
- [10. References](#10-references)

---

## 1. Goal and Scope

Plain idea: step off a mountain, turn left and right, and look. The view is the game.

- From the Roadmap (P12) and Requirements F12.1 to F12.4.
- Simple controls: turn, and speed up or slow down. It sinks slowly; slopes in the wind lift it.
- Not in P12: real wing aerodynamics, stalls, weather that affects flight, other aircraft.

## 2. What Is Ready, What Is Missing

Read in the code, 2026-12-15.

| Part | Today | For P12 |
|---|---|---|
| Control object | `kind: 'paraglider'` exists; `ControlInput` has `pitch`, `roll`, `yaw`; nothing assumes wheels | ✅ |
| Ground height away from roads | `Scenery.heightAt` reads loaded near tiles only; these exist for Seattle to SeaTac | ❌ returns nothing at Rainier |
| Terrain at Rainier | The far mesh, one point about every 600 m | ❌ far too rough to fly beside, see section 3 |
| Height in tests | The headless scene has flat ground at height 0 | ❌ a flight test needs real heights in Node |
| World edge | The corridor: outside it the car is put back (`fallen`, `reset`) | ❌ flying needs another constraint: stay above the ground |
| Landing anywhere | Solid ground exists only on roads and sidewalks | 🟡 landing needs a rule (card G3) |
| Horizon | Silhouettes beyond 30 km (P10 F7), sky dome 205 km away | 🟡 the silhouettes are made for an eye near the ground; from 4 km up they need a look |
| Trees | none | ❌ new |
| Road chunks, traffic | Follow the player's position | 🟡 switch off high above the ground, it saves time |

## 3. Can the Mountains Carry It?

Plain idea: a glider sinks about 1 m for every 9 m forward. A flight is long only where the ground falls away faster than that.

Computed 2026-12-15 from the public elevation tiles (zoom 12, about 26 m a pixel), straight flight, no lift, 72 directions from each place.

- Paraglider: 10.5 m/s forward, 1.17 m/s down, glide 9. Recreational wings reach about 9.3 and fly 32 to 40 km/h [1].
- Wingsuit: 45 m/s forward, 18 m/s down, glide 2.5. Order of magnitude, no good source found.

| Start | Height | Paraglider, best direction | Directions with 10 minutes or more | Wingsuit, best |
|---|---|---|---|---|
| Rainier summit | 4,388 m | 60 min, 38 km | 49 of 72 | 0.1 min |
| Camp Muir | 3,086 m | 36 min, 23 km | 26 of 72 | 0.1 min |
| Mount Si | 1,267 m | 18 min, 11 km | 49 of 72 | 1.1 min |
| Hurricane Ridge | 1,603 m | 16 min, 10 km | 17 of 72 | 0.1 min |
| Timberline, Mount Hood | 1,823 m | 14 min, 9 km | 9 of 72 | 0 min |
| Crystal Mountain top | 1,960 m | 13 min, 8 km | 5 of 72 | 1.0 min |
| Tiger Mountain | 865 m | 12 min, 8 km | 22 of 72 | 0.3 min |
| Sunrise | 1,955 m | 9 min, 6 km | 0 | 0 min |
| Paradise | 1,657 m | 5 min, 3 km | 0 | 0 min |

What follows from it:

- **The Roadmap's "10 minutes from Rainier" works from Camp Muir, not from Paradise or Sunrise** (the places a road reaches). Lift near slopes makes it easier everywhere.
- **A wingsuit cannot start from any of these on foot**: the slopes are flatter than its glide. It needs a start in the air. From 1,000 m above Camp Muir it flies 2.8 min and 7.5 km.
- **The 600 m mesh is wrong by 29 m in the middle case and 104 m in 1 of 20 places** against zoom 12 around Rainier (4,000 random points). A pilot would fly through visible ridges or crash into air. So the same heights must be used for the picture and for the collision.
- **The same roughness already hurts driving.** Seen 2026-12-15 in the browser with real elevation tiles: on the road below Rainier (46.757 N, 121.960 W) the 600 m mesh lies above the valley, so the car looks at the mountains from underneath, with holes. F1 repairs that.
- Cost of zoom 12 around one mountain, 40 x 40 km: about 50 tiles of 128 KB, some 6 MB. Zoom 13: about 4 times as much. Measured on 101 tiles.

## 4. Features

### F1 Real Terrain Around the Flying Sites

- Player sees: Rainier with real ridges and valleys, near and far, where today there is a smooth hill.
- Approach:
  - `fetch:scenery` gets a list of flying boxes (40 x 40 km each) beside the Seattle box. The files stay in the local cache, as today, not in git.
  - The tile chooser takes several boxes instead of one.
  - One height function for picture and collision. In Node it reads the same cached tiles; two or three tiles (6 km wide each, 128 KB) below Camp Muir are committed as test data, under 500 KB.
- Acceptance:
  - `heightAt` agrees with the drawn mesh within 1 m at 1,000 random points of a loaded box.
  - Driving the Paradise road: the terrain does not cover the road (the rule of P2 holds in the new box).
  - Start time of the city unchanged within 0.2 s: a box loads only when the player is near.
- Touches: `data/scenery-areas.json`, `tools/fetch-scenery.ts`, `src/engine/scenery/open-data.ts`, `tiles.ts`, tests.

### F2 The Wing

- Player sees: a wing above a small person, gentle turns, a slow sink, lift along slopes.
- Approach: no forces in the physics engine; position and speed are computed each step.
  - Forward speed and sink are constants; a turn leans the wing and costs a little height.
  - Lift: wind times the slope facing it, fading to zero 200 m above the ground. One fixed wind per site (card G4).
  - Constraint `above-ground`: below 2 m over the terrain the flight ends with a landing.
- Acceptance:
  - Headless from Camp Muir, straight on the best heading (150 degrees) without lift, over the test tiles: height and time follow the computed line within 5 %.
  - A bot that follows the ridge stays up 10 minutes from Camp Muir and never goes below the ground (36,000 steps, 0 violations).
  - The same inputs twice give the same flight to the bit.
- Touches: `src/engine/vehicle/paraglider.ts` (new), `src/engine/world/` (new constraint), `src/engine/testkit/` (new invariant and bot), tests.

### F3 Take-Off, Camera, Landing

- Player sees: at a launch place a hint "E: fly"; a camera farther back; after landing, the person or the car again.
- Approach: launch places are named teleports with a heading (card G1). Landing follows card G3. With P11 done, the wing is one more thing the person can use.
- Acceptance: by script: teleport to a launch, take off, fly 60 s, land, drive away in the car; 0 violations. Also with the 4x time of `Shift`.
- Touches: `places.ts`, `city-scene.ts`, `shell.ts`, `bindings.ts`, `hud.ts` (height and climb rate), tests.

### F4 The Look From Above

- Player sees: forests near by, clear ridges, haze in the valleys, cities as pale blocks.
- Approach:
  - Trees: seeded by position, one instanced mesh per kind, only within about 1.5 km and below the tree line, none on roads or steep rock.
  - Haze by height, so valleys are softer than peaks.
  - Traffic, pedestrians and street signs switch off above 300 m over the ground.
- Acceptance:
  - The same place grows the same trees in every run; none within 6 m of a road.
  - At most 20,000 trees and 5 extra draw calls; frame time on the PC within the present budget.
  - Pictures from 5 fixed places for your review.
- Touches: `src/engine/scenery/trees.ts` (new), `view.ts`, `city-scene.ts`, tests.

### F5 Wingsuit (card G5)

- The same object with other numbers, and a start in the air. Small once F2 and F3 stand.

## 5. Order and Lanes

| Order | Feature | Sessions (guess) | Needs |
|---|---|---|---|
| 1 | F1 terrain | 2 | Elevation tiles are reachable from the cloud (checked today); the aerial pictures were not tried |
| 2 | F2 wing | 1 to 2 | F1 |
| 3 | F3 take-off and landing | 1 to 2 | F2; better with P11 |
| 4 | F4 look | 2 | F1; frame time only on the PC |
| 5 | F5 wingsuit | 0.5 | F3 |

- F1 is worth doing even without flying: it makes the drive to Paradise real. Card G2.

## 6. Risks

| Risk | Level | Answer |
|---|---|---|
| The new terrain near mountain roads covers or leaves the road | 🔴 | First task of F1, on the Paradise road; the P6 acceptance test stays green |
| The first download grows | 🟡 | About 6 MB of heights per site, plus pictures; the size is printed first, card G1 limits the sites |
| Floating origin: the world shifts while flying | 🟡 | The car's test for it is repeated with the wing |
| The horizon looks wrong from 4 km up | 🟡 | Pictures in F4; the silhouettes can be drawn again for a higher eye |
| Slow and empty flights | 🟡 | 4x time exists; lift makes height a small goal |

## 7. Decision Cards

| Card | Question | Options (cost) | Recommendation |
|---|---|---|---|
| G1 | Which launch places? | A: Camp Muir on Rainier, Mount Si, Tiger Mountain (3 sites, 2 near Seattle). B: only Rainier. C: A plus Crystal Mountain, Hurricane Ridge, Mount Hood (about twice the download) | **A** |
| G2 | Order | A: after P11, as in the Roadmap. B: F1 (real terrain at Rainier) already now, after P10; the rest after P11. C: all of P12 before P11 | **B**: driving gains from it at once |
| G3 | Where can one land? | A: anywhere; the game then puts the person and the car on the nearest road. B: only on roads and marked fields; elsewhere back to the launch. C: anywhere, then walk over open ground (needs solid terrain, 2 sessions more) | **A** |
| G4 | Wind and lift | A: one fixed wind per site, lift along slopes. B: no wind, no lift. C: the wind changes with time | **A** |
| G5 | Wingsuit | A: yes, start in the air 1,000 m above the launch. B: not now. C: from a cliff only (none of the sites is steep enough) | **A** if F3 feels good, else B |
| G6 | Trees | A: generated low-poly trees, 2 kinds. B: flat pictures of trees (an image source and licence needed). C: none | **A**: one style with the Detail Plan (card D1) |

## 8. Phase Exit

- Roadmap: 10 minutes from the side of Rainier, never through the ground, no dropped frames (measured on the PC), by script.
- `npm run verify:phase` green, P0 to P11 included.
- Review by another vendor on the PC, then tag `p12-done`.

## 9. Where This Fits

- Place: the last phase of the Roadmap. F1 can come earlier.
- Time: 6 to 9 sessions, a guess.
- I should be able to say: why the picture and the collision need the same heights, why a glide ratio decides the launch place, and why a wingsuit cannot start from Paradise.

## 10. References

1. [Paraglider, Wikipedia](https://en.wikipedia.org/wiki/Paraglider) (speed range, glide ratio)
2. [Terrain tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (the source already used, Terrarium format)
3. [Requirements F12](../Requirements.md), [Roadmap P12](../Roadmap.md), [Design Doc 3.3](../Design%20Doc.md)

Not checked: frame time, the pictures from above, real pilots' launch places and whether they are allowed there (it does not matter for a game).

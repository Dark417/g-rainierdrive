# P11 Plan (proposal)

> **Approved 2026-12-15** (inbox 17:15): W1 to W6 = A. Tasks are written when the phase starts.
>
> On foot: start as a small person, walk to a car, get in, drive. Planning only, written 2026-12-15 by a cloud run (inbox 2026-12-15 12:20, item 6). No code and no tasks until the cards in section 6 are answered.

## Index

- [1. Goal and Scope](#1-goal-and-scope)
- [2. What Is Ready, What Is Missing](#2-what-is-ready-what-is-missing)
- [3. Features](#3-features)
- [4. Order and Lanes](#4-order-and-lanes)
- [5. Risks](#5-risks)
- [6. Decision Cards](#6-decision-cards)
- [7. Phase Exit](#7-phase-exit)
- [8. Where This Fits](#8-where-this-fits)
- [9. References](#9-references)

---

## 1. Goal and Scope

Plain idea: today the player *is* the car. After P11 the player is a person, and the car is something the person uses.

- From the Roadmap (P11) and Requirements F11.1 to F11.3:
  - the game starts with a person at a fixed place;
  - the person walks and runs, and the camera follows;
  - one key gets into the car, the same key gets out.
- Fun first: walking only has to feel good and look right. No animation library, no missions, no fighting.
- Not in P11: entering buildings, climbing, swimming, taking NPC cars (card W4), landing with a paraglider (P12).

## 2. What Is Ready, What Is Missing

Read in the code, 2026-12-15.

| Part | Today | For P11 |
|---|---|---|
| Swapping what the player controls | `Scene.active` and `possess()` exist; `kind` already lists `character` | ✅ door is open, never used in the city |
| Where a person may walk | Road plus a 2.8 m sidewalk, wall behind it (P10 F6) | ✅ enough for a first version; P10 F1 adds squares and parking lots |
| Walking body | none | ❌ new `character` in `engine/vehicle` |
| The car you left | The scene only steps and draws the active vehicle | ❌ it must stand still, stay drawn and stay solid |
| Road under the parked car | Road chunks load around the active vehicle only (5 x 5 chunks of 2 km) | 🟡 walk far away and the ground under the car unloads: it must be frozen, or it falls |
| Camera | One fixed setting for the car (12 m behind, 8 m above) | ❌ a second, closer setting, and a smooth change between the two |
| Sidewalk slowdown | `onSidewalk` limits any active vehicle to 70 % | ❌ must apply to the car only |
| NPC cars | Yield to the player's position, whatever the player is | 🟡 probably fine, needs a test |
| Keys | `F` ferry, `C` car menu, `R` reset, `Shift` 4x time, `E` free | 🟡 `Shift` is taken (card W3) |
| Sound | Engine note follows the active vehicle's speed | ❌ engine off on foot, footsteps optional |
| Replay (F9) | Records one spawn pose and the inputs | 🟡 must also record who is active and where the car stands; old recordings must still load |

## 3. Features

Each feature is a few sessions at most. Task ids are written after approval.

### F1 A Person Who Walks

- Player sees: a small low-poly person in the city, walking and running on roads and sidewalks.
- Approach:
  - A capsule moved by Rapier's character controller. It comes with the physics library we have, so no new dependency.
  - It climbs the 8 cm curb by itself (autostep) and stays on the ground downhill (snap to ground) [1].
  - It has no gravity of its own: we add the fall speed [1].
  - The walls that stop the car also stop the person.
  - Limbs swing by a sine of the distance walked. No animation files.
- Acceptance:
  - Headless: the person walks 200 m along a sidewalk, crosses a street and climbs both curbs; 0 violations of `in-corridor` and `on-surface`.
  - 100 walks into walls at running speed: never outside the corridor.
  - Walking speed 1.5 m/s and running speed 5 m/s, each within 10 %.
  - The same inputs twice give the same position to the bit.
- Touches: `src/engine/vehicle/character.ts` (new), `src/engine/render/character-mesh.ts` (new), tests.

### F2 In and Out of the Car

- Player sees: near the car a hint "E: get in"; the camera glides from person to car; the same key gets out.
- Approach:
  - In: only within 3 m of the car. The person disappears, `possess(car)`.
  - Out: only below 2 m/s. The person stands beside the driver's door; if that spot is outside the corridor or blocked, the other side; if both are, behind the car; else the key does nothing and says why.
  - The parked car becomes a fixed body: it cannot roll, fall or be pushed, and NPC cars treat it as an obstacle (card W5).
  - `R` on foot puts the person back on the sidewalk, not the car.
- Acceptance:
  - Headless: get out, walk 20 m, walk back, get in, drive 500 m; 0 violations.
  - 50 exits at random poses on real streets, also on a bridge and beside a wall: the person always stands inside the corridor and not inside the car.
  - Walk 6 km away (its chunks unload) and return: the car stands where it was, within 1 cm.
  - F9 report made on foot replays to the same end position; a recording from before P11 still loads.
- Touches: `src/games/rainier-drive/city-scene.ts`, `src/engine/core/game.ts` and `debug.ts` (add-only), `src/engine/render/view.ts` (add-only: camera setting per kind), `src/shell.ts`, `bindings.ts`, tests.

### F3 The New Start

- Player sees: the game opens with the person at the foot of the Space Needle and the car a few steps away (cards W1, W6).
- Acceptance:
  - The start spot is inside the corridor, and the car is 10 to 30 m away on a street where it can drive off.
  - The controls help (`H`) shows the keys of what the player controls now.
  - Car menu (`C`), teleport (`T`) and the big map work on foot: a teleport takes the car along and puts the person in it.
  - All locked P0 to P10 tests stay green without an edit (card W1 says how).
- Touches: `src/games/rainier-drive/places.ts`, `ui-controls.ts`, `src/shell.ts`, `AGENTS.md` section 4 (new URL parameter), tests.

### F4 Play-Test

- The playtester gets a bot `walk-to-car`: walk from the start to the car, get in, drive 1 km, stop, get out.
- Browser play-test adds two pictures: the person at the start, and the moment beside the car.

## 4. Order and Lanes

| Order | Feature | Sessions (guess) | Can start before P10 ends |
|---|---|---|---|
| 1 | F1 person | 1 to 2 | yes, new files only |
| 2 | F2 in and out | 2 | no, edits `city-scene.ts` like P10 F1 and F2 |
| 3 | F3 start | 1 | no |
| 4 | F4 play-test | 1 | no |

- One lane, `claude/p11-f1-on-foot`. Nothing needs the PC except the final look and the review.

## 5. Risks

| Risk | Level | Answer |
|---|---|---|
| Streets look empty at walking speed and from 4 m distance | 🔴 | The Detail Plan (cards D1 to D7) exists for this; its card D7 = A puts the street kit before P11 |
| `scene.active` is the car in many places (traffic, signs, sound, reset) | 🟡 | F2 starts with a test that possesses the person and steps 10 minutes |
| A locked test assumes the car at the start | 🟡 | Card W1 = A keeps the tests' start as it is |
| Sidewalks exist only beside soft edges; motorways, bridges and ramps have none | 🟢 | Getting out there is allowed; the person walks on the road, the walls hold |

## 6. Decision Cards

| Card | Question | Options (cost) | Recommendation |
|---|---|---|---|
| W1 | How does the game start? (a user-facing default) | A: on foot for the player; tests and `?start=car` start in the car, the dev server of the tests sets it as it sets `noon` today. B: in the car as now; on foot only after getting out (no test risk, but F11.1 is not met). C: on foot always (the 23 locked browser tests all load the page with the car; each edit needs your yes) | **A** |
| W2 | How do the keys move the person? | A: as in GTA: `W` goes where the camera looks, the person turns by itself. B: as the car: `W` forward, `A` and `D` turn | **A**. It needs the camera's direction in the recorded input (one added field) |
| W3 | Running | A: hold `Shift` to run; the 4x time of `Shift` works only in a vehicle. B: always run, `Ctrl` walks. C: another key, `Shift` stays 4x everywhere | **A** |
| W4 | Which cars can the person take? | A: only the own car. B: also parked cars (needs the parked cars of the Detail Plan). C: NPC cars in traffic, as in GTA | **A** now, B when parked cars exist |
| W5 | NPC traffic and a car left in the lane | A: NPCs stop behind it and dissolve after a while, as in today's jams. B: they drive around it (new lane logic, 1 to 2 sessions more) | **A** |
| W6 | A car hits the person | A: NPC cars always brake; nothing happens. B: the person falls and gets up after 2 s. C: health and respawn | **A**: matches card C15 (no harm) |

## 7. Phase Exit

- Roadmap: from the start to the car, get in, drive a stretch, get out, all by script (F4).
- `npm run verify:phase` green, P0 to P10 included.
- Review by another vendor on the PC, then tag `p11-done`.

## 8. Where This Fits

- Place: after P10. It changes the game from "a car simulator on a map" into "a person in a city".
- Time: 5 to 6 sessions, a guess.
- I should be able to say: why the parked car must be frozen, why the person uses a character controller and not a dynamic body, and what `possess()` was for.

## 9. References

1. [Rapier: character controller (JavaScript guide)](https://rapier.rs/docs/user_guides/javascript/character_controller/)
2. [Requirements F11](../Requirements.md), [Roadmap P11](../Roadmap.md), [Design Doc 3.3](../Design%20Doc.md)
3. [Detail Plan](Detail%20Plan.md), cards D1 to D7

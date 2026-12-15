# P10 Plan (proposal)

> Status: **approved 2026-12-14** (Jarvis round `261214-0115-rd-p10-plan`, confirmed): order F5 → F4 → F1 → F2 → F3; cards C1 = A, C2 = B, C3 = B, **C4 = B** (real Seattle time as default), C5 = A, C6 = A, C7 = A, C8 = A (car list from the user 2026-12-14, Jarvis `261214-1602-both-small-cards`; see `docs/Tasks.md` section 13), C9 = B. Rows in `docs/decisions.md`; tasks in `docs/Tasks.md` section 13 and `.agents/state/tasks.json`. Written 2026-12-13 by the scheduled cloud run (inbox entry 23:05, item 2) from `docs/Roadmap.md` P10.

## Index

- [1. Goal and Scope](#1-goal-and-scope)
- [2. What P9 Still Owes](#2-what-p9-still-owes)
- [3. Features](#3-features)
- [4. Order and Lanes](#4-order-and-lanes)
- [5. Decision Cards](#5-decision-cards)
- [6. Phase Exit](#6-phase-exit)

---

## 1. Goal and Scope

- Roadmap P10 "精修": polish on top of a drivable WA + OR. Every item is asked before it starts (Roadmap: "每一项开工前问你").
- Five items from the Roadmap: off-road areas, building collision, day/night + weather + headlights, sound, more car models.
- Not in P10: walking (P11), paraglider (P12). The Roadmap allows moving P11/P12 ahead; see card C1.
- Every feature keeps the engine / game split (Design Doc section 4): engine parts in `src/engine/*`, rules and data in `src/games/rainier-drive`.

## 2. What P9 Still Owes

P9 is not clean until these close. They are in `reports/review/Codex Review P2-P9.md`, all `🟡 waiting for a PC session`: the user chose A (regenerate WA / OR / local roads from OSM ways, Overpass or a Geofabrik extract; data files over 500 KB approved). Cloud sessions cannot reach a source (Overpass bans the cloud IP).

| # | Finding | File |
|---|---|---|
| 1 | P7 ferry lines and terminal access roads | `src/games/rainier-drive/ferries.ts` |
| 2 | Join the WA network along real roads, no straight lines between towns | `tools/fetch-wa.ts` |
| 3 | Keep deck heights of WA water bridges | `tools/fetch-wa.ts` |
| 4 | The interstate Columbia River highway bridges | `tools/fetch-or.ts` |
| 5 | Keep bridge tags across rivers and build deck heights | `tools/fetch-or.ts` |
| 6 | Merge the same road on overlapping routes | `tools/fetch-or.ts` |
| 7 | Extend US-101 to the California line | `tools/fetch-or.ts` |
| 8 | Join new and old roads only at real junctions | `tools/fetch-local-roads.ts` |
| 9 | Keep bridge tags and road layers | `tools/fetch-local-roads.ts` |
| 10 | Keep one-way streets' direction | `tools/fetch-local-roads.ts` |
| 11 | Import the street grid, not only routes through it | `tools/fetch-local-roads.ts` |

- Also open from review round 2: the browser play-test checks sign names from road data only; legibility is screenshot review. A projected-size check of drawn signs is a candidate (F10.0, optional).
- Recommendation: one P9 lane on the PC, `claude/p9-osm-data-9.6`, before or beside P10 F1; it touches only `tools/fetch-*.ts`, `data/*-roads.json`, `data/*-heights.json`, `src/games/rainier-drive/ferries.ts`. Exit: the 11 findings fixed and `tests/acceptance/P6..P9` green on the new data.

## 3. Features

Each feature is one lane and one pull request. "Touches" lists the files, so two features can run as separate lanes without editing the same file (shared files: section 4).

### F1 Off-Road Areas (parking lots, plazas, viewpoints)

- Player sees: drivable flat areas next to the road: big parking lots (SeaTac, stadiums), plazas (Seattle Center), viewpoints (Kerry Park, Crater Lake rim, Columbia Gorge Vista House).
- Approach: OSM `amenity=parking`, `place=square`, `tourism=viewpoint` polygons, joined to the corridor as extra walkable polygons; walls around their outlines; the road graph unchanged (AI cars stay on roads).
- Acceptance:
  - A headless drive leaves the road into 3 named areas and back, 0 invariant violations (`in-corridor` counts the areas as inside).
  - `npm run health-check` still 0 failures (areas do not cut roads).
  - City start time stays within the City start time card A budget (cityWorld + scene about 5.5 s cloud).
- Touches: `tools/fetch-areas.ts` (new), `data/areas.json` (new), `src/engine/world/corridor.ts` (add-only: extra polygons), `src/games/rainier-drive/city-scene.ts` (load the areas), tests.
- Cards: C2 (data size / which areas).

### F2 Building Collision

- Player sees: the car stops at a building instead of passing through it, where the drivable area reaches buildings (F1 areas, wide streets).
- Approach: static boxes from the OSM building footprints already loaded for scenery, only inside the loaded road chunks, through the existing chunk manager (no new physics type).
- Acceptance:
  - A unit test drives into a known building at 15 m/s and stops within 1 m of its wall; no tunnelling at 40 m/s.
  - Collider count bounded: at most N boxes per 2 km chunk (N set in the task), memory check of P9 (1 hour, heap growth < 250 MB) still green.
- Touches: `src/engine/world/chunks.ts` (add-only: extra boxes per chunk), `src/engine/scenery/buildings.ts` (export footprints), `src/games/rainier-drive/city-scene.ts`, tests.
- Cards: C3 (where buildings collide).
- Depends on: F1 is not required, but without it the car rarely reaches a building (road walls stop it first). Recommended after F1.

### F3 Day/Night, Weather, Headlights

- Player sees: a clock (real time or game time), sun and sky colour change, night with street lights and car headlights (player and NPC), rain and fog.
- Approach: one `Environment` state in the game layer (time, weather) feeding light, fog and sky in `engine/render`; headlights as one spot light for the player and emissive sprites for NPC cars (no per-car lights).
- Acceptance:
  - `?time=` and `?weather=` URL parameters (new, documented in AGENTS.md section 4); defaults keep today's look (card C4).
  - Browser play-test shots at noon, dusk, night, rain: night shot shows the road lit ahead of the car (mean brightness check in a box ahead of the car > threshold).
  - Frame budget on hardware GPU unchanged (p95 within the existing threshold).
- Touches: `src/engine/render/view.ts`, `src/engine/render/traffic-mesh.ts`, `src/engine/render/car-mesh.ts`, `src/games/rainier-drive/environment.ts` (new), `src/shell.ts` (URL parameters), `tools/playtest/browser.ts` (shots), tests.
- Cards: C4 (default time and weather), C5 (weather affects grip or looks only).

### F4 Sound

- Player sees (hears): engine pitch by speed and throttle, wind by speed, city ambience near towns; mute key.
- Approach: Web Audio, generated sounds (oscillators and noise), no audio files; engine module `src/engine/audio/` with no game rules.
- Acceptance:
  - Unit test of the pure mapping (speed, throttle → pitch, gain).
  - Headless browser: `__rd.audio()` reports the graph running after the first key press and silent when muted; no console errors; 0 non-localhost requests.
  - Default volume and mute key per card C6.
- Touches: `src/engine/audio/*` (new), `src/engine/core/debug.ts` (add-only `audio()`), `src/games/rainier-drive/bindings.ts` (mute key), `src/shell.ts`, tests.
- Cards: C6 (sound on at start, mute key), C7 (generated sounds or recorded samples).

### F5 More Car Models

- Player sees: more Toyota, Subaru, Tesla models and colours in the car menu (C), and in NPC traffic.
- Approach: same shared physics spec and collision box for all (decision 2026-12-09); only visuals differ, built from parts like `car-visual.ts` today.
- Acceptance:
  - Car menu lists the new models; each spawns and drives the P1 loop with 0 violations (shared physics unchanged: the P0/P1 acceptance tests stay green).
  - NPC traffic uses at least 6 visibly different models (`__rd.trafficStats` or a unit test of the model pick).
- Touches: `src/games/rainier-drive/cars.ts`, `src/games/rainier-drive/car-visual.ts`, `src/games/rainier-drive/car-menu.ts`, `src/engine/render/traffic-mesh.ts` (only if NPC models change), tests.
- Cards: C8 (which models; procedural or downloaded models).

## 4. Order and Lanes

| Order | Feature | Lane | Can run beside | Why this order |
|---|---|---|---|---|
| 0 | P9 road data (section 2) | PC only | F4, F5 | P9 exit is not clean; needs OSM access |
| 1 | F5 More car models | cloud or PC | F4, P9 data | smallest, no shared engine files |
| 2 | F4 Sound | cloud or PC | F5, P9 data | new module, little overlap |
| 3 | F1 Off-road areas | PC (OSM fetch) | F3 | touches `corridor.ts`; after the P9 data lands, so both do not rewrite `city-scene.ts` loading at once |
| 4 | F2 Building collision | cloud or PC | F3 | needs F1 to matter |
| 5 | F3 Day/night, weather, lights | cloud or PC | F1, F2 | largest render change; frame budget checked on the PC |

- Shared files changed by one lane only at a time: `src/games/rainier-drive/city-scene.ts` (F1, F2, F3), `src/shell.ts` (F3, F4), `src/engine/render/traffic-mesh.ts` (F3, F5), `AGENTS.md` section 4, `docs/Tasks.md`, `.agents/state/tasks.json`.
- At most 3 lanes at once (AGENTS.md section 9).

## 5. Decision Cards

Each card: question, options with cost, recommendation. The user answers through Jarvis Decide; the answer becomes a row in `docs/decisions.md`.

| Card | Question | Options (cost) | Recommendation |
|---|---|---|---|
| C1 | P10 next, or P11 (walking) / P12 (paraglider) first? | A: P10 now (polish what exists). B: P11 first (new play mode; needs F1-style walkable areas anyway). C: P12 first (needs terrain quality more than roads). | A, with F1 first among the graphics-free items, since P11 reuses F1's areas |
| C2 | Off-road area data | A: OSM polygons for the three types statewide (new data file, likely over 500 KB). B: only areas inside the fine zones (Seattle Center, Downtown, SeaTac) plus a hand list of viewpoints (small). | B first, A later if it feels thin |
| C3 | Where buildings collide | A: everywhere buildings are loaded (most colliders, most cost). B: only buildings that touch a drivable area (roads + F1 areas). C: none; keep the corridor walls (no F2). | B |
| C4 | Default time and weather (answered B) | A: fixed noon, clear (today's look). B: real local time of Seattle. C: game clock, 24 min per day. | A as default, B and C behind `?time=` |
| C5 | Weather and grip | A: looks only. B: rain lowers grip by a fixed factor (changes the shared physics spec). | A |
| C6 | Sound at start | A: on at a low volume after the first key press (browsers block audio before it). B: off until the player turns it on. Mute key: `N` (`M` is the big map). | A, mute `N` |
| C7 | Sound source | A: generated in code (no files, no licence). B: recorded samples (needs a source and licence; new files). | A |
| C8 | Car models | A: procedural, from parts as today (no new data). B: downloaded glTF models (licence, size, a new external source). Which models: a list from the user. | A, list from the user |
| C9 | Browser sign legibility check (optional) | A: add a projected-size check of drawn sign sprites (`__rd` hook, small). B: keep it to screenshot review. | B unless signs regress again |

## 6. Phase Exit

- Every approved feature's acceptance checks green; `npm run verify:phase` green.
- Browser play-test on the PC (hardware GPU) PASS, frame budget unchanged.
- The 11 P9 road-data findings closed, or moved to an approved follow-up.
- Tag `p10-done` after the phase review by another vendor on the PC.

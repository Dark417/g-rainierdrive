# Rainier Drive

> A mountaineer who lives in Dallas wants to drive, and one day fly, around Mount Rainier. This game is how.

## Index

- [1. Why This Exists](#1-why-this-exists)
- [2. What You Can Do Today](#2-what-you-can-do-today)
- [3. Play](#3-play)
  - [3.1 Start](#31-start)
  - [3.2 Controls](#32-controls)
  - [3.3 Map and Scenery Credits](#33-map-and-scenery-credits)
- [4. Where It Is Going](#4-where-it-is-going)
- [5. For Builders](#5-for-builders)

---

## 1. Why This Exists

Dallas is flat, and Rainier is 2,000 miles away.

- The mountains are a flight and a long drive from home.
- So the road is rebuilt here: real streets, real highways, the real shape of the land.
- Start at the Space Needle, drive south past SeaTac, and keep going until the mountain fills the windshield.
- Later, launch a paraglider from the slopes and look at the ridges from above.
- It runs on your own PC. No account, no sign-up, nothing to pay.

## 2. What You Can Do Today

The Space Needle to SeaTac loop now sits inside 3D Seattle.

- Drive through the real road network with hills, overpasses, bridges, and tunnels.
- Around the road: real terrain, aerial photos on the ground, downtown buildings, and recognizable landmarks (Space Needle, Great Wheel, SeaTac tower).
- Look south on a clear road and Mount Rainier sits on the horizon.
- The car starts beside the Space Needle, pointing along the road.
- You cannot leave the road: the edge is a wall, and you slide along it. When you pass under an overpass or inside a covered section, a bright outline keeps your car visible.
- The screen shows your speed in mph, the road name, a minimap in the bottom-left corner, and a full-screen map on `M`.
- Look around with the mouse; the camera follows the car.
- Press `R` to put the car back on the road, facing along it.
- Press `F9` to save a snapshot when something looks wrong.

## 3. Play

Two steps, then drive.

### 3.1 Start

1. Install [Node.js](https://nodejs.org) once, if you do not have it.
2. Double-click [`start.cmd`](start.cmd).
   - The first run installs dependencies (~1 minute) and downloads Seattle's open scenery data (~100 MB, about 2–4 minutes, once). After that, the game starts offline.
   - Your browser opens with the game and shows a loading bar while the nearby blocks come in.
3. Press any key to begin.
4. To stop, close the black window that `start.cmd` opened.

### 3.2 Controls

| Key | What it does |
|---|---|
| `W` / `S` | go / brake; hold `S` when stopped to reverse |
| `A` / `D` | steer left / right |
| `Space` | handbrake |
| Hold left mouse and drag | look around; the view drifts back behind the car |
| `R` | put the car back on the road, facing along it |
| `=` / `+` and `-` | zoom the minimap (bottom left) in and out; 5 levels, remembered |
| `M` | open or close the big map (north up); `Esc` also closes it |
| Wheel / drag, big map open | zoom / pan the big map (the camera does not move) |
| `F9` | save a snapshot of the moment, to report a problem |

### 3.3 Map and Scenery Credits

All map and scenery data comes from open sources (no API key required):

- Roads and buildings: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL).
- Aerial imagery: [USGS National Map](https://www.usgs.gov/programs/national-geospatial-program/national-map) (NAIP / USGS Imagery Only, public domain).
- Elevation and terrain: [Mapzen](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) / AWS Terrain Tiles (USGS 3DEP in the US).

## 4. Where It Is Going

One stretch of road at a time, from the city to the mountain.

| Step | What you get |
|---|---|
| Now | 3D Seattle loop: Space Needle, I-5, SeaTac, waterfront, buildings, hills, landmarks, Mount Rainier on the horizon, and a mini-map |
| Next | Road signs, landmark names, quick teleport menu |
| Then | Other cars and pedestrians, then a choice of cars |
| Later | The drive from SeaTac up to Paradise on Mount Rainier |
| Later | All of Washington and Oregon |
| One day | Walk to the car, and fly a paraglider off the mountain |

- The full plan, step by step: [Roadmap](docs/Roadmap.md).

## 5. For Builders

The technical side lives in other files, on purpose.

- What the game should do: [Requirements](docs/Requirements.md).
- How it is built: [Design Doc](docs/Design%20Doc.md).
- How the AI agents build and test it: [Dev Loop](docs/Dev%20Loop.md) and [AGENTS.md](AGENTS.md).
- How to run, test and check it, every command and valid combination: [AGENTS.md](AGENTS.md) section 4.
- Where the work stands right now: [PROGRESS.md](.agents/state/PROGRESS.md).

# Rainier Drive

> A mountaineer who lives in Dallas wants to drive, and one day fly, around Mount Rainier. This game is how.

## Index

- [1. Why This Exists](#1-why-this-exists)
- [2. What You Can Do Today](#2-what-you-can-do-today)
- [3. Play](#3-play)
  - [3.1 Start](#31-start)
  - [3.2 Controls](#32-controls)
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

The first real road is in: the loop between the Space Needle and SeaTac.

- Drive one car on the real road network, drawn as a grey ribbon.
- The car starts beside the Space Needle, pointing along the road.
- You cannot leave the road: the edge is a wall, and you slide along it.
- The screen shows your speed in mph and the name of the road you are on.
- Look around with the mouse; the camera follows the car.
- Press `R` to put the car back on the road, facing along it.
- Press one key to save a snapshot when something looks wrong.
- Next: the city around the road, in 3D.

## 3. Play

Two steps, then drive.

### 3.1 Start

1. Install [Node.js](https://nodejs.org) once, if you do not have it.
2. Double-click [`start.cmd`](start.cmd).
   - The first run takes about a minute to set up.
   - Your browser opens with the game.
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

## 4. Where It Is Going

One stretch of road at a time, from the city to the mountain.

| Step | What you get |
|---|---|
| Now | The real loop: Space Needle, I-5, SeaTac, and back along the waterfront, as grey road |
| Next | The city around the road: buildings, hills, water, landmarks |
| Then | Road signs, a mini-map, other cars, a choice of cars |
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

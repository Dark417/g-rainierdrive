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

The Space Needle to SeaTac loop sits inside a living 3D Seattle with street signs, landmark labels, NPC traffic, sidewalk pedestrians, and quick teleports.

- Drive through the real road network with hills, overpasses, bridges, and tunnels.
- Around the road: real terrain, aerial photos on the ground, downtown buildings, and recognizable landmarks (Space Needle, Great Wheel, Pike Place Market, Lumen Field, T-Mobile Park, SeaTac tower).
- Other cars on the road are a mix of the same nine models and colours.
- Other cars cruise the lanes around you, turn at intersections, slow down behind traffic, and block you if you bump into them; pedestrians walk along city sidewalks (never on freeways).
- Street signs at intersections and highway exit signs appear as you approach them.
- Look south on a clear road and Mount Rainier sits on the horizon.
- You start on foot beside the Space Needle, and your car stands a few steps away. Walk over, press `E` to get in, and drive off. Stop anywhere and press `E` to get out again: the car waits where you left it. (Add `?start=car` to the address to start in the car.)
- Fly: press `T`, pick "Fly: Camp Muir" (or Mount Si, or Tiger Mountain), and press `E` to take off. `A` and `D` turn, `W` and `S` fly faster and slower. Slopes that face the wind lift you. Land anywhere: you are back in your car on the nearest road.
- The car points along the road. Press `T` anytime to jump straight to Space Needle, Pike Place, Stadiums, or SeaTac.
- Mountains stand on the horizon wherever you are, as hazy silhouettes: Rainier from Seattle, Hood from Portland, the Sisters from Bend. Around Puget Sound they turn into real terrain when you come near.
- City streets have sidewalks you can drive on, a little slower than on the road: the car bumps up over the curb. Where a street has a planted strip between its two directions, you can cut across it. Behind them, and at the edge of bridges, tunnels, highways and the shore, there is a wall you slide along. A few parking lots beside the streets (at Seattle Center, Downtown and Crater Lake) are open to drive into, and downtown buildings are solid. When you pass under an overpass or inside a covered section, a bright outline keeps your car visible.
- Look around with the mouse, scroll the wheel to zoom from close-up to a city overview, press `H` for controls, and press `U` to hide all UI for clean scenery views.
- The screen shows your speed in mph, the road name, a minimap in the bottom-left corner, and a full-screen map on `M`.
- It is the same time of day as in Seattle right now, so it gets dark in the evening. Add `?time=noon`, `?time=21:30` or `?time=game` (a day in 24 minutes) to the address to change it, and `?weather=rain` or `?weather=fog` for weather.
- Press `R` to put the car back on the road, facing along it, or `F9` to save a snapshot when something looks wrong.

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
| `E` | get into the car (within 3 m), or out of it (when it is nearly stopped) |
| On foot: `W` `A` `S` `D`, hold `Shift` | walk to where you look, run |
| `W` / `S` | go / brake; hold `S` when stopped to reverse |
| `A` / `D` | steer left / right |
| `Space` | handbrake |
| Hold left mouse and drag | look around; the view drifts back behind the car |
| Mouse wheel | zoom the camera closer to the car or out to a city overview |
| `R` | put the car back on the road, facing along it |
| `Shift` (hold) | 4× time speed (long-distance fast-forward) |
| `T` (`1`–`5`) | open the teleport menu (Space Needle, Pike Place, Stadiums, SeaTac, Mt. Rainier Paradise) |
| `F` | board a nearby Puget Sound ferry (Seattle ↔ Bainbridge, Edmonds ↔ Kingston) |
| `=` / `+` and `-` | zoom the minimap (bottom left) in and out; 5 levels, remembered |
| `M` | open or close the big map (north up); `Esc` also closes it |
| Click, big map open | jump to the road nearest to that point; a click on a gold diamond shows a card about the place instead (also on the minimap) |
| Wheel / drag, big map open | zoom / pan the big map (the camera does not move) |
| `N` | sound off / on (engine, wind, city; it starts quietly with your first key press) |
| `C` | open the car menu: pick one of 9 cars (Toyota Camry, RAV4, 4Runner, Highlander, Tacoma, Tundra; Subaru Ascent; Tesla Model Y, Cybertruck) or the motorcycle, change colour, choose a start spot, press Drive |
| `H` or `?` | show or hide the controls help panel |
| `U` | hide or show all on-screen UI |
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
| Now | 3D Seattle loop with hills, buildings, landmarks, Mount Rainier, street & exit signs, NPC traffic & sidewalk pedestrians, quick teleport menu (`T`), car menu with 9 cars and colours (`C`), continuous 145 km SeaTac -> Mt. Rainier Paradise mountain drive with 2 km chunked loading, floating origin, Paradise teleport (`5`), `Shift` 4× fast-forward, two-state WA + OR highway backbone (Seattle, Bellingham, Mt. Baker, Bellevue, Leavenworth, Spokane, Tacoma, Olympia, Olympic Peninsula, Portland, Mt. Hood, Columbia Gorge, Cannon Beach, Bend, Crater Lake, Eugene, and US-101 coast across Columbia River bridges), clickable two-state map (`M`) with a place and street search box, Puget Sound ferries (`F`), city street grids and sidewalk pedestrians in Portland, Tacoma and Spokane, zoomable camera, minimap (`M`), controls help (`H`), and hide UI (`U`) |
| Next | Polish: parking lots and viewpoints, solid buildings, day and night, weather, sound, more cars |
| One day | Walk to the car, and fly a paraglider off the mountain |

- The full plan, step by step: [Roadmap](docs/Roadmap.md).

## 5. For Builders

The technical side lives in other files, on purpose.

- What the game should do: [Requirements](docs/Requirements.md).
- How it is built: [Design Doc](docs/Design%20Doc.md).
- How the AI agents build and test it: [Dev Loop](docs/Dev%20Loop.md) and [AGENTS.md](AGENTS.md).
- How to run, test and check it, every command and valid combination: [AGENTS.md](AGENTS.md) section 4.
- Where the work stands right now: [PROGRESS.md](.agents/state/PROGRESS.md).

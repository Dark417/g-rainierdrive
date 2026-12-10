# Project Memory

> Durable facts any AI agent should know about this project. One line each, newest at the bottom. Prune what went stale. No secrets.

## Decisions

- 2026-12-09: project created from the `0base` template.
- 2026-12-09: map = Google Photorealistic 3D Tiles for visuals only; OSM road graph for all logic. Reason: tiles have no road semantics and change with LOD.
- 2026-12-09: drivable area = road corridor (ribbon mesh + invisible walls) built from OSM; roadsides are not reachable yet.
- 2026-12-09: GTA-style chase camera from above, mouse orbits; no in-car view; local only, no deploy.
- 2026-12-09: first scope = Space Needle to SeaTac loop; phases P0 to P8 in `docs/Design Doc.md`.
- 2026-12-09: the user stays hands-off; decisions that are the user's go to Jarvis Decide, and only confirmed rounds count.
- 2026-12-09: Jarvis round 1 confirmed: loop = I-5 + SR-518 out, SR-509 + SR-99 + Alaskan Way back; road edge = invisible wall; physics = Rapier; fine-detail zones = Seattle Center, Downtown + Pike Place, SeaTac terminal; city range = loop + Seattle Center to Downtown grid.
- 2026-12-09: agents do not start programs on the user's PC. Code and tests run in the agent sandbox; the user double-clicks `start.cmd` and presses F9 to write a report into `debug/`.
- 2026-12-09: end goal = all of WA + OR drivable; phases P0 to P10 in `docs/Roadmap.md` (draft, P7 to P10 split not yet confirmed). Design Doc P7 and P8 are out of date until synced.

## Gotchas

- Never read `.env.local` (Google API key). The app reads it through Vite.
- Google tiles: do not cache or write tile data or heights derived from it to disk.

## Commands That Work

- None yet.
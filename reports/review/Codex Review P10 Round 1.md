# Codex Review P10 Round 1

> Reviewer: Codex CLI (`codex review --base 8ec0572`) on the PC, 2026-12-15 08:20–08:30. Covers what was merged in PR #12 without a PC review and the P10 lane `claude/p10-f5-cars`. Its run: typecheck, 415 unit, 61 e2e green; `npm run playtest` has two flipping scenarios; 3 locked P5 acceptance tests fail on the car list (user card pending in Jarvis `261215-0816-rd-p10-r2`).
> Result: 1 P1, 5 P2, 2 P3. The fixer marks each: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P1 | `playerOnLane()` calls `pickNextEdge()` (uses the RNG and writes `c.plan`) before deciding whether the player comes head-on, so a miss still changes traffic. `npm run playtest`: `city-loop-spaceNeedle` and `city-traffic-5min` flip on Fifth Avenue at tick 8386; without this pre-plan the Space Needle scenario runs 20,000 ticks. Read only the already planned route; add both scenarios to the regression check. | `src/engine/traffic/vehicles.ts:450-453` | open |
| 2 | P2 | `isExit()` counts a node next to any public street as an exit without checking that the street is exported or its direction; the final check skips `motorway_link`, so an exported ramp can dead-end. Judge exits by exported, legal edges; check ramp ends. | `tools/lib/road-select.ts:203` | open |
| 3 | P2 | When only one end of a motorway piece reconnects within 5 km, the extension claimed for that end stays after the piece is cut; the batch then aborts. Prune the newly claimed extensions too, or claim only after both ends pass. | `tools/lib/road-select.ts:219-222` | open |
| 4 | P2 | Writing all temp files first does not make the replace atomic: a failed second `renameSync()` (EPERM on Windows) left the first target replaced. Switch the whole set at once (one version folder/pointer) or roll back; test a failing second rename. | `tools/lib/road-select.ts:281-283` | open |
| 5 | P2 | `roadNetworkId()` hashes only plan coordinates; raising an edge 8 m and making it a bridge gives the same id. Include 3D points and traffic-relevant tags (`bridge`, `tunnel`, `highway`); add a replay test that changes only height or the bridge flag. | `src/engine/traffic/index.ts:51-56` | open |
| 6 | P2 | `?scene=city&time=22:00` with no key press: street lamps stay empty because the first physics step has not filled them and the debug API pauses the loop. Refresh the lamps when lights switch on; first frame shows lamps without input. | `src/shell.ts:239-242` | open |
| 7 | P3 | First night query of the lamps scans the whole state graph (24,972 edges, ~26 ms, over a 60 fps frame). Use the road spatial index; build lamps near the player on demand. | `src/engine/scenery/street-lamps.ts:55-60` | open |
| 8 | P3 | Area file size limit uses `text.length` (UTF-16 units), not UTF-8 bytes. Use `Buffer.byteLength(text, 'utf8')`. | `tools/fetch-areas.ts:43-44` | open |

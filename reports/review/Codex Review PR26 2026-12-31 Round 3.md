# Codex Review PR26 2026-12-31 Round 3

- PR: #26 `claude/p13-plan`, head `6b45dfa`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/Codex Review PR26 2026-12-31 Round 3.txt`.
- Verdict: 0 P1, 2 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | `createRoadPaintLayer` calls `junctionTrims` at city-scene start: it walks the whole WA + OR road graph and builds two temporary `Map`s over every node, although only the 3 × 3 chunks near the player are drawn; 100k edges = 200k endpoints more, and again on every scene re-creation (Code Review Rules: startup work that grows with data size). Cache the result per graph, or compute the trims only for the junctions of the chunks in use, from the node adjacency. | `src/engine/scenery/road-paint.ts:100-105` | fixed: confirmed (24,997 edges, 14 to 20 ms a walk in the cloud, two walks a start: paint layer and parked cars). `junctionTrimsNear` works the trims out per 200 m cell on first use (`edgesNear`); both callers use it. Test `tests/unit/junction-trims-start.test.ts`: no read of `graph.edges` at creation or for one place (red before: 2), and the same trims as the whole walk for all 20,708 nodes |
| 2 | P2 | `findParked` keeps the old `parkedDrawn` while the player has moved under 15 m and under 2 m in height, but `syncTrafficColliders` picks the floor and the nearest 12 cars from the current position every tick. Where an elevated road overlaps a ground road and more than 40 parked cars are near, crossing the 4 m floor boundary on a ramp can give a collider to a car that was pushed out of the drawn list: the player hits an invisible car. Cache only the range query, and set the draw priority from the current position whenever colliders are synced, so every car with a collider is drawn. | `src/games/rainier-drive/city-scene.ts:517-522` | open |
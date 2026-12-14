# Codex Review PR12 GitHub 2026-12-14

> Reviewer: GitHub Codex (`chatgpt-codex-connector`), review on commit `1aae24f`, 2026-12-14 04:59 UTC, after the user's `@codex review` comment. Two inline comments (P2, P2). The PC round 3 report did not list them.
> Fixer: Claude Code on Cloud (scheduled run), 2026-12-14. Each finding verified first.

## Index

- [1. Findings](#1-findings)
- [2. Decision card: P9 endurance invariants](#2-decision-card-p9-endurance-invariants)

---

## 1. Findings

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Distance-field edge lerps a finite distance with `Infinity` and returns `NaN` (repro: road `(0,0)→(10000,0)`, query `(5000, 9500)`); far terrain gets non-finite vertices. | `src/engine/scenery/far.ts` | fixed earlier in `510c4d3` (round 2 finding, after the reviewed commit). Re-verified now: a sweep of 32,361 points from -20 km to +30 km around that road gives 0 `NaN` from `createRoadDistance` and `roadBlendedDrop`; `tests/unit/far-curvature.test.ts` 4/4. |
| 2 | P2 | The 1-hour endurance test ("0 violations") checks no driving invariant: only finite position every 600 ticks, then total distance, chunks and heap. A car that leaves the road, flips or is stuck still passes. Run `INVARIANTS_P2` every tick, as P6/P7/P8 do. | `tests/acceptance/P9/all-roads.acceptance.test.ts:122` | fixed (card A, user 2026-12-14): per-tick `INVARIANTS_P2` and the lap restart begins at the car; `npx vitest run tests/acceptance/P9` 4/4. Before: confirmed, needs the user (locked acceptance test). Probe (scratch copy, not committed) shows the gap is real: at tick 134,572 the route restarts with a new `followRoute(routePts)` while the car is 1.54 km from the route start; the new bot aims at the far start, and from tick ~138,200 the car stands still at (-974, -147) for the last ~22 minutes: 77,783 `progress` + 72,916 `not-stuck` violations. The test still passes (46.9 km > 30 km). See the card. |

## 2. Decision card: P9 endurance invariants

Question: may the agent edit `tests/acceptance/P9/all-roads.acceptance.test.ts` so the endurance drive proves "0 violations"?

| Option | Change | Cost | Probe result |
|---|---|---|---|
| A (recommended) | Per tick `INVARIANTS_P2` (P6 pattern), and the route restart begins at the car (`followRoute(routePts, { cruise: 22, start: carPosition })`, fresh invariant run state). 216,000 ticks and every limit stay. | One locked-test edit; ~70 s run in the cloud. | 0 violations, 70.3 km, max 23 chunks, 1 restart. |
| B | Per tick `INVARIANTS_P2` only, keep the restart as is. | Test turns red (stuck after the restart) until the harness is fixed anyway. | 150,699 violations. |
| C | Leave the test; note the weakness. | Free; P9 exit "1 h, 0 violations" stays unproven, and the car is stuck for 22 min unnoticed. | n.a. |

Answer: A (user, 2026-12-14). P9-4 passes again. Before the answer: P9-4 was `blocked` (passes false), because its acceptance check does not prove what it names (AGENTS.md section 10, Tests).

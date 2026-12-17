# Codex Review PR18 2026-12-16

> Reviewer: Codex CLI 0.175.0 (`codex review --base <merge>^1`) on the PC, 2026-12-16, merged range: head d23a7d6, base a1507db, 12:43-12:49.
> Its own checks: `npm run verify` green: typecheck, 509 unit tests, 66 e2e tests; the 4 acceptance tests of P4 green.
> Result: 0 P1, 3 P2, 3 P3. The findings are Codex's, not yet verified by anyone else. The fixer verifies each one, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | An F9 replay loses a change of vehicle. `recording()` takes pose and speed from the oldest frame but the vehicle from the moment of F9. 180 steps by car plus 60 by motorcycle replay with the motorcycle's physics for all of it: the end is about 24.5 m off. Start a new recording on a change, or record its tick. | `src/engine/core/debug.ts:150-151` | fixed: `jumps`, `onFoot.motion` and `flight.track` in the recording, add-only (`replay-jumps.test.ts`) |
| 2 | P2 | A normal scrape removes a motorcycle's collider. The box is narrower now, but `DEEP_OVERLAP_SQ` still drops the NPC collider when the centres are within 1.4 m, so the player passes into the other bike. Judge deep overlap by real size and heading, or only after a spawn or a jump (`docs/Tasks.md:1383`). | `src/engine/traffic/colliders.ts:25-26` | fixed (`traffic-motorcycle.test.ts`) |
| 3 | P2 | Restoring a traffic snapshot keeps the old collider size. `sync()` sizes a slot only when it is first taken; the same NPC id changed from car to motorcycle still hits at 1.6 m to the side, and the other way round nothing is hit. Update the size of kept slots too (`docs/Tasks.md:1390`). | `src/engine/traffic/colliders.ts:96-99` | fixed (`traffic-motorcycle.test.ts`) |
| 4 | P3 | After a replay with another vehicle, the `C` menu and `__rd.vehicle()` still show the old one, and picking only a colour switches the vehicle back. Share one state, or restore the choice at the end. | `src/engine/core/debug.ts:381` | fixed (`cars.spec.ts`) |
| 5 | P3 | The test for "car physics unchanged" compares two cars of this same patch, so a change in both passes. Compare with a fixture made from the merge base (`docs/Tasks.md:1384`). | `tests/unit/motorcycle.test.ts:155-157` | fixed |
| 6 | P3 | No test picks a motorcycle through the `C` menu: the catalogue and a mesh are checked directly. Open the menu, click, and check the active physics (`docs/Tasks.md:1383`). | `tests/unit/motorcycle.test.ts:28-32` | fixed (`cars.spec.ts`) |

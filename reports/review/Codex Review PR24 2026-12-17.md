# Codex Review PR24 2026-12-17

> Reviewer: Codex CLI 0.175.0 (`codex review --base bcb6c2a`) on the PC, 2026-12-17: merge commit 3e7fccc, base bcb6c2a. Reviewed after the merge (`review-pending`).
> Its own checks: none. The review folder had no installed dependencies, so neither typecheck nor tests ran there.
> Result: 0 P1, 0 P2, 1 P3. The review job confirmed the finding in a cloud clone: with the `carBox.setPose(pose, lean)` line taken out of `refresh()`, `corridor-scene.test.ts` is still green (7/7). The line was put back; no code is changed here.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P3 | The unit test "refresh() in a curve draws the motorcycle leaning" does not notice when `refresh()` draws nothing: `drawn` still holds the pose of the last `step()`. The drawing call could be lost, and the car would stay at its old place after a replay. Set `drawn` to `null` just before `refresh()`, then compare with the pose of the last step. | `tests/unit/corridor-scene.test.ts:186-188` | fixed: confirmed (green without the drawing call); `drawn` is now cleared before `refresh()`, and the test is red without the `setPose` line |

# Codex Review PR27 2026-12-24

- PR: #27 `gemini/p10-f12-frames` (P10-F12), head `886adb9`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no dependencies installed, no browser tests run).
- Raw output: `reports/review/raw/Codex Review PR27 2026-12-24.txt`.
- Verdict: 1 P1, 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P1 | Only Windows now defaults to hardware WebGL; Linux CI and Windows with `RD_SWIFTSHADER=1` still render with SwiftShader. `docs/decisions.md` line 8 records SwiftShader on the same PC dropping from 42.4 to 3.9 fps, far under the 55 fps that `tests/e2e/fps.spec.ts` asks for: the new render cost makes the software path about 11 times slower. Cut the per-frame cost on the software path and recheck the fps and light tests with SwiftShader, not only on D3D11. | `src/engine/render/view.ts:194-198` | open |
| 2 | P2 | The GTAO test credits a brightness difference between two places to GTAO. Without `EXT_clip_control`, `view.ts:275-276` never creates `GTAOPass` and the test still passes; on a supporting GPU car edges or road texture give the same difference. Compare the same area with GTAO on and off from the same camera, and test the fallback without the extension on its own (Code Review Rules: a test that does not exercise what it names). | `tests/e2e/light.spec.ts:63-69` | open |
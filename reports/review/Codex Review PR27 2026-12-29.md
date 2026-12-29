# Codex Review PR27 2026-12-29

- PR: #27 `gemini/p10-f12-frames` (P10-F12), head `7075839`, base `origin/main`. Second round, after the fixes of the 2026-12-24 review.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/Codex Review PR27 2026-12-29.txt`.
- Verdict: 1 P1, 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P1 | WebGL2 does not guarantee a renderable `RGBA16F` target. With neither `EXT_color_buffer_float` nor `EXT_color_buffer_half_float`, `makeComposerTarget()` still makes a `HalfFloatType` colour attachment, the framebuffer is incomplete and no scene shows. The `EXT_clip_control` fallback only turns GTAO off and still uses this target. Check colour-attachment support before enabling the composer and fall back to the existing direct render path. | `src/engine/render/view.ts:294-296` | open |
| 2 | P2 | The default-path test asserts `softwareGl: false`, `reversedDepth: true`, `gtao: true` from the Windows launch flag `--use-angle=d3d11`, which guarantees neither a hardware GPU nor `EXT_clip_control`. If Chromium falls back to software GL or the GPU only has logarithmic depth, a correct fallback fails the suite. Derive the expectation from the actual WebGL renderer and extensions, and run the GTAO on/off comparison only where reversed depth is supported. | `tests/e2e/light.spec.ts:196-200` | open |

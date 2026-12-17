# Codex Review PR23 2026-12-16 Round 2

> Reviewer: Codex CLI 0.175.0 (`codex review --base origin/main`) on the PC, 2026-12-16 17:28 to 17:36: head ba8db5c, base 58dbf30.
> Its own checks: none finished. The review folder had no installed dependencies, so `npm run verify:logic` did not complete.
> Result: 0 P1, 1 P2, 0 P3. The review job read the code and confirmed that `heightAt()` uses the raw vertex heights while the sinking happens only in the shader; nobody has reproduced the early landing yet. The fixer verifies it, then marks it: fixed, rejected with the reason, or needs the user.

| # | Sev | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | The height of the coarse terrain is not the height that is drawn. `heightAt()` interpolates the raw vertices, but `sinkUnderGround()` lowers the coarse vertices within 620 m of the plain ground by 150 m in the shader. Where a paraglider crosses that band with no fine terrain and no plain ground below it, `floorAt()` can report a landing up to 150 m above the ground one sees. Apply the same vertex offset as the shader before interpolating in the triangle (`docs/Design Doc.md:440`: the height of the visible coarse terrain). | `src/engine/scenery/far.ts:337-339` | fixed: confirmed (the height was 150.0 m above the drawn point); `heightAt()` takes off the same 150 m from the same points as the shader, before the triangle is interpolated. Test in `open-data-terrain` (red before), which reads the numbers out of the shader |

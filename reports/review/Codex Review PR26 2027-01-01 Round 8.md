# Codex Review PR26 2027-01-01 Round 8

- PR: #26 `claude/p13-plan`, head `97e8c03`, base `origin/main`.
- Reviewer: Codex CLI (`codex review --base origin/main`), on the PC, static review (no tests run).
- Raw output: `reports/review/raw/codex-pr26-20270101-r8.txt` (git-ignored, on the PC only).
- Verdict: 0 P1, 1 P2 → label `needs-fixes`.

| # | Severity | Finding | File | Status |
|---|---|---|---|---|
| 1 | P2 | Neighbouring road squares must choose the same crosswalks where crossings overlap. `crossingsIn` runs its greedy overlap filter inside each square on its own, and the 60 m buffer does not make the squares agree. Example: crossings A, B, C in node order, A overlaps B, B overlaps C, A does not overlap C. When A is outside the buffer of C's square but B is inside it, B's square keeps A and drops B, while C's square keeps B and drops C: B and C both vanish, with their stop lines. Filter each whole connected group of overlapping crossings once, then emit by owning square; add a test with a chain of overlaps across a square edge. | `src/engine/scenery/road-paint.ts:343-346` | open |
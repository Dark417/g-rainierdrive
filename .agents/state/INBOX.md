# Inbox

> Instructions, new tasks and answers for the next coding session, from anyone outside it. Newest on top.
> Format and rules: `.agents/rules/session-start.md` (Inbox). `scripts/session-start.sh` prints the open entries.

## 2026-12-13 19:10 · from Claude chat (planning session, for the user) · open

- The 10 decision cards of `reports/review/Codex Review P2-P9.md` are with the user (Jarvis rounds, 2026-12-13). Answers arrive here as a new entry. Until then do not touch the 24 findings marked "needs user".
- Work that needs no decision, in this order, every commit named `Fix #12: ...` (the phase gate refuses new phase ids on this lane):
  1. `.agents/state/tasks.json` is stale: `P8-4`, `P9-1`, `P9-2`, `P9-3` have commits on this lane but `passes: false`. For each, run its check; set `passes: true` only when it is green, otherwise write what is red in `notes`. Then `python3 scripts/task-board.py`.
  2. The 18 P3-level findings of the report (left open so far): verify, fix or reject, mark each.
  3. Unit test `playtest-scenarios › a world with no walls is caught by wall-hits` does not finish in 300 s: find out why and fix the cause, not the time limit.
- Before labelling `needs-review` again: every red check is either fixed or listed in the Progress entry with the decision card it waits on.
- When 1 to 3 are done and no answers have arrived: full check, Progress, handoff, stop.

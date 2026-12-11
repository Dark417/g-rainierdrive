# AI Coding Rules

> The detail behind the core rules in `AGENTS.md` section 2, plus loop habits. Built on the four failure modes Andrej Karpathy described in his post on LLM coding pitfalls; written in my own words. Always loaded.

## Index

- [1. Think Before Coding](#1-think-before-coding)
- [2. Simplicity First](#2-simplicity-first)
- [3. Surgical Changes](#3-surgical-changes)
- [4. Goal-Driven Execution](#4-goal-driven-execution)
- [5. Loop Habits](#5-loop-habits)
- [6. Round Summary](#6-round-summary)
- [7. Progress Updates](#7-progress-updates)
- [8. Source](#8-source)

---

## 1. Think Before Coding

Plain idea: never guess silently.

- State your assumptions before writing code.
- If the request has two readings, list both and ask which one.
- If a simpler approach exists, say so before building the complex one.
- If something is unclear, stop and name exactly what is unclear.

## 2. Simplicity First

Plain idea: the least code that solves today's problem.

- No feature that was not asked for.
- No abstraction used only once.
- No config option nobody requested.
- No error handling for cases that cannot happen.
- Test: would a senior reviewer call this overbuilt? If yes, cut it.

## 3. Surgical Changes

Plain idea: every changed line traces back to the request.

- Do not reformat, rename or "improve" nearby code.
- Match the existing style, even if you would write it differently.
- Spot unrelated dead code: mention it, do not delete it.
- Remove only what your own change made unused (imports, helpers).
- Interfaces are add-only: add fields, functions, or parameters with defaults. Renaming, removing, or changing an existing one needs a row in `docs/decisions.md`.

## 4. Goal-Driven Execution

Plain idea: give the loop a finish line it can check.

- Turn the task into a check that can pass or fail.
  - Bug: write the failing test first, then fix.
  - Feature: say which command or test proves it works.
- For multi-step work, write a short plan; each step names its check.
- Loop until the check passes, then report what you ran and what you saw.
- "Done" is the check command exiting 0, never your own claim.
  - Never weaken the check to get there: no edits to acceptance tests, no `.skip` or `.only`.
  - A check that cannot hold: stop and report the numbers.

## 5. Loop Habits

- One goal per prompt, one change per commit.
- Commit before a risky step, so a revert is cheap.
- Review the diff, not the chat summary.
  - If you cannot explain a line, do not keep it.
- Output is wrong: revert, then re-prompt with the missing constraint.
  - Do not stack patches on top of broken code.
- Point to files by path; do not paste the whole repo into the prompt.
- Agent definitions name a tier, not a model: `tier: T0` to `T3` in the frontmatter.
  - The one map from tier to model is `~/.claude/model-tiers.json`; `node ~/.claude/scripts/apply-model-tiers.mjs <project>` writes each `model:` line.
  - A model is renamed or replaced: edit the map, rerun the script; never edit `model:` by hand.
- With subagents on different models: the strong model gets only the first pass of a cross-module task.
  - Rework rounds and single-module follow-ups go to the cheaper model; escalate after two failed rounds.
- Apply the `coding-workflow` skill (change points, tests first) when it is installed.
- A new rule in this repo needs a concrete failure it would have prevented (a commit, a report, a test). No rule from principle alone.

## 6. Round Summary

Plain idea: every coding round ends with the same five short sections, so I can read the result in ten seconds.

- When: at the end of every round that changed code, tests or config. Not for plain questions.
- **Finish line last**: the reply ends with one line of equals signs, `====================`, and nothing after it.
  - Nothing is added to that line: no words, no status. Done, not done or still running is said in the sections.
  - It closes every reply that ends a round, so the end is easy to see when scrolling.
- Use exactly these section names, in this order. Keep each to a few short bullets.

```markdown
## Goal
What this round was meant to achieve, in one line.

## Done
What you changed or fixed. Files and commits.

## Tests
What you ran and the result: command, pass or fail, counts. Say "not run" if you did not run it.

## Missed
What is not done, not verified, skipped, or might be wrong. Write "Nothing known" only if that is true.

## Next
The follow-up or next step. One to three items.
```

- `Missed` is not optional: an untested path, a guess, or a known gap goes here, not in a footnote.
- Report facts, not praise. A failed test is reported as failed.

## 7. Progress Updates

Plain idea: during long work I should never have to ask "still running?".

- When: work that spans several tasks or runs longer than about 10 minutes.
- How often: after every finished task, and at least every 20 to 30 minutes while something runs.
- Each update is short: one line saying what is running, then one table of all tasks in the current plan.
  - Columns: task, state (`done`, `running`, `left`, `blocked`), one-line note.
  - Collapse long runs: "P2-6 to P2-15: left" is one row.
- End the update with the count: `done X / total Y`, and what runs next.

## 8. Source

- Karpathy's post on LLM coding pitfalls: https://x.com/karpathy/status/2015883857489522876
- Compiled as a CLAUDE.md by `forrestchang/andrej-karpathy-skills` on GitHub; this file is a rewrite, not a copy.
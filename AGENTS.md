# g-rainierdrive - Agent Rules

> Rules every AI agent follows in this project. Humans: see `README.md`.

## Index

- [1. Project](#1-project)
- [2. Core Rules](#2-core-rules)
- [3. What Loads When](#3-what-loads-when)
- [4. Commands](#4-commands)
- [5. Housekeeping](#5-housekeeping)
- [6. Memory, History, Context](#6-memory-history-context)
- [7. Skills](#7-skills)
- [8. Autonomous Mode](#8-autonomous-mode)
- [9. Branches and Sessions](#9-branches-and-sessions)

---

## 1. Project

- **What**: Rainier Drive, a local-only mini-GTA driving game through real Seattle (Space Needle to SeaTac loop first).
- **Stack**: TypeScript, Vite, three.js, Rapier physics, Vitest, Playwright; map-data tools are TypeScript run with tsx. Scenery comes from open data (design doc 8.1); Google 3D Tiles (`3d-tiles-renderer`) is an optional mode only, and no Google API key is required.
- **Docs**: `docs/index.md` routes to Requirements (what), Design Doc (how; module contracts in section 4), Roadmap (phases), Tasks.
- **Layout**: see `docs/Developer Guide.md` section 1; update it when the layout changes.

## 2. Core Rules

These apply to every task. The detail is in `.agents/rules/ai-coding.md`.

- **Reply in Chinese** (user rule, 2026-12-10): every reply to the user in this project is in Chinese; technical terms stay in English (commit, branch, skill, hook, test). Code, commit messages and English docs keep their own language.

- **Think before coding**: state assumptions; if the request has two readings, ask.
- **Simplicity first**: the least code that solves it; nothing unrequested.
- **Surgical changes**: every changed line traces to the request; no drive-by cleanup.
- **Goal-driven**: define a check that can pass or fail, and run it before saying done.
- **Stop and ask** before any of these:
  - deleting files, force-pushing, dropping data;
  - adding a dependency;
  - touching anything outside this folder;
  - handling secrets or credentials;
  - an ambiguity that changes the design.

## 3. What Loads When

| File | Loaded | How |
|---|---|---|
| `AGENTS.md` | always | every tool |
| `.agents/rules/*.md` | always | Claude Code imports them, Antigravity auto-loads them |
| `.agents/history.md` | on demand | read the top 3 entries when resuming work |
| `docs/index.md`, `docs/*` | on demand | read the index, then only the docs the task touches |
| `.agents/skills/*` | on task | name and description always; body when the task matches |

- Tools that do not load `.agents/rules/*.md` themselves (Codex, Gemini CLI, Cline) must read those files by name.
  - Skip any file whose content is already in your context.

## 4. Commands

- **This section is the one place that says how to run this project.** An agent that needs to run, test or check something reads it and runs the command directly, without reading code first.
- Every change that adds or changes a command, module, mode, parameter or environment variable updates this section in the same change.
- It lists every way to run: the command, what it does, when to use it, its parameters, and which combinations are valid (and which are not).
- Written so a person can follow it too; `README.md` links here and does not repeat it.

| Task | Command | When |
|---|---|---|
| Install | `npm install` | once, and after `package.json` changes |
| Run the game | `npm run dev`, or double-click `start.cmd` | serves `http://localhost:5173/` |
| Fast check | `npm run verify:logic` | typecheck + unit tests; while coding |
| Task done check | `npm run verify` | fast check + end-to-end in headless Chromium; before saying done |
| One test file | `npx vitest run tests/unit/<file>` or `npx playwright test tests/e2e/<file>` | while fixing one thing |
| Play-test | `npm run playtest` | headless bots; writes `reports/playtest/<run>/Report.md` |
| Acceptance, finished phases | `npx vitest run tests/acceptance/P0 tests/acceptance/P1`, then `npx playwright test tests/acceptance/P0 tests/acceptance/P1` | after every task |
| Phase check | `npm run verify:phase` | verify + all acceptance tests; only at the end of a phase |
| Road data | `npm run fetch:osm`, then `npm run fetch:heights` | needs network; rewrites `data/loop-roads.json` and `data/loop-heights.json` |
| Build | `npm run build` | not used by the loop |

| Mode, parameter or variable | Values | Combine with |
|---|---|---|
| `?scene=` (URL) | `corridor` (default, flat road loop), `city` (roads with heights, P2), `physics` (flat arena) | any other URL parameter; an unknown name shows "Unknown scene" |
| `?fps=` (URL) | `30` (default), `60`, `0` = uncapped | any; physics always runs at 60 Hz |
| `?tiles=off` (URL) | no Google 3D Tiles | tests always pass it; the Google mode is not built |
| `RD_TEST_PORT` (env) | port Playwright uses; default `5183` (it starts its own server) | set `RD_TEST_PORT=5173` to reuse a dev server that is already running; never stop that server |

- **Not valid**: `npm run verify:phase` in the middle of a phase (the current phase's acceptance tests are red by design); two servers on one port.
- In Git Bash, `cd /D/1X/g-rainierdrive` with an uppercase drive letter, or vitest fails with "reading 'config'".
- Browser checks are headless only; never open a visible window.
- These commands are the contract in `docs/Design Doc.md` section 10 (命令契约).

## 5. Housekeeping

- Stay inside this project folder unless asked.
- Never commit secrets: `.env`, keys, tokens. Keep a `.env.example` instead.
- Changing the stack, commands or layout updates `docs/Developer Guide.md` and this file in the same change. `README.md` is the plain-language intro for players: keep technical detail out of it.
- Adding or removing a file in `.agents/rules/` updates the `CLAUDE.md` imports in the same change.
- Explicit task instructions beat this file; this file beats user-level rules.

## 6. Memory, History, Context

- **Memory** (`.agents/rules/memory.md`): one line per durable fact about this project.
  - Examples: a decision and why, a gotcha, a command that works.
  - Keep it under about 50 lines; prune lines that went stale.
  - Facts about the user belong at user level, not here.
- **History** (`.agents/history.md`): after a work session, add an entry at the top.
  - Entry: date, what changed, what is next.
- **Context** (`docs/`): specs, designs, API notes, decisions.
  - Add every new doc to `docs/index.md` with a "read when" line.
- All three are committed: no secrets, no personal data.

## 7. Skills

- Project skills live in `.agents/skills/<name>/SKILL.md`, shared by every tool.
- User-level skills (for example `coding-workflow`) still apply when installed.
- Never give a project skill the same name as a user-level skill; tools resolve duplicates differently.

## 8. Autonomous Mode

Applies when working from `.agents/state/tasks.json` (interactive or `scripts/autorun.ps1`). It replaces "plan first and wait for OK" for tasks the user already approved.

- Trigger: when the user says `开工 P<n>` or `run phase P<n>`, execute `docs/Dev Loop.md` from step 0 as the orchestrator. That file is the single definition of the loop.
- Read `.agents/state/PROGRESS.md` first; update it before stopping. One task, one commit: `<task id>: <what>`.
- Inside an approved task: decide small things yourself and log them in `PROGRESS.md`. Do not stop to ask.
- The user's call (new dependency outside the pre-approved list in design doc section 10, a change to a module contract, cost, deleting data): write a round to Jarvis Decide, mark the task `blocked`, continue with another task.
- "Done" is `npm run verify` exiting 0, never your own claim. Never edit `tests/acceptance/**`, never add `.skip` / `.only`.
- Generated output goes to `reports/` or `debug/`, never to `docs/`. `docs/` holds design and planning only.
- Tests and play-tests run with `?tiles=off` unless a task says otherwise (flat ground, no downloads). Only the optional Google mode bills per page load; no API key is needed otherwise.
- `git push` only a named work branch (`git push origin phase/<name>` or `claude/<name>`); never `main`, never forced. Never read or write `.env*`.
- Roles: `implementer` (tier normal), `implementer-hard` (tier hard), `playtester`, `evaluator` in `.claude/agents/` (source of truth: `setup/claude/`; reinstall after changing it).
- Routing (2026-12-11): only the first pass of a cross-module `tier: hard` task goes to `implementer-hard` (Opus). Rework rounds and single-module follow-ups go to `implementer` (Sonnet); escalate to `implementer-hard` after two failed Sonnet rounds.

## 9. Branches and Sessions

Plain idea: one session, one branch, one pull request into `main`.

- **Branches follow sessions, not devices** (user decision 2026-12-10). There is no long-lived branch per device.
  - Sessions are sequential: the user works on one device at a time. By day that is the PC (the game runs and is play-tested there); at night a cloud session started from the phone may carry on.
  - Morning hand-over: merge the cloud session's pull request into `main`, pull on the PC, continue from there.
- **Integration branch**: `main` (user decision 2026-12-10; `phase/P<n>` branches are retired, `phase/P1` was merged at 83753cc). A phase is still closed by the evaluator (Dev Loop step 6), but work no longer waits on a phase branch.
- **Start of a session** (any device): `git fetch`, then branch from the latest `main` as `claude/<topic>`. Never resume a stale branch.
- **End of a session**: push the branch, open a pull request into `main`, merge it on GitHub once `npm run verify` is green.
  - A session that ends red stays a draft pull request; the next session continues on that same branch.
- **One device at a time.** If two must run together, split the tasks by id first and write the split into `.agents/state/PROGRESS.md`.
  - Reason: on 2026-12-10 two devices each built P1-1 to P1-6 from the same base and the branches conflicted.
- Push rules: section 8 (named `phase/*` or `claude/*` branch only; never `main`, never forced).

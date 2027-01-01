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
- [10. Code Review Rules](#10-code-review-rules)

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
  - an ambiguity that changes the design;
  - changing an existing interface, coordinate system, data format or saved-data layout;
  - choosing an external data source, API or service;
  - committing a data file over 500 KB, or adding a first-run download;
  - changing a user-facing default (start scene, controls, settings);
  - writing or changing tasks for a phase the user has not approved.
- **Agents do not make design decisions.** They decide only implementation details (names, internal structure) and log the notable ones in `docs/decisions.md`.
  - **Recommended option by default** (user, 2026-12-31: "可以，按推荐做"): a decision card does not stop the work. Write the card, take its recommended option at once, add a row to `docs/decisions.md` (By: recommended option, not yet seen by the user) and list it in the Progress entry's "For the user" line; the user may reverse it later.
    - Still blocked until the user answers: changing a locked test, deleting data, anything that costs money or deploys to a cloud, a new dependency, anything about security. For these: card, mark the task blocked, go on with tasks that do not depend on it.

## 3. What Loads When

| File | Loaded | How |
|---|---|---|
| `AGENTS.md` | always | every tool |
| `.agents/rules/*.md` | always | Claude Code imports them, Antigravity auto-loads them |
| `.agents/state/PROGRESS.md` | every session start | the top entry only; `scripts/session-start.sh` prints it |
| `.agents/history.md` | on demand | read the top 3 entries when resuming work |
| `docs/decisions.md` | on demand | before changing something a decision covers |
| `docs/index.md`, `docs/*` | on demand | read the index, then only the docs the task touches |
| `.agents/skills/*` | on task | name and description always; body when the task matches |

- Tools that do not load `.agents/rules/*.md` themselves (Codex, Gemini CLI, Cline) must read those files by name.
  - Skip any file whose content is already in your context.
- Start every session with `sh scripts/session-start.sh` (section 9).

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
| Play-test (browser) | `npm run playtest:browser` | headless Chromium on `?scene=city&fps=0`: `gpu-probe`, checkpoint screenshots in `shots/` (each after 180 simulated ticks, so traffic is on screen; the last five are in the air, P12), 3 × 60 s autopilot drives; merges into `Report.md` and `summary.json` |
| Acceptance, finished phases | `npx vitest run tests/acceptance/P0 tests/acceptance/P1`, then `npx playwright test tests/acceptance/P0 tests/acceptance/P1` | after every task |
| Phase check | `npm run verify:phase` | verify + all acceptance tests; only at the end of a phase |
| Road data | `npm run fetch:osm`, then `npm run fetch:heights` | needs network; rewrites `data/loop-roads.json` and `data/loop-heights.json` |
| Scenery cache | `npm run fetch:scenery` | needs network; downloads terrain, imagery and OSM buildings into `data/cache/`; skips what is there. Run it once more after a change of `data/scenery-areas.json` (last: 2026-12-16, real terrain at Mount Si and Tiger Mountain, 36 terrain and 120 picture tiles more, about 7 MB; before it Rainier, 2026-12-15); with an older cache the game runs, without the new part. `RD_REFETCH_BUILDINGS=1 npm run fetch:scenery` fetches the building cells again (P14-F4-T1: optional `roofShape`, `material`, `colour` from OSM `roof:shape`, `building:material`, `building:colour`); a cell that fails keeps its old file |
| State road data (Rainier, WA, OR, city streets) | `npx tsx tools/fetch-roads.ts` | needs network (OSRM `router.project-osrm.org` for the corridor choice, AWS Terrarium tiles) and the Geofabrik extracts `data/cache/geofabrik/washington-latest.osm.pbf` and `oregon-latest.osm.pbf` (download them there first, about 620 MB); reads `data/loop-roads.json`; rewrites `data/{rainier,wa,or,local}-{roads,heights}.json` from real OSM ways (tags, bridges, one-way, shared nodes); about 2 min, OSRM answers cached in `data/cache/osrm/`. It checks the whole network first and stops with the list, changing no file, on a motorway that ends or starts nowhere or a way id used twice; all 8 files are replaced together at the end. Its logic is in `tools/lib/road-select.ts`. The old names `tools/fetch-rainier.ts`, `fetch-wa.ts`, `fetch-or.ts`, `fetch-local-roads.ts` run the same script |
| Off-road areas (P10 F1) | `npx tsx tools/fetch-areas.ts` | no network, but needs the same two Geofabrik extracts as the row above; writes `data/areas.json` (parking lots and squares of the fine zones, 3 viewpoints; under 500 KB). Stops when a viewpoint has no area within 300 m. Last run: 2026-12-29, 123 areas, 28 KB |
| Far backdrop (P10 F7) | `npx tsx tools/fetch-backdrop.ts` | needs network (AWS Terrarium, 259 z9 tiles the first time, cached in `data/cache/`); about 20 s; rewrites `data/backdrop.json` (140 KB): the ridge lines on the horizon of 9 regions. Run again only after changing the regions or distance bands in `src/engine/scenery/backdrop.ts` |
| Horizon from the air (P12 F4) | `npx tsx tools/fetch-high-horizon.ts` | needs network the first time (AWS Terrarium, 98 z9 tiles, cached in `data/cache/`); about 10 s; rewrites `data/high-horizon.json` (180 KB): the land 5 to 190 km round each launch place. Run again after changing a place in `launches.ts` or the rings in `src/engine/scenery/high-horizon.ts` |
| Road health check | `npm run health-check` | no network; drives a car briefly on `RD_HEALTH_SAMPLES` random road segments of WA + OR; writes `reports/health-check/<time>.md`; exits 1 when a segment fails |
| Build | `npm run build` | not used by the loop |

| Mode, parameter or variable | Values | Combine with |
|---|---|---|
| `?scene=` (URL) | `city` (default, roads with heights and 3D scenery, P2), `corridor` (flat road loop, P1), `physics` (flat arena, P0) | any other URL parameter; an unknown name shows "Unknown scene" |
| `?fps=` (URL) | `30` (default), `60`, `0` = uncapped | any; physics always runs at 60 Hz |
| `?tiles=off` (URL) | no Google 3D Tiles | tests always pass it; the Google mode is not built |
| `?menu=1` (URL) | opens the car and start menu (`C`) at load | any; without it the menu starts closed |
| `?detail=` (URL) | `fine` (default in `city`, z17 in fine zones), `medium`, `coarse` (halves tile/building distances) | `?scene=city` |
| `?time=` (URL) | not given = the real time in Seattle (dark in the evening); `HH:MM` = that Seattle clock time today, standing still; `game` = a day in 24 minutes, from noon; `noon` = the fixed light of before P10 | any; an unknown value = not given. Screenshots and pixel checks: use `time=noon` |
| `?weather=` (URL) | `clear` (default), `rain`, `fog`; looks only, the car drives the same | any, also with `?time=`; an unknown value = `clear` |
| `?light=` (URL) | not given = full S1 lighting (shadows, GTAO, 4× MSAA, `NeutralToneMapping`) on hardware GPU, and direct `NeutralToneMapping` without shadows/GTAO/MSAA on software WebGL (SwiftShader/llvmpipe); `full` = force S1 lighting on software WebGL too (used by `light.spec.ts` under `RD_SWIFTSHADER=1`) | any |
| `VITE_RD_TIME` (env of the dev server) | any `?time=` value; used when the URL has no `?time=` | Playwright sets `noon` on the server it starts; with `RD_TEST_PORT=5173` (your own server) start that server with it too, or pixel tests fail after dark |
| `?start=` (URL) | not given = on foot at the Space Needle, the car a few steps away; `car` = in the car, as before P11 | `?scene=city`; the other scenes always start in the car. Scripts and tests that drive: use `start=car` |
| `VITE_RD_START` (env of the dev server) | any `?start=` value; used when the URL has no `?start=` | Playwright sets `car` on the server it starts; with `RD_TEST_PORT=5173` (your own server) start that server with it too, or every test that drives fails |
| On foot (keys, no parameter) | `E` gets out of the car (below 2 m/s) and in again (within 3 m); on foot `W A S D` walk to where the camera looks and `Shift` runs (the 4x time of `Shift` works only in the car) | `?scene=city` only; scripts: `__rd.input({ throttle, steer, brake, run, look })`, `look` in radians clockwise from north |
| Flying (keys, no parameter) | `T`, then a "Fly: …" entry; `E` takes off, `A` `D` turn, `W` `S` faster and slower, `Shift` = 4x time, `R` = back to the launch place; after a landing the player is in the car on the nearest road | `?scene=city` only; scripts: `__rd.launch('campMuir' / 'mountSi' / 'tigerMountain')`, `__rd.flight()`, `__rd.input({ steer, throttle, brake })`. Without the scenery cache (or with `?tiles=off`) one flies over plain ground at the height of the nearest road |
| Sound (key, no parameter) | starts at low volume on the first key press; `N` = off / on; state in `__rd.audio()` | every scene; needs no setup in tests (silent until a key is pressed) |
| `RD_HEALTH_SAMPLES` (env) | whole number from 1 up; default `200`; more than the road segments means all of them | `npm run health-check` only; any other value stops the check with an error |
| `RD_TEST_PORT` (env) | port Playwright uses; default `5183` (it starts its own server) | set `RD_TEST_PORT=5173` to reuse a dev server that is already running; never stop that server |
| `RD_SWIFTSHADER` (env) | `1` forces SwiftShader in Playwright on Windows | Playwright on Windows otherwise uses hardware WebGL (`--use-angle=d3d11`, same as `playtest:browser`); Linux keeps SwiftShader |

- **Not valid**: `npm run verify:phase` in the middle of a phase (the current phase's acceptance tests are red by design); two servers on one port.
- In Git Bash, `cd /D/1X/g-rainierdrive` with an uppercase drive letter, or vitest fails with "reading 'config'".
- Browser checks are headless only; never open a visible window.
- These commands are the contract in `docs/Design Doc.md` section 10 (命令契约).

## 5. Housekeeping

- Stay inside this project folder unless asked.
- Scripts and paths work on Windows (Git Bash) and Linux: `sh` scripts, forward slashes, no drive letters or PowerShell-only steps in shared scripts.
- Never commit secrets: `.env`, keys, tokens. Keep a `.env.example` instead.
- Changing the stack, commands or layout updates `docs/Developer Guide.md` and this file in the same change. `README.md` is the plain-language intro for players: keep technical detail out of it.
- Adding or removing a file in `.agents/rules/` updates the `CLAUDE.md` imports in the same change.
- Explicit task instructions beat this file; this file beats user-level rules.

## 6. Memory, History, Context

- **Memory** (`.agents/rules/memory.md`): one line per durable fact about this project.
  - Examples: a decision and why, a gotcha, a command that works.
  - Keep it under about 50 lines; prune lines that went stale.
  - Facts about the user belong at user level, not here.
- **Progress** (`.agents/state/PROGRESS.md`): where things stand now. Newest entry on top; agents read only the top entry.
  - Add a new entry with every task commit, in the same commit. Never edit an older entry.
  - The top entry must stand alone: every field filled, no "same as above". Format: the file's header.
- **History** (`.agents/history.md`): what happened. One entry per session, on top: done, decisions, next.
- **Decisions** (`docs/decisions.md`): one row per decision an agent or the user made, newest on top, with the reason.
- **Chat log** (`.chat-log/`): what the user asked and what the agent did, per request. Committed. Skill `project-chat-log`.
- **Task detail** (numbers, measurements, what was tried) goes in the task's notes in `tasks.json`, not in Progress or History.
- **Context** (`docs/`): specs, designs, API notes, decisions.
  - Add every new doc to `docs/index.md` with a "read when" line.
- All of these are committed: no secrets, no keys, no tokens.

## 7. Skills

- Project skills live in `.agents/skills/<name>/SKILL.md`, shared by every tool.
- User-level skills (for example `coding-workflow`) still apply when installed.
- Never give a project skill the same name as a user-level skill; tools resolve duplicates differently.
  - Exception: skills that ship with the base template (`update-base-project`, `project-chat-log`); the template copy is the source of truth.

## 8. Autonomous Mode

Applies when working from `.agents/state/tasks.json` (interactive or `scripts/autorun.ps1`). It replaces "plan first and wait for OK" for tasks the user already approved.

- Trigger: when the user says `开工 P<n>` or `run phase P<n>`, execute `docs/Dev Loop.md` from step 0 as the orchestrator. That file is the single definition of the loop.
- Read the top entry of `.agents/state/PROGRESS.md` first; add a new top entry with every task commit. One task, one commit: `<task id>: <what>`.
- Inside an approved task: decide small things yourself and add a row to `docs/decisions.md`. Do not stop to ask.
- The user's call (new dependency outside the pre-approved list in design doc section 10, a changed locked test, cost, deleting data, security): write a decision card, mark the task `blocked`, continue with another task. Every other card, module contracts included: section 2, the recommended option.
- "Done" is `npm run verify` exiting 0, never your own claim. Never edit `tests/acceptance/**`, never add `.skip` / `.only`.
- Generated output goes to `reports/` or `debug/`, never to `docs/`. `docs/` holds design and planning only.
- Tests and play-tests run with `?tiles=off` unless a task says otherwise (flat ground, no downloads). Only the optional Google mode bills per page load; no API key is needed otherwise.
- `git push` only your session branch (`git push origin claude/<name>`); never `main`, never forced (section 9). Never read or write `.env*`.
- Roles: `implementer` (tier normal), `implementer-hard` (tier hard), `playtester`, `evaluator` in `.claude/agents/` (source of truth: `setup/claude/`; reinstall after changing it).
- Routing (2026-12-11): only the first pass of a cross-module `tier: hard` task goes to `implementer-hard` (Opus). Rework rounds and single-module follow-ups go to `implementer` (Sonnet); escalate to `implementer-hard` after two failed Sonnet rounds.

## 9. Branches and Sessions

Plain idea: trunk-based. `main` plus short branches; every change reaches `main` through a pull request. Applies once the project has a git remote.

- **Two levels**: `main` (integration) and lane branches. No phase, device or develop branches.
  - Phases are tags, not branches: `p<n>-done` when the phase review passes; `played-p<n>` after the user plays or checks it.
- **Planning levels** (`docs/Tasks.md`): Phase `P<n>` is a milestone (weeks; ends with a demo, a review and a tag). Feature `F<m>` is an epic (days; one lane, one pull request). Task `T<k>` is a ticket (one session; one check, one commit). IDs: `P3-F2-T4`; a small project may skip features (`P3-4`).
  - The user approves each phase plan and, in business projects, each feature's spec (stories, acceptance, data model and API changes). Tasks belong to the agents.
- **Branch name**: `<agent>/p<phase>-<topic>-<x.y>`, where `<x.y>` is the lane's first task; with features: `<agent>/p<n>-f<m>-<topic>`. Examples: `claude/p2-heights-2.5`, `codex/p3-gateway-3.1`.
  - The device and the model are not in the name; they go in the Progress entry. Cloud sessions whose branch name the harness picks keep that name.
- **Lanes**: a lane is one branch, its draft pull request and its own folder; usually one feature. Default: one lane, in the main checkout.
  - The draft pull request's body claims the work: `Tasks: 3.1, 3.2` and `Touches: <folders or files>`.
  - A lane keeps its branch across sessions, tools, devices and model switches until the pull request merges. A new phase inside the same lane does not start a new branch.
- **Parallel lanes** (several agents or sessions at once): `sh scripts/lane.sh new <branch> "<tasks>" "<touches>"` makes a worktree folder next to the repo (`../<repo>.lanes/<branch>`), the branch, the claim and the draft pull request.
  - One session per lane folder at a time. A lane takes only tasks no other open pull request claims, and avoids files another lane touches; shared files (config, types, docs index) change in one lane only.
  - At most 3 lanes. Each lane installs its own dependencies and uses its own dev-server port.
  - Merge order: whichever lane is green first; the next one merges `main` in and reruns its check. `.gitattributes` keeps both sides of Progress, history, decisions and chat log on merge.
  - After the merge: `sh scripts/lane.sh done <branch>` removes the folder.
- **Start of a session** (every tool, every device, every model): run `sh scripts/session-start.sh` first; Claude Code runs it for you from a hook. It reports interrupted work, lists the open lanes, picks this folder's lane and prints that lane's top Progress entry.
  - Lane labelled `needs-review`: on the PC, review it (skill `review-code`), fix, merge.
  - This folder is on an open lane: continue there.
  - Several lanes and this folder is on none: ask the user which lane.
  - No lane: branch from the latest `origin/main` with a new name.
- **During the session**: a start mark before each task, a WIP checkpoint about every 20 minutes, a commit after every task whose check passes (`.agents/rules/session-start.md`). One task id per finished-task commit. The first push opens the draft pull request; later pushes add to it.
- **Interruptions** (usage limit, model switched in the UI, crash): the next "continue", in the same chat or a new one, reruns the script and finishes the interrupted task from git, not from the chat. Never discard uncommitted changes you did not make in this session.
- **Git hooks** (`.githooks/`, installed by `scripts/session-start.sh`, active in every tool): `pre-commit` refuses a commit that changes code without a new Progress entry; `post-commit` pushes the lane's branch. Never bypass them with `--no-verify`.
- **No `gh` (some cloud tools)**: push anyway; write `PR: none (no gh)` in the Progress entry and "open a pull request for <branch>" in its "For the user" line. Never stack a new branch on an unmerged one.
- **Phase gate** (`.githooks/commit-msg`): a commit whose task id would put a third unmerged phase on the branch is refused. Stop, label `needs-review`, hand off.
- **Before merging**: `git fetch`; if `origin/main` moved, merge it into your branch (never rebase) and run the check again. Merge only when it is green: never with a red check, an open P1, or a locked test edited without the user's approval.
  - PC only (user, 2026-12-15; `light.spec.ts` 2027-01-01): `tests/e2e/fps.spec.ts`, the shadow test of `tests/e2e/light.spec.ts` and the P2 browser acceptance tests "shows terrain" and "Downtown has its buildings" may be red for a merge from the cloud; the PC runs them with the review.
- **Review, then merge** (user, 2026-12-15): the pull request label is the state, and it hands the lane over between cloud and PC.
  1. Lane done (its tasks done, full check green): open the pull request if missing, label it `needs-review`, write the time in its body. Go on with tasks that do not depend on the merge, or hand off.
  2. The PC review job (hourly, Codex, skill `review-code`) reviews every open pull request labelled `needs-review`: report in `reports/review/` on the lane, an open inbox entry, label `needs-fixes`, or `reviewed` when there is no P1 or P2.
  3. `needs-fixes`: the next session fixes, reruns the check and labels it `needs-review` again. `reviewed`: any session, cloud too, merges it (`gh api -X PUT repos/<owner>/<repo>/pulls/<n>/merge -f merge_method=merge`), tags `p<n>-done` when a phase finished and starts the next lane from `main`.
  4. PC off (a done lane waits on `needs-review` for more than 60 minutes with no review): the cloud session merges it on green, labels it `review-pending`, and makes "review pending for PR #<n>" the first task of the next lane. The PC job reviews `review-pending` pull requests later and puts its findings in the current lane's inbox.
  - A phase evaluation done by the same agent, or the same vendor, is a self-check: write `READY (self-check)`. Only a review by another vendor on the PC counts as `reviewed`.
- **Review findings**: reports go in `reports/review/` (committed).
  - The fixer verifies each finding first (reproduce it or confirm it in the code), fixes the confirmed ones and marks every finding in the report: fixed, rejected with the reason, or needs the user.
  - Fix commits are `Fix #<pr>: <finding>`; they pass the phase gate.
  - GitHub Codex review (if installed) reads the Code Review Rules section below; ask for a re-review after fixes with a `@codex review` comment.
- **Approved tasks run out**: write a proposal for every remaining phase of `docs/Roadmap.md` (`docs/proposals/P<n> Plan.md`, with decision cards and recommendations), so the user approves them in one batch; then stop.
- **Run limits**: an unattended run stops at the end of a phase or after 2 hours, whichever comes first, and also when every remaining task is blocked. On stopping: a new top Progress entry, everything pushed, and the stop reason plus what the user must do in its "For the user" line and in the run's last message.
- **End of a session**: clean working tree, everything pushed, a new top entry in `.agents/state/PROGRESS.md`, a new top entry in `.agents/history.md`.
- **Push rules**: push only your lane's branch; never `main`, never forced, never rebase a branch that was pushed.
- **GitHub (optional, public repos only)**: a ruleset on `main` (pull request required, no force push, no deletion) enforces this for every tool. Skill `project-init-update` adds it when it creates a public repo.

## 10. Code Review Rules

Read by GitHub Codex review and skill `review-code`. Each rule: the risk, then the safe path.

### Correctness

- Behavior that misses the task's acceptance check in `docs/Tasks.md` or the phase exit list is a bug, even when the tests pass.
- A changed existing interface, coordinate system or data format needs a row in `docs/decisions.md`; interfaces are add-only.

### Tests

- A test that passes without exercising what it names (stubbed subject, checks only existence or distance) is a finding.

### Runtime

- Work at startup or in a hot loop whose cost grows with data size is a finding; say the size it breaks at.
- Anything that works only on Windows or only on Linux (paths, shell) is a finding.

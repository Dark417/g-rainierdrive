# Setup

> Source copy of the Claude Code configuration. It is installed in `.claude/`; change it here, then install again. A remote session may not write into `.claude/`, so you install it yourself.

## Install

1. Read `setup/claude/settings.json` and the three scripts in `setup/claude/hooks/`. They run on your machine.
2. Double-click `setup/install-claude-config.cmd`. It copies `setup/claude/*` into `.claude/`.
3. Open Claude Code in this folder and run `/status`: "Project settings" should be listed.

## What gets installed

| File | What it does |
|---|---|
| `settings.json` | Allow list (tests, tools, local git), deny list (hard reset, clean, `.env*`), hook wiring |
| `hooks/guard-shell.mjs` | Blocks `git push` except a named `phase/*` or `claude/*` branch; blocks `reset --hard`, `clean`, recursive force delete and `.env` access in any shell command |
| `hooks/verify-on-stop.mjs` | Claude may not stop while `npm run verify:logic` fails, tests gained `.skip` / `.only`, or `tests/acceptance` changed |
| `hooks/log-request.mjs` | Appends each prompt and each stop to `.chat-log/requests.jsonl` (git-ignored) |
| `agents/implementer.md` | One task at a time; done is decided by `npm run verify` |
| `agents/implementer-hard.md` | Same rules on Opus, for `tier: hard` tasks |
| `agents/playtester.md` | Plays the game, writes `reports/playtest/<run>/Report.md`; never edits source |
| `agents/evaluator.md` | Read-only phase review |

- After installing, `setup/claude/` stays as the reviewed source. Change it there, then install again.
- Tested: the three hook scripts, with simulated hook input. P0 ran end to end through the settings file and the agents. Not tested: `scripts/autorun.ps1`.

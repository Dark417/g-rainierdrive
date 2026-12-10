// PreToolUse hook for Bash and PowerShell.
// Deny rules in settings.json match on the start of a command, so `git -C . push` or
// `cd x && git push` would slip past them. This hook checks the whole command text.
import { readFileSync } from 'node:fs';

let input = {};
try { input = JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { process.exit(0); }
const cmd = String(input.tool_input?.command ?? '');

const BLOCKED = [
  [/\bgit\b[^|;&\n]*\breset\b[^|;&\n]*--hard\b/i, 'git reset --hard is not allowed; use git restore or git revert'],
  [/\bgit\b[^|;&\n]*\bclean\b/i, 'git clean is not allowed'],
  [/\brm\s+(-[a-z]*r[a-z]*f|-[a-z]*f[a-z]*r)\b/i, 'recursive force delete is not allowed; delete named files only'],
  [/\bRemove-Item\b[^|;\n]*-Recurse\b[^|;\n]*-Force\b|\bRemove-Item\b[^|;\n]*-Force\b[^|;\n]*-Recurse\b/i,
    'recursive force delete is not allowed; delete named files only'],
  [/(^|[\s"'\/\\=])\.env(?!\.example)(\.[\w-]+)?\b/i, 'commands must not touch .env files (they may hold secrets)'],
];

// git push: only work branches (phase/* or claude/*), never main, never forced, never deleting.
const PUSH = /\bgit\b[^|;&\n]*\bpush\b[^|;&\n]*/gi;
for (const push of cmd.match(PUSH) ?? []) {
  const args = push.replace(/^.*?\bpush\b/i, '').trim().split(/\s+/).filter(Boolean);
  const refs = args.filter((a) => !a.startsWith('-')).slice(1);          // drop the remote name
  const okRef = (r) => /^(HEAD:)?(refs\/heads\/)?(phase|claude)\/[\w.\/-]+$/.test(r);
  const forced = args.some((a) => /^(-f|--force.*|--delete|-d|--all|--mirror|--tags)$/.test(a) || a.startsWith('+') || a.startsWith(':'));
  if (forced || refs.length === 0 || !refs.every(okRef)) {
    BLOCKED.unshift([PUSH, 'git push is allowed only as: git push <remote> phase/<name> or claude/<name> (named branch, no force, no main)']);
    break;
  }
}

for (const [re, reason] of BLOCKED) {
  if (re.test(cmd)) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    }));
    process.exit(0);
  }
}
process.exit(0);

// The rules Flagship keeps in .claude/settings.json in step with
// specs/project.md: pushes to each protected branch, and each owner-only
// command. They are "ask" rules: Claude Code stops and asks the person,
// who can approve. Flagship never locks a person out; GitHub's branch
// protection does the hard locking. The guard reads specs/project.md live;
// these rules are Claude Code's own early stop, written once by init, so
// they drift when the project changes. .flagship/claude-ask.json lists the
// entries Flagship wrote, so a sync changes only those and never yours.
// Flagship 0.1.0 wrote them as "deny" rules (listed in claude-deny.json);
// a sync moves those to "ask".

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

export const SETTINGS = ".claude/settings.json";
export const LEDGER = ".flagship/claude-ask.json";
const OLD_LEDGER = ".flagship/claude-deny.json";

/** The ask entries specs/project.md calls for. */
export function askEntries({ protectedBranches = [], ownerOnly = [] }) {
  return [
    // Not "main:*": Claude Code reads a trailing ":*" as prefix syntax and
    // then doesn't expand the other "*", so that rule would never match.
    ...protectedBranches.flatMap((name) => [`Bash(git push * ${name})`, `Bash(git push * *:${name})`, `Bash(git push * *:refs/heads/${name})`]),
    ...ownerOnly.map((command) => `Bash(${command}*)`),
  ];
}

const PUSH_RULE = /^Bash\(git push \* (?:\*:(?:refs\/heads\/)?)?[^\s*]+\)$/;
/** Init 0.1.0's fixed deny rules: secret files, cat .env*, force pushes. */
const OLD_STATIC = /^(Read\((\.\/|\*\*\/)\.env[^)]*\)|Bash\(cat \.env\*\)|Bash\(git push --force \*\)|Bash\(git push -f \*\))$/;

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * How .claude/settings.json differs from what specs/project.md calls for.
 * Returns null when there is no settings file, else { missing, stale,
 * locked, invalid }. Stale: ask entries Flagship wrote that the project no
 * longer calls for. Locked: deny entries Flagship 0.1.0 wrote, which lock
 * the person out; they move to ask.
 */
export function settingsDrift(root, project) {
  const file = path.join(root, SETTINGS);
  if (!existsSync(file)) return null;
  const settings = readJson(file);
  if (settings === null) return { missing: [], stale: [], locked: [], invalid: true };
  const ask = settings.permissions?.ask ?? [];
  const deny = settings.permissions?.deny ?? [];
  const expected = askEntries({ protectedBranches: project.branches.protected, ownerOnly: project.ownerOnly });
  const ledger = readJson(path.join(root, LEDGER))?.ask ?? [];
  const old = readJson(path.join(root, OLD_LEDGER))?.deny;
  // Without the old ledger, only the push rules are surely Flagship's.
  const locked = deny.filter((entry) => (old ? old.includes(entry) || OLD_STATIC.test(entry) : PUSH_RULE.test(entry)));
  return {
    missing: expected.filter((entry) => !ask.includes(entry)),
    stale: ledger.filter((entry) => !expected.includes(entry) && ask.includes(entry)),
    locked,
    invalid: false,
  };
}

/** Brings the ask list in step, moves Flagship's old deny rules, and rewrites the ledger. */
export function syncSettings(root, project) {
  const drift = settingsDrift(root, project);
  if (drift === null || drift.invalid) return drift;
  const file = path.join(root, SETTINGS);
  const settings = readJson(file);
  settings.permissions ??= {};
  const moved = drift.locked.filter((entry) => !drift.stale.includes(entry));
  const expected = askEntries({ protectedBranches: project.branches.protected, ownerOnly: project.ownerOnly });
  const keepMoved = moved.filter((entry) => expected.includes(entry) || OLD_STATIC.test(entry));
  settings.permissions.deny = (settings.permissions.deny ?? []).filter((entry) => !drift.locked.includes(entry));
  if (settings.permissions.deny.length === 0) delete settings.permissions.deny;
  const ask = (settings.permissions.ask ?? []).filter((entry) => !drift.stale.includes(entry));
  settings.permissions.ask = [...new Set([...ask, ...drift.missing, ...keepMoved])];
  if (drift.missing.length > 0 || drift.stale.length > 0 || drift.locked.length > 0) writeFileSync(file, JSON.stringify(settings, null, 2) + "\n");
  writeLedger(root, expected);
  return drift;
}

export function writeLedger(root, entries) {
  mkdirSync(path.join(root, ".flagship"), { recursive: true });
  const ledger = {
    note: "Written by Flagship: the ask entries it manages in .claude/settings.json, from specs/project.md. Sync them with: node .flagship/scripts/settings.mjs --write",
    ask: entries,
  };
  writeFileSync(path.join(root, LEDGER), JSON.stringify(ledger, null, 2) + "\n");
  rmSync(path.join(root, OLD_LEDGER), { force: true });
}

#!/usr/bin/env node
// Where each slice of a change stands, worked out from git: nobody edits a
// status table, so two engineers never conflict over one.
//
//   node slices.mjs <change-folder> [--assignee @name] [--json] [--root <dir>]
//
// Per slice: owner, assignee, what it waits for, its branch, the branch its
// pull request goes into, its tasks done, and its state:
//   merged    its tasks are ticked in tasks.md on the branch it merges
//             into (each slice's pull request ticks its own tasks)
//   pushed    its branch is on origin: building or in review
//   ready     everything it depends on is merged; nobody has started it
//   waiting   something it depends on isn't merged yet (listed)
// Run `git fetch origin` first; this reads origin's branches.
// Exit 0. 1: not a sliced change. 2: usage error.

import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { projectRoot, loadProject, rel } from "./lib/project.mjs";
import { loadChange, parseTasks, sliceBranch, changeIdOf } from "./lib/change.mjs";
import { git, refExists } from "./lib/git.mjs";

const USAGE = "usage: slices.mjs <change-folder> [--assignee @name] [--json] [--root <dir>]";

function main(argv) {
  const args = [...argv];
  const rootFlag = takeOption(args, "--root");
  const assignee = takeOption(args, "--assignee");
  const json = takeFlag(args, "--json");
  if (args.length !== 1) return usage();
  const folder = path.resolve(args[0]);
  if (!existsSync(path.join(folder, "tasks.md"))) return fail(`${args[0]}: no tasks.md`);
  const root = projectRoot(rootFlag, folder);
  if (!root) return fail("no specs/project.md at --root or above the change folder");
  const change = loadChange(folder);
  if (change.tasks.slices.length === 0) {
    console.log(`${change.id} isn't split into slices: one pull request builds it.`);
    return 1;
  }
  const result = status(root, loadProject(root), change);
  const shown = assignee ? { ...result, slices: result.slices.filter((slice) => slice.assignee === assignee) } : result;
  console.log(json ? JSON.stringify(shown, null, 2) : table(shown));
  return 0;
}

export function status(root, project, change) {
  const { slices, tasks, merge } = change.tasks;
  const integration = merge?.mode !== "flag";
  const target = change.proposal?.target ?? project.branches.base;
  const into = integration ? `flagship/${change.id}` : target;
  const remote = (branch) => (refExists(root, `origin/${branch}`) ? `origin/${branch}` : refExists(root, branch) ? branch : null);
  const intoRef = remote(into);
  const doneOn = intoRef ? doneTasks(root, intoRef, rel(root, change.folder), change.id) : new Set();

  const merged = new Map();
  const rows = slices.map((slice) => {
    const own = tasks.filter((task) => task.slice === slice.name);
    const branch = sliceBranch(change.id, slice.name);
    const branchRef = remote(branch);
    const ticked = own.length > 0 && own.every((task) => doneOn.has(task.id));
    // A slice's pull request ticks its tasks, so they are ticked on the
    // branch it merges into once it merges (squash merges included).
    const isMerged = ticked;
    merged.set(slice.name, isMerged);
    return { slice, own, branch, branchRef, isMerged };
  });
  return {
    change: change.id,
    merge: integration ? "integration" : "flag",
    flag: merge?.flag ?? null,
    into,
    final: integration ? { from: into, to: target, ready: rows.every((row) => row.isMerged) } : null,
    slices: rows.map(({ slice, own, branch, branchRef, isMerged }) => {
      const waitingOn = slice.dependsOn.filter((name) => !merged.get(name));
      const state = isMerged ? "merged" : branchRef ? "pushed" : waitingOn.length > 0 ? "waiting" : "ready";
      return {
        name: slice.name,
        owner: slice.owner,
        assignee: slice.assignee,
        dependsOn: slice.dependsOn,
        waitingOn,
        branch,
        into,
        tasks: { done: own.filter((task) => task.done || doneOn.has(task.id)).length, total: own.length },
        state,
      };
    }),
  };
}

/**
 * Task ids ticked in tasks.md on another branch: at the open folder, or in
 * the archive once the closing slice has moved it there.
 */
function doneTasks(root, ref, folder, id) {
  const ticked = (file) => new Set(parseTasks(git(root, ["show", `${ref}:${file}`])).tasks.filter((task) => task.done).map((task) => task.id));
  try {
    return ticked(`${folder}/tasks.md`);
  } catch {
    try {
      const archived = git(root, ["ls-tree", "-r", "--name-only", ref, "specs/changes/archive"])
        .split("\n")
        .find((file) => file.endsWith("/tasks.md") && changeIdOf(file) === id);
      return archived ? ticked(archived) : new Set();
    } catch {
      return new Set();
    }
  }
}

function table(result) {
  const lines = [
    `${result.change}: ${result.merge === "flag" ? `slices merge into ${result.into} behind the flag \`${result.flag}\`` : `slices merge into ${result.into}`}`,
    "",
    "| Slice | Owner | Assignee | Waits for | Tasks | State |",
    "|---|---|---|---|---|---|",
    ...result.slices.map(
      (slice) =>
        `| ${slice.name} | ${slice.owner} | ${slice.assignee ?? ""} | ${slice.waitingOn.join(", ") || (slice.dependsOn.length > 0 ? "(merged)" : "")} | ${slice.tasks.done}/${slice.tasks.total} | ${slice.state} |`,
    ),
  ];
  if (result.final) {
    lines.push("", result.final.ready ? `Every slice is merged: open the final pull request from ${result.final.from} into ${result.final.to}.` : `When every slice is merged, one pull request takes ${result.final.from} into ${result.final.to}.`);
  }
  return lines.join("\n");
}

function takeOption(args, name) {
  const i = args.indexOf(name);
  if (i === -1) return null;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
}

function takeFlag(args, name) {
  const i = args.indexOf(name);
  if (i === -1) return false;
  args.splice(i, 1);
  return true;
}

function usage() {
  console.error(USAGE);
  return 2;
}

function fail(message) {
  console.error(message);
  return 2;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

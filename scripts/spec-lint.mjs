#!/usr/bin/env node
// The mechanical half of the analyze checklist (specs/README.md).
//
//   node spec-lint.mjs <change-folder> [--draft] [--root <dir>]
//   node spec-lint.mjs --self-check [--root <dir>]
//
// --draft allows up to three [NEEDS CLARIFICATION] markers (before the
// owner answers them). Exit 0: no findings. 1: findings. 2: usage error.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { projectRoot, loadProject, loadConstitution, loadState, resolveOwner, impactAreas, listFiles, rel, ROLES, regulatedProblems } from "./lib/project.mjs";
import { loadChange } from "./lib/change.mjs";
import { modelTableProblems } from "./lib/models.mjs";

const USAGE = "usage: spec-lint.mjs <change-folder> [--draft] [--root <dir>] | --self-check [--root <dir>]";

function main(argv) {
  const args = [...argv];
  const rootFlag = takeOption(args, "--root");
  const draft = takeFlag(args, "--draft");
  const selfCheck = takeFlag(args, "--self-check");
  if (selfCheck) {
    if (args.length > 0) return usage();
    const root = projectRoot(rootFlag);
    if (!root) return fail("no specs/project.md at --root, or here or above; run /flagship:init first, or pass --root");
    return report(checkRepo(root), "Self-check passed: project.md, constitution.md and state.md parse, and every file has one owner.");
  }
  if (args.length !== 1) return usage();
  const folder = path.resolve(args[0]);
  if (!existsSync(path.join(folder, "proposal.md"))) return fail(`${args[0]}: no proposal.md; is this a change folder?`);
  const root = projectRoot(rootFlag, folder);
  if (!root) return fail("no specs/project.md at --root or above the change folder");
  return report(checkChange(root, folder, { draft }), `${rel(root, folder)}: passes the mechanical analyze checks.`);
}

function checkChange(root, folder, { draft = false } = {}) {
  const findings = [];
  const at = (file, line, message) => findings.push(`${rel(root, file)}${line ? `:${line}` : ""}: ${message}`);
  const project = loadProject(root);
  const constitution = loadConstitution(root);
  findings.push(...project.problems);
  const change = loadChange(folder);
  const proposalFile = path.join(folder, "proposal.md");
  const { proposal } = change;

  // Tier
  if (proposal.tier === null || Number.isNaN(proposal.tier)) {
    at(proposalFile, null, 'no "**Tier:**" line in Impact (tier 1, 2 or 3, with the reason)');
  } else if (proposal.tier === 0) {
    at(proposalFile, proposal.tierLine, "tier 0 changes have no change folder; open a pull request instead");
  }

  // Clarifications
  const markers = [];
  for (const file of change.markdownFiles) {
    readFileSync(file, "utf8")
      .split("\n")
      .forEach((line, i) => {
        if (line.includes("[NEEDS CLARIFICATION")) markers.push({ file, line: i + 1 });
      });
  }
  const allowed = draft ? 3 : 0;
  if (markers.length > allowed) {
    for (const marker of markers) at(marker.file, marker.line, "[NEEDS CLARIFICATION] left");
    at(folder, null, `${markers.length} [NEEDS CLARIFICATION] markers; at most ${allowed} ${draft ? "in a draft" : "before approval"}`);
  }

  // Requirements and scenarios
  const requirements = new Map();
  if (change.specs.length === 0 && proposal.tier !== 0) at(folder, null, "no spec delta (specs/<capability>/spec.md)");
  for (const spec of change.specs) {
    const names = new Set();
    for (const req of spec.requirements) {
      if (requirements.has(req.number)) at(spec.file, req.line, `R${req.number} is used twice`);
      requirements.set(req.number, req);
      if (names.has(req.name)) at(spec.file, req.line, `requirement name "${req.name}" is used twice in this capability`);
      names.add(req.name);
      if (req.scenarios.length === 0) at(spec.file, req.line, `R${req.number} has no "#### Scenario:"`);
      for (const scenario of req.scenarios) {
        const missing = ["given", "when", "then"].filter((part) => !scenario[part]).map((part) => part.toUpperCase());
        if (missing.length > 0) at(spec.file, scenario.line, `scenario "${scenario.name}" has no ${missing.join(", ")}`);
      }
    }
  }

  // Tasks
  const tasksFile = path.join(folder, "tasks.md");
  if (!change.tasks) {
    at(folder, null, "no tasks.md");
  } else {
    checkTasks(change, requirements, project, proposal, tasksFile, at);
  }

  // Design
  const designFile = path.join(folder, "design.md");
  if (!change.design) {
    if (proposal.tier >= 2) at(folder, null, `no design.md (required for tier ${proposal.tier})`);
  } else {
    checkDesign(change, constitution, root, designFile, at, findings);
  }

  // Copy
  if (proposal.copy) {
    const copyFile = path.join(folder, "copy.md");
    if (!change.copy) {
      at(proposalFile, proposal.copyLine, "Copy: yes, but there is no copy.md");
    } else {
      for (const row of change.copy.sources) {
        if (row.claim && !row.source) at(copyFile, row.line, `claim "${row.claim}" has no source`);
      }
    }
  }
  return findings;
}

function checkTasks(change, requirements, project, proposal, tasksFile, at) {
  const { tasks } = change.tasks;
  const exceptions = change.design?.exceptions ?? [];
  const cited = new Set();
  const areasHit = new Map();
  let previous = 0;
  for (const task of tasks) {
    if (task.number <= previous) at(tasksFile, task.line, `${task.id} is out of order (after T${String(previous).padStart(3, "0")})`);
    previous = Math.max(previous, task.number);
    if (!task.role) at(tasksFile, task.line, `${task.id} names no owner role ("[frontend-engineer]")`);
    else if (!ROLES.includes(task.role)) at(tasksFile, task.line, `${task.id}: unknown role "${task.role}"`);
    task.refs.forEach((ref) => cited.add(ref));
    for (const ref of task.refs) {
      if (!requirements.has(ref)) at(tasksFile, task.line, `${task.id} cites R${ref}, which no spec defines`);
    }

    for (const file of task.files) {
      for (const area of impactAreas(file, project.highImpact)) {
        if (!areasHit.has(area)) areasHit.set(area, { task, file });
      }
    }
    if (task.closing) continue;

    if (task.refs.length === 0) at(tasksFile, task.line, `${task.id} cites no requirement (R1, ...) and is not a closing task`);
    if (task.files.length === 0) at(tasksFile, task.line, `${task.id} has no "Files:" line`);
    const owners = new Map();
    for (const file of task.files) {
      const result = resolveOwner(file, project.owners);
      const line = task.filesLine ?? task.line;
      if (!result) {
        at(tasksFile, line, `${task.id}: ${file} has no owner in specs/project.md`);
        continue;
      }
      if (result.collision) {
        at(tasksFile, line, `${task.id}: ${file} matches equally specific Owners rows (${result.collision.map((row) => row.pattern).join(", ")})`);
        continue;
      }
      const excepted = exceptions.some((exception) => exception.file === file && exception.role === task.role);
      const owner = excepted ? task.role : result.owner;
      if (!owners.has(owner)) owners.set(owner, []);
      owners.get(owner).push(file);
    }
    if (owners.size > 1) {
      const list = [...owners].map(([owner, files]) => `${owner}: ${files.join(", ")}`).join("; ");
      at(tasksFile, task.line, `${task.id} spans more than one owner (${list}); split it`);
    } else if (owners.size === 1 && task.role) {
      const [owner, files] = [...owners][0];
      if (owner !== task.role) {
        at(tasksFile, task.line, `${task.id} is for ${task.role}, but ${files.join(", ")} belongs to ${owner}`);
      }
    }
  }
  for (const number of requirements.keys()) {
    if (!cited.has(number)) at(tasksFile, null, `R${number} has no task`);
  }
  if (proposal.tier !== 3) {
    for (const [area, { task, file }] of areasHit) {
      at(tasksFile, task.line, `${task.id} touches ${file}, in the high-impact area "${area}", but the proposal is tier ${proposal.tier}; make it tier 3`);
    }
  }
}

function checkDesign(change, constitution, root, designFile, at, findings) {
  const { design } = change;
  if (!design.constitution) {
    at(designFile, null, 'no "## Constitution check" section');
  } else {
    if (constitution.problems.some((problem) => problem.endsWith("missing"))) findings.push(...constitution.problems);
    const known = new Set(constitution.articles.map((article) => article.roman));
    for (const row of design.constitution.rows) {
      if (/^none\b/i.test(row.cell)) continue;
      if (!row.article) at(designFile, row.line, `"${row.cell}" is not an article number (I, II, ...)`);
      else if (!known.has(row.article)) at(designFile, row.line, `article ${row.article} is not in specs/constitution.md`);
    }
  }
  const scenarios = change.specs.flatMap((spec) => spec.requirements.flatMap((req) => req.scenarios.map((scenario) => ({ req, scenario }))));
  if (design.testPlanText === null) {
    if (scenarios.length > 0) at(designFile, null, 'no "## Test plan" section');
    return;
  }
  const plan = design.testPlanText.toLowerCase();
  for (const { req, scenario } of scenarios) {
    if (!plan.includes(scenario.name.toLowerCase())) {
      at(designFile, design.testPlanLine, `test plan does not name R${req.number} scenario "${scenario.name}"`);
    }
  }
}

function checkRepo(root) {
  const findings = [];
  const project = loadProject(root);
  findings.push(...project.problems);
  findings.push(...modelTableProblems(project));
  findings.push(...regulatedProblems(project));
  findings.push(...loadConstitution(root).problems);
  findings.push(...loadState(root).problems);
  if (project.owners.length > 0) {
    for (const file of listFiles(root)) {
      const result = resolveOwner(file, project.owners);
      if (!result) findings.push(`unowned: ${file}`);
      else if (result.collision) findings.push(`collision: ${file} (${result.collision.map((row) => `\`${row.pattern}\` line ${row.line}`).join(", ")})`);
    }
  }
  return findings;
}

function report(findings, okMessage) {
  if (findings.length === 0) {
    console.log(okMessage);
    return 0;
  }
  for (const finding of findings) console.log(finding);
  console.log(`${findings.length} finding${findings.length === 1 ? "" : "s"}.`);
  return 1;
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

process.exitCode = main(process.argv.slice(2));

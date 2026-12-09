import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { run, copyFixture, PLUGIN } from "./helpers.mjs";
import { DEFAULTS } from "../scripts/lib/models.mjs";
import { parseFrontmatter } from "../scripts/lib/frontmatter.mjs";

const resolve = (args) => {
  const result = run("models.mjs", args);
  return { ...result, json: result.stdout ? JSON.parse(result.stdout) : null };
};

test("models: the built-in defaults match the agent files", () => {
  for (const [role, value] of Object.entries(DEFAULTS)) {
    const { data } = parseFrontmatter(readFileSync(path.join(PLUGIN, "agents", `${role}.md`), "utf8"));
    assert.equal(data.model, value.model, `${role} model`);
    assert.equal(data.effort, value.effort, `${role} effort`);
  }
});

test("models: with blank Models cells every role uses Flagship's default and passes nothing at launch", () => {
  const root = copyFixture("spec-repo");
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8").replace("| builder (high-impact) | opus | high |", "| builder (high-impact) | | |"));
  const { code, json } = resolve(["--root", root]);
  assert.equal(code, 0);
  assert.equal(json.roles.planner.model, "claude-opus-5-5");
  assert.equal(json.roles.planner.source.model, "default");
  assert.deepEqual(json.roles.planner.launch, { model: null, effort: null });
});

test("models: a repo row beats the default; the default row beats the agent file", () => {
  const root = copyFixture("spec-repo");
  const project = path.join(root, "specs", "project.md");
  const text = readFileSync(project, "utf8")
    .replace("| default | | | | | |", "| default | sonnet | | gpt-5.1 | | |")
    .replace("| builder (high-impact) |", "| planner | claude-opus-5-5 | high | | | |\n| builder (high-impact) |");
  writeFileSync(project, text);
  const { json } = resolve(["--root", root]);
  assert.equal(json.roles.planner.model, "claude-opus-5-5");
  assert.equal(json.roles.planner.source.model, "repo: planner");
  assert.equal(json.roles.planner.launch.model, "opus");
  assert.equal(json.roles.planner.launch.effort, "high");
  assert.equal(json.roles.architect.model, "sonnet");
  assert.equal(json.roles.architect.source.model, "repo: default");
  const copilot = resolve(["--root", root, "--target", "copilot"]).json;
  assert.equal(copilot.roles.architect.model, "gpt-5.1");
});

test("models: a builder touching a high-impact path uses the builder (high-impact) row", () => {
  const root = copyFixture("spec-repo");
  const dir = path.join(root, "specs", "changes", "add-task-priority");
  const { json } = resolve(["--root", root, "--change", dir]);
  assert.equal(json.roles["backend-engineer"].model, "opus");
  assert.equal(json.roles["backend-engineer"].source.model, "repo: builder (high-impact)");
  assert.equal(json.roles["frontend-engineer"].source.model, "default");
});

test("models: an escalation in the proposal wins over everything", () => {
  const root = copyFixture("spec-repo");
  const dir = path.join(root, "specs", "changes", "add-task-priority");
  const proposal = path.join(dir, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace("**Models:** none", "**Models:** backend-engineer: fable max"));
  const { json } = resolve(["--root", root, "--change", dir, "--role", "backend-engineer"]);
  assert.deepEqual(json.roles["backend-engineer"].launch, { model: "fable", effort: "max" });
  assert.equal(json.roles["backend-engineer"].source.model, "change: proposal.md Models");
});

test("models: tier 1 runs builders at medium and the reviewer at low", () => {
  const root = copyFixture("spec-repo");
  const dir = path.join(root, "specs", "changes", "add-export-csv");
  const proposal = path.join(dir, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace("**Tier:** 2", "**Tier:** 1"));
  const { json } = resolve(["--root", root, "--change", dir]);
  assert.equal(json.roles["frontend-engineer"].effort, "medium");
  assert.equal(json.roles["code-reviewer"].effort, "low");
  assert.equal(json.roles.planner.effort, "medium");
  assert.equal(json.roles.planner.source.effort, "default");
});

test("models: a pinned id from another release runs as its alias, with a note", () => {
  const root = copyFixture("spec-repo");
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8").replace("| default | |", "| default | claude-sonnet-5-0 |"));
  const { json } = resolve(["--root", root, "--role", "planner"]);
  assert.equal(json.roles.planner.launch.model, "sonnet");
  assert.match(json.roles.planner.notes[0], /pinned, but a launch takes only an alias/);
});

test("models: an unknown model is an error", () => {
  const root = copyFixture("spec-repo");
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8").replace("| default | |", "| default | gpt-9 |"));
  const { code, json } = resolve(["--root", root]);
  assert.equal(code, 1);
  assert.ok(json.problems.some((problem) => problem.includes('unknown Claude model "gpt-9"')));
});

test("models: Codex uses its own columns and the agent's effort", () => {
  const root = copyFixture("spec-repo");
  const { json } = resolve(["--root", root, "--target", "codex", "--role", "doc-sync"]);
  assert.equal(json.roles["doc-sync"].model, null);
  assert.equal(json.roles["doc-sync"].effort, "low");
});

test("models: bad arguments are a usage error", () => {
  assert.equal(run("models.mjs", ["--target", "cursor"]).code, 2);
  assert.equal(run("models.mjs", ["--role", "designer"]).code, 2);
});

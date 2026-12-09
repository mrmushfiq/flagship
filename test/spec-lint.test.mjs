import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import path from "node:path";
import { run, copyFixture } from "./helpers.mjs";

const change = (root, id) => path.join(root, "specs", "changes", id);

test("spec-lint: a good change passes", () => {
  const root = copyFixture("spec-repo");
  const result = run("spec-lint.mjs", [change(root, "add-export-csv")]);
  assert.equal(result.code, 0, result.stdout);
  assert.match(result.stdout, /passes the mechanical analyze checks/);
});

test("spec-lint: a task whose files have two owners is an error", () => {
  const root = copyFixture("spec-repo");
  const result = run("spec-lint.mjs", [change(root, "add-due-dates")]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /T004 spans more than one owner .*split it/);
});

test("spec-lint: a high-impact path in a tier-2 change names the area", () => {
  const root = copyFixture("spec-repo");
  const result = run("spec-lint.mjs", [change(root, "add-task-priority")]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /high-impact area "Data model", but the proposal is tier 2/);
});

test("spec-lint: an owner exception in design.md allows the excepted file", () => {
  const root = copyFixture("spec-repo");
  const dir = change(root, "add-due-dates");
  const design = readFileSync(path.join(dir, "design.md"), "utf8");
  writeFileSync(
    path.join(dir, "design.md"),
    design + "\n## Ownership exceptions\n\n| File | Role | Owner's yes |\n|---|---|---|\n| `src/server/export/button.ts` | frontend-engineer | 2026-12-04 |\n",
  );
  assert.equal(run("spec-lint.mjs", [dir]).code, 0);
});

test("spec-lint: clarifications are allowed only in a draft, at most three", () => {
  const root = copyFixture("spec-repo");
  const dir = change(root, "add-export-csv");
  const spec = path.join(dir, "specs", "tasks", "spec.md");
  writeFileSync(spec, readFileSync(spec, "utf8") + "\n[NEEDS CLARIFICATION: which columns?]\n");
  assert.equal(run("spec-lint.mjs", [dir]).code, 1);
  assert.equal(run("spec-lint.mjs", [dir, "--draft"]).code, 0);
  writeFileSync(spec, readFileSync(spec, "utf8") + "\n[NEEDS CLARIFICATION: a]\n[NEEDS CLARIFICATION: b]\n[NEEDS CLARIFICATION: c]\n");
  const result = run("spec-lint.mjs", [dir, "--draft"]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /4 \[NEEDS CLARIFICATION\] markers; at most 3 in a draft/);
});

test("spec-lint: requirements, scenarios, tasks and the test plan must line up", () => {
  const root = copyFixture("spec-repo");
  const dir = change(root, "add-export-csv");
  const spec = path.join(dir, "specs", "tasks", "spec.md");
  writeFileSync(
    spec,
    readFileSync(spec, "utf8") +
      "\n### R3. Requirement: CSV export\nThe server SHALL name the file.\n\n#### Scenario: Name\n- **GIVEN** a user\n- **THEN** the file is named\n",
  );
  const result = run("spec-lint.mjs", [dir]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /requirement name "CSV export" is used twice/);
  assert.match(result.stdout, /scenario "Name" has no WHEN/);
  assert.match(result.stdout, /R3 has no task/);
  assert.match(result.stdout, /test plan does not name R3 scenario "Name"/);
});

test("spec-lint: tasks need order, a role, files and a requirement", () => {
  const root = copyFixture("spec-repo");
  const dir = change(root, "add-export-csv");
  const tasks = path.join(dir, "tasks.md");
  writeFileSync(
    tasks,
    readFileSync(tasks, "utf8").replace("## Implementation", "## Implementation\n\n- [ ] T002 Tidy things up\n- [ ] T008 [backend-engineer] Cite a ghost (R9)\n      Files: `src/server/x.ts`\n"),
  );
  const result = run("spec-lint.mjs", [dir]);
  assert.match(result.stdout, /T002 is out of order/);
  assert.match(result.stdout, /T002 names no owner role/);
  assert.match(result.stdout, /T002 cites no requirement/);
  assert.match(result.stdout, /T002 has no "Files:" line/);
  assert.match(result.stdout, /T008 cites R9, which no spec defines/);
});

test("spec-lint: the constitution check cites only articles that exist", () => {
  const root = copyFixture("spec-repo");
  const dir = change(root, "add-export-csv");
  const design = path.join(dir, "design.md");
  writeFileSync(design, readFileSync(design, "utf8").replace("| II | Tests", "| VII | Tests"));
  const result = run("spec-lint.mjs", [dir]);
  assert.match(result.stdout, /article VII is not in specs\/constitution.md/);
});

test("spec-lint: Copy yes needs copy.md, and every claim a source", () => {
  const root = copyFixture("spec-repo");
  const dir = change(root, "add-export-csv");
  const copy = path.join(dir, "copy.md");
  writeFileSync(copy, readFileSync(copy, "utf8") + "| CSV opens in every spreadsheet | | |\n");
  assert.match(run("spec-lint.mjs", [dir]).stdout, /claim "CSV opens in every spreadsheet" has no source/);
  rmSync(copy);
  assert.match(run("spec-lint.mjs", [dir]).stdout, /Copy: yes, but there is no copy.md/);
});

test("spec-lint --self-check: the fixture repo parses and every file has an owner", () => {
  const root = copyFixture("spec-repo");
  const result = run("spec-lint.mjs", ["--self-check", "--root", root]);
  assert.equal(result.code, 0, result.stdout);
});

test("spec-lint --self-check: reports an unchecked principle, a bad model and an unowned file", () => {
  const root = copyFixture("spec-repo");
  const constitution = path.join(root, "specs", "constitution.md");
  writeFileSync(constitution, readFileSync(constitution, "utf8").replace("**Checked by:** CI on every pull request.", ""));
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8").replace("| default | |", "| default | gpt-9 |"));
  mkdirSync(path.join(root, "tools"));
  writeFileSync(path.join(root, "tools", "seed.sh"), "");
  const result = run("spec-lint.mjs", ["--self-check", "--root", root]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /article I has no "\*\*Checked by:\*\*"/);
  assert.match(result.stdout, /unknown Claude model "gpt-9"/);
  assert.match(result.stdout, /unowned: tools\/seed\.sh/);
});

test("spec-lint: usage errors exit 2", () => {
  assert.equal(run("spec-lint.mjs", []).code, 2);
  assert.equal(run("spec-lint.mjs", ["/nonexistent"]).code, 2);
});

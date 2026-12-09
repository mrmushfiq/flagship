import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { run, copyFixture, gitFixture, git, commit, SLICED } from "./helpers.mjs";

const CHANGE = "specs/changes/add-export-csv";
const rec = (dir, ...args) => run("record.mjs", [dir, ...args]);

function fullRecord(dir, head) {
  rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  rec(dir, "--event", "built", "--detail", "claude-sonnet-5-5 high", "--who", "agent:backend-engineer", "--commit", head);
  rec(dir, "--event", "built", "--detail", "claude-sonnet-5-5 high", "--who", "agent:frontend-engineer", "--commit", head);
  rec(dir, "--event", "finding", "--detail", "F1 [blocking] code-reviewer: CSV header missing", "--who", "agent:code-reviewer");
  rec(dir, "--event", "finding", "--detail", "F2 [should fix] code-reviewer: name the helper", "--who", "agent:code-reviewer");
  rec(dir, "--event", "fixed", "--detail", "F1", "--who", "@owner", "--commit", head);
  rec(dir, "--event", "waived", "--detail", "F2: out of scope, ticket 88", "--who", "@owner");
}

test("record: rows are appended to a table under a header that says append-only", () => {
  const dir = path.join(copyFixture("spec-repo"), CHANGE);
  const result = rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  assert.equal(result.code, 0, result.stderr);
  rec(dir, "--event", "note", "--detail", "a | b", "--who", "@owner");
  const text = readFileSync(path.join(dir, "record.md"), "utf8");
  assert.match(text, /Append-only/);
  assert.match(text, /\| \d{4}-\d{2}-\d{2} \d{2}:\d{2} \| @owner \| approved \| spec, tier 2 fp:[0-9a-f]{12} \|  \|/);
  assert.match(text, /a \\\| b/);
});

test("record: an agent can't approve or waive, and a waiver needs a reason", () => {
  const dir = path.join(copyFixture("spec-repo"), CHANGE);
  assert.match(rec(dir, "--event", "approved", "--detail", "spec", "--who", "agent:planner").stderr, /an approval is a person's/);
  assert.match(rec(dir, "--event", "waived", "--detail", "F1: fine", "--who", "agent:code-reviewer").stderr, /a waiver is a person's/);
  assert.match(rec(dir, "--event", "waived", "--detail", "F1", "--who", "@owner").stderr, /names the finding, or the gate check, and a reason/);
  assert.equal(rec(dir, "--event", "shipped", "--detail", "x").code, 2);
});

test("record --check: a complete record holds up; gaps are named", () => {
  const root = gitFixture("spec-repo");
  const dir = path.join(root, CHANGE);
  const head = git(root, ["rev-parse", "HEAD"]).trim();
  fullRecord(dir, head);
  const good = rec(dir, "--check");
  assert.equal(good.code, 0, good.stdout);

  const other = gitFixture("spec-repo");
  const gaps = path.join(other, CHANGE);
  rec(gaps, "--event", "built", "--detail", "sonnet", "--who", "agent:backend-engineer", "--commit", "0123456789abcdef0123456789abcdef01234567");
  rec(gaps, "--event", "finding", "--detail", "F1 [blocking] code-reviewer: x", "--who", "agent:code-reviewer");
  const result = rec(gaps, "--check");
  assert.equal(result.code, 1);
  assert.match(result.stdout, /no approval by a person/);
  assert.match(result.stdout, /no "built" row for frontend-engineer/);
  assert.match(result.stdout, /finding F1 is neither fixed nor waived/);
  assert.match(result.stdout, /commit 0123456789abcdef0123456789abcdef01234567 doesn't exist/);
});

test("record --check: changing an earlier row is caught (append-only)", () => {
  const root = gitFixture("spec-repo");
  const dir = path.join(root, CHANGE);
  rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  commit(root, {}, "approve");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  const file = path.join(dir, "record.md");
  writeFileSync(file, readFileSync(file, "utf8").replace("@owner", "@someone-else"));
  const result = rec(dir, "--check", "--base", "main");
  assert.equal(result.code, 1);
  assert.match(result.stdout, /rows were changed or removed since main; the record is append-only/);
});

test("gate: the regulated profile requires the record", () => {
  const root = gitFixture("spec-repo");
  const projectFile = path.join(root, "specs/project.md");
  writeFileSync(projectFile, readFileSync(projectFile, "utf8").replace("## Owners", "## Profile\n- Profile: `regulated`\n\n## Owners"));
  commit(root, {}, "regulated");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  commit(root, { "src/server/export/csv.ts": "x\n" });
  const result = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv"], { cwd: root });
  assert.match(result.stdout, /\| Audit record \| ❌ fail \|/);
  assert.match(result.stdout, /record\.md: missing/);
});

test("record: a slice writes its own file, so two slices never conflict", () => {
  const root = gitFixture("spec-repo");
  const dir = path.join(root, CHANGE);
  writeFileSync(path.join(dir, "tasks.md"), SLICED);
  rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:backend-engineer", "--slice", "backend");
  assert.match(readFileSync(path.join(dir, "record-backend.md"), "utf8"), /agent:backend-engineer \| built/);
  assert.equal(rec(dir, "--check", "--slice", "backend").code, 0);
  const all = rec(dir, "--check");
  assert.equal(all.code, 1);
  assert.match(all.stdout, /record-frontend\.md: missing/);
});

test("record --check: a row rewritten in an earlier commit of the pull request is caught", () => {
  const root = gitFixture("spec-repo");
  git(root, ["checkout", "-qb", "flagship/add-export-csv"]);
  const dir = path.join(root, CHANGE);
  rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  rec(dir, "--event", "finding", "--detail", "F1 [blocking] code-reviewer: CSV header missing", "--who", "agent:code-reviewer");
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", "record"]);
  // Someone edits the finding away, then appends to hide it.
  const file = path.join(dir, "record.md");
  writeFileSync(file, readFileSync(file, "utf8").replace("F1 [blocking] code-reviewer: CSV header missing", "F1 [nit] code-reviewer: fine"));
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", "tidy"]);
  const result = rec(dir, "--check", "--base", "main");
  assert.equal(result.code, 1);
  assert.match(result.stdout, /rows were changed or removed in commit [0-9a-f]{7}/);
});

test("record: an approval needs a named person", () => {
  const dir = path.join(copyFixture("spec-repo"), CHANGE);
  const result = rec(dir, "--event", "approved", "--detail", "spec", "--who", "unknown");
  assert.equal(result.code, 2);
  assert.match(result.stderr, /an approval names a person/);
});

test("record: a spec approval carries the spec's fingerprint; an edit after it fails the check", () => {
  const root = gitFixture("spec-repo");
  const dir = path.join(root, CHANGE);
  const head = git(root, ["rev-parse", "HEAD"]).trim();
  const result = rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  assert.match(result.stdout, /spec fingerprint [0-9a-f]{12}/);
  assert.match(readFileSync(path.join(dir, "record.md"), "utf8"), /\| approved \| spec, tier 2 fp:[0-9a-f]{12} \|/);
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:backend-engineer", "--commit", head);
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:frontend-engineer", "--commit", head);

  // Ticking tasks, the Status line and the record don't count as edits.
  const tasks = path.join(dir, "tasks.md");
  writeFileSync(tasks, readFileSync(tasks, "utf8").replace("- [ ] T001", "- [x] T001"));
  const proposal = path.join(dir, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace(/\*\*Status:\*\*.*/, "**Status:** Approved 2026-12-07 by owner"));
  assert.equal(rec(dir, "--check").code, 0, rec(dir, "--check").stdout);

  // Changing a requirement does.
  const spec = path.join(dir, "specs/tasks/spec.md");
  writeFileSync(spec, readFileSync(spec, "utf8").replace("SHALL", "SHALL also"));
  const changed = rec(dir, "--check");
  assert.equal(changed.code, 1);
  assert.match(changed.stdout, /the spec changed after @owner approved it \(fingerprint [0-9a-f]{12} then, [0-9a-f]{12} now\)/);

  // A new approval covers the edited spec.
  rec(dir, "--event", "approved", "--detail", "spec, tier 2 (requirement R1 reworded)", "--who", "@owner");
  assert.equal(rec(dir, "--check").code, 0);
});

test("record --check: after a squash merge, a commit is found in the pull request named by an opened row", () => {
  const root = gitFixture("spec-repo");
  const dir = path.join(root, CHANGE);
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  commit(root, { "src/server/export/csv.ts": "export const csv = 1;\n" });
  const built = git(root, ["rev-parse", "HEAD"]).trim();

  // GitHub keeps the pull request's commits under refs/pull/7/head.
  const origin = mkdtempSync(path.join(tmpdir(), "flagship-origin-"));
  git(origin, ["init", "-q", "--bare"]);
  git(root, ["remote", "add", "origin", origin]);
  git(root, ["push", "-q", "origin", `${built}:refs/pull/7/head`]);

  rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:backend-engineer", "--commit", built);
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:frontend-engineer", "--commit", built);
  commit(root, {}, "record");
  git(root, ["switch", "-q", "main"]);
  git(root, ["merge", "-q", "--squash", "flagship/add-export-csv"]);
  git(root, ["commit", "-qm", "Add CSV export (#7)"]);

  const lost = rec(dir, "--check");
  assert.equal(lost.code, 1);
  assert.match(lost.stdout, new RegExp(`commit ${built} isn't part of this pull request's history \\(after a squash merge, an "opened" row`));

  rec(dir, "--event", "opened", "--detail", "#7 into main", "--who", "@owner");
  const found = rec(dir, "--check");
  assert.equal(found.code, 0, found.stdout);
  assert.match(rec(dir, "--event", "opened", "--detail", "pull request 7").stderr, /opened names the pull request/);
});

test("record --check: behind a feature flag, the closing slice answers for every slice's record", () => {
  const root = gitFixture("spec-repo");
  const dir = path.join(root, CHANGE);
  writeFileSync(path.join(dir, "tasks.md"), SLICED.replace("Merge: integration", "Merge: flag `csv-export`"));
  rec(dir, "--event", "approved", "--detail", "spec, tier 2", "--who", "@owner");
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:qa-engineer", "--slice", "integration");
  rec(dir, "--event", "built", "--detail", "sonnet", "--who", "agent:backend-engineer", "--slice", "backend");
  assert.equal(rec(dir, "--check", "--slice", "backend").code, 0, "a slice in the middle answers for its own file");
  const closing = rec(dir, "--check", "--slice", "integration");
  assert.equal(closing.code, 1);
  assert.match(closing.stdout, /record-frontend\.md: missing/);
  assert.match(closing.stdout, /record-contract\.md: missing/);

  writeFileSync(path.join(dir, "tasks.md"), SLICED);
  rec(dir, "--event", "approved", "--detail", "spec, tier 2 (merge mode changed)", "--who", "@owner");
  assert.equal(rec(dir, "--check", "--slice", "integration").code, 0, "with an integration branch, the final pull request checks them all instead");
});

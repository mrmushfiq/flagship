import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync, chmodSync, renameSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { run, gitFixture, git, commit, PLUGIN, SLICED } from "./helpers.mjs";

const CHANGE = "specs/changes/add-export-csv";

/** A branch that builds add-export-csv as its tasks say. */
function builtBranch(extra = {}) {
  const root = gitFixture("spec-repo");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  commit(root, {
    "src/server/export/csv.test.ts": "test('exports one row per task')\n",
    "src/server/export/csv.ts": "export const csv = 1;\n",
    "src/components/ExportButton.test.tsx": "test('button')\n",
    "src/components/ExportButton.tsx": "export const label = 'Export as CSV';\n",
    "e2e/export.spec.ts": "test('pressing Export downloads tasks.csv')\n",
    ...extra,
  });
  return root;
}

test("trace: a branch that does what its tasks say has no findings", () => {
  const root = builtBranch();
  const result = run("trace.mjs", [path.join(root, CHANGE), "--base", "main"], { cwd: root });
  assert.equal(result.code, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /#### Findings\n\nNone\./);
  assert.match(result.stdout, /\| R1\. CSV export \| User with two tasks exports \| `src\/server\/export\/csv\.test\.ts`: exports one row per task \| changed \|/);
});

test("trace: a file no task lists is scope creep, and a missing test is a finding", () => {
  const root = gitFixture("spec-repo");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  commit(root, { "src/server/export/csv.ts": "x\n", "src/components/Other.tsx": "y\n" });
  const result = run("trace.mjs", [path.join(root, CHANGE), "--base", "main"], { cwd: root });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /src\/components\/Other\.tsx: no task in tasks\.md lists it \(scope creep\)/);
  assert.match(result.stdout, /R2: the test plan names e2e\/export\.spec\.ts, which is not in the pull request or the repo/);
});

test("trace: a manual test-plan row is a check a person runs, not a missing file", () => {
  const root = gitFixture("spec-repo");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  const design = path.join(root, CHANGE, "design.md");
  writeFileSync(design, readFileSync(design, "utf8").replace("| `e2e/export.spec.ts` | pressing Export downloads tasks.csv | browser |", "| browser | pressing Export downloads tasks.csv | Manual |"));
  commit(root, {
    "src/server/export/csv.test.ts": "test('exports one row per task')\n",
    "src/server/export/csv.ts": "export const csv = 1;\n",
    "src/components/ExportButton.test.tsx": "test('button')\n",
    "src/components/ExportButton.tsx": "export const label = 'Export as CSV';\n",
  });
  const result = run("trace.mjs", [path.join(root, CHANGE), "--base", "main", "--json"], { cwd: root });
  const packet = JSON.parse(result.stdout);
  assert.deepEqual(packet.findings, [], result.stdout);
  const r2 = packet.requirements.find((req) => req.number === 2);
  assert.equal(r2.tests[0].state, "manual");
  assert.ok(!packet.notes.some((note) => note.startsWith("R2:")), "a manual-only requirement gets no unchanged-tests note");
});

test("trace: finds an archived change folder from the diff, and lists high-impact files first", () => {
  const root = gitFixture("spec-repo");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  writeFileSync(path.join(root, CHANGE, "tasks.md"), readFileSync(path.join(root, CHANGE, "tasks.md"), "utf8").replace("`src/server/export/csv.ts`", "`src/server/export/csv.ts`, `db/schema.ts`"));
  mkdirSync(path.join(root, "specs/changes/archive"), { recursive: true });
  renameSync(path.join(root, CHANGE), path.join(root, "specs/changes/archive/2026-12-06-add-export-csv"));
  commit(root, { "src/server/export/csv.ts": "x\nx\nx\n", "db/schema.ts": "y\n" });
  const result = run("trace.mjs", ["--base", "main", "--json"], { cwd: root });
  const packet = JSON.parse(result.stdout);
  assert.equal(packet.change.id, "add-export-csv");
  assert.equal(packet.change.folder, "specs/changes/archive/2026-12-06-add-export-csv");
  assert.equal(packet.files[0].path, "db/schema.ts");
  assert.deepEqual(packet.files[0].areas, ["Data model"]);
  assert.ok(!packet.findings.some((finding) => finding.includes("specs/changes")), "the spec's own files are not scope creep");
});

test("trace: a pull request with no change folder is tier 0 and can't touch a high-impact path", () => {
  const root = gitFixture("spec-repo");
  git(root, ["switch", "-qc", "fix-typo"]);
  commit(root, { "db/schema.ts": "y\n", "docs/readme.md": "typo\n" });
  const result = run("trace.mjs", ["--base", "main"], { cwd: root });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /no change folder \(tier 0\)/);
  assert.match(result.stdout, /db\/schema\.ts: high-impact \(Data model\), but the pull request has no change folder/);
});

test("trace: an unknown base is a usage error", () => {
  const root = gitFixture("spec-repo");
  assert.equal(run("trace.mjs", ["--base", "nope"], { cwd: root }).code, 2);
});

test("gate: an approved, complete change passes every check", () => {
  const root = builtBranch();
  const out = path.join(root, "..", `${path.basename(root)}-gate.md`);
  const result = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv", "--out", out], { cwd: root });
  assert.equal(result.code, 0, result.stdout + result.stderr);
  const text = readFileSync(out, "utf8");
  assert.ok(text.startsWith("<!-- flagship-gate -->"));
  assert.match(text, /\| Spec approved \| ✅ pass \|/);
  assert.match(text, /\| Approved copy \| ✅ pass \|/);
  assert.match(text, /\| Trace \| ✅ pass \|/);
});

test("gate: a slice skips the copy check; the final pull request runs it", () => {
  const root = gitFixture("spec-repo");
  writeFileSync(path.join(root, CHANGE, "tasks.md"), SLICED);
  const design = path.join(root, CHANGE, "design.md");
  writeFileSync(design, readFileSync(design, "utf8").replace("## Contracts\n\nNone.\n", "## Contracts\n\n`ExportRow` in `src/server/export/types.ts`.\n"));
  commit(root, {}, "slice the change");
  git(root, ["switch", "-qc", "flagship/add-export-csv.backend"]);
  commit(root, { "src/server/export/csv.test.ts": "test('exports one row per task')\n", "src/server/export/csv.ts": "export const csv = 1;\n" });
  const slice = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv.backend"], { cwd: root });
  assert.match(slice.stdout, /\| Approved copy \| – skipped \|/, slice.stdout);
  const final = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv"], { cwd: root });
  assert.match(final.stdout, /\| Approved copy \| ❌ fail \|/, "the button's words aren't in yet");
});

test("gate: a spec that isn't approved fails, and says how to fix it", () => {
  const root = gitFixture("spec-repo");
  const proposal = path.join(root, CHANGE, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace("**Status:** Approved 2026-12-04 by owner", "**Status:** Draft"));
  commit(root, {}, "draft");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  commit(root, { "src/server/export/csv.ts": "x\n" });
  const result = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv"], { cwd: root });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /\| Spec approved \| ❌ fail \|/);
  assert.match(result.stdout, /Status: Draft/);
  assert.match(result.stdout, /\*\*How to fix:\*\* The owner reads the spec and approves it/);
});

test("gate --post creates the comment once, then updates it", () => {
  const bin = mkdtempSync(path.join(tmpdir(), "flagship-gh-"));
  const log = path.join(bin, "log.txt");
  const state = path.join(bin, "posted");
  writeFileSync(
    path.join(bin, "gh"),
    `#!/usr/bin/env node
const fs = require("fs");
const args = process.argv.slice(2);
fs.appendFileSync(${JSON.stringify(log)}, args.join(" ") + "\\n");
if (args.includes("--paginate")) {
  const posted = fs.existsSync(${JSON.stringify(state)});
  process.stdout.write(JSON.stringify([posted ? [{ id: 7, body: "<!-- flagship-gate -->\\nold" }] : [{ id: 1, body: "hello" }]]));
} else {
  fs.writeFileSync(${JSON.stringify(state)}, "1");
  process.stdout.write("{}");
}
`,
  );
  chmodSync(path.join(bin, "gh"), 0o755);
  const packet = path.join(bin, "packet.md");
  writeFileSync(packet, "<!-- flagship-gate -->\n## Flagship gate\n");
  const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}`, GITHUB_REPOSITORY: "acme/app" };
  const first = run("gate.mjs", ["--post", packet, "--pr", "42"], { env });
  assert.equal(first.code, 0, first.stderr);
  assert.match(first.stdout, /Posted/);
  const second = run("gate.mjs", ["--post", packet, "--pr", "42"], { env });
  assert.match(second.stdout, /Updated/);
  const calls = readFileSync(log, "utf8");
  assert.match(calls, /--method POST repos\/acme\/app\/issues\/42\/comments/);
  assert.match(calls, /--method PATCH repos\/acme\/app\/issues\/comments\/7/);
  assert.equal(run("gate.mjs", ["--post", packet, "--pr", "42; rm -rf /"], { env }).code, 2);
});

/** A fake gh on PATH whose "pr view" answers with this author and approvers. */
function fakeGh(author, approvers = []) {
  const bin = mkdtempSync(path.join(tmpdir(), "flagship-gh-"));
  const reviews = [...approvers.map((login) => ({ author: { login }, state: "APPROVED" })), { author: { login: "bystander" }, state: "COMMENTED" }];
  writeFileSync(path.join(bin, "gh"), `#!/usr/bin/env node\nprocess.stdout.write(${JSON.stringify(JSON.stringify({ author: { login: author }, reviews }))});\n`);
  chmodSync(path.join(bin, "gh"), 0o755);
  return { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
}

test("gate --pr: an approval in the record must name who opened or approved the pull request", () => {
  const root = builtBranch();
  const head = git(root, ["rev-parse", "HEAD"]).trim();
  const dir = path.join(root, CHANGE);
  const rec = (...args) => run("record.mjs", [dir, ...args]);
  rec("--event", "approved", "--detail", "spec, tier 2", "--who", "@dana");
  rec("--event", "built", "--detail", "sonnet", "--who", "agent:backend-engineer", "--commit", head);
  rec("--event", "built", "--detail", "sonnet", "--who", "agent:frontend-engineer", "--commit", head);
  commit(root, {}, "record");
  const gate = (env) => run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv", "--pr", "42"], { cwd: root, env });

  const stranger = gate(fakeGh("someone-else", ["bystander-2"]));
  assert.match(stranger.stdout, /\| Audit record \| ❌ fail \|/);
  assert.match(stranger.stdout, /the approval names @dana, who neither opened pull request #42 nor approved it on GitHub/);

  assert.match(gate(fakeGh("Dana")).stdout, /\| Audit record \| ✅ pass \|/, "the author, case aside, counts");
  assert.match(gate(fakeGh("someone-else", ["dana"])).stdout, /\| Audit record \| ✅ pass \|/, "an approving reviewer counts");

  const unchecked = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv"], { cwd: root });
  assert.match(unchecked.stdout, /\| Audit record \| ✅ pass \|/);
  assert.equal(run("gate.mjs", ["--base", "main", "--pr", "4x"], { cwd: root }).code, 2);
});

test("the CI workflow passes branch names through the environment, not into the script", () => {
  const workflow = readFileSync(path.join(PLUGIN, "skills/init/templates/.github/workflows/flagship.yml"), "utf8");
  for (const line of workflow.split("\n").filter((line) => /^\s+run:/.test(line))) {
    assert.doesNotMatch(line, /\$\{\{/, `run line uses an expression directly: ${line.trim()}`);
  }
  assert.match(workflow, /name: Flagship gate/);
  assert.match(workflow, /fetch-depth: 0/);
  assert.match(workflow, /--pr "\$PR_NUMBER" --out/, "the gate checks the record's people against the pull request");
  assert.match(workflow, /pull_request_review:/, "an approval on GitHub runs the gate again");
});

test("gate: a person can waive a failed check; it shows who and why, and GitHub must know them", () => {
  const root = gitFixture("spec-repo");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  // Built, but the button's approved words aren't in: Approved copy fails.
  commit(root, {
    "src/server/export/csv.test.ts": "test('exports one row per task')\n",
    "src/server/export/csv.ts": "export const csv = 1;\n",
    "src/components/ExportButton.test.tsx": "test('button')\n",
    "src/components/ExportButton.tsx": "export const label = 'Export';\n",
    "e2e/export.spec.ts": "test('pressing Export downloads tasks.csv')\n",
  });
  const gate = (env) => run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv", ...(env ? ["--pr", "42"] : [])], { cwd: root, env });
  const red = gate();
  assert.equal(red.code, 1);
  assert.match(red.stdout, /\| Approved copy \| ❌ fail \|/);
  assert.match(red.stdout, /\*\*Or accept it:\*\* a person waives it/);

  const dir = path.join(root, CHANGE);
  assert.equal(run("record.mjs", [dir, "--event", "waived", "--detail", "check Approved copy: the label is shortened on purpose", "--who", "@dana"]).code, 0);
  assert.equal(run("record.mjs", [dir, "--event", "waived", "--detail", "check Spec approved: trust me", "--who", "@dana"]).code, 0);
  commit(root, {}, "waive");
  const waived = gate();
  assert.equal(waived.code, 0, waived.stdout);
  assert.match(waived.stdout, /\| Approved copy \| ⚠️ waived by @dana \|/);
  assert.match(waived.stdout, /Approved copy: failed, and @dana waived it .*: the label is shortened on purpose/);
  assert.match(waived.stdout, /\| Audit record \| – skipped \|/, "a record with only a waiver doesn't switch on the audit trail");

  const stranger = gate(fakeGh("someone-else"));
  assert.equal(stranger.code, 1, "with --pr, the waiver must name someone GitHub knows on the pull request");
  assert.match(stranger.stdout, /The waiver doesn't count yet: .*@dana, who neither opened pull request #42 nor approved it/);
  assert.equal(gate(fakeGh("dana")).code, 0);
});

test("gate: Spec approved can't be waived; a tier-0 waiver goes in .flagship/approvals.md", () => {
  const root = gitFixture("spec-repo");
  const proposal = path.join(root, CHANGE, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace("**Status:** Approved 2026-12-04 by owner", "**Status:** Draft"));
  commit(root, {}, "draft");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  run("record.mjs", [path.join(root, CHANGE), "--event", "waived", "--detail", "check Spec approved: trust me", "--who", "@dana"]);
  commit(root, { "src/server/export/csv.ts": "x\n" });
  const result = run("gate.mjs", ["--base", "main", "--head-ref", "flagship/add-export-csv"], { cwd: root });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /Spec approved can't be waived/);

  const tier0 = gitFixture("spec-repo");
  git(tier0, ["switch", "-qc", "fix-schema"]);
  commit(tier0, { "db/schema.ts": "y\n" });
  assert.equal(run("gate.mjs", ["--base", "main"], { cwd: tier0 }).code, 1);
  const rec = run("record.mjs", ["--approvals", "--event", "waived", "--detail", "check Trace: a comment-only fix to the schema", "--who", "@dana"], { cwd: tier0 });
  assert.equal(rec.code, 0, rec.stderr);
  commit(tier0, {}, "waive");
  const after = run("gate.mjs", ["--base", "main"], { cwd: tier0 });
  assert.equal(after.code, 0, after.stdout);
  assert.match(after.stdout, /\| Trace \| ⚠️ waived by @dana \|/);
  assert.doesNotMatch(after.stdout, /\.flagship\/approvals\.md: no task/);
});

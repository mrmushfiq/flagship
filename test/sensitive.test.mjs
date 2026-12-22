import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { run, tempRepo, projectMd, SAMPLE_OWNERS, gitFixture, git, commit, initFixture } from "./helpers.mjs";
import { scanText, sensitiveConfig } from "../scripts/lib/scan.mjs";

// Test values are built from parts, so this file holds no whole secret.
const AWS = "AKIA" + "ABCDEFGHIJKLMNOP";
const GH = "ghp_" + "a".repeat(36);
const SSN = ["123", "45", "6789"].join("-");

const SENSITIVE = (mode, extra = "") => `\n## Sensitive data\n- Patient data: \`${mode}\`\n- Allowed: \`test/fixtures/**\`\n${extra}`;

function repo(mode = "block", extra = "") {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) + SENSITIVE(mode, extra) });
  execFileSync("git", ["init", "-q", "-b", "feature"], { cwd: root });
  return root;
}
const write = (root, file, content) =>
  run("guard.mjs", [], { input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: path.join(root, file), content }, cwd: root }), cwd: root });
const copilotEdit = (root, file, text) =>
  run("guard.mjs", [], { input: JSON.stringify({ toolName: "edit", toolArgs: JSON.stringify({ path: file, new_str: text }), cwd: root }), cwd: root });
const shell = (root, command) => run("guard.mjs", [], { input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd: root }), cwd: root });

test("scan: secrets and patient data are found; fake values pass", () => {
  const kinds = (text, patient = true) => scanText(text, { patient }).map((finding) => finding.rule);
  assert.deepEqual(kinds(`key = "${AWS}"`), ["AWS access key"]);
  assert.deepEqual(kinds(`token: ${GH}`), ["GitHub token"]);
  assert.deepEqual(kinds("-----BEGIN RSA PRIVATE KEY-----"), ["private key"]);
  assert.deepEqual(kinds("DATABASE_URL=postgres://app:s3cr3tpw@db:5432/app"), ["password in a connection string"]);
  assert.deepEqual(kinds("DATABASE_URL=postgres://app:${DB_PASSWORD}@db:5432/app"), []);
  assert.deepEqual(kinds(`ssn: "${SSN}"`), ["social security number"]);
  assert.deepEqual(kinds('ssn: "000-00-0000"'), []);
  assert.deepEqual(kinds(`mbi: "${["1EG4", "TE5", "MK73"].join("-")}"`), ["Medicare number (MBI)"]);
  assert.deepEqual(kinds('mbi: "0AA0-AA0-AA00"'), [], "a Medicare number starting with 0 is fake: real ones start 1 to 9");
  assert.deepEqual(kinds('{ "mrn": "0045821" }'), ["medical record number"]);
  assert.deepEqual(kinds('{ "mrn": "00000" }'), []);
  assert.deepEqual(kinds('patient.dob = "1962-03-14"'), ["date of birth"]);
  assert.deepEqual(kinds('patient.dob = "1900-01-01"'), []);
  assert.deepEqual(kinds(`ssn: "${SSN}"`, false), [], "patient rules are off unless asked for");
  assert.equal(scanText("logger.info(patient.dob)", { logs: true })[0].kind, "log");
  assert.ok(!JSON.stringify(scanText(`x = "${AWS}"`)).includes(AWS), "a finding never repeats the value");
});

/** The reason the guard asks a person, or null when it lets the call through. */
function asked(result) {
  assert.equal(result.code, 0, `the guard asks, it doesn't deny: ${result.stderr}`);
  const output = JSON.parse(result.stdout);
  const decision = output.hookSpecificOutput ?? output;
  return decision.permissionDecision === "ask" ? decision.permissionDecisionReason : null;
}

test("guard: a secret in a write is blocked, with what to do instead and who approves an exception", () => {
  const root = repo();
  const result = write(root, "src/server/aws.ts", `export const key = "${AWS}";`);
  assert.ok(asked(result));
  assert.match(asked(result), /stopped for approval\. This looks like a real AWS access key in src\/server\/aws\.ts/);
  assert.match(asked(result), /Do instead: read it from an environment variable/);
  assert.match(asked(result), /approved by whoever reviews specs\/project\.md/);
  assert.match(asked(result), /rotate it now/);
});

test("guard: patient data is blocked in Copilot edits and shell commands, and fake values pass", () => {
  const root = repo();
  const blocked = copilotEdit(root, "src/server/seed.ts", `const p = { ssn: "${SSN}" };`);
  assert.ok(asked(blocked));
  assert.match(asked(blocked), /looks like patient data \(social security number\)/);
  assert.match(asked(blocked), /SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a date of birth in 1900/);
  assert.equal(asked(copilotEdit(root, "src/server/seed.ts", 'const p = { ssn: "000-00-0000", dob: "1900-01-01" };')), null);
  assert.ok(asked(shell(root, `echo '${SSN}' > notes.txt`)));
});

test("guard: allowed folders aren't scanned; warn mode warns; off ignores patient data", () => {
  const root = repo();
  assert.equal(asked(write(root, "test/fixtures/patients.json", `{ "ssn": "${SSN}" }`)), null);
  const warned = write(repo("warn"), "src/server/seed.ts", `ssn: "${SSN}"`);
  assert.equal(asked(warned), null);
  assert.match(warned.stderr, /warning: this looks like patient data/);
  assert.equal(asked(write(repo("off"), "src/server/seed.ts", `ssn: "${SSN}"`)), null);
  assert.ok(asked(write(repo("off"), "src/server/seed.ts", `key = "${AWS}"`)), "secrets are blocked in every mode");
});

test("guard: data files can't be read, written or named in a command", () => {
  const root = repo("block", "- Data files: `*.dump`, `exports/**`\n");
  const read = run("guard.mjs", [], { input: JSON.stringify({ tool_name: "Read", tool_input: { file_path: path.join(root, "exports/visits.csv") }, cwd: root }), cwd: root });
  assert.ok(asked(read));
  assert.match(asked(read), /exports\/visits\.csv is a data file/);
  assert.match(asked(read), /take its pattern out of "Data files"/);
  assert.ok(asked(shell(root, "pg_restore prod.dump")));
  assert.ok(asked(shell(root, "head -5 exports/visits.csv")));
  assert.equal(asked(shell(root, "npm test")), null);
});

test("sensitive config: defaults when the section is missing", () => {
  const config = sensitiveConfig("# Project\n");
  assert.equal(config.patient, "off");
  assert.deepEqual(config.allowed, []);
  assert.deepEqual(config.dataFiles, ["*.dump", "*.bak", "exports/**", "dumps/**"]);
  assert.deepEqual(sensitiveConfig("## Sensitive data\n- Allowed: (none)\n").allowed, []);
});

test("scan in CI: a secret fails, a log line naming a patient field is a note for the reviewer", () => {
  const root = gitFixture("spec-repo");
  const projectFile = path.join(root, "specs/project.md");
  writeFileSync(projectFile, readFileSync(projectFile, "utf8") + SENSITIVE("block"));
  commit(root, {}, "sensitive");
  git(root, ["switch", "-qc", "fix"]);
  commit(root, { "src/server/a.ts": `const k = "${AWS}";\nlogger.info(patient.mrn);\n`, "test/fixtures/p.json": `{"ssn":"${SSN}"}\n` });
  const result = run("scan.mjs", ["--base", "main"], { cwd: root });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /src\/server\/a\.ts:1: secret: AWS access key \(AKIA…\)/);
  assert.match(result.stdout, /src\/server\/a\.ts:2: for the reviewer: a log line names a patient field/);
  assert.doesNotMatch(result.stdout, /p\.json/);
  assert.match(result.stdout, /How to fix \(secrets\):/);
  assert.ok(!result.stdout.includes(AWS));

  const gated = run("gate.mjs", ["--base", "main"], { cwd: root });
  assert.match(gated.stdout, /\| Sensitive data \| ❌ fail \|/);
  assert.match(gated.stdout, /For the reviewer to judge/);
});

test("approved models: a role outside the list fails the self-check and models.mjs", () => {
  const approved = "\n## Approved models\n- `claude-sonnet-5-5`\n- `opus`\n";
  const root = tempRepo({ "specs/project.md": projectMd({ owners: [["`**`", "planner", "docs"]] }) + approved });
  // doc-sync defaults to haiku, which isn't approved.
  const models = run("models.mjs", ["--root", root]);
  assert.equal(models.code, 1);
  assert.match(models.stdout, /doc-sync: Claude model claude-haiku-5-5 \(default\) is not in Approved models/);
  const self = run("spec-lint.mjs", ["--self-check", "--root", root]);
  assert.equal(self.code, 1);
  assert.match(self.stdout, /doc-sync: Claude model claude-haiku-5-5/);
  const fixed = tempRepo({
    "specs/project.md":
      projectMd({ owners: [["`**`", "planner", "docs"]], models: [["doc-sync", "sonnet", "", "", "", ""]] }) + approved,
  });
  assert.equal(run("models.mjs", ["--root", fixed]).code, 0);
});

test("init, regulated: patient data is blocked and the patient area is proposed", () => {
  const { root, answers, answersFile } = initFixture("nextjs-app");
  answers.profile = "regulated";
  answers.ruleReviewers = ["@acme/leads"];
  answers.highImpact = answers.highImpact.map((area) => ({ ...area, reviewers: ["@acme/security"] }));
  answers.sensitive = { ...answers.sensitive, allowed: ["src/test/fixtures/**"] };
  writeFileSync(answersFile, JSON.stringify(answers));
  assert.equal(run("init.mjs", ["--write", answersFile, "--root", root]).code, 0);
  const project = readFileSync(path.join(root, "specs/project.md"), "utf8");
  assert.match(project, /- Patient data: `block`/);
  assert.match(project, /- Allowed: `src\/test\/fixtures\/\*\*`/);
  assert.match(project, /- Data files: `\*\.dump`, `\*\.bak`, `exports\/\*\*`, `dumps\/\*\*`/);
  const patientRoot = tempRepo({ "src/patients/chart.ts": "", "package.json": "{}" });
  const detected = JSON.parse(run("init.mjs", ["--detect", "--root", patientRoot]).stdout);
  const area = detected.answers.highImpact.find((item) => item.area === "Patient data");
  assert.equal(area.selected, true);
  assert.deepEqual(area.paths, ["src/patients/**"]);
});

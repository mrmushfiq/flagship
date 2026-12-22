import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { run, tempRepo, projectMd, SAMPLE_OWNERS } from "./helpers.mjs";

const repo = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS, ownerOnly: ["npm run db:migrate:prod", "terraform apply"] }) });
execFileSync("git", ["init", "-q", "-b", "feature"], { cwd: repo });

// The three input shapes: Claude Code, Copilot camelCase (toolArgs as a
// JSON string, and as an object), and Copilot's PascalCase alias.
const shell = {
  claude: (command, cwd) => ({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command }, cwd }),
  copilotString: (command, cwd) => ({ toolName: "bash", toolArgs: JSON.stringify({ command }), cwd }),
  copilotObject: (command, cwd) => ({ toolName: "bash", toolArgs: { command }, cwd }),
  copilotPascal: (command, cwd) => ({ hook_event_name: "PreToolUse", tool_name: "bash", tool_input: { command }, cwd }),
};
const file = {
  claude: (tool, filePath, cwd) => ({ hook_event_name: "PreToolUse", tool_name: tool, tool_input: { file_path: filePath }, cwd }),
  copilotString: (tool, filePath, cwd) => ({ toolName: tool.toLowerCase() === "read" ? "view" : "create", toolArgs: JSON.stringify({ path: filePath }), cwd }),
  copilotObject: (tool, filePath, cwd) => ({ toolName: tool.toLowerCase() === "read" ? "view" : "edit", toolArgs: { path: filePath }, cwd }),
  copilotPascal: (tool, filePath, cwd) => ({ hook_event_name: "PreToolUse", tool_name: "view", tool_input: { path: filePath }, cwd }),
};

const guard = (input) => run("guard.mjs", [], { input: JSON.stringify(input), cwd: repo });

/** The guard never denies: it asks the person, and says what it records. */
function assertBlocked(result, pattern) {
  assert.equal(result.code, 0, `the guard asks, it doesn't deny; got exit ${result.code}: ${result.stderr}`);
  const output = JSON.parse(result.stdout);
  const decision = output.hookSpecificOutput ?? output;
  assert.equal(decision.permissionDecision, "ask", result.stdout);
  assert.match(decision.permissionDecisionReason, pattern);
  assert.match(decision.permissionDecisionReason, /Flagship records who approved it/);
}

function assertAllowed(result) {
  assert.equal(result.code, 0, `expected a pass, got ${result.code}: ${result.stderr}`);
  assert.deepEqual(JSON.parse(result.stdout), {});
}

const BLOCKED_COMMANDS = [
  ["git push origin main", /pushing to main needs your approval/],
  ["git push origin HEAD:main", /pushing to main needs your approval/],
  ["git push origin feature:refs/heads/master", /pushing to master needs your approval/],
  ["git -C . push upstream main", /pushing to main needs your approval/],
  ["npm test && git push origin main", /pushing to main needs your approval/],
  ["git push --all origin", /--all or --mirror/],
  ["git push --force origin flagship/x", /force push without --force-with-lease/],
  ["git push -f origin flagship/x", /force push without --force-with-lease/],
  ["git push origin +flagship/x", /force push without --force-with-lease/],
  ["cat .env", /names \.env/],
  ["head -n 3 .env.local", /names \.env\.local/],
  ["grep KEY apps/api/.env.production", /\.env\.production/],
  ["source .env && npm start", /names \.env/],
  ["bash <<'EOF'\ncat .env\nEOF", /names \.env/],
  ["cat .env > out.txt <<'EOF'\nhello\nEOF", /names \.env/],
  ["cat > notes.md <<'EOF'\nhello\nEOF\ncat .env.local", /names \.env\.local/],
  ["npm run db:migrate:prod", /owner-only/],
  ["cd infra &&  terraform   apply -auto-approve", /owner-only/],
];

const ALLOWED_COMMANDS = [
  "git push -u origin flagship/add-export-csv",
  "git push --force-with-lease origin flagship/add-export-csv",
  "git push origin maintenance",
  "diff .env.example .env.example",
  "cat .env.example",
  "cat > answers.mjs <<'EOF'\nconst secretFiles = [\".env\", \".env.local\"];\nEOF",
  "mkdir -p out && tee out/notes.md <<EOF >/dev/null\nnever commit .env\nEOF",
  "node -e 'console.log(process.env.HOME)'",
  "npm run db:generate",
  "terraform plan",
  "git status",
];

for (const [format, make] of Object.entries(shell)) {
  for (const [command, reason] of BLOCKED_COMMANDS) {
    test(`guard (${format}) blocks: ${command}`, () => assertBlocked(guard(make(command, repo)), reason));
  }
  for (const command of ALLOWED_COMMANDS) {
    test(`guard (${format}) allows: ${command}`, () => assertAllowed(guard(make(command, repo))));
  }
  test(`guard (${format}) blocks a bare push while on main`, () => {
    const onMain = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) });
    execFileSync("git", ["init", "-q", "-b", "main"], { cwd: onMain });
    assertBlocked(run("guard.mjs", [], { input: JSON.stringify(make("git push", onMain)), cwd: onMain }), /you are on main/);
  });
}

for (const [format, make] of Object.entries(file)) {
  test(`guard (${format}) blocks reading .env`, () => assertBlocked(guard(make("Read", `${repo}/.env`, repo)), /\.env may hold secrets/));
  test(`guard (${format}) blocks writing .env.local`, () => assertBlocked(guard(make("Write", "apps/web/.env.local", repo)), /\.env\.local/));
  test(`guard (${format}) allows .env.example`, () => assertAllowed(guard(make("Read", ".env.example", repo))));
  test(`guard (${format}) allows an ordinary file`, () => assertAllowed(guard(make("Read", "src/app/page.tsx", repo))));
}

test("guard blocks a Glob for .env files", () => {
  assertBlocked(guard({ tool_name: "Glob", tool_input: { pattern: "**/.env*" }, cwd: repo }), /may hold secrets/);
});

test("guard fails open with a warning when specs/project.md is missing", () => {
  const bare = tempRepo({});
  const result = run("guard.mjs", [], { input: JSON.stringify(shell.claude("npm run db:migrate:prod", bare)), cwd: bare });
  assertAllowed(result);
  assert.match(result.stderr, /owner-only commands are not checked/);
  // The built-in rules still hold without the project file.
  assertBlocked(run("guard.mjs", [], { input: JSON.stringify(shell.claude("git push origin main", bare)), cwd: bare }), /main/);
});

test("guard passes the call on unreadable input instead of crashing", () => {
  const result = run("guard.mjs", [], { input: "not json", cwd: repo });
  assertAllowed(result);
  assert.match(result.stderr, /could not read the hook input/);
});

test("guard blocks pushes to the base and other protected branches from specs/project.md", () => {
  const dev = tempRepo({
    "specs/project.md": projectMd({ owners: SAMPLE_OWNERS, branches: ["Pull requests go to: `dev`", "Protected: `main`, `dev`, `staging`"] }),
  });
  execFileSync("git", ["init", "-q", "-b", "dev"], { cwd: dev });
  const at = (command) => run("guard.mjs", [], { input: JSON.stringify(shell.claude(command, dev)), cwd: dev });
  assertBlocked(at("git push origin dev"), /pushing to dev needs your approval: it is protected .*open a pull request into dev/);
  assertBlocked(at("git push origin HEAD:staging"), /pushing to staging needs your approval/);
  assertBlocked(at("git push"), /you are on dev, which is protected/);
  assertAllowed(at("git push -u origin flagship/add-x"));
});

test("guard --after: a call the guard asked about ran, so a person approved it; it goes in the record", async () => {
  const { gitFixture, git } = await import("./helpers.mjs");
  const { mkdtempSync, writeFileSync, chmodSync, readFileSync, existsSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const path = (await import("node:path")).default;
  const bin = mkdtempSync(path.join(tmpdir(), "flagship-gh-"));
  writeFileSync(path.join(bin, "gh"), "#!/bin/sh\necho dana\n");
  chmodSync(path.join(bin, "gh"), 0o755);
  const env = { PATH: `${bin}${path.delimiter}${process.env.PATH}` };
  const root = gitFixture("spec-repo");
  const after = (command) => run("guard.mjs", ["--after"], { input: JSON.stringify(shell.claude(command, root)), cwd: root, env });

  // No change in flight: .flagship/approvals.md.
  const plain = after("git push origin main");
  assert.deepEqual(JSON.parse(plain.stdout), {}, "the after hook never decides anything");
  const approvals = readFileSync(path.join(root, ".flagship/approvals.md"), "utf8");
  assert.match(approvals, /^# Approvals/);
  assert.match(approvals, /\| @dana \| allowed \| guard asked \(Bash\): pushing to main needs your approval/);

  // On a change's branch: that change's record. A harmless call adds nothing.
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  after("cat .env.local");
  after("npm test");
  const record = readFileSync(path.join(root, "specs/changes/add-export-csv/record.md"), "utf8");
  assert.match(record, /\| @dana \| allowed \| guard asked \(Bash\): the command names \.env\.local/);
  assert.equal(record.match(/\| allowed \|/g).length, 1);
  assert.ok(existsSync(path.join(root, ".flagship/approvals.md")));

  // The row names the rule, never the text that may hold the secret.
  after("echo 'AKIAIOSFODNN7EXAMPLE1' > notes.txt");
  assert.doesNotMatch(readFileSync(path.join(root, "specs/changes/add-export-csv/record.md"), "utf8"), /AKIA/);
});

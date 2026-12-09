import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { run, gitFixture, git, commit, initFixture, tempRepo, projectMd, SAMPLE_OWNERS } from "./helpers.mjs";
import { parseProposal } from "../scripts/lib/change.mjs";

test("branches --detect proposes dev as the base and protects the release branches", () => {
  const root = gitFixture("spec-repo");
  git(root, ["branch", "dev"]);
  git(root, ["branch", "staging"]);
  const found = JSON.parse(run("branches.mjs", ["--detect", "--root", root]).stdout);
  assert.equal(found.base, "dev");
  assert.deepEqual(found.protected, ["main", "dev", "staging"]);
  assert.match(found.question, /Pull requests will go to dev/);
});

test("branches --detect asks when dev and develop both exist, and keeps main otherwise", () => {
  const both = gitFixture("spec-repo");
  git(both, ["branch", "dev"]);
  git(both, ["branch", "develop"]);
  assert.match(JSON.parse(run("branches.mjs", ["--detect", "--root", both]).stdout).question, /dev or develop: which one/);
  const plain = gitFixture("spec-repo");
  const found = JSON.parse(run("branches.mjs", ["--detect", "--root", plain]).stdout);
  assert.equal(found.base, "main");
  assert.equal(found.question, null);
});

test("branches: where you are, the change's target, and the switch preference", () => {
  const root = gitFixture("spec-repo");
  const projectFile = path.join(root, "specs/project.md");
  writeFileSync(projectFile, readFileSync(projectFile, "utf8").replace("## Owners", "## Branches\n- Pull requests go to: `dev`\n- Protected: `main`, `dev`\n\n## Owners"));
  commit(root, {}, "branches");
  git(root, ["branch", "flagship/add-export-csv"]);
  let out = JSON.parse(run("branches.mjs", ["--change", "add-export-csv", "--root", root]).stdout);
  assert.equal(out.base, "dev");
  assert.equal(out.current, "main");
  assert.equal(out.clean, true);
  assert.equal(out.switch, "ask");
  assert.deepEqual({ ...out.change, worktree: undefined }, { id: "add-export-csv", branch: "flagship/add-export-csv", target: "dev", onBranch: false, exists: true, worktree: undefined });
  assert.equal(out.change.worktree, null);

  git(root, ["config", "flagship.switch", "never"]);
  writeFileSync(path.join(root, "README.md"), "edited\n");
  git(root, ["add", "README.md"]);
  out = JSON.parse(run("branches.mjs", ["--root", root]).stdout);
  assert.equal(out.switch, "never");
  assert.equal(out.clean, false);
});

test("branches: a worktree that has the change's branch is named, so the skill opens it instead", () => {
  const root = gitFixture("spec-repo");
  const tree = path.join(root, "..", `${path.basename(root)}-wt`);
  git(root, ["worktree", "add", "-q", "-b", "flagship/add-export-csv", tree]);
  const out = JSON.parse(run("branches.mjs", ["--change", "add-export-csv", "--root", root]).stdout);
  assert.equal(path.basename(out.change.worktree), path.basename(tree));
});

test("a proposal can send its pull request somewhere other than the base", () => {
  const proposal = parseProposal("# Fix\n\n## Impact\n\n- **Pull request into:** `main` (hotfix, chosen by the owner)\n");
  assert.equal(proposal.target, "main");
  assert.equal(parseProposal("# Fix\n").target, null);
});

test("init writes the base and protected branches, and asks before pushes to each", () => {
  const { root, answers, answersFile } = initFixture("nextjs-app");
  answers.branches = { base: "dev", protected: ["main", "dev", "staging"] };
  writeFileSync(answersFile, JSON.stringify(answers));
  assert.equal(run("init.mjs", ["--write", answersFile, "--root", root]).code, 0);
  const project = readFileSync(path.join(root, "specs/project.md"), "utf8");
  assert.match(project, /- Pull requests go to: `dev`\n- Protected: `main`, `master`, `dev`, `staging`/);
  const agents = readFileSync(path.join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /No push to `main`, `master`, `dev` or `staging`/);
  assert.match(agents, /from `origin\/dev` and open the pull\nrequest into `dev`/);
  const deny = JSON.parse(readFileSync(path.join(root, ".claude/settings.json"), "utf8")).permissions.ask;
  assert.ok(deny.includes("Bash(git push * dev)"));
  assert.ok(deny.includes("Bash(git push * *:staging)"));
  assert.ok(deny.includes("Bash(git push * main)"));
});

test("trace and gate compare with the base branch by default", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS, branches: ["Pull requests go to: `dev`"] }) });
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", "init"]);
  const result = run("trace.mjs", [], { cwd: root });
  assert.equal(result.code, 2);
  assert.match(result.stderr, /origin\/dev was not found/);
  git(root, ["branch", "dev"]);
  assert.match(run("trace.mjs", [], { cwd: root }).stdout, /against `dev`/);
});

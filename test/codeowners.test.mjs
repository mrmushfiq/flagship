import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { tempRepo, run, projectMd, SAMPLE_OWNERS, gitFixture, git, commit, initFixture } from "./helpers.mjs";
import { compile } from "../scripts/lib/glob.mjs";
import { loadProject, resolveOwner } from "../scripts/lib/project.mjs";
import { generate, toCodeowners } from "../scripts/codeowners.mjs";

const WITH_REVIEWERS = SAMPLE_OWNERS.map((row) =>
  row[1] === "backend-engineer" ? [...row, "@acme/backend"] : row[1] === "frontend-engineer" ? [...row, "@acme/web"] : [...row, "@acme/leads"],
);
const AREAS = [
  ["Auth and security", "`src/server/auth/**`", "sessions", "@acme/security"],
  ["Data model", "`db/**`", "migrations", ""],
];

test("codeowners: patterns keep their meaning", () => {
  assert.equal(toCodeowners("src/app/**"), "/src/app/**");
  assert.equal(toCodeowners("*.md"), "*.md");
  assert.equal(toCodeowners("/*"), "/*");
  assert.equal(toCodeowners("src/app/**/route.ts"), "/src/app/**/route.ts");
  assert.equal(toCodeowners("src/app/[id]/page.tsx"), null);
});

test("codeowners: for every file, GitHub's last matching line is the row Flagship picks", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: WITH_REVIEWERS, highImpact: AREAS }) });
  const project = loadProject(root);
  const { text } = generate(project);
  const lines = text
    .split("\n")
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [pattern, ...reviewers] = line.split(" ");
      return { matcher: compile(pattern), reviewers };
    });
  const files = ["src/app/tasks/page.tsx", "src/app/api/tasks/route.ts", "src/app/tasks/export/route.ts", "src/components/README.md", "README.md", "src/server/auth/session.ts", "src/server/jobs.ts", "db/schema.ts", "e2e/a.spec.ts", "Dockerfile"];
  for (const file of files) {
    const last = lines.filter((line) => line.matcher.test(file)).at(-1);
    const area = project.highImpact.find((item) => item.reviewers.length > 0 && item.matchers.some((m) => m.test(file)));
    const owner = resolveOwner(file, project.owners);
    const row = project.owners.find((candidate) => candidate.line === owner.line);
    assert.deepEqual(last.reviewers, area ? area.reviewers : row.reviewers, file);
  }
  assert.match(text, /^\/src\/server\/auth\/\*\* @acme\/security$/m);
  const rules = text.indexOf("# Rule files");
  assert.ok(text.indexOf("@acme/security") > text.lastIndexOf("@acme/backend", rules === -1 ? undefined : rules), "area lines come after owner lines");
  if (rules !== -1) assert.ok(rules > text.indexOf("@acme/security"), "rule-file lines come last");
});

test("codeowners --check passes when in step, fails when stale, and skips a hand-written file", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: WITH_REVIEWERS, highImpact: AREAS }) });
  assert.equal(run("codeowners.mjs", ["--check", "--root", root]).code, 1, "missing file");
  assert.equal(run("codeowners.mjs", ["--write", "--root", root]).code, 0);
  assert.equal(run("codeowners.mjs", ["--check", "--root", root]).code, 0);
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8").replace("@acme/security", "@acme/appsec"));
  const stale = run("codeowners.mjs", ["--check", "--root", root]);
  assert.equal(stale.code, 1);
  assert.match(stale.stdout, /doesn't match the Reviewers in specs\/project\.md\. Run: node \.flagship\/scripts\/codeowners\.mjs --write/);

  writeFileSync(path.join(root, ".github", "CODEOWNERS"), "* @acme/everyone\n");
  assert.equal(run("codeowners.mjs", ["--check", "--root", root]).code, 0);
  const write = run("codeowners.mjs", ["--write", "--root", root]);
  assert.equal(write.code, 1);
  assert.match(write.stdout, /Flagship didn't write it, so it is kept/);
  assert.equal(readFileSync(path.join(root, ".github", "CODEOWNERS"), "utf8"), "* @acme/everyone\n");
});

test("codeowners: a CODEOWNERS at the root counts as hand-written", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: WITH_REVIEWERS }), CODEOWNERS: "* @acme/all\n" });
  assert.equal(run("codeowners.mjs", ["--write", "--root", root]).code, 1);
  assert.ok(!existsSync(path.join(root, ".github", "CODEOWNERS")));
});

test("codeowners --protection prints the command for an admin and names the base branch", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: WITH_REVIEWERS, branches: ["Pull requests go to: `dev`"] }) });
  const result = run("codeowners.mjs", ["--protection", "--root", root]);
  assert.equal(result.code, 0);
  assert.match(result.stdout, /branches\/dev\/protection/);
  assert.match(result.stdout, /branches\/main\/protection/);
  assert.match(result.stdout, /"require_code_owner_reviews": true/);
  assert.match(result.stdout, /"Flagship gate"/);
  assert.match(result.stdout, /Flagship never changes repo settings/);
});

test("codeowners --protection: when one person reviews everything, it prints the version they can merge under", () => {
  const solo = SAMPLE_OWNERS.map((row) => [...row, "@dana"]);
  const root = tempRepo({ "specs/project.md": projectMd({ owners: solo }) });
  const result = run("codeowners.mjs", ["--protection", "--root", root]);
  assert.equal(result.code, 0);
  assert.match(result.stdout, /Every reviewer in specs\/project\.md is @dana/);
  assert.match(result.stdout, /"required_approving_review_count": 0/);
  assert.match(result.stdout, /"require_code_owner_reviews": false/);
  assert.match(result.stdout, /"Flagship gate"/);

  const pair = SAMPLE_OWNERS.map((row, i) => [...row, i === 0 ? "@dana @ben" : "@dana"]);
  const two = run("codeowners.mjs", ["--protection", "--root", tempRepo({ "specs/project.md": projectMd({ owners: pair }) })]);
  assert.match(two.stdout, /"required_approving_review_count": 1/);
  assert.doesNotMatch(two.stdout, /Every reviewer/);
});

test("a reviewer that isn't @user, @org/team or an email is a problem", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: [["`**`", "planner", "docs", "acme-team"]] }) });
  const result = run("owners.mjs", ["--root", root, "a.md"]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /"acme-team" is not a reviewer/);
});

test("regulated: the self-check wants reviewers on high-impact areas and on the rule files", () => {
  const root = tempRepo({
    "specs/project.md": projectMd({ owners: WITH_REVIEWERS.map((row) => row.slice(0, 3)), highImpact: AREAS, profile: "regulated" }),
  });
  const result = run("spec-lint.mjs", ["--self-check", "--root", root]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /High-impact area "Data model" has no reviewers/);
  assert.match(result.stdout, /specs\/project\.md holds rules, but its Owners row \(`specs\/\*\*`\) has no reviewers/);
  assert.doesNotMatch(result.stdout, /"Auth and security" has no reviewers/);
});

test("init, regulated: rule files get their own rows and reviewers, and CODEOWNERS is written", () => {
  const { root, answers, answersFile } = initFixture("nextjs-app");
  answers.profile = "regulated";
  answers.ruleReviewers = ["@acme/leads"];
  answers.highImpact = answers.highImpact.map((area) => ({ ...area, reviewers: ["@acme/security"] }));
  writeFileSync(answersFile, JSON.stringify(answers));
  const result = run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.equal(result.code, 0, result.stdout);
  assert.match(result.stdout, /codeowners\.mjs --protection/);
  const project = readFileSync(path.join(root, "specs/project.md"), "utf8");
  assert.match(project, /- Profile: `regulated`/);
  assert.match(project, /\| `specs\/project\.md` \| planner \| specs \| @acme\/leads \|/);
  assert.match(project, /\| `\.flagship\/\*\*` \| backend-engineer \| infra \| @acme\/leads \|/);
  const codeowners = readFileSync(path.join(root, ".github/CODEOWNERS"), "utf8");
  assert.match(codeowners, /^\/specs\/project\.md @acme\/leads$/m);
  assert.match(codeowners, /^\/src\/lib\/auth\/\*\* @acme\/security$/m);
  const self = run("spec-lint.mjs", ["--self-check", "--root", root]);
  assert.equal(self.code, 0, self.stdout);
  assert.equal(run("codeowners.mjs", ["--check", "--root", root]).code, 0);
});

test("init, regulated: refuses answers with no rule reviewers", () => {
  const { root, answers, answersFile } = initFixture("nextjs-app");
  answers.profile = "regulated";
  writeFileSync(answersFile, JSON.stringify(answers));
  const result = run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /needs ruleReviewers/);
});

test("gate: CODEOWNERS that no longer matches specs/project.md fails the gate", () => {
  const root = gitFixture("spec-repo");
  const projectFile = path.join(root, "specs/project.md");
  writeFileSync(projectFile, readFileSync(projectFile, "utf8").replace("| `db/**` | backend-engineer | data |", "| `db/**` | backend-engineer | data | @acme/data |"));
  run("codeowners.mjs", ["--write", "--root", root]);
  commit(root, {}, "reviewers");
  git(root, ["switch", "-qc", "fix-docs"]);
  writeFileSync(projectFile, readFileSync(projectFile, "utf8").replace("@acme/data", "@acme/dba"));
  commit(root, { "docs/a.md": "x\n" });
  const result = run("gate.mjs", ["--base", "main"], { cwd: root });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /\| CODEOWNERS in step \| ❌ fail \|/);
});

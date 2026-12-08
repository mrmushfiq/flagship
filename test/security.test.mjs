import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { run, copyFixture, tempRepo, projectMd, SAMPLE_OWNERS, PLUGIN, git, commit } from "./helpers.mjs";
import { scanText } from "../scripts/lib/scan.mjs";
import { loadProject, deploymentOf, checklistItems, CHECKLISTS, ROLES } from "../scripts/lib/project.mjs";
import { addPack } from "../scripts/packs.mjs";
import { DEFAULTS, READ_ONLY } from "../scripts/lib/models.mjs";

const TEMPLATES = path.join(PLUGIN, "skills", "init", "templates");
const DEPLOYMENT = (rows, areas = null) =>
  `\n## Deployment\n| Paths | Type |\n|---|---|\n${rows.map(([paths, type]) => `| ${paths} | \`${type}\` |`).join("\n")}\n${areas ? `\n- Security review for: ${areas}\n` : ""}`;

/** spec-repo's add-task-priority made tier 3, with db/** an internal-onprem path in a security area. */
function tier3() {
  const root = copyFixture("spec-repo");
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8") + DEPLOYMENT([["`db/**`", "internal-onprem"]], "Data model"));
  cpSync(path.join(TEMPLATES, "specs", "security"), path.join(root, "specs", "security"), { recursive: true });
  const dir = path.join(root, "specs", "changes", "add-task-priority");
  const proposal = path.join(dir, "proposal.md");
  writeFileSync(proposal, readFileSync(proposal, "utf8").replace("**Tier:** 2, new behavior; no high-impact path or trigger", "**Tier:** 3, Data model: adds a column"));
  return { root, dir };
}

const threatModel = (ids, status = "checked") =>
  `\n## Threat model\n\nData flow: the column is stored in db/schema.ts.\n\n### hipaa\n| ID | Status | Note |\n|---|---|---|\n${ids
    .filter((id) => id.startsWith("H-"))
    .map((id) => `| ${id} | ${status} | ok |`)
    .join("\n")}\n\n### internal\n| ID | Status | Note |\n|---|---|---|\n${ids
    .filter((id) => id.startsWith("IN-"))
    .map((id) => `| ${id} | ${status} | ok |`)
    .join("\n")}\n`;

test("deployment: rows, types and security areas parse; the most specific path wins", () => {
  const root = tempRepo({
    "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) + DEPLOYMENT([["`src/**`", "public"], ["`src/server/**`", "internal-cloud"], ["`infra/**`", "nowhere"]], "Patient data, Infra and deploy"),
  });
  const project = loadProject(root);
  assert.equal(deploymentOf("src/server/a.ts", project.deployment), "internal-cloud");
  assert.equal(deploymentOf("src/app/page.tsx", project.deployment), "public");
  assert.equal(deploymentOf("docs/a.md", project.deployment), null);
  assert.deepEqual(project.securityAreas, ["Patient data", "Infra and deploy"]);
  assert.ok(project.problems.some((problem) => /unknown deployment type "nowhere"/.test(problem)));
});

test("checklists: every list for every type has items with IDs", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) });
  cpSync(path.join(TEMPLATES, "specs", "security"), path.join(root, "specs", "security"), { recursive: true });
  for (const name of new Set(Object.values(CHECKLISTS).flat())) {
    const items = checklistItems(root, name);
    assert.ok(items.length >= 5, `${name} has items`);
    assert.equal(new Set(items).size, items.length, `${name} IDs are unique`);
  }
  assert.deepEqual(CHECKLISTS["internal-onprem"], ["hipaa", "internal"]);
  assert.ok(CHECKLISTS.public.includes("public"));
});

test("spec-lint: a tier-3 change in a security area needs a threat model marking every item", () => {
  const { root, dir } = tier3();
  const missing = run("spec-lint.mjs", [dir]);
  assert.equal(missing.code, 1);
  assert.match(missing.stdout, /no "## Threat model": this tier-3 change touches internal-onprem code in a security area/);
  assert.match(missing.stdout, /specs\/security\/hipaa\.md, specs\/security\/internal\.md/);

  const ids = [...checklistItems(root, "hipaa"), ...checklistItems(root, "internal")];
  const design = path.join(dir, "design.md");
  const before = readFileSync(design, "utf8");
  writeFileSync(design, before + threatModel(ids.filter((id) => id !== "IN-03")));
  const partial = run("spec-lint.mjs", [dir]);
  assert.match(partial.stdout, /threat model doesn't mark IN-03 \(specs\/security\/internal\.md\)/);
  assert.doesNotMatch(partial.stdout, /doesn't mark H-/);

  writeFileSync(design, before + threatModel(ids, "maybe"));
  assert.match(run("spec-lint.mjs", [dir]).stdout, /threat model row H-01: status must be checked, n\/a or finding/);

  writeFileSync(design, before + threatModel(ids).replace("| H-01 | checked | ok |", "| H-01 | n/a |  |").replace("| H-02 | checked | ok |", "| H-02 | n/a | No new storage. |"));
  const na = run("spec-lint.mjs", [dir]).stdout;
  assert.match(na, /threat model row H-01: n\/a needs a reason in Note/);
  assert.doesNotMatch(na, /row H-02/, "an n/a with a reason passes");

  writeFileSync(design, before + threatModel(ids));
  assert.doesNotMatch(run("spec-lint.mjs", [dir]).stdout, /hreat model/);
});

test("spec-lint: a commented example table in the threat model marks nothing", () => {
  const { dir } = tier3();
  const design = path.join(dir, "design.md");
  writeFileSync(design, readFileSync(design, "utf8") + "\n## Threat model\n<!--\n| ID | Status | Note |\n|---|---|---|\n| H-01 | checked | ... |\n-->\n");
  assert.match(run("spec-lint.mjs", [dir]).stdout, /doesn't mark H-01/);
});

test("spec-lint: no threat model needed below tier 3 or outside the security areas", () => {
  const { root, dir } = tier3();
  const project = path.join(root, "specs", "project.md");
  writeFileSync(project, readFileSync(project, "utf8").replace("- Security review for: Data model", "- Security review for: Patient data"));
  assert.doesNotMatch(run("spec-lint.mjs", [dir]).stdout, /hreat model/);
});

test("scan: internet exposure in infrastructure code and third-party scripts on pages", () => {
  const rules = (text, options) => scanText(text, options).map((finding) => `${finding.kind}: ${finding.rule}`);
  assert.deepEqual(rules('  cidr_blocks = ["0.0.0.0/0"]', { iac: true }), ["exposure: open to the internet (0.0.0.0/0)"]);
  assert.deepEqual(rules("  publicly_accessible = true", { iac: true }), ["exposure: publicly accessible database"]);
  assert.deepEqual(rules("  type: LoadBalancer", { iac: true }), ["exposure: Kubernetes LoadBalancer service"]);
  assert.deepEqual(rules('  cidr_blocks = ["10.0.0.0/8"]', { iac: true }), []);
  assert.deepEqual(rules('  cidr_blocks = ["0.0.0.0/0"]', {}), [], "only infrastructure files are read for exposure");
  assert.deepEqual(rules('<script src="https://www.googletagmanager.com/gtag/js"></script>', { page: true }), ["tracker: third-party script on a page"]);
  assert.deepEqual(rules('<script src="/app.js"></script>', { page: true }), []);
});

test("scan: exposure fails in an internal path and is a note in a public one", () => {
  const root = tempRepo({
    "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) + DEPLOYMENT([["`infra/staff/**`", "internal-cloud"], ["`infra/portal/**`", "public"]]),
    "infra/staff/main.tf": "",
    "infra/portal/main.tf": "",
  });
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", "init"]);
  git(root, ["checkout", "-qb", "feature"]);
  const open = 'resource "aws_security_group_rule" "in" {\n  cidr_blocks = ["0.0.0.0/0"]\n}\n';
  commit(root, { "infra/staff/main.tf": open, "infra/portal/main.tf": open, "src/app/page.tsx": '<script src="https://cdn.segment.com/a.js"></script>\n' });
  const result = run("scan.mjs", ["--root", root, "--base", "main"]);
  assert.equal(result.code, 1, result.stdout);
  assert.match(result.stdout, /infra\/staff\/main\.tf:2: internet exposure in internal-cloud code: open to the internet/);
  assert.match(result.stdout, /How to fix \(internet exposure\)/);
  assert.match(result.stdout, /infra\/portal\/main\.tf:2: for the reviewer: open to the internet \(0\.0\.0\.0\/0\) \(public\)/);
  assert.match(result.stdout, /src\/app\/page\.tsx:1: for the reviewer: a third-party script on a page/);
});

test("packs: added after the last article, numbered on, and only once", () => {
  const constitution = readFileSync(path.join(TEMPLATES, "specs", "constitution.md"), "utf8");
  const hipaa = readFileSync(path.join(TEMPLATES, "packs", "hipaa-security.md"), "utf8");
  const soc2 = readFileSync(path.join(TEMPLATES, "packs", "soc2-change.md"), "utf8");
  const once = addPack(constitution, hipaa);
  assert.match(once, /^### II\. Patient data is need-to-know$/m);
  assert.match(once, /^### V\. Sensitive changes get a security review$/m);
  assert.ok(once.indexOf("### V.") < once.indexOf("## Constraints"), "the pack goes inside Principles");
  assert.equal(addPack(once, hipaa), null);
  const both = addPack(once, soc2);
  assert.match(both, /^### VI\. Changes are approved, then reviewed$/m);
  assert.ok(!both.includes("{{N}}") && !both.includes("<!-- HIPAA"));
  for (const block of both.split("\n### ").slice(1)) assert.match(block, /\*\*Checked by:\*\*/, `every article is checked by something: ${block.split("\n")[0]}`);
});

test("packs.mjs: --list names both packs; printing numbers after the repo's articles", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }), "specs/constitution.md": readFileSync(path.join(TEMPLATES, "specs", "constitution.md"), "utf8") });
  const list = run("packs.mjs", ["--list", "--root", root]);
  assert.equal(list.code, 0);
  assert.match(list.stdout, /^hipaa-security: /m);
  assert.match(list.stdout, /^soc2-change: /m);
  assert.match(run("packs.mjs", ["soc2-change", "--root", root]).stdout, /^### II\. Changes are approved/);
  assert.equal(run("packs.mjs", ["nope", "--root", root]).code, 2);
  assert.equal(run("packs.mjs", ["hipaa-security", "--add", "--root", root]).code, 0);
  assert.equal(run("packs.mjs", ["hipaa-security", "--add", "--root", root]).code, 1);
});

test("init: the regulated profile writes the checklists, the packs and the Deployment table", () => {
  const root = copyFixture("nextjs-app");
  const detected = JSON.parse(run("init.mjs", ["--detect", "--root", root]).stdout);
  const answers = {
    ...detected.answers,
    date: "2026-12-06",
    profile: "regulated",
    ruleReviewers: ["@acme/leads"],
    highImpact: (detected.answers.highImpact ?? []).map((area) => ({ ...area, reviewers: ["@acme/leads"] })),
    deployment: [{ paths: ["src/**"], type: "internal-cloud" }],
  };
  const file = path.join(root, "..", `${path.basename(root)}.regulated.json`);
  writeFileSync(file, JSON.stringify(answers));
  const result = run("init.mjs", ["--write", file, "--root", root]);
  assert.equal(result.code, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /Checkov/);
  for (const name of ["README.md", "hipaa.md", "internal.md", "cloud.md", "public.md"]) assert.ok(existsSync(path.join(root, "specs", "security", name)), name);
  const constitution = readFileSync(path.join(root, "specs", "constitution.md"), "utf8");
  assert.match(constitution, /### [IVX]+\. Patient data is need-to-know/);
  assert.match(constitution, /### [IVX]+\. Nobody approves their own work/);
  const project = loadProject(root);
  assert.equal(deploymentOf("src/app/page.tsx", project.deployment), "internal-cloud");
  assert.deepEqual(project.problems, []);

  const bad = path.join(root, "..", `${path.basename(root)}.bad.json`);
  writeFileSync(bad, JSON.stringify({ ...answers, deployment: [{ paths: ["src/**"], type: "cloud" }], packs: ["nope"] }));
  const refused = run("init.mjs", ["--write", bad, "--root", copyFixture("nextjs-app")]);
  assert.equal(refused.code, 1);
  assert.match(refused.stdout + refused.stderr, /deployment\[0\] type "cloud"/);
  assert.match(refused.stdout + refused.stderr, /no constitution pack "nope"/);
});

test("init: the standard profile writes no checklists or packs", () => {
  const root = copyFixture("docker-ci");
  const detected = JSON.parse(run("init.mjs", ["--detect", "--root", root]).stdout);
  const file = path.join(root, "..", `${path.basename(root)}.standard.json`);
  writeFileSync(file, JSON.stringify({ ...detected.answers, date: "2026-12-06" }));
  assert.equal(run("init.mjs", ["--write", file, "--root", root]).code, 0);
  assert.ok(!existsSync(path.join(root, "specs", "security")));
  assert.doesNotMatch(readFileSync(path.join(root, "specs", "constitution.md"), "utf8"), /Patient data is need-to-know/);
  assert.deepEqual(loadProject(root).deployment, []);
});

test("security-reviewer: a read-only role with its defaults, returning the threat model", () => {
  assert.ok(ROLES.includes("security-reviewer"));
  assert.ok(READ_ONLY.includes("security-reviewer"));
  assert.deepEqual(DEFAULTS["security-reviewer"], { model: "claude-opus-5-5", effort: "high" });
  const agent = readFileSync(path.join(PLUGIN, "agents", "security-reviewer.md"), "utf8");
  assert.match(agent, /^tools: Read, Grep, Glob, Bash$/m);
  assert.match(agent, /## Threat model/);
  assert.match(agent, /checked`, `n\/a` or `finding`/);
  assert.match(agent, /A person signs it off|a person on the owner's side/);
});

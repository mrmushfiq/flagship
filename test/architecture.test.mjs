import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { run, copyFixture, gitFixture, git, commit, initFixture, writeFiles } from "./helpers.mjs";
import { loadProject, architectureDocs, docStatus } from "../scripts/lib/project.mjs";

const CHANGE = "specs/changes/add-export-csv";
const SECTION = [
  "## Architecture",
  "- Folder: `docs/architecture/`",
  "- Decision records: `docs/decisions/`",
  "",
  "| Doc | Covers | Status |",
  "|---|---|---|",
  "| `ARCHITECTURE.md` | the whole system | current |",
  "| `docs/old-design.md` | the 2023 design | reference |",
  "",
].join("\n");

/** spec-repo with an Architecture section and a few design docs. */
function withArchitecture(root, { section = SECTION } = {}) {
  const projectFile = path.join(root, "specs/project.md");
  writeFileSync(projectFile, readFileSync(projectFile, "utf8").replace("## Owner-only commands", `${section}\n## Owner-only commands`));
  writeFiles(root, {
    "ARCHITECTURE.md": "# Tasklet\n",
    "docs/old-design.md": "# Old design\n",
    "docs/architecture/overview.md": "# Overview\n\n```mermaid\nflowchart LR\n  a --> b\n```\n",
    "docs/decisions/README.md": "# Decision records\n",
  });
  return root;
}

function designSection(root, text) {
  const design = path.join(root, CHANGE, "design.md");
  writeFileSync(design, readFileSync(design, "utf8").replace("## Test plan", `${text}\n\n## Test plan`));
}

test("architecture: the folder's docs are current; the table registers docs elsewhere", () => {
  const root = withArchitecture(copyFixture("spec-repo"));
  const project = loadProject(root);
  assert.deepEqual(project.problems, []);
  assert.equal(project.architecture.folder, "docs/architecture");
  assert.equal(project.architecture.decisions, "docs/decisions");
  const docs = Object.fromEntries(architectureDocs(root, project).map((doc) => [doc.path, doc.status]));
  assert.deepEqual(docs, { "ARCHITECTURE.md": "current", "docs/old-design.md": "reference", "docs/architecture/overview.md": "current" });
  assert.equal(docStatus(root, project, "docs/architecture/new-flow.md"), "new");
  assert.equal(docStatus(root, project, "docs/decisions/0001-x.md"), "decision");
  assert.equal(docStatus(root, project, "src/server/x.ts"), null);
});

test("architecture: the self-check names a missing doc and a bad status; regulated needs reviewers on current docs", () => {
  const root = withArchitecture(copyFixture("spec-repo"), { section: SECTION.replace("| reference |", "| old |").replace("`ARCHITECTURE.md`", "`ARCH.md`") });
  const result = run("spec-lint.mjs", ["--self-check", "--root", root]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /Architecture doc status "old" must be current or reference/);
  assert.match(result.stdout, /Architecture doc ARCH\.md doesn't exist/);

  const regulated = withArchitecture(copyFixture("spec-repo"));
  const projectFile = path.join(regulated, "specs/project.md");
  writeFileSync(projectFile, readFileSync(projectFile, "utf8").replace("## Owners", "## Profile\n- Profile: `regulated`\n\n## Owners"));
  const out = run("spec-lint.mjs", ["--self-check", "--root", regulated]).stdout;
  assert.match(out, /ARCHITECTURE\.md is a current architecture doc, but its Owners row \(`\*\.md`\) has no reviewers/);
  assert.match(out, /docs\/architecture\/ holds the architecture docs, but its Owners row \(`docs\/\*\*`\) has no reviewers/);
});

test("spec-lint: design.md says whether the architecture changes, and lists only real design docs", () => {
  const root = withArchitecture(copyFixture("spec-repo"));
  const dir = path.join(root, CHANGE);
  assert.match(run("spec-lint.mjs", [dir]).stdout, /no "## Architecture" section: write "No change\." or list the design docs/);

  designSection(root, "## Architecture\n\nNo change.");
  assert.doesNotMatch(run("spec-lint.mjs", [dir]).stdout, /Architecture|design doc/);

  const base = readFileSync(path.join(dir, "design.md"), "utf8");
  writeFileSync(path.join(dir, "design.md"), base.replace("No change.", [
    "| Doc | Change |",
    "|---|---|",
    "| `ARCHITECTURE.md` | adds the export worker |",
    "| `docs/old-design.md` | notes the export |",
    "| `src/notes.md` | a doc nobody registered |",
    "| `docs/decisions/4-export.md` | a decision |",
    "| `docs/architecture/export.md` | a new flow diagram |",
  ].join("\n")));
  const out = run("spec-lint.mjs", [dir]).stdout;
  assert.doesNotMatch(out, /ARCHITECTURE\.md/, "a current doc that exists is fine");
  assert.match(out, /docs\/old-design\.md is a reference doc \(history only\): don't update it/);
  assert.match(out, /src\/notes\.md isn't a design doc under "## Architecture"/);
  assert.match(out, /docs\/decisions\/4-export\.md: a decision record is named docs\/decisions\/NNNN-title\.md/);
  assert.match(out, /docs\/architecture\/export\.md doesn't exist: the planner writes the doc change with the spec/);
  assert.doesNotMatch(run("spec-lint.mjs", [dir, "--draft"]).stdout, /doesn't exist: the planner/, "a draft may not have written it yet");

  writeFileSync(path.join(dir, "design.md"), base.replace("No change.", "We might touch the overview."));
  assert.match(run("spec-lint.mjs", [dir]).stdout, /says neither "No change\." nor which design docs/);
});

test("trace: a doc the design names needs no task, and must be in the pull request", () => {
  const root = withArchitecture(gitFixture("spec-repo"));
  designSection(root, "## Architecture\n\n| Doc | Change |\n|---|---|\n| `docs/architecture/overview.md` | adds the export worker |");
  commit(root, {}, "architecture");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  const built = {
    "src/server/export/csv.test.ts": "test('exports one row per task')\n",
    "src/server/export/csv.ts": "export const csv = 1;\n",
    "src/components/ExportButton.test.tsx": "test('button')\n",
    "src/components/ExportButton.tsx": "export const label = 'Export as CSV';\n",
    "e2e/export.spec.ts": "test('pressing Export downloads tasks.csv')\n",
  };
  commit(root, built);
  const missing = run("trace.mjs", [CHANGE, "--base", "main"], { cwd: root });
  assert.match(missing.stdout, /docs\/architecture\/overview\.md: design\.md's Architecture section says this change updates it, but the pull request doesn't change it/);

  commit(root, { "docs/architecture/overview.md": "# Overview\n\nNow with the export worker.\n" });
  const done = run("trace.mjs", [CHANGE, "--base", "main"], { cwd: root });
  assert.doesNotMatch(done.stdout, /overview\.md: (no task|design\.md's Architecture)/);
});

test("init: a new repo gets an overview, a decisions folder and owners for both", () => {
  const { root, answersFile } = initFixture("nextjs-app");
  const result = run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.equal(result.code, 0, result.stdout + result.stderr);
  const overview = readFileSync(path.join(root, "docs/architecture/overview.md"), "utf8");
  assert.match(overview, /Last verified: 2026-12-04/);
  assert.match(overview, /```mermaid/);
  assert.ok(existsSync(path.join(root, "docs/decisions/README.md")));
  const project = readFileSync(path.join(root, "specs/project.md"), "utf8");
  assert.match(project, /## Architecture\n- Folder: `docs\/architecture`\n- Decision records: `docs\/decisions`/);
  assert.match(project, /\| `docs\/architecture\/\*\*` \| planner \| docs \| {2}\|/);
  assert.match(readFileSync(path.join(root, "AGENTS.md"), "utf8"), /How the system is built is in `docs\/architecture\/`/);
  assert.equal(run("spec-lint.mjs", ["--self-check", "--root", root]).code, 0);
});

test("init: existing design docs are found and registered in place, as reference until the owner says current", () => {
  const root = copyFixture("docker-ci");
  writeFiles(root, {
    "ARCHITECTURE.md": "# Ledgerline architecture\n",
    "notes/flows.md": "# Payment flows\n\n```mermaid\nsequenceDiagram\n  a->>b: hi\n```\n",
    "notes/plain.md": "# Just notes\n",
    "docs/adr/0001-use-postgres.md": "# 1. Use Postgres\n",
  });
  const detected = JSON.parse(run("init.mjs", ["--detect", "--root", root]).stdout).answers.architecture;
  assert.equal(detected.decisions, "docs/adr");
  assert.deepEqual(detected.docs.map((doc) => [doc.path, doc.covers, doc.status]), [
    ["ARCHITECTURE.md", "Ledgerline architecture", "reference"],
    ["notes/flows.md", "Payment flows", "reference"],
  ]);
  assert.equal(detected.overview, false);
});

test("arch.mjs: diagrams, named paths, Last verified and decision records", () => {
  const root = withArchitecture(gitFixture("spec-repo"));
  writeFiles(root, {
    "docs/architecture/overview.md": [
      "# Overview",
      "",
      "Last verified: 2026-12-01",
      "",
      "The server is in `src/server/` and the schema in `db/schema.ts`; exports in `src/server/export/**`.",
      "",
      "```mermaid",
      "flowchart LR",
      "  a --> b",
      "```",
      "",
      "```mermaid",
      "a --> b",
      "```",
    ].join("\n"),
    "ARCHITECTURE.md": "# Tasklet\n\nLast verified: 2025-01-01\n\n```mermaid\nsequenceDiagram\n  a->>b: hi\n",
    "docs/decisions/0001-use-sqlite.md": "# 1. Use SQLite\n\n- **Status:** Accepted\n",
    "docs/decisions/0002-bad.md": "# 2. Bad\n\nNo status here.\n",
    "docs/decisions/third.md": "# 3\n\n## Status\n\nProposed\n",
    "src/server/index.ts": "x\n",
  });
  commit(root, {}, "docs");
  const result = run("arch.mjs", ["--root", root], { cwd: root });
  assert.equal(result.code, 1);
  const out = result.stdout;
  assert.match(out, /docs\/architecture\/overview\.md:12: the mermaid block doesn't start with a diagram type/);
  assert.match(out, /overview\.md:5: names `db\/schema\.ts`, which no longer exists/);
  assert.match(out, /overview\.md:5: names `src\/server\/export\/\*\*`, which no longer exists/);
  assert.doesNotMatch(out, /names `src\/server\/`/);
  assert.match(out, /ARCHITECTURE\.md:5: the mermaid block is never closed/);
  assert.match(out, /ARCHITECTURE\.md: last verified 2025-01-01, \d+ days ago/);
  assert.doesNotMatch(out, /old-design/, "reference docs aren't checked");
  assert.match(out, /docs\/decisions\/0002-bad\.md: no Status/);
  assert.match(out, /docs\/decisions\/third\.md: a decision record is named NNNN-title\.md/);
  assert.doesNotMatch(out, /0001-use-sqlite|third\.md: no Status/);
});

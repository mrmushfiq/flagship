import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { run, copyFixture, gitFixture, git, commit, SLICED } from "./helpers.mjs";

const CHANGE = "specs/changes/add-export-csv";


const CONTRACTS = "## Contracts\n\n`GET /tasks/export` returns `text/csv`; `ExportRow` in `src/server/export/types.ts`.\n";

function slicedFolder(root, tasks = SLICED) {
  const dir = path.join(root, CHANGE);
  writeFileSync(path.join(dir, "tasks.md"), tasks);
  const design = path.join(dir, "design.md");
  writeFileSync(design, readFileSync(design, "utf8").replace("## Contracts\n\nNone.\n", CONTRACTS));
  return dir;
}

test("spec-lint: a change split into slices passes", () => {
  const root = copyFixture("spec-repo");
  const result = run("spec-lint.mjs", [slicedFolder(root)]);
  assert.equal(result.code, 0, result.stdout);
});

test("spec-lint: slice rules", () => {
  const root = copyFixture("spec-repo");
  const broken = SLICED.replace("Merge: integration\n", "")
    .replace("Depends on: contract\n\n### Tests first", "Depends on: contract, nowhere\n\n### Tests first")
    .replace("- [ ] T005 [frontend-engineer] Add the Export button (R2)\n      Files: `src/components/ExportButton.tsx`", "- [ ] T005 [backend-engineer] Add the Export button (R2)\n      Files: `src/server/export/csv.ts`")
    .replace("Depends on: backend, frontend", "Depends on: backend");
  const dir = slicedFolder(root, broken);
  const result = run("spec-lint.mjs", [dir]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /slice "backend" depends on "nowhere", which is not a slice/);
  assert.match(result.stdout, /T005 is for backend-engineer, but slice "frontend" is owned by frontend-engineer/);
  assert.match(result.stdout, /src\/server\/export\/csv\.ts is in more than one slice \(backend, frontend\)/);
  assert.match(result.stdout, /slice "integration" closes the change .* doesn't wait for frontend/);
  assert.match(result.stdout, /no "Merge:" line/);
});

test("spec-lint: loops, a first slice that waits, a task outside slices, and a missing contract", () => {
  const root = copyFixture("spec-repo");
  const broken = SLICED.replace("Depends on: none", "Depends on: integration").replace(
    "## Slice: contract",
    "- [ ] T000 [backend-engineer] Stray (R1)\n      Files: `src/server/export/stray.ts`\n\n## Slice: contract",
  );
  const dir = path.join(root, CHANGE);
  writeFileSync(path.join(dir, "tasks.md"), broken);
  const result = run("spec-lint.mjs", [dir]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /is in a dependency loop/);
  assert.match(result.stdout, /the first slice \("contract"\) must depend on nothing/);
  assert.match(result.stdout, /T000 is outside every slice/);
  assert.match(result.stdout, /design\.md needs a "## Contracts" section/);
});

test("slices: state comes from git, not a status table", () => {
  const root = gitFixture("spec-repo");
  slicedFolder(root);
  commit(root, {}, "slice the change");
  // The integration branch carries the spec; the contract slice merged into it.
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  const tasks = path.join(root, CHANGE, "tasks.md");
  commit(root, { "src/server/export/types.ts": "export type ExportRow = string[];\n" }, "contract");
  writeFileSync(tasks, readFileSync(tasks, "utf8").replace("- [ ] T001", "- [x] T001"));
  commit(root, {}, "tick contract");
  // Ben has pushed the backend slice; nobody has started the frontend.
  git(root, ["branch", "flagship/add-export-csv.backend"]);
  git(root, ["switch", "-q", "main"]);

  const out = JSON.parse(run("slices.mjs", [path.join(root, CHANGE), "--json"]).stdout);
  const state = Object.fromEntries(out.slices.map((slice) => [slice.name, slice.state]));
  assert.deepEqual(state, { contract: "merged", backend: "pushed", frontend: "ready", integration: "waiting" });
  assert.deepEqual(out.slices.find((slice) => slice.name === "integration").waitingOn, ["backend", "frontend"]);
  assert.equal(out.into, "flagship/add-export-csv");
  assert.equal(out.final.ready, false);
  const mine = JSON.parse(run("slices.mjs", [path.join(root, CHANGE), "--json", "--assignee", "@chen"]).stdout);
  assert.deepEqual(mine.slices.map((slice) => slice.name), ["frontend"]);
  assert.match(run("slices.mjs", [path.join(root, CHANGE)]).stdout, /\| frontend \| frontend-engineer \| @chen \| \(merged\) \| 0\/2 \| ready \|/);
});

test("slices: on the base, where the spec isn't yet, it is read from the integration branch on origin", () => {
  const root = gitFixture("spec-repo");
  // The spec is committed only on flagship/add-export-csv, as apply does.
  git(root, ["rm", "-rq", CHANGE]);
  commit(root, {}, "no spec on main");
  git(root, ["switch", "-qc", "flagship/add-export-csv", "HEAD~1"]);
  slicedFolder(root);
  commit(root, {}, "slice the change");
  const origin = mkdtempSync(path.join(tmpdir(), "flagship-origin-"));
  git(origin, ["init", "-q", "--bare"]);
  git(root, ["remote", "add", "origin", origin]);
  git(root, ["push", "-q", "origin", "flagship/add-export-csv", "main"]);
  git(root, ["fetch", "-q", "origin"]);
  git(root, ["switch", "-q", "main"]);
  assert.ok(!existsSync(path.join(root, CHANGE, "tasks.md")));

  const result = run("slices.mjs", ["add-export-csv", "--root", root], { cwd: root });
  assert.equal(result.code, 0, result.stderr);
  assert.match(result.stdout, /The spec isn't in this checkout; read from origin\/flagship\/add-export-csv/);
  assert.match(result.stdout, /\| contract \| backend-engineer \| @ana \|/);
  assert.equal(JSON.parse(run("slices.mjs", [path.join(root, CHANGE), "--json"], { cwd: root }).stdout).readFrom, "origin/flagship/add-export-csv");
  assert.match(run("slices.mjs", ["no-such-change", "--root", root], { cwd: root }).stderr, /no branch on origin carries specs\/changes\/no-such-change/);
});

test("slices: a change that isn't sliced says so", () => {
  const root = copyFixture("spec-repo");
  const result = run("slices.mjs", [path.join(root, CHANGE)]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /isn't split into slices/);
});

test("trace and gate keep a slice's pull request to its own files", () => {
  const root = gitFixture("spec-repo");
  slicedFolder(root);
  commit(root, {}, "slice the change");
  git(root, ["switch", "-qc", "flagship/add-export-csv"]);
  git(root, ["commit", "-q", "--allow-empty", "-m", "integration"]);
  git(root, ["switch", "-qc", "flagship/add-export-csv.backend"]);
  commit(root, {
    "src/server/export/csv.test.ts": "t\n",
    "src/server/export/csv.ts": "x\n",
    "src/components/ExportButton.tsx": "y\n",
  });
  const traced = run("trace.mjs", ["--base", "flagship/add-export-csv", "--slice", "backend", path.join(root, CHANGE)], { cwd: root });
  assert.equal(traced.code, 1);
  assert.match(traced.stdout, /slice `backend`/);
  assert.match(traced.stdout, /src\/components\/ExportButton\.tsx: belongs to T005 \(slice frontend\), not to slice backend/);
  assert.doesNotMatch(traced.stdout, /R2/, "the backend slice answers only for its own requirements");

  const gated = run("gate.mjs", ["--base", "flagship/add-export-csv", "--head-ref", "flagship/add-export-csv.backend"], { cwd: root });
  assert.match(gated.stdout, /slice `backend`/);
  assert.match(gated.stdout, /belongs to T005 \(slice frontend\)/);
});

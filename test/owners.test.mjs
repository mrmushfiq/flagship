import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "../scripts/lib/glob.mjs";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { tempRepo, run, projectMd, SAMPLE_OWNERS } from "./helpers.mjs";

test("glob: a slash-free pattern matches a file name at any depth", () => {
  const md = compile("*.md");
  assert.ok(md.test("README.md"));
  assert.ok(md.test("docs/guide/setup.md"));
  assert.ok(!md.test("docs/setup.mdx"));
});

test("glob: a pattern with a slash is anchored at the root", () => {
  const app = compile("src/app/**");
  assert.ok(app.test("src/app/page.tsx"));
  assert.ok(app.test("src/app/a/b/page.tsx"));
  assert.ok(!app.test("packages/src/app/page.tsx"));
  const routes = compile("src/app/**/route.ts");
  assert.ok(routes.test("src/app/route.ts"));
  assert.ok(routes.test("src/app/tasks/export/route.ts"));
  assert.ok(!routes.test("src/app/tasks/page.tsx"));
});

test("glob: a leading slash anchors a slash-free pattern to top-level files", () => {
  const top = compile("/*");
  assert.ok(top.test("package.json"));
  assert.ok(!top.test("src/index.ts"));
});

const OWNERS = projectMd({ owners: SAMPLE_OWNERS });

test("owners: a route handler beats the page folder it sits in", () => {
  const root = tempRepo({ "specs/project.md": OWNERS });
  const result = run("owners.mjs", ["--root", root, "src/app/tasks/page.tsx", "src/app/tasks/export/route.ts"]);
  assert.equal(result.code, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /src\/app\/tasks\/page\.tsx: frontend-engineer \(client\) via `src\/app\/\*\*`/);
  assert.match(result.stdout, /src\/app\/tasks\/export\/route\.ts: backend-engineer \(server\) via `src\/app\/\*\*\/route\.ts`/);
});

test("owners: a longer prefix beats a shorter one", () => {
  const root = tempRepo({ "specs/project.md": OWNERS });
  const result = run("owners.mjs", ["--root", root, "src/app/api/tasks/handler.ts"]);
  assert.match(result.stdout, /backend-engineer \(server\) via `src\/app\/api\/\*\*`/);
});

test("owners: a folder row beats the *.md file-name row for a README inside it", () => {
  const root = tempRepo({ "specs/project.md": OWNERS });
  const result = run("owners.mjs", ["--root", root, "src/components/README.md", "README.md"]);
  assert.match(result.stdout, /src\/components\/README\.md: frontend-engineer/);
  assert.match(result.stdout, /^README\.md: planner/m);
});

test("owners: a literal path beats every glob", () => {
  const root = tempRepo({
    "specs/project.md": projectMd({ owners: [...SAMPLE_OWNERS, ["`src/app/layout.tsx`", "ux-designer", "client"]] }),
  });
  const result = run("owners.mjs", ["--root", root, "src/app/layout.tsx"]);
  assert.match(result.stdout, /ux-designer/);
});

test("owners: two equally specific rows that match one file collide", () => {
  const root = tempRepo({
    "specs/project.md": projectMd({
      owners: [
        ["`lib/**`", "backend-engineer", "server"],
        ["`lib/**`", "frontend-engineer", "client"],
      ],
    }),
  });
  const result = run("owners.mjs", ["--root", root, "lib/a.ts"]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /collision between `lib\/\*\*` \(backend-engineer.*\) and `lib\/\*\*` \(frontend-engineer/);
});

test("owners --unowned lists files no row covers", () => {
  const root = tempRepo({
    "specs/project.md": OWNERS,
    "src/app/page.tsx": "",
    "scripts/seed.mjs": "",
  });
  const result = run("owners.mjs", ["--root", root, "--unowned"]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /unowned: scripts\/seed\.mjs/);
  assert.doesNotMatch(result.stdout, /unowned: src\/app\/page\.tsx/);
});

test("owners --explain ranks every matching row", () => {
  const root = tempRepo({ "specs/project.md": OWNERS });
  const result = run("owners.mjs", ["--root", root, "--explain", "src/app/api/export/route.ts"]);
  assert.equal(result.code, 0);
  const lines = result.stdout.split("\n");
  assert.match(lines[2], /wins `src\/app\/api\/\*\*`/);
  assert.ok(lines.some((line) => line.includes("`src/app/**/route.ts`")));
  assert.ok(lines.some((line) => line.includes("`src/app/**`")));
});

test("owners --explain takes several paths and exits 1 if any is unowned", () => {
  const root = tempRepo({ "specs/project.md": OWNERS });
  const both = run("owners.mjs", ["--root", root, "--explain", "src/app/page.tsx", "src/app/api/export/route.ts"]);
  assert.equal(both.code, 0);
  assert.match(both.stdout, /^src\/app\/page\.tsx: /m);
  assert.match(both.stdout, /^src\/app\/api\/export\/route\.ts: /m);
  const one = run("owners.mjs", ["--root", root, "--explain", "src/app/page.tsx", "nowhere/x"]);
  assert.equal(one.code, 1);
});

test("owners: unknown owner or kind is reported", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: [["`a/**`", "designer", "ui"]] }) });
  const result = run("owners.mjs", ["--root", root, "a/b"]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /unknown owner "designer"/);
  assert.match(result.stdout, /unknown kind "ui"/);
});

test("owners: no arguments is a usage error", () => {
  const root = tempRepo({ "specs/project.md": OWNERS });
  assert.equal(run("owners.mjs", ["--root", root]).code, 2);
});

test("a --root without specs/project.md is a usage error in every script", () => {
  const empty = tempRepo({ "README.md": "# x\n" });
  assert.equal(run("owners.mjs", ["--root", empty, "README.md"]).code, 2);
  assert.equal(run("owners.mjs", ["--root", empty, "--unowned"]).code, 2);
  assert.equal(run("spec-lint.mjs", ["--self-check", "--root", empty]).code, 2);
  assert.equal(run("models.mjs", ["--root", empty]).code, 2);
  const copy = path.join(empty, "copy.md");
  writeFileSync(copy, "# Copy\n");
  assert.equal(run("check-copy.mjs", [copy, "--root", empty]).code, 2);
});

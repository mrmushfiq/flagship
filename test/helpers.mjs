import { mkdtempSync, mkdirSync, writeFileSync, cpSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PLUGIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const FIXTURES = path.join(PLUGIN, "fixtures");

/** A temp folder with the given files ({ "a/b.txt": "text" }). */
export function tempRepo(files = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "flagship-"));
  writeFiles(root, files);
  return root;
}

export function writeFiles(root, files) {
  for (const [file, text] of Object.entries(files)) {
    const full = path.join(root, file);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
}

/** A temp copy of a fixture folder. */
export function copyFixture(name) {
  const root = mkdtempSync(path.join(tmpdir(), `flagship-${name}-`));
  cpSync(path.join(FIXTURES, name), root, { recursive: true });
  return root;
}

/** Runs a plugin script; returns { code, stdout, stderr }. */
export function run(script, args = [], options = {}) {
  const result = spawnSync(process.execPath, [path.join(PLUGIN, "scripts", script), ...args], {
    encoding: "utf8",
    cwd: options.cwd ?? PLUGIN,
    input: options.input,
    env: { ...process.env, ...options.env },
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

/** A specs/project.md with the given Owners rows and High-impact rows. */
export function projectMd({ owners, highImpact = [], ownerOnly = [], copySources = [], models = [], profile = null, branches = null }) {
  return [
    "# Project",
    "",
    ...(profile ? ["## Profile", `- Profile: \`${profile}\``, ""] : []),
    ...(branches ? ["## Branches", ...branches.map((line) => `- ${line}`), ""] : []),
    "## Owners",
    "Most specific pattern wins. Every file must match a row.",
    "| Pattern | Owner | Kind | Reviewers |",
    "|---|---|---|---|",
    ...owners.map(([pattern, owner, kind, reviewers = ""]) => `| ${pattern} | ${owner} | ${kind} | ${reviewers} |`),
    "",
    "## High-impact",
    "| Area | Paths | Triggers | Reviewers |",
    "|---|---|---|---|",
    ...highImpact.map(([area, paths, triggers, reviewers = ""]) => `| ${area} | ${paths} | ${triggers} | ${reviewers} |`),
    "",
    "## Owner-only commands",
    ...ownerOnly.map((command) => `- \`${command}\``),
    "",
    "## Copy sources",
    ...copySources.map((source) => `- \`${source}\``),
    "",
    "## Models",
    "| Role | Claude model | Claude effort | Copilot model | Codex model | Codex effort |",
    "|---|---|---|---|---|---|",
    ...models.map((cells) => `| ${cells.join(" | ")} |`),
    "",
  ].join("\n");
}

/** The Owners table from brief section 5.2, used by several tests. */
export const SAMPLE_OWNERS = [
  ["`src/components/**`", "frontend-engineer", "client"],
  ["`src/app/**`", "frontend-engineer", "client"],
  ["`src/app/api/**`", "backend-engineer", "server"],
  ["`src/app/**/route.ts`", "backend-engineer", "server"],
  ["`src/server/**`", "backend-engineer", "server"],
  ["`db/**`, `drizzle/**`, `prisma/**`", "backend-engineer", "data"],
  ["`Dockerfile*`, `docker-compose*.yml`, `.github/workflows/**`, `infra/**`", "backend-engineer", "infra"],
  ["`src/lib/shared/**`", "backend-engineer", "shared"],
  ["`e2e/**`", "qa-engineer", "tests"],
  ["`docs/**`, `*.md`", "planner", "docs"],
  ["`specs/**`", "planner", "specs"],
];

const GIT_ENV = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com" };

/** Runs git in a repo; throws on failure. */
export function git(root, args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", env: { ...process.env, ...GIT_ENV } });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout;
}

/** A fixture copied into a new git repo with one commit on main. */
export function gitFixture(name) {
  const root = copyFixture(name);
  git(root, ["init", "-q", "-b", "main"]);
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", "init"]);
  return root;
}

/** Writes files and commits them. */
export function commit(root, files, message = "change") {
  writeFiles(root, files);
  git(root, ["add", "-A"]);
  git(root, ["commit", "-qm", message]);
}

/** The answers an owner gives for each fixture, on top of what init detected. */
export const FIXED = {
  "nextjs-app": {
    owners: [
      { patterns: ["src/lib/**"], owner: "frontend-engineer", kind: "client" },
      { patterns: ["src/lib/auth/**"], owner: "backend-engineer", kind: "server" },
    ],
    copySources: ["src/lib/i18n/en.ts", "src/components"],
    ownerOnly: ["npm run db:migrate:prod"],
    areaRules: [{ folder: "drizzle", area: "Data model", rules: ["Generate migrations with the project's tool; never edit one already on main."] }],
  },
  monorepo: { assign: { "packages/shared/**": { owner: "backend-engineer", kind: "shared" } } },
  "docker-ci": {
    owners: [{ patterns: ["scripts/**"], owner: "backend-engineer", kind: "infra" }],
    commands: { build: "docker build ." },
    ownerOnly: ["terraform apply"],
  },
};

export function initFixture(name) {
  const root = copyFixture(name);
  const detected = JSON.parse(run("init.mjs", ["--detect", "--root", root]).stdout);
  const fixed = FIXED[name];
  const answers = { ...detected.answers, date: "2026-12-04" };
  answers.owners = answers.owners.map((row) => ({ ...row, ...(fixed.assign?.[row.patterns[0]] ?? {}) }));
  answers.owners.push(...(fixed.owners ?? []));
  answers.commands = { ...answers.commands, ...(fixed.commands ?? {}) };
  for (const key of ["copySources", "ownerOnly", "areaRules"]) if (fixed[key]) answers[key] = fixed[key];
  const answersFile = path.join(root, "..", `${path.basename(root)}.answers.json`);
  writeFileSync(answersFile, JSON.stringify(answers, null, 2));
  return { root, detected, answers, answersFile };
}


/** add-export-csv split into contract, backend, frontend and integration slices. */
export const SLICED = `# Tasks: Export tasks as CSV

Branch: \`flagship/add-export-csv\`
Merge: integration

## Slice: contract
Owner: backend-engineer
Assignee: @ana
Depends on: none

- [ ] T001 [backend-engineer] Add the export types (R1)
      Files: \`src/server/export/types.ts\`

## Slice: backend
Owner: backend-engineer
Assignee: @ben
Depends on: contract

### Tests first

- [ ] T002 [backend-engineer] Test the CSV builder (R1)
      Files: \`src/server/export/csv.test.ts\`

### Implementation

- [ ] T003 [backend-engineer] Build the CSV (R1)
      Files: \`src/server/export/csv.ts\`

## Slice: frontend
Owner: frontend-engineer
Assignee: @chen
Depends on: contract

- [ ] T004 [frontend-engineer] Test the Export button (R2)
      Files: \`src/components/ExportButton.test.tsx\`
- [ ] T005 [frontend-engineer] Add the Export button (R2)
      Files: \`src/components/ExportButton.tsx\`

## Slice: integration
Owner: qa-engineer
Depends on: backend, frontend

- [ ] T006 [qa-engineer] Run the acceptance scenarios (R1, R2)
      Files: \`e2e/export.spec.ts\`

### Close

- [ ] T007 [qa-engineer] Run the full check from \`AGENTS.md\` and record each result in the pull request
- [ ] T008 [qa-engineer] Archive the change
- [ ] T009 [qa-engineer] Update \`specs/state.md\`
      Files: \`specs/state.md\`
`;

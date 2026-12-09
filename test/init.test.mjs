import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { run, copyFixture, tempRepo, initFixture, FIXED } from "./helpers.mjs";

for (const name of Object.keys(FIXED)) {
  test(`init (${name}): after the owner's answers, every file has exactly one owner`, () => {
    const { root, answersFile } = initFixture(name);
    const dry = run("init.mjs", ["--write", answersFile, "--root", root, "--dry-run"]);
    assert.equal(dry.code, 0, dry.stdout);
    assert.match(dry.stdout, /dry run, nothing written/);
    assert.ok(!existsSync(path.join(root, "AGENTS.md")), "dry run wrote nothing");

    const result = run("init.mjs", ["--write", answersFile, "--root", root]);
    assert.equal(result.code, 0, result.stdout);
    for (const file of ["AGENTS.md", "CLAUDE.md", "specs/README.md", "specs/project.md", "specs/constitution.md", "specs/state.md", "specs/_templates/design-ux.md", "specs/recipes/README.md", ".claude/settings.json", ".github/copilot/settings.json", ".github/PULL_REQUEST_TEMPLATE.md"]) {
      assert.ok(existsSync(path.join(root, file)), `${file} written`);
    }
    const unowned = run("owners.mjs", ["--unowned", "--root", root]);
    assert.equal(unowned.code, 0, unowned.stdout);
    const self = run("spec-lint.mjs", ["--self-check", "--root", root]);
    assert.equal(self.code, 0, self.stdout);
  });
}

test("init: AGENTS.md stays under 60 lines and ends with the pointer", () => {
  const { root, answersFile } = initFixture("nextjs-app");
  run("init.mjs", ["--write", answersFile, "--root", root]);
  const agents = readFileSync(path.join(root, "AGENTS.md"), "utf8");
  assert.ok(agents.trimEnd().split("\n").length <= 60, `${agents.split("\n").length} lines`);
  assert.match(agents, /Read `specs\/state.md` for where things stand|read `specs\/state.md` for where things stand/);
  assert.match(agents, /Work goes through specs and agents: `specs\/README.md` is the process,\n`specs\/project.md` the owners, models and role notes, and this file the\nfacts every agent needs\.\n$/);
  assert.match(agents, /\| Browser tests \| `npm run test:e2e` \|/);
  assert.equal(readFileSync(path.join(root, "CLAUDE.md"), "utf8").split("\n")[0], "@AGENTS.md");
  assert.match(readFileSync(path.join(root, "drizzle", "AGENTS.md"), "utf8"), /never edit one already on main/);
});

test("init: settings merge keeps the owner's keys and adds the plugin", () => {
  const { root, answersFile } = initFixture("nextjs-app");
  mkdirSync(path.join(root, ".claude"), { recursive: true });
  writeFileSync(
    path.join(root, ".claude", "settings.json"),
    JSON.stringify({ model: "sonnet", permissions: { allow: ["Bash(make *)"], deny: ["Bash(git push --force *)"] } }),
  );
  run("init.mjs", ["--write", answersFile, "--root", root]);
  const settings = JSON.parse(readFileSync(path.join(root, ".claude", "settings.json"), "utf8"));
  assert.equal(settings.model, "sonnet");
  assert.equal(settings.permissions.allow[0], "Bash(make *)");
  assert.deepEqual(settings.permissions.deny, ["Bash(git push --force *)"], "the owner's own deny rule stays; init adds none");
  assert.ok(settings.permissions.ask.includes("Bash(npm run db:migrate:prod*)"));
  assert.ok(settings.permissions.ask.includes("Read(./.env)"));
  assert.ok(settings.permissions.ask.includes("Bash(git push * main)"));
  const ledger = JSON.parse(readFileSync(path.join(root, ".flagship", "claude-ask.json"), "utf8")).ask;
  assert.ok(ledger.includes("Bash(npm run db:migrate:prod*)") && ledger.includes("Bash(git push * main)"), "init lists the ask rules it manages");
  assert.ok(!ledger.includes("Read(./.env)"));
  assert.equal(run("settings.mjs", ["--root", root]).code, 0, "in step right after init");
  assert.deepEqual(settings.enabledPlugins, { "flagship@flagship": true });
  assert.deepEqual(settings.extraKnownMarketplaces.flagship.source, { source: "github", repo: "mrmushfiq/flagship" });
  const copilot = JSON.parse(readFileSync(path.join(root, ".github", "copilot", "settings.json"), "utf8"));
  assert.deepEqual(copilot.enabledPlugins, { "flagship@flagship": true });
});

test("init: an existing AGENTS.md is kept, with a proposed version to merge; CLAUDE.md gains the import", () => {
  const { root, answersFile } = initFixture("docker-ci");
  writeFileSync(path.join(root, "AGENTS.md"), "# Ledgerline\n\nOur own notes.\n");
  writeFileSync(path.join(root, "CLAUDE.md"), "Use uv, not pip.\n");
  const result = run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.match(result.stdout, /keep {3}AGENTS\.md \(exists; merge the proposed text from (.+)\)/);
  const proposed = result.stdout.match(/merge the proposed text from (.+)\)/)[1];
  assert.match(readFileSync(proposed, "utf8"), /Start here/);
  assert.equal(readFileSync(path.join(root, "AGENTS.md"), "utf8"), "# Ledgerline\n\nOur own notes.\n");
  assert.equal(readFileSync(path.join(root, "CLAUDE.md"), "utf8"), "@AGENTS.md\n\nUse uv, not pip.\n");
});

test("init: .gitignore gains the agents' worktree folder, once, keeping what's there", () => {
  const { root, answersFile } = initFixture("docker-ci");
  writeFileSync(path.join(root, ".gitignore"), "node_modules/");
  const result = run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.match(result.stdout, /merge  \.gitignore: adds \.claude\/worktrees\//);
  assert.equal(readFileSync(path.join(root, ".gitignore"), "utf8"), "node_modules/\n\n# Flagship: agents' git worktrees (Claude Code)\n.claude/worktrees/\n");
  run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.equal(readFileSync(path.join(root, ".gitignore"), "utf8").match(/\.claude\/worktrees\//g).length, 1);
});

test("init: running it twice changes nothing the second time", () => {
  const { root, answersFile } = initFixture("monorepo");
  run("init.mjs", ["--write", answersFile, "--root", root]);
  const second = run("init.mjs", ["--write", answersFile, "--root", root]);
  assert.doesNotMatch(second.stdout, /create|merge |change /);
});

test("init: answers with an unassigned shared package are refused", () => {
  const root = copyFixture("monorepo");
  const detected = JSON.parse(run("init.mjs", ["--detect", "--root", root]).stdout);
  const file = path.join(tempRepo(), "answers.json");
  writeFileSync(file, JSON.stringify(detected.answers));
  const result = run("init.mjs", ["--write", file, "--root", root]);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /packages\/shared\/\*\*\) needs an owner role/);
  assert.match(detected.questions[0], /Who owns packages\/shared\/\*\* \(shared\)\?/);
});

test("init --detect: proposes Money only when billing code exists", () => {
  const root = copyFixture("nextjs-app");
  const money = (dir) => JSON.parse(run("init.mjs", ["--detect", "--root", dir]).stdout).answers.highImpact.find((a) => a.area === "Money");
  assert.equal(money(root).selected, false);
  mkdirSync(path.join(root, "src", "lib", "billing"), { recursive: true });
  writeFileSync(path.join(root, "src", "lib", "billing", "plans.ts"), "export {};\n");
  assert.equal(money(root).selected, true);
  assert.deepEqual(money(root).paths, ["src/lib/billing/**"]);
});

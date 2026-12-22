import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { run, tempRepo, projectMd, SAMPLE_OWNERS } from "./helpers.mjs";

const settingsOf = (root) => JSON.parse(readFileSync(path.join(root, ".claude/settings.json"), "utf8"));

function repo({ branches, ownerOnly, deny = [], ask = [], ledger, oldLedger }) {
  return tempRepo({
    "specs/project.md": projectMd({ owners: SAMPLE_OWNERS, branches, ownerOnly }),
    ".claude/settings.json": JSON.stringify({ permissions: { allow: ["Bash(rg *)"], ask, deny } }, null, 2),
    ...(ledger ? { ".flagship/claude-ask.json": JSON.stringify({ ask: ledger }) } : {}),
    ...(oldLedger ? { ".flagship/claude-deny.json": JSON.stringify({ deny: oldLedger }) } : {}),
  });
}

test("settings.mjs: ask rules follow specs/project.md; entries Flagship didn't write are kept", () => {
  const old = ["Bash(git push * main)", "Bash(git push * *:main)", "Bash(git push * *:refs/heads/main)", "Bash(terraform apply*)"];
  const root = repo({
    branches: ["Pull requests go to: `main`", "Protected: `main`, `staging`"],
    ownerOnly: ["npm run deploy"],
    deny: ["Read(./.env)", "Bash(my own rule)"],
    ask: ["Bash(my own question)", ...old],
    ledger: old,
  });

  const check = run("settings.mjs", ["--root", root]);
  assert.equal(check.code, 1);
  assert.match(check.stdout, /missing: Bash\(git push \* staging\)/);
  assert.match(check.stdout, /missing: Bash\(npm run deploy\*\)/);
  assert.match(check.stdout, /stale: Bash\(terraform apply\*\)/);
  assert.match(run("spec-lint.mjs", ["--self-check", "--root", root]).stdout, /note: \.claude\/settings\.json has \d+ \w+ rules out of step/);

  const write = run("settings.mjs", ["--write", "--root", root]);
  assert.equal(write.code, 0, write.stderr);
  const { ask, deny, allow } = settingsOf(root).permissions;
  assert.deepEqual(deny, ["Read(./.env)", "Bash(my own rule)"], "the owner's own deny rules stay: their choice");
  assert.ok(ask.includes("Bash(my own question)"));
  assert.ok(ask.includes("Bash(git push * *:refs/heads/staging)"));
  assert.ok(ask.includes("Bash(npm run deploy*)"));
  assert.ok(!ask.includes("Bash(terraform apply*)"), "a command no longer owner-only is no longer asked about");
  assert.deepEqual(allow, ["Bash(rg *)"]);
  assert.ok(JSON.parse(readFileSync(path.join(root, ".flagship/claude-ask.json"), "utf8")).ask.includes("Bash(npm run deploy*)"));

  assert.equal(run("settings.mjs", ["--root", root]).code, 0);
  assert.doesNotMatch(run("spec-lint.mjs", ["--self-check", "--root", root]).stdout, /note:/);
});

test("settings.mjs: deny rules Flagship 0.1.0 wrote move to ask, so nobody is locked out", () => {
  const written = ["Read(./.env)", "Read(**/.env)", "Bash(cat .env*)", "Bash(git push --force *)", "Bash(git push * main)", "Bash(npm run deploy*)"];
  const root = repo({ ownerOnly: ["npm run deploy"], deny: [...written, "Bash(my own rule)"], oldLedger: ["Bash(git push * main)", "Bash(npm run deploy*)"] });
  const check = run("settings.mjs", ["--root", root]);
  assert.equal(check.code, 1);
  assert.match(check.stdout, /deny, should ask: Bash\(git push \* main\)/);
  assert.equal(run("settings.mjs", ["--write", "--root", root]).code, 0);
  const { ask, deny } = settingsOf(root).permissions;
  assert.deepEqual(deny, ["Bash(my own rule)"]);
  for (const entry of written) assert.ok(ask.includes(entry), `${entry} is now an ask rule`);
  assert.ok(!existsSync(path.join(root, ".flagship/claude-deny.json")), "the old ledger is replaced");
  assert.equal(run("settings.mjs", ["--root", root]).code, 0);
});

test("settings.mjs: no settings file, nothing to do; bad flags are a usage error", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) });
  const result = run("settings.mjs", ["--root", root]);
  assert.equal(result.code, 0);
  assert.match(result.stdout, /nothing to keep in step/);
  assert.ok(!existsSync(path.join(root, ".flagship/claude-ask.json")));
  assert.equal(run("settings.mjs", ["--bogus", "--root", root]).code, 2);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { run, tempRepo, projectMd, SAMPLE_OWNERS } from "./helpers.mjs";

const settingsOf = (root) => JSON.parse(readFileSync(path.join(root, ".claude/settings.json"), "utf8"));

function repo({ branches, ownerOnly, deny, ledger }) {
  return tempRepo({
    "specs/project.md": projectMd({ owners: SAMPLE_OWNERS, branches, ownerOnly }),
    ".claude/settings.json": JSON.stringify({ permissions: { allow: ["Bash(rg *)"], deny } }, null, 2),
    ...(ledger ? { ".flagship/claude-deny.json": JSON.stringify({ deny: ledger }) } : {}),
  });
}

test("settings.mjs: deny rules follow specs/project.md; entries Flagship didn't write are kept", () => {
  const old = ["Bash(git push * main)", "Bash(git push * *:main)", "Bash(git push * *:refs/heads/main)", "Bash(terraform apply*)"];
  const root = repo({
    branches: ["Pull requests go to: `main`", "Protected: `main`, `staging`"],
    ownerOnly: ["npm run deploy"],
    deny: ["Read(./.env)", "Bash(my own rule)", ...old],
    ledger: old,
  });

  const check = run("settings.mjs", ["--root", root]);
  assert.equal(check.code, 1);
  assert.match(check.stdout, /missing: Bash\(git push \* staging\)/);
  assert.match(check.stdout, /missing: Bash\(npm run deploy\*\)/);
  assert.match(check.stdout, /stale: Bash\(terraform apply\*\)/);
  assert.match(run("spec-lint.mjs", ["--self-check", "--root", root]).stdout, /note: \.claude\/settings\.json has \d+ deny rules out of step/);

  const write = run("settings.mjs", ["--write", "--root", root]);
  assert.equal(write.code, 0, write.stderr);
  const deny = settingsOf(root).permissions.deny;
  assert.ok(deny.includes("Bash(my own rule)") && deny.includes("Read(./.env)"), "the owner's own rules stay");
  assert.ok(deny.includes("Bash(git push * *:refs/heads/staging)"));
  assert.ok(deny.includes("Bash(npm run deploy*)"));
  assert.ok(!deny.includes("Bash(terraform apply*)"), "a command no longer owner-only is no longer denied");
  assert.deepEqual(settingsOf(root).permissions.allow, ["Bash(rg *)"]);
  assert.ok(JSON.parse(readFileSync(path.join(root, ".flagship/claude-deny.json"), "utf8")).deny.includes("Bash(npm run deploy*)"));

  assert.equal(run("settings.mjs", ["--root", root]).code, 0);
  assert.doesNotMatch(run("spec-lint.mjs", ["--self-check", "--root", root]).stdout, /note:/);
});

test("settings.mjs: no settings file, nothing to do; bad flags are a usage error", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }) });
  const result = run("settings.mjs", ["--root", root]);
  assert.equal(result.code, 0);
  assert.match(result.stdout, /nothing to keep in step/);
  assert.ok(!existsSync(path.join(root, ".flagship/claude-deny.json")));
  assert.equal(run("settings.mjs", ["--bogus", "--root", root]).code, 2);
});

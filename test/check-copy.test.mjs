import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { run, tempRepo, projectMd, SAMPLE_OWNERS } from "./helpers.mjs";

const COPY = `# Copy: Export tasks

## Strings

| Where (i18n key or file and field) | Text |
|---|---|
| \`tasks.export\` | Export as CSV |
| \`tasks.exportHelp\` | Your file has one row per task, in the order you see them. |
| \`tasks.empty\` | Nothing to export yet. |

## Long text

### Help page

Exports include every task you can see, done or not.

1. **Can I import the file back?**
   Not yet.

## Example data

| Name | Value |
|---|---|
| Example task | Water the plants |

## Sources

| Claim | Source (primary) | Checked |
|---|---|---|
`;

function repo(files) {
  return tempRepo({
    "specs/project.md": projectMd({ owners: SAMPLE_OWNERS, copySources: ["src/lib/i18n/en.ts", "src/components", "content"] }),
    "specs/changes/add-export/copy.md": COPY,
    ...files,
  });
}

const check = (root) => run("check-copy.mjs", [path.join(root, "specs/changes/add-export/copy.md")]);

const GOOD = {
  "src/lib/i18n/en.ts": [
    "export const en = {",
    '  "tasks.export": "Export as CSV",',
    "  \"tasks.exportHelp\": 'Your file has one row per task, in the order you see them.',",
    '  "tasks.empty": "Nothing to export yet.",',
    "};",
  ].join("\n"),
  "src/components/Help.tsx": [
    "export function Help() {",
    "  return (",
    "    <section>",
    "      <p>",
    "        Exports include every task you can see,{\" \"}",
    "        done or not.",
    "      </p>",
    "      <h3>Can I import the file back?</h3>",
    "      <p>Not yet.</p>",
    "    </section>",
    "  );",
    "}",
  ].join("\n"),
};

test("check-copy: passes when every approved string ships", () => {
  const result = check(repo(GOOD));
  assert.equal(result.code, 0, result.stdout + result.stderr);
  assert.match(result.stdout, /All 6 approved strings/);
});

test("check-copy: reports a changed string with its closest match", () => {
  const root = repo({ ...GOOD, "src/lib/i18n/en.ts": GOOD["src/lib/i18n/en.ts"].replace("Nothing to export yet.", "Nothing to export.") });
  const result = check(root);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /- "Nothing to export yet\."/);
  assert.match(result.stdout, /closest: "Nothing to export\." \(src\/lib\/i18n\/en\.ts:4\)/);
});

test("check-copy: normalizes escapes and entities, not wording", () => {
  const root = repo({
    ...GOOD,
    "src/lib/i18n/en.ts": GOOD["src/lib/i18n/en.ts"].replace("Export as CSV", "Export\\u0020as&nbsp;CSV"),
  });
  assert.equal(check(root).code, 0);
});

test("check-copy: a string that only appears in a test file does not count", () => {
  const root = repo({
    ...GOOD,
    "src/lib/i18n/en.ts": GOOD["src/lib/i18n/en.ts"].replace("Export as CSV", "Download"),
    "src/components/Export.test.tsx": 'expect(button).toHaveText("Export as CSV")',
  });
  assert.equal(check(root).code, 1);
});

test("check-copy: example data is not copy to check", () => {
  const result = check(repo(GOOD));
  assert.doesNotMatch(result.stdout, /Water the plants/);
});

test("check-copy: no Copy sources is a usage error with the fix", () => {
  const root = tempRepo({ "specs/project.md": projectMd({ owners: SAMPLE_OWNERS }), "copy.md": COPY });
  const result = run("check-copy.mjs", [path.join(root, "copy.md")]);
  assert.equal(result.code, 2);
  assert.match(result.stderr, /lists no "## Copy sources"/);
});

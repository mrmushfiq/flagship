import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PLUGIN } from "./helpers.mjs";

// Copilot parses frontmatter as strict YAML and drops a file that fails;
// Claude Code is lenient. These are the plain-scalar rules that bit us.
function problems(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!block) return ["no frontmatter"];
  const found = [];
  for (const line of block[1].split("\n")) {
    const match = line.match(/^([\w-]+):\s*(.*)$/);
    if (!match) continue;
    const value = match[2];
    if (value === "" || /^["'[]/.test(value)) continue;
    if (/: |:$/.test(value)) found.push(`${match[1]}: unquoted value contains ": "`);
    if (/ #/.test(value)) found.push(`${match[1]}: unquoted value contains " #"`);
    if (/^[@`|>*&!%{?,-]/.test(value) && !/^-?\d/.test(value)) found.push(`${match[1]}: unquoted value starts with a YAML indicator`);
  }
  return found;
}

const sources = [
  ...readdirSync(path.join(PLUGIN, "agents")).map((f) => path.join("agents", f)),
  ...readdirSync(path.join(PLUGIN, "skills")).map((d) => path.join("skills", d, "SKILL.md")),
  ...readdirSync(path.join(PLUGIN, "com.github.copilot", "agents")).map((f) => path.join("com.github.copilot", "agents", f)),
];

test("frontmatter: every agent and skill parses as strict YAML", () => {
  for (const file of sources) assert.deepEqual(problems(readFileSync(path.join(PLUGIN, file), "utf8")), [], file);
});

test("frontmatter check catches what Copilot rejected", () => {
  assert.equal(problems("---\nname: x\ndescription: owned by a: b\n---\n").length, 1);
  assert.equal(problems("---\nargument-hint: <a \"b: c\">\n---\n").length, 1);
  assert.equal(problems("---\nargument-hint: '<a \"b: c\">'\n---\n").length, 0);
});

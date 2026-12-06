// Parses a change folder: specs/changes/<id>/ with proposal.md, spec deltas,
// design.md, tasks.md and copy.md.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { section, table, codeSpans, unquote } from "./markdown.mjs";

export function loadChange(folder) {
  const read = (name) => {
    const file = path.join(folder, name);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  };
  const proposalText = read("proposal.md");
  const tasksText = read("tasks.md");
  const designText = read("design.md");
  const copyText = read("copy.md");
  return {
    folder,
    id: path.basename(folder).replace(/^\d{4}-\d{2}-\d{2}-/, ""),
    title: proposalText?.match(/^# (.+)$/m)?.[1].trim() ?? null,
    proposal: proposalText === null ? null : parseProposal(proposalText),
    specs: listSpecFiles(folder).map((file) => parseSpec(file, readFileSync(file, "utf8"))),
    tasks: tasksText === null ? null : parseTasks(tasksText),
    design: designText === null ? null : parseDesign(designText),
    copy: copyText === null ? null : parseCopy(copyText),
    markdownFiles: listMarkdown(folder),
  };
}

/** The change id a repo path belongs to, open or archived, or null. */
export function changeIdOf(file) {
  const match = file.match(/^specs\/changes\/(?:archive\/\d{4}-\d{2}-\d{2}-)?([^/]+)\/(.+)$/);
  if (!match || match[1] === "archive" || match[1].startsWith(".")) return null;
  return match[1];
}

export function parseProposal(text) {
  const lines = text.split("\n");
  const find = (label) => {
    const i = lines.findIndex((line) => line.includes(`**${label}:**`));
    if (i === -1) return null;
    return { value: lines[i].split(`**${label}:**`)[1].trim(), line: i + 1 };
  };
  const tier = find("Tier");
  const status = find("Status");
  const copy = find("Copy");
  const models = find("Models");
  const target = find("Pull request into");
  return {
    tier: tier ? Number(tier.value.match(/\d/)?.[0] ?? NaN) : null,
    tierLine: tier?.line ?? null,
    tierText: tier?.value ?? null,
    status: status?.value ?? null,
    approved: status ? /^Approved\b/i.test(status.value) : false,
    copy: copy ? /^yes\b/i.test(copy.value) : false,
    copyLine: copy?.line ?? null,
    // The branch this change's pull request targets, when not the repo's base.
    target: target ? target.value.replace(/`/g, "").match(/^[\w./-]+/)?.[0] ?? null : null,
    models: models ? parseModelEscalations(models.value) : {},
    modelsLine: models?.line ?? null,
  };
}

/** "backend-engineer: opus high; architect: fable" -> { role: { model, effort } } */
export function parseModelEscalations(value) {
  const result = {};
  if (/^none\b/i.test(value) || value === "") return result;
  for (const part of value.split(";")) {
    const match = part.trim().match(/^`?([\w-]+)`?\s*:\s*`?([\w.-]+)`?(?:\s+`?(low|medium|high|xhigh|max)`?)?/);
    if (match) result[match[1]] = { model: match[2], effort: match[3] ?? null };
  }
  return result;
}

function parseSpec(file, text) {
  const lines = text.split("\n");
  const requirements = [];
  let current = null;
  let scenario = null;
  lines.forEach((line, i) => {
    const req = line.match(/^### R(\d+)\. Requirement: (.+)$/);
    if (req) {
      current = { number: Number(req[1]), name: req[2].trim(), line: i + 1, scenarios: [] };
      requirements.push(current);
      scenario = null;
      return;
    }
    if (/^#{1,3} /.test(line)) {
      current = null;
      scenario = null;
      return;
    }
    const sc = line.match(/^#### Scenario: (.+)$/);
    if (sc && current) {
      scenario = { name: sc[1].trim(), line: i + 1, given: false, when: false, then: false };
      current.scenarios.push(scenario);
      return;
    }
    if (scenario) {
      if (/\*\*GIVEN\*\*/.test(line)) scenario.given = true;
      if (/\*\*WHEN\*\*/.test(line)) scenario.when = true;
      if (/\*\*THEN\*\*/.test(line)) scenario.then = true;
    }
  });
  return { file, requirements };
}

export function parseTasks(text) {
  const lines = text.split("\n");
  const tasks = [];
  let closing = false;
  let current = null;
  lines.forEach((line, i) => {
    const heading = line.match(/^## (.+)$/);
    if (heading) {
      closing = heading[1].trim().toLowerCase() === "close";
      current = null;
      return;
    }
    const task = line.match(/^- \[([ xX])\] (T\d+)\s+(.*)$/);
    if (task) {
      const rest = task[3];
      const role = rest.match(/\[([a-z][a-z-]+)\]/)?.[1] ?? null;
      const refs = [...rest.matchAll(/\(([^)]*)\)/g)]
        .flatMap((match) => [...match[1].matchAll(/\bR(\d+)\b/g)].map((ref) => Number(ref[1])));
      current = {
        id: task[2],
        number: Number(task[2].slice(1)),
        done: task[1] !== " ",
        role,
        parallel: /\[P\]/.test(rest),
        refs,
        files: [],
        filesLine: null,
        closing,
        line: i + 1,
        text: rest,
      };
      tasks.push(current);
      return;
    }
    const files = line.match(/^\s+Files:\s*(.+)$/);
    if (files && current) {
      current.files.push(...codeSpans(files[1]));
      current.filesLine = i + 1;
    }
  });
  return { tasks };
}

function parseDesign(text) {
  const lines = text.split("\n");
  const check = section(text, "Constitution check");
  const constitution = check
    ? {
        line: check.startLine,
        rows: (table(check.lines, check.firstLine)?.rows ?? [])
          .map((row) => ({ article: articleOf(row.cells[0] ?? ""), cell: row.cells[0] ?? "", line: row.line }))
          .filter((row) => row.cell !== ""),
      }
    : null;
  const plan = section(text, "Test plan");
  const exceptions = section(text, "Ownership exceptions");
  const planRows = plan ? table(plan.lines, plan.firstLine)?.rows ?? [] : [];
  return {
    constitution,
    // "R1 / <scenario>" | `<test file>` | <test name> | <kind>
    testPlan: planRows
      .map((row) => ({
        requirement: Number((row.cells[0] ?? "").match(/^R(\d+)\b/)?.[1] ?? NaN),
        scenario: (row.cells[0] ?? "").replace(/^R\d+\s*\/\s*/, "").trim(),
        file: unquote(row.cells[1] ?? ""),
        name: row.cells[2] ?? "",
        kind: row.cells[3] ?? "",
        line: row.line,
      }))
      .filter((row) => row.file || !Number.isNaN(row.requirement)),
    // The first column of the test plan: "R1 / <scenario name>".
    testPlanText: plan ? (table(plan.lines, plan.firstLine)?.rows ?? []).map((row) => row.cells[0] ?? "").join("\n") : null,
    testPlanLine: plan?.startLine ?? null,
    exceptions: exceptions
      ? (table(exceptions.lines, exceptions.firstLine)?.rows ?? []).map((row) => ({
          file: unquote(row.cells[0] ?? ""),
          role: unquote(row.cells[1] ?? ""),
          line: row.line,
        }))
      : [],
    lineCount: lines.length,
  };
}

/** "II", "II. Tests first", "Art. II", "Article II" -> "II" */
function articleOf(cell) {
  return cell.replace(/^(Art\.|Article)\s*/i, "").match(/^([IVXLCDM]+)\b/)?.[1] ?? null;
}

function parseCopy(text) {
  const sources = section(text, "Sources");
  const rows = sources ? table(sources.lines, sources.firstLine)?.rows ?? [] : [];
  return {
    sources: rows.map((row) => ({ claim: row.cells[0] ?? "", source: row.cells[1] ?? "", line: row.line })),
  };
}

function listSpecFiles(folder) {
  const specsDir = path.join(folder, "specs");
  if (!existsSync(specsDir)) return [];
  return listMarkdown(specsDir).filter((file) => path.basename(file) === "spec.md");
}

function listMarkdown(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return listMarkdown(full);
    return name.endsWith(".md") ? [full] : [];
  });
}

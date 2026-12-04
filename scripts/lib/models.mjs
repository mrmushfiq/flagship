// Model and effort resolution (README "Roles and models").
// First match wins: this change, this repo, Flagship's default.

import { BUILDERS, ROLES, impactAreas } from "./project.mjs";

export const CLAUDE_ALIASES = ["opus", "sonnet", "haiku", "fable"];
/** The ids the aliases point at today. Agent files pin these. */
export const CURRENT_IDS = {
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
  fable: "claude-fable-5-2",
};
export const CLAUDE_EFFORTS = ["low", "medium", "high", "xhigh", "max"];
export const CODEX_EFFORTS = ["low", "medium", "high", "xhigh", "max", "ultra"];
export const MODEL_ROWS = [...ROLES, "default", "builder (high-impact)"];

/** Flagship's defaults. test/models.test.mjs checks they match agents/*.md. */
export const DEFAULTS = {
  planner: { model: "claude-opus-5-5", effort: "medium" },
  "content-writer": { model: "claude-opus-5-5", effort: "medium" },
  "ux-designer": { model: "claude-opus-5-5", effort: "high" },
  architect: { model: "claude-opus-5-5", effort: "high" },
  "frontend-engineer": { model: "claude-sonnet-5-5", effort: "high" },
  "backend-engineer": { model: "claude-sonnet-5-5", effort: "high" },
  "qa-engineer": { model: "claude-sonnet-5-5", effort: "medium" },
  "code-reviewer": { model: "claude-opus-5-5", effort: "medium" },
  "doc-sync": { model: "claude-haiku-5-5", effort: "low" },
};

/** Read-only roles: no file edits. Generated files say so where tools can't. */
export const READ_ONLY = ["architect", "code-reviewer", "doc-sync"];

export function claudeFamily(value) {
  if (CLAUDE_ALIASES.includes(value)) return value;
  return value.match(/^claude-(opus|sonnet|haiku|fable)-\d+(?:-\d+)*$/)?.[1] ?? null;
}

export function claudeModelProblem(value) {
  if (value === "inherit" || claudeFamily(value)) return null;
  return `unknown Claude model "${value}" (use ${CLAUDE_ALIASES.join(", ")}, inherit, or a full id such as ${CURRENT_IDS.sonnet})`;
}

/** Problems in the Models table of specs/project.md. */
export function modelTableProblems(project) {
  const problems = [];
  const where = (row) => `specs/project.md:${row.line}`;
  for (const row of project.models) {
    if (!MODEL_ROWS.includes(row.role)) problems.push(`${where(row)}: unknown Models row "${row.role}"`);
    if (row.claudeModel) {
      const problem = claudeModelProblem(row.claudeModel);
      if (problem) problems.push(`${where(row)}: ${problem}`);
    }
    if (row.claudeEffort && !CLAUDE_EFFORTS.includes(row.claudeEffort)) {
      problems.push(`${where(row)}: unknown Claude effort "${row.claudeEffort}" (use ${CLAUDE_EFFORTS.join(", ")})`);
    }
    if (row.codexEffort && !CODEX_EFFORTS.includes(row.codexEffort)) {
      problems.push(`${where(row)}: unknown Codex effort "${row.codexEffort}" (use ${CODEX_EFFORTS.join(", ")})`);
    }
  }
  return problems;
}

/** The builders whose tasks in this change touch a high-impact path. */
export function highImpactBuilders(change, project) {
  const roles = new Set();
  for (const task of change?.tasks?.tasks ?? []) {
    if (!BUILDERS.includes(task.role)) continue;
    if (task.files.some((file) => impactAreas(file, project.highImpact).length > 0)) roles.add(task.role);
  }
  return roles;
}

/**
 * Resolves one role for one target.
 * target: "claude" | "copilot" | "codex"
 */
export function resolveRole(role, target, { project, change }) {
  const rows = Object.fromEntries((project?.models ?? []).map((row) => [row.role, row]));
  const highImpact = change && project ? highImpactBuilders(change, project).has(role) : false;
  const escalation = change?.proposal?.models?.[role] ?? null;
  const tier = change?.proposal?.tier ?? null;
  const fallback = DEFAULTS[role];
  const notes = [];

  const chain = (column, extra = []) => [
    ...extra,
    highImpact ? { value: rows["builder (high-impact)"]?.[column], source: "repo: builder (high-impact)" } : null,
    { value: rows[role]?.[column], source: `repo: ${role}` },
    { value: rows.default?.[column], source: "repo: default" },
  ];
  const pick = (candidates) => candidates.find((candidate) => candidate && candidate.value) ?? null;

  if (target === "claude") {
    const model = pick(chain("claudeModel", [{ value: escalation?.model, source: "change: proposal.md Models" }])) ?? {
      value: fallback.model,
      source: "default",
    };
    const tierEffort = tier === 1 ? tierOneEffort(role) : null;
    const effort = pick(
      chain("claudeEffort", [
        { value: escalation?.effort, source: "change: proposal.md Models" },
        { value: tierEffort, source: "tier 1 rule" },
      ]),
    ) ?? { value: fallback.effort, source: "default" };
    const problem = claudeModelProblem(model.value);
    return {
      model: model.value,
      effort: effort.value,
      source: { model: model.source, effort: effort.source },
      launch: { model: launchModel(model, fallback, notes), effort: effort.source === "default" ? null : effort.value },
      notes,
      problem,
    };
  }

  if (target === "copilot") {
    const model = pick(chain("copilotModel"));
    if (!model) notes.push("no Copilot model set: the agent uses the session's model");
    return { model: model?.value ?? null, source: { model: model?.source ?? "session" }, notes, problem: null };
  }

  const model = pick(chain("codexModel"));
  const effort = pick(chain("codexEffort")) ?? { value: fallback.effort, source: "default" };
  if (!model) notes.push("no Codex model set: the agent inherits the session's model");
  return {
    model: model?.value ?? null,
    effort: effort.value,
    source: { model: model?.source ?? "session", effort: effort.source },
    notes,
    problem: null,
  };
}

function tierOneEffort(role) {
  if (BUILDERS.includes(role)) return "medium";
  if (role === "code-reviewer") return "low";
  return null;
}

/**
 * What to pass as `model` when launching the agent in Claude Code.
 * The launch accepts only an alias, so a full id becomes its alias, and a
 * value from the agent file needs nothing passed.
 */
function launchModel(model, fallback, notes) {
  if (model.source === "default") return null;
  if (model.value === "inherit") {
    notes.push("inherit can't be passed at launch; the agent file's model applies");
    return null;
  }
  const family = claudeFamily(model.value);
  if (!family) return null;
  if (!CLAUDE_ALIASES.includes(model.value) && CURRENT_IDS[family] !== model.value) {
    notes.push(
      `${model.value} is pinned, but a launch takes only an alias, so it runs as "${family}" (${CURRENT_IDS[family]}). To pin it, vendor the agents (init --vendor).`,
    );
  }
  return family;
}

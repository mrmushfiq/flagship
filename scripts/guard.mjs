#!/usr/bin/env node
// PreToolUse guard for Claude Code and GitHub Copilot.
//
// Flagship never locks a person out: the guard stops the call and asks the
// person to approve it, and records who did. Hard locking is GitHub's
// branch protection. Where nobody can answer (Copilot's cloud agent, a
// headless run), the harness treats "ask" as a deny.
//
// Reads the hook input on stdin and asks before:
// - git push to main, master or a branch listed under "Protected" in the
//   "## Branches" section of specs/project.md (such as dev), in any form,
// - git push --force or -f without --force-with-lease,
// - shell commands that name a .env* file (except .env.example),
// - any command listed under "Owner-only commands" in specs/project.md,
// - file reads and writes of a .env* path (except .env.example),
// - reads, writes and commands that touch a data file (dumps, exports:
//   "Sensitive data > Data files" in specs/project.md),
// - writes and commands whose text holds a secret, or patient-like data
//   when "Patient data" is block (warn: allowed, with a warning).
//   Folders under "Sensitive data > Allowed" (fake data) are not scanned.
// Every question says what to do instead and how to get a standing exception.
//
//   node guard.mjs           PreToolUse: ask, or no decision
//   node guard.mjs --after   PostToolUse: the call ran, so if the guard
//                            asked, a person approved it. Appends an
//                            "allowed" row to the change's audit record
//                            (from the flagship/<id> branch), else to
//                            .flagship/approvals.md. Never blocks.
//
// Input formats:
// - Claude Code, and Copilot's PascalCase form: { tool_name, tool_input, cwd }
// - Copilot's camelCase form: { toolName, toolArgs, cwd } (toolArgs may be a JSON string)
//
// A question exits 0 and prints permissionDecision "ask" with the reason:
// under hookSpecificOutput for Claude Code (and VS Code), at the top level
// for Copilot CLI. Anything else prints {} (no decision).
// The guard never throws: an internal error passes the call with a
// warning, because a crashing hook denies every call in Copilot.

import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { parseBranches } from "./lib/project.mjs";
import { loadSensitive, sensitiveConfig, scanText, isAllowed, isDataFile, blockMessage } from "./lib/scan.mjs";
import { append, me, APPROVALS_HEADER } from "./record.mjs";

const ALWAYS_PROTECTED = ["main", "master"];

let quiet = false;

function main() {
  const after = process.argv.includes("--after");
  quiet = after;
  let input;
  try {
    input = JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    warn("flagship guard: could not read the hook input; allowing the call");
    allow();
    return;
  }
  try {
    const call = normalize(input);
    const reason = check(call);
    if (after) {
      if (reason) recordApproval(call, reason);
      allow();
    } else if (reason) ask(reason, call, input);
    else allow();
  } catch (error) {
    warn(`flagship guard: ${error.message}; allowing the call`);
    allow();
  }
}

/** { tool, args, cwd } from either harness's input. */
function normalize(input) {
  const camel = "toolName" in input || "toolArgs" in input;
  const tool = String((camel ? input.toolName : input.tool_name) ?? "");
  let args = camel ? input.toolArgs : input.tool_input;
  if (typeof args === "string") {
    try {
      args = JSON.parse(args);
    } catch {
      args = { command: args };
    }
  }
  return { tool, args: args ?? {}, cwd: input.cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd(), format: camel ? "copilot" : "claude" };
}

function check({ args, cwd }) {
  const root = findRoot(cwd);
  const sensitive = root ? loadSensitive(root) : sensitiveConfig("");
  const command = typeof args.command === "string" ? args.command : null;
  if (command) return checkCommand(command, cwd, root, sensitive);
  const files = pathsIn(args);
  for (const file of files) {
    if (isEnvFile(file)) return `flagship guard: ${file} may hold secrets; agents don't read or write .env files (only .env.example), so this needs your approval.`;
    const relative = repoPath(file, root ?? cwd);
    if (isDataFile(relative, sensitive)) return blockMessage("data-file", { file: relative });
  }
  const text = writtenText(args);
  if (text === null) return null;
  const file = files[0] ? repoPath(files[0], root ?? cwd) : null;
  if (file && isAllowed(file, sensitive)) return null;
  return contentBlock(text, file, sensitive);
}

/** A block message for secrets or patient data in text, or null. */
function contentBlock(text, file, sensitive) {
  const findings = scanText(text, { patient: sensitive.patient !== "off" });
  const secret = findings.find((finding) => finding.kind === "secret");
  if (secret) return blockMessage("secret", { file, rule: secret.rule });
  const patient = findings.find((finding) => finding.kind === "patient");
  if (patient && sensitive.patient === "block") return blockMessage("patient", { file, rule: patient.rule });
  if (patient && !quiet) warn(`flagship guard: warning: this looks like patient data (${patient.rule})${file ? ` in ${file}` : ""}. Use fake values (SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a date of birth in 1900). The CI gate reports it too.`);
  return null;
}

/** The new text a write or edit tool would put in a file, or null. */
function writtenText(args) {
  const keys = ["content", "new_string", "new_str", "file_text", "new_source", "text", "contents", "insert_text"];
  const parts = keys.filter((key) => typeof args[key] === "string").map((key) => args[key]);
  for (const edit of Array.isArray(args.edits) ? args.edits : []) {
    for (const key of ["new_string", "new_str", "newText", "text"]) if (typeof edit?.[key] === "string") parts.push(edit[key]);
  }
  return parts.length > 0 ? parts.join("\n") : null;
}

function repoPath(file, root) {
  const absolute = path.resolve(root, String(file));
  const relative = path.relative(root, absolute);
  return relative.startsWith("..") ? String(file) : relative.split(path.sep).join("/");
}

function checkCommand(command, cwd, root, sensitive) {
  const envFile = envFileIn(withoutWrittenText(command));
  if (envFile) return `flagship guard: the command names ${envFile}, which may hold secrets; agents don't read .env files (only .env.example), so this needs your approval.`;
  for (const word of tokenize(command)) {
    if (/^-/.test(word) || !/[./]/.test(word)) continue;
    const relative = repoPath(word, root ?? cwd);
    if (isDataFile(relative, sensitive)) return blockMessage("data-file", { file: relative });
  }
  const content = contentBlock(command, null, sensitive);
  if (content) return content;
  const branches = root ? branchesOf(root) : { base: "main", protected: new Set(ALWAYS_PROTECTED) };
  for (const segment of segments(command)) {
    const push = gitPush(segment, branches.protected);
    if (!push) continue;
    const fix = `push a flagship/<change-id> branch and open a pull request into ${branches.base}; a person merges it.`;
    if (push.force) return "flagship guard: a force push without --force-with-lease can overwrite other people's commits, so it needs your approval. Usually: use --force-with-lease on your own branch.";
    if (push.all) return "flagship guard: git push --all or --mirror would push protected branches, so it needs your approval. Usually: push your branch by name.";
    if (push.target && branches.protected.has(push.target)) return `flagship guard: pushing to ${push.target} needs your approval: it is protected (specs/project.md, Branches). Usually: ${fix}`;
    if (!push.target && branches.protected.has(currentBranch(cwd))) {
      return `flagship guard: you are on ${currentBranch(cwd)}, which is protected, so this push would update it and needs your approval. Usually: ${fix}`;
    }
  }

  if (!root) {
    if (!quiet) warn("flagship guard: no specs/project.md found, so owner-only commands are not checked");
    return null;
  }
  const normalized = squash(command);
  for (const ownerOnly of ownerOnlyCommands(root)) {
    if (ownerOnly && normalized.includes(squash(ownerOnly))) {
      return `flagship guard: "${ownerOnly}" is owner-only (specs/project.md): the owner runs it, or approves this call.`;
    }
  }
  return null;
}

/** Splits a shell command on &&, ||, ;, | and newlines. Quotes are kept simple. */
function segments(command) {
  return command.split(/&&|\|\||;|\||\n/).map((part) => part.trim()).filter(Boolean);
}

/** Parses `git ... push ...`; returns null when the segment isn't a push. */
function gitPush(segment, protectedBranches) {
  const words = tokenize(segment);
  let i = 0;
  while (i < words.length && (/^\w+=/.test(words[i]) || words[i] === "sudo" || words[i] === "command")) i++;
  if (words[i] !== "git") return null;
  i++;
  while (i < words.length && words[i].startsWith("-")) {
    i += words[i] === "-C" || words[i] === "-c" ? 2 : 1;
  }
  if (words[i] !== "push") return null;
  const rest = words.slice(i + 1);
  const flags = rest.filter((word) => word.startsWith("-"));
  const positional = rest.filter((word) => !word.startsWith("-"));
  const lease = flags.some((flag) => flag.startsWith("--force-with-lease"));
  const force =
    !lease &&
    (flags.includes("--force") || flags.some((flag) => /^-[a-zA-Z]*f[a-zA-Z]*$/.test(flag)) || positional.slice(1).some((ref) => ref.startsWith("+")));
  const all = flags.includes("--all") || flags.includes("--mirror");
  const refspecs = positional.slice(1);
  let target = null;
  for (const refspec of refspecs) {
    const destination = refspec.replace(/^\+/, "").split(":").at(-1).replace(/^refs\/heads\//, "");
    if (protectedBranches.has(destination)) {
      target = destination;
      break;
    }
    target = target ?? destination;
  }
  return { force, all, target };
}

function tokenize(segment) {
  return [...segment.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((match) => match[1] ?? match[2] ?? match[3]);
}

// A heredoc that cat or tee writes to a file: `cat > notes.md <<'EOF'`.
// Its body is text being written, not a file the command opens, so a
// file name in it (".env" in a list of secret files) isn't a read. A
// heredoc fed to anything else (bash, node, python) is still checked:
// that runs the text. The secret and patient-data scan reads the whole
// command either way.
const WRITTEN_HEREDOC = /(^|[;&|(]\s*|\n\s*)((?:cat|tee)\b[^\n;&|]*<<-?\s*(['"]?)([A-Za-z_][\w-]*)\3[^\n]*)\n[\s\S]*?\n\s*\4[ \t]*(?=\n|$)/g;

function withoutWrittenText(command) {
  return command.replace(WRITTEN_HEREDOC, (_, lead, head) => `${lead}${head}`);
}

const ENV_TOKEN = /(?:^|[\s/'"=<>:(])(\.env[\w.-]*)/g;

function envFileIn(command) {
  for (const match of command.matchAll(ENV_TOKEN)) {
    if (isEnvFile(match[1])) return match[1];
  }
  return null;
}

function isEnvFile(file) {
  const name = path.basename(String(file));
  return name.startsWith(".env") && name !== ".env.example";
}

/** Every path-like value in a tool's arguments. */
function pathsIn(args) {
  const keys = ["file_path", "path", "filePath", "notebook_path", "pattern", "paths", "file", "target_file"];
  const found = [];
  for (const key of keys) {
    const value = args[key];
    if (typeof value === "string") found.push(value);
    else if (Array.isArray(value)) found.push(...value.filter((item) => typeof item === "string"));
  }
  return found;
}

function currentBranch(cwd) {
  try {
    return execFileSync("git", ["symbolic-ref", "--short", "HEAD"], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

function findRoot(start) {
  let dir = path.resolve(start);
  for (;;) {
    if (existsSync(path.join(dir, "specs", "project.md"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/** The base and protected branches from "## Branches" in specs/project.md. */
function branchesOf(root) {
  // The same reading of "## Branches" as every other script.
  const { base, protected: listed } = parseBranches(readFileSync(path.join(root, "specs", "project.md"), "utf8"));
  return { base, protected: new Set(listed) };
}

function sectionLines(root, title) {
  const text = readFileSync(path.join(root, "specs", "project.md"), "utf8");
  const start = text.search(new RegExp(`^## ${title}\\s*$`, "m"));
  if (start === -1) return [];
  const out = [];
  for (const line of text.slice(start).split("\n").slice(1)) {
    if (/^#{1,2} /.test(line)) break;
    out.push(line);
  }
  return out;
}

function ownerOnlyCommands(root) {
  const text = readFileSync(path.join(root, "specs", "project.md"), "utf8");
  const start = text.search(/^## Owner-only commands\s*$/m);
  if (start === -1) return [];
  const body = text.slice(start).split("\n").slice(1);
  const commands = [];
  for (const line of body) {
    if (/^#{1,2} /.test(line)) break;
    const match = line.match(/^\s*[-*] `([^`]+)`/) ?? line.match(/^\s*[-*] (.+)$/);
    if (match) commands.push(match[1].trim());
  }
  return commands;
}

function squash(text) {
  return text.replace(/\s+/g, " ").trim();
}

const APPROVE =
  "Approve only if you, a person, mean it: Flagship records who approved it in the audit record. Refuse, and the agent does it the usual way.";

/**
 * Asks the person. Claude Code reads hookSpecificOutput; Copilot CLI reads
 * the top-level fields, VS Code hookSpecificOutput. Claude Code gets only
 * its own shape; the others get both.
 */
function ask(reason, call, input) {
  const text = `${reason}\n${APPROVE}`;
  const specific = { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: text } };
  const claude = call.format === "claude" && (process.env.CLAUDE_PROJECT_DIR || process.env.CLAUDE_PLUGIN_ROOT || "transcript_path" in input || "session_id" in input);
  const output = claude ? specific : call.format === "copilot" ? { permissionDecision: "ask", permissionDecisionReason: text } : { permissionDecision: "ask", permissionDecisionReason: text, ...specific };
  process.stdout.write(JSON.stringify(output) + "\n");
}

/**
 * The call ran after the guard asked, so a person approved it. The row names
 * the rule, never the command's text, which may hold the very secret.
 */
function recordApproval(call, reason) {
  const root = findRoot(call.cwd);
  if (!root) return;
  const branch = currentBranch(call.cwd);
  const match = branch?.match(/^flagship\/([a-z0-9][a-z0-9-]*)(?:\.([a-z0-9-]+))?$/);
  const changeFolder = match ? path.join(root, "specs", "changes", match[1]) : null;
  const inChange = changeFolder && existsSync(path.join(changeFolder, "proposal.md"));
  const folder = inChange ? changeFolder : path.join(root, ".flagship");
  const name = inChange ? (match[2] ? `record-${match[2]}.md` : "record.md") : "approvals.md";
  const rule = reason.split("\n")[0].replace(/^flagship guard: (stopped for approval\. )?/, "");
  const detail = `guard asked (${call.tool || "tool"}): ${rule.length > 220 ? `${rule.slice(0, 219)}…` : rule}`;
  const row = { when: new Date().toISOString().slice(0, 16).replace("T", " "), who: me(root), event: "allowed", detail, commit: "" };
  append(folder, row, name, inChange ? undefined : APPROVALS_HEADER);
}

/** No decision: the harness's normal permission rules apply. */
function allow() {
  process.stdout.write("{}\n");
}

function warn(message) {
  process.stderr.write(message + "\n");
}

main();

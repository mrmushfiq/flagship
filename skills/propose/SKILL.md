---
name: propose
description: Turn a goal into an approval-ready change. Picks the tier (asking before any shortcut), writes or delegates the change folder in specs/changes/<id>/ with only the agents the tier needs, runs spec-lint and the analyze checklist, and stops for the owner's approval. Tier 0 becomes a pull request.
argument-hint: <goal, e.g. "export the task list as CSV">
disable-model-invocation: true
---

Goal: $ARGUMENTS

You are the main session. You coordinate; agents write only what their
tier needs. `specs/README.md` is the process.

**Conventions.** Scripts: `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.mjs"`;
if that path shows unexpanded, the plugin root is two folders above this
file, or `.flagship/` in a vendored repo. Roles: launch `flagship:<role>` with the plugin, but in Copilot
launch `<role>` when `.github/agents/<role>.agent.md` exists (it
carries the repo's model); `<role>` in a vendored copy. Models (Claude Code
only): before each launch run `models.mjs --role <role> --change <folder>`
and pass `launch.model` and `launch.effort` when not null. Questions: use
your question tool (AskUserQuestion, ask_user), two to four options,
recommended first, each question standing on its own. Use plain words:
"write the spec", "your approval", never step numbers.

## 1. Read

`specs/state.md`, `specs/README.md` ("Tiers" and "Formats"),
`specs/project.md` (High-impact and Architecture), `specs/recipes/README.md`
and `specs/constitution.md`. If `specs/project.md` is missing, say Flagship
isn't set up here in one line and offer `/flagship:init`.

## 2. Pick the tier

Apply the rules in "Tiers" in order: high-impact, then tiny, then recipe,
then new. Tell the owner in one line: the tier, the rule that matched,
and what it means ("tier 2: new behavior; the planner writes a spec, two
builders, review and QA").

- **Tier 0 or 1 (a shortcut): always ask before doing anything else.**
  Say what the shortcut skips ("no spec and no agents; I open a pull
  request and you review it", or "no planner and no separate QA; one
  builder follows `<recipe>` and a quick review"). Options: the shortcut
  (recommended), write a full spec (tier 2), treat it as high-impact
  (tier 3).
- **Unsure? Ask, naming the doubt.** The goal may touch a high-impact
  area or trigger, two tiers may fit, or the recipe may not cover it all.
  ("This changes the CSV export columns. Other tools may read that file,
  which would make it a public contract. Treat it as high-impact?")
  Recommend the higher tier. Never pick the lower one silently.
- **Tier 2 or 3:** state it and carry on. Add: "Say 'tier 1' to use the
  recipe instead" when a recipe nearly fits.

Record the tier, who chose it and the date under Clarifications in
`proposal.md` (tier 0: in the pull request description). For tiers 1 to
3, add a row to Now in `specs/state.md`: change id, tier, "write the
spec", "planner" (or "you" when waiting on the owner).

If anything later shows the tier doesn't cover the change, stop and ask
to move up. Never move down without asking. A change that alters the
architecture (one of the triggers under "Architecture" in
`specs/README.md`) is never tier 0 or 1: say which trigger and move up.

**Asked to document the architecture, with no code change** ("document
the billing flow", "draft an overview from the code"): a docs-only tier-0
pull request. Launch `planner` to write or refresh the current docs in
the folder under "## Architecture" in `specs/project.md` from the code
(with "Last verified" set to today), then `architect` to check them
against the code. Fix what it finds through the planner, then open the
pull request as below. The reviewers on the docs' Owners row approve it.

## Tier 0: tiny

Run `branches.mjs` for the base. On `flagship/<change-id>` from
`origin/<base>`, make the change, run the checks it can affect (from
`AGENTS.md`), add a line under Recently merged in `specs/state.md` dated
the expected merge day, push, and open a pull request into the base
(`gh pr create --base <base>`) with the template ("tier 0", why, who
chose the shortcut). A hotfix the owner wants in `main` instead goes
into `main`, and the report reminds them to merge `main` back into the
base. Then the Next block.

## Tier 1: recipe

3. **Folder.** Write `proposal.md`, the spec delta and `tasks.md` from
   the recipe's "Tier-1 change folder" section and the last change that
   used it. Leave the facts the recipe gives the writer as blanks. No
   planner.
4. **Copy.** If words change, launch `content-writer` with the change id,
   the recipe path and the folder's absolute path. Copy the facts it
   picks into the spec and tasks.
5. **Analyze** (below). Every fact in the spec must match `copy.md`.

## Tier 2: new, and tier 3: high-impact

3. **Propose.** Launch `planner` with the goal, the decisions it comes
   from, what the owner said here, the tier and why, and the exact files
   to read, including the current design docs the change touches. Ask
   for the change folder, the design doc edits its `## Architecture`
   section names (if any), and its open questions. Tell it the
   content-writer picks facts that are about the words.
   **One pull request or slices?** When the tasks need more than one
   builder role, ask the owner: **one pull request** (recommended for one
   engineer: as today), or **slices for a team** (each engineer builds
   and reviews their part in its own pull request, in parallel once the
   contract lands). For slices, ask how half-built work stays away from
   users: **integration branch** (recommended: slices merge into
   `flagship/<id>`, then one pull request to the base; no flags needed)
   or **feature flag** (only if the repo has one; each slice merges into
   the base behind it). Optionally ask who builds each slice (GitHub
   handles). Send the answers to the planner: it writes `tasks.md` from
   `specs/_templates/tasks-sliced.md` and the Contracts section of
   `design.md`. Never slice without the owner's choice.
4. **Clarify.** Ask the owner the planner's questions. Send the answers
   back to the same planner (SendMessage in Claude Code; otherwise launch
   it again with the answers) and have it record them.
5. **Copy and visual, in parallel.** If words change, launch
   `content-writer` for `copy.md`. If the look changes, launch
   `ux-designer` for `design-ux.md`, with the folder's absolute path. If
   it renders directions, ask the owner to pick one first.
6. **Analyze** (below). For tier 3, and for any change whose `design.md`
   lists design docs under `## Architecture`, also launch `architect` on
   the folder: it checks the edited docs and diagrams against the code
   and the design.
   If a tier-3 task's files are in a security area and a deployment path
   (`## Deployment` in `specs/project.md`; spec-lint says "no ## Threat
   model" when they are), launch `security-reviewer` on the folder at the
   same time. It is read-only: paste the `## Threat model` it returns into
   `design.md` yourself, word for word, and record its findings
   (`F<n>`) in `record.md`.
   For a tier-3 builder, `propose` writes the `builder (high-impact)`
   model into Impact → Models for the owner to approve with the spec.

## Analyze

Run `spec-lint.mjs specs/changes/<id>`. Send each finding to whoever
wrote that file and rerun until it passes. Then check only what the
script can't, from the checklist in `specs/README.md`: scenarios are
testable, the Constitution check is true, nothing contradicts a living
spec, a decision or another open change, every user-facing string is in
`copy.md`, and the change fits one pull request. If spec-lint fails in a
way you can fix yourself, say what failed in one line and offer to fix
it.

## Show the owner and ask (tiers 1 to 3)

One screen:
- the tier and why, the change id and folder path,
- where the pull request goes: "pull request into `<target>`", from
  proposal.md's "Pull request into" (the repo's base unless the owner
  chose another, such as `main` for a hotfix; record that choice there
  and under Clarifications),
- what will change, as a short list,
- every word of `copy.md` in full (the owner approves copy by reading
  it),
- the requirements with their scenarios, briefly,
- the tasks by role, and the model and effort each builder will run on,
  copied from `models.mjs --change <folder>` (each role's `model` and
  `effort`), never worked out by hand. If you or the owner want a builder
  on another model, write it in proposal.md's Models so `models.mjs`
  resolves it, and run it again; for a sliced change, the
  slices with owner, assignee and what each waits for, and the merge
  mode (integration branch or flag),
- the architecture: "No change", or each design doc the change edits as
  its diff (`git diff -- <doc>`, or the whole text of a new doc) and each
  new decision record, so the owner approves the actual words and
  diagrams,
- the spec-lint result and any architect findings,
- for a change with a threat model: the deployment types, the checklist
  items marked `finding`, and that a person signs the threat model off by
  approving (the security reviewer never does).

Update the change's row in `specs/state.md` to "your approval". Then ask:
- **Approve** (recommended): set `**Status:** Approved <date>
  by owner` in `proposal.md`, record it (`record.mjs <folder> --event
  approved --detail "spec, tier <n>" --who me`, which names the owner by
  their GitHub login and adds the spec's fingerprint, so the gate fails if
  the spec changes after this), set each decision record the change adds
  to `**Status:** Accepted`. Then tell the owner to type
  `/flagship:apply <id>` to start the build: only a person can start
  it, so never say you will. Approval covers building, the pull request
  and its review.
- **Change something**: make the change through whoever wrote the file,
  rerun Analyze, and ask again.
- **Stop for now**: the change stays in `specs/state.md` as waiting on
  the owner. Its design doc edits stay uncommitted in the working tree
  with the folder.

Any edit to the folder, or to a design doc it lists, after approval sets
Status back to Draft, except the audit record (`record*.md`), which the
skills append to.

Don't commit anything for tiers 1 to 3 here. Don't start building
without the approval.

## Next

End with three lines: where things stand in plain words, what the owner
needs to decide (if anything), and one recommended next action as a
ready-to-run command, plus at most two alternatives.

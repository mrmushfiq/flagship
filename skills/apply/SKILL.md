---
name: apply
description: Build an owner-approved change from specs/changes/<id>/ with the checks its tier needs. Commits the spec to flagship/<id>, runs the builders to open a pull request, runs the copy check, review and (tiers 2 and 3) QA and the visual critique, reports, and asks which findings to fix. Never merges.
argument-hint: <change-id> [--slice <name>]
disable-model-invocation: true
---

Change: $ARGUMENTS

You are the main session. You coordinate; the agents build and check.
`specs/README.md` is the process; the tier is in `proposal.md`, and a
tier-1 proposal names its recipe.

**Conventions.** Scripts: `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.mjs"`;
if that path shows unexpanded, the plugin root is two folders above this
file, or `.flagship/` in a vendored repo. Roles: launch `flagship:<role>` with the plugin, but in Copilot
launch `<role>` when `.github/agents/<role>.agent.md` exists (it
carries the repo's model); `<role>` in a vendored copy. Models (Claude Code
only): run `models.mjs --change specs/changes/<id>` once, and for each
launch pass the role's `launch.model` and `launch.effort` when not null.
Questions: your question tool, recommended option first, each question
standing on its own. Use your task list to show progress.

**The audit record.** Append a row with `record.mjs specs/changes/<id>`
at each step below (add `--slice <name>` when building a slice); never
edit `record*.md` by hand. People are `--who me` (their GitHub login);
agents are `--who agent:<role>`. Rows: `built` when a builder returns
(detail: the model and effort the harness ran it on, as models.mjs
resolved it or the CLI's subagent line shows, never the agent's own
claim; commit: the branch head); `opened` when the pull request opens
(detail: `#<n> into <target>`, so the commits stay checkable after a
squash merge); `check` for the trace, the copy check
and CI; `review` for each checker's summary; `finding` for each blocking
or should-fix finding (`F1 [blocking] code-reviewer: <one line>`);
`fixed` when a fix round lands (`F1`, with the commit); `waived` when the
owner declines a fix (`F2: <their reason>`, by the owner). The record is
required in the regulated profile; the gate checks it.

## 1. Ready?

- No change id, or no such folder: list the open changes from
  `specs/state.md` and ask which one. A sliced change built by a team may
  have no folder in your checkout (its spec is on `flagship/<id>`): run
  `git fetch origin` and `slices.mjs <id>`, which reads it from origin and
  says from which branch. Read its files with
  `git show <that branch>:specs/changes/<id>/<file>`; don't switch
  branches for it. Then go to "Building one slice".
- `proposal.md` Status isn't `Approved`, or `record.mjs <folder> --check`
  says "the spec changed after ... approved it" (the fingerprint no longer
  matches): show in one line what's pending and ask: approve it now (recommended, if the owner has seen it), show
  it first (runs the "Show the owner" step of `/flagship:propose`), or
  stop.
- Run `spec-lint.mjs specs/changes/<id>`. If it fails, say what failed
  and offer to fix it before building.

**A sliced change** (`tasks.md` has `## Slice:` sections): go to
"Building one slice" below instead of steps 2 and 3.

## 2. Branch

Run `branches.mjs --change <id>`. `change.target` is the branch the pull
request goes into: proposal.md's "Pull request into", else the repo's
base from `specs/project.md` (such as `dev`). In the main checkout, with
a clean tree apart from the drafts (the change folder, and the design
docs and decision records its `design.md` lists under `## Architecture`):
note the current branch, `git fetch origin`,
`git switch -c flagship/<id> origin/<target>` (the drafts come along; if
git refuses because a design doc changed on the target since, stop and
ask the owner), `git add specs/changes/<id>` and those docs and nothing
else, commit "Add the <title> spec", `git push -u origin flagship/<id>`,
then switch back to the noted branch. Set the change's step in `specs/state.md` to "build".

## 3. Build

Read `tasks.md`. Launch the builder that owns the first tasks with: the
change id, the branch, the target, the exact files to read (tier 1: the
recipe and the last change's diff), and "do your tasks in `tasks.md`,
then open the pull request into <target> (`gh pr create --base
<target>`)".
- If both builders have tasks, run them one after the other on the same
  branch; the second pushes to the open pull request. In Claude Code, run
  them in parallel only when every task of one is `[P]` against the
  other's. In Copilot, always one at a time, in the main checkout.
- A builder whose tasks touch a high-impact area runs on the
  `builder (high-impact)` model; `models.mjs` resolves it.
- If a builder stops because its tier doesn't cover the change (a
  high-impact path, a gap in the recipe), stop and ask the owner to move
  up a tier. Moving up returns to `/flagship:propose` for the missing
  steps.

**Your checkout.** When the pull request is open, run
`branches.mjs --change <id>` again, so the owner can read the change in
their editor:
- `onBranch` is true (Copilot builders work in the main checkout): say
  so.
- `switch` is `never`: don't ask; say which branch the change is on.
- `switch` is `ask` (the default), or `always`: with `ask`, ask "Switch
  this checkout to `flagship/<id>` to read the change in your editor?"
  with Switch now (recommended), I'll switch myself, Stay here. `always`
  means Switch now without asking.
- Switch only when `clean` is true: `git switch flagship/<id>` and
  `git pull`. With uncommitted changes, never stash or discard: say
  which files are uncommitted and give the command to run later.
- If `worktree` is set, the builder's worktree has the branch, and git
  won't check it out twice: offer to open that folder instead
  (`code <worktree>`), or to remove the worktree once the builder has
  pushed (`git worktree remove <worktree>`, which asks) and then switch.
- The preference is per person: `git config flagship.switch
  ask|always|never`. Mention it once, the first time you ask.

## 4. Copy check

If the change has `copy.md`, run `check-copy.mjs <copy.md>` against the
pull request branch (the builder's worktree, or a fetched checkout). A
missing or changed string goes back to the builder before review.

## 5. Check

Run `trace.mjs specs/changes/<id> --base origin/<target>` against the pull
request branch: the review packet the CI gate posts. A file no task lists
is scope creep, and the gate fails it. Ask the owner: **take it out**
(recommended: the builder removes it), or **add it to a task**, which
changes the spec, so Status goes back to Draft and the owner approves
again before review. A requirement with no test goes back to the builder.

When the pull request is open, the full check is green, the copy check
passes and the trace has no findings, launch in one go:
Give each checker the packet: it reads the riskiest files first.
- Tier 1: `code-reviewer`, told to read the diff against the recipe only.
  No QA.
- Tier 2: `code-reviewer` and `qa-engineer`, plus `ux-designer` in
  critique mode if the change has `design-ux.md` or alters a screen.
  When `design.md` lists design docs under `## Architecture`, tell the
  code-reviewer to check the code matches them.
- Tier 3: the tier-2 set, plus `architect` as a second reviewer, and
  `security-reviewer` when `design.md` has a `## Threat model`: it checks
  the built code against the threat model and returns updated rows.
  Paste any change into `design.md` (a `finding` stays until fixed or
  waived) and record its findings in `record.md` like any reviewer's.

Set the step in `specs/state.md` to "review".

## 6. Report and ask

One screen: the pull request link and CI (`gh pr checks <n>`, where
"Flagship gate" must pass), whose approval GitHub is waiting for
(`gh pr view <n> --json reviewDecision,reviewRequests`: the code owners
from `specs/project.md`, who are people), the copy check result, the trace, findings from each checker by severity (merged and
deduplicated), QA's acceptance map and gaps, and screenshot paths. Set
the step to "your call on fixes". Then ask:
- **Fix these findings** (multi-select which): the builder fixes them on
  the same pull request, the checks that cover them run again, and you
  report again. Each fix round is its own yes. Findings not picked are
  waived: ask the owner for a one-line reason for each and record it.
- **Waive a failed gate check** (only when a gate check is red and the
  owner chooses to accept it): ask for the reason, then record it as
  theirs: `record.mjs specs/changes/<id> --event waived --detail "check
  <check name>: <reason>" --who me`, commit and push. The gate shows the
  check as waived by them. Spec approved and Audit record can't be
  waived. Never write a waiver the owner didn't give.
- **Looks good, I'll merge it.**
- **Stop for now.**

When the guard asked the owner about a call and they approved it, it
wrote an "allowed" row to the change's record. Commit it with the
branch's next commit; never edit or drop it.

Never merge, push to a protected branch, or start a fix without the
owner's yes.

## Building one slice

Run `git fetch origin` and `slices.mjs <id>` (it reads the spec from
origin when it isn't in your checkout), and show the table. Without `--slice`, ask which slice to build: recommend a `ready`
slice assigned to the person asking (`gh api user --jq .login`), then
other `ready` slices. Never build a `waiting` slice: say what it waits
for. A `pushed` slice is already being built; offer its fix rounds
instead.

- **Target.** `Merge: integration`: the slice's pull request goes into
  `flagship/<id>`. If that branch isn't on origin yet (the first slice),
  create it as in step 2: from `origin/<target>`, with only the spec (and
  the design docs it lists) committed, and push it. `Merge: flag`: the slice goes into `<target>`,
  and the first slice's branch also carries the spec commit.
- **Branch.** `git switch -c flagship/<id>.<slice> origin/<into>`, where
  `<into>` is the branch above. Push it.
- **Build.** Launch only the slice's owner, with the slice name, its
  branch, the target, and "do only the tasks under `## Slice: <slice>`
  in `tasks.md`, tick them, then open the pull request into <into>". A
  slice whose work needs a change to the Contracts section stops: the
  spec goes back to Draft and the owner approves the new contract before
  any slice continues. Slices already merged stay.
- **Check.** Steps 4 to 6 as for any change, on the slice's pull request.
  `trace.mjs --slice <slice>` keeps the slice to its own files. QA runs
  in the last slice, against everything merged so far.
- **The final pull request** (integration only). When `slices.mjs` says
  every slice is merged, open one pull request from `flagship/<id>` into
  `<target>`, and run step 5 on it: the full trace covers every
  requirement across all slices. The owner merges it.

Each slice's merge is the owner's call, as for any pull request; one
approval of the spec covered building every slice.

## After the merge

When the owner says it merged (or `/flagship:next` finds it merged):
the checkout's `specs/state.md` usually has uncommitted edits from this
change (its Now row and step), which the merged closing task replaces.
If `specs/state.md` is the only uncommitted file and `git diff` shows
only this change's row, `git restore specs/state.md`; if it shows other
edits, show them and ask the owner before restoring. Any other
uncommitted file: stop and show `git status`. Then
`git switch <target> && git pull`, and remove this change's worktrees and
local branches (`git worktree list`, `git worktree remove`,
`git branch -d`). Check that `specs/state.md` on `<target>` lists the change
under Recently merged; fix it if the closing task missed it. For tiers 2
and 3, run `doc-sync` and report what it finds. Then:
- if this was a tier-2 change of a kind that could repeat, offer
  `/flagship:recipe <archived-folder>`;
- if the target was `main` but the repo's base isn't (a hotfix), remind
  the owner to merge `main` back into the base with a pull request a
  person opens; `branches.mjs` reports it under `backMerge` until done;
- offer the top item under Next in `specs/state.md` as the next goal.

## Next

End with where you are, in one line: "You are on `<current>`. The change
is on `flagship/<id>`, pull request #<n> into `<target>`." Then three
lines: where things stand in plain words, what the owner
needs to decide (if anything), and one recommended next action as a
ready-to-run command, plus at most two alternatives.

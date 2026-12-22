# Walkthrough: from a goal to a merged change

This page follows one change from the first command to the merge. Read
it once from top to bottom before your first change; afterwards, use it
to check where you are. Each step says **who** does it: you, an agent,
CI or another person.

The example is a tier-2 change, "export the task list as CSV", in a repo
whose base branch is `dev`. Variations for the other tiers, a team split
into slices and a hotfix are at the end.

Before you start, Flagship must be set up in the repo
([Getting started](getting-started.md)), and you need the GitHub CLI
signed in (`gh auth status`): the skills use it to open pull requests and
to name you in the audit record.

## The words used here

- **You, the owner**: the person running the skills. You approve the
  spec, decide which findings to fix and say when to stop. You are a
  person; no agent can do this for you.
- **Reviewers**: the people (GitHub users or teams) listed in
  `specs/project.md` and `.github/CODEOWNERS`. GitHub asks them to
  approve the pull request.
- **Agents**: the ten roles Flagship launches (planner, builders,
  checkers). They write, build and review. They never approve, never
  merge and never grant an exception.
- **The main session**: the Claude Code or Copilot session where you run
  `/flagship:...`. It launches the agents and asks you the questions.

[People and roles](people-and-roles.md) has the full list.

## Step 1. See where things stand

**Who:** you.

```text
/flagship:next
```

`next` reads `specs/state.md` and git and tells you what's in flight,
what waits on you, and the one thing to do next, as a ready-to-run
command. Run it whenever you're unsure. With nothing in flight, it offers
the items under Next in `specs/state.md`.

## Step 2. Propose the change

**Who:** you start it; the main session and the agents do the work.

```text
/flagship:propose "export the task list as CSV"
```

1. **The tier.** The main session reads `specs/project.md` and picks a
   tier, telling you which rule matched:

   | Tier | When | What runs |
   |---|---|---|
   | 0. Tiny | No behavior change, no new words | No agents: a plain pull request |
   | 1. Recipe | Follows a recipe in `specs/recipes/` | One builder, the content-writer, a quick review |
   | 2. New | Anything else | Planner, writers, builders, review and QA |
   | 3. High-impact | Touches a high-impact area or trigger | Tier 2, plus the architect (and the security reviewer for sensitive areas); builders on the `builder (high-impact)` model |

   It always **asks you** before taking a shortcut (tier 0 or 1), and
   asks about the specific doubt when the impact is unclear ("Other
   tools may read this file. Treat it as a public contract?"). Here it
   says "tier 2: new behavior" and carries on.

2. **The spec.** The `planner` agent writes the change folder
   `specs/changes/add-export-csv/`:

   ```text
   proposal.md          why, what changes, out of scope, tier, "Pull request into"
   specs/<capability>/spec.md   requirements (SHALL) with GIVEN/WHEN/THEN scenarios
   design.md            approach, files and their owners, contracts, architecture,
                        test plan, constitution check, risks
   tasks.md             numbered tasks, tests first, each naming its role,
                        files and requirements
   copy.md              every user-facing word (written by the content-writer)
   ```

   The planner reads the current design docs first. If the change alters
   the architecture (a new component, a new integration, a change to how
   data flows or where it runs, a public contract), it edits those docs
   and their diagrams right now, and drafts a decision record. Otherwise
   `design.md` says "Architecture: No change." See
   [Design docs and architecture](architecture.md).

   If the tasks need both builders, you're asked whether to build in
   **one pull request** (recommended for one engineer) or in **slices
   for a team** ([Slicing](slicing.md)).

3. **Your questions.** The planner returns at most three open questions,
   each with options and a recommendation. You answer them as one-click
   choices; the planner records the answers in the spec.

4. **Words and looks.** If the change shows new words, the
   `content-writer` writes `copy.md`. If it changes how a screen looks,
   the `ux-designer` writes `design-ux.md`.

5. **Analyze.** The main session runs `spec-lint` (the mechanical checks:
   every task has an owner, every requirement has a scenario and a test,
   the tier matches the files) and sends any finding back to whoever
   wrote that file. Then it checks what a script can't: the scenarios are
   testable and nothing contradicts the constitution or another change.
   When the planner edited a design doc, the `architect` agent reviews
   the edit against the code and the design, even at tier 2.

## Step 3. Approve the spec

**Who:** you. This is your first yes.

You see one screen: the tier and why, **where the pull request will go**
("pull request into `dev`"), what will change, every word of `copy.md`,
the requirements, the tasks by role, the model and effort each builder will
run on (from `models.mjs`, so it is what will actually launch), the architecture ("No change", or each design doc's diff and any new
decision record), and the `spec-lint` result. Then:

- **Approve** (recommended). `proposal.md` gets
  `**Status:** Approved <date> by owner`, the audit record gets an
  `approved` row with your GitHub login and the spec's fingerprint, and
  any new decision record becomes Accepted. You then type
  `/flagship:apply <id>` to start the build; an agent can't start it for
  you.
- **Change something**: the change goes back to whoever wrote that
  part, Analyze runs again, and you're asked again.
- **Stop for now**: the change waits in `specs/state.md`.

Approving the spec covers: committing it, building, pushing
`flagship/*` branches, opening the pull request and running the agent
reviews. It does **not** cover merging, a change to approved copy, a fix
round, widening the change, or any production command; each of those is
its own yes. Any edit to the change folder or its design docs after
approval (except the audit record) sets it back to Draft, so you approve
again. The gate checks the change folder: it fails a spec that changed
since your approval ([The audit record](audit-record.md#the-spec-fingerprint)).
The design docs are checked by their reviewers on the pull request.

## Step 4. Build

**Who:** agents (the builders); the main session coordinates.

`/flagship:apply add-export-csv` runs on its own after "Approve and
build". You can also run it yourself later.

1. **The branch.** The main session commits the spec (with any design
   doc edits you approved) on `flagship/add-export-csv`, made from
   `origin/dev`, and pushes it.
   ([Branches](branches.md) explains the base and when it differs.)
2. **The builders.** The `backend-engineer` and `frontend-engineer` do
   their tasks in `tasks.md` (tests first), tick them, and open a pull
   request into `dev` (`gh pr create --base dev`). In Claude Code they
   work in their own worktree; in Copilot, one at a time in your
   checkout. Each builder touches only the files its role owns.
3. **Your checkout.** When the pull request is open, you're asked
   whether to switch your editor to `flagship/add-export-csv` so you can
   read the change there: **Switch now**, **I'll switch myself** or
   **Stay here**. Flagship switches only when you have no uncommitted
   changes. Set your preference once with
   `git config flagship.switch ask|always|never`.
4. The audit record gets a `built` row per builder, naming the model
   it ran on.

If a builder finds the tier doesn't cover the work (it touches a
high-impact path, say), it stops, and you're asked to move up a tier.

## Step 5. CI checks the pull request

**Who:** CI (GitHub Actions); no one has to start it.

The **Flagship gate** job runs on every push to the pull request. It
checks, in order: the repo's own setup, that CODEOWNERS is in step, that
no secret or patient data was added, that the spec is Approved,
`spec-lint`, the audit record, the approved words, and the **trace**: every changed
file against its task, and every requirement against its test.

It posts one comment on the pull request, the **review packet**, and
updates it on each push: the riskiest files first, each file against its
task, each requirement against its test, and notes for the reviewer.

A file no task lists is **scope creep**, and the gate fails. You're
asked: **take it out** (recommended) or **add it to a task**, which
changes the spec, so it goes back to Draft for your approval.

If the gate is red, [What blocks and how to unblock it](blocks.md) has
each message, what to do and who can approve an exception. [The CI
gate](ci-gate.md) explains every check.

## Step 6. Agent reviews

**Who:** agents (read-only); they report, they don't fix and they don't
approve.

When CI and the copy check pass, the checkers run at once, each given
the review packet:

- Tier 1: `code-reviewer` only.
- Tier 2: `code-reviewer` and `qa-engineer`, plus the `ux-designer` in
  critique mode if a screen changed.
- Tier 3: all of those, plus the `architect` as a second reviewer, and
  the `security-reviewer` when the design has a threat model.

Each finding is recorded as `F1`, `F2`, ... in the audit record.

## Step 7. Your call on fixes

**Who:** you. Each fix round is its own yes.

You see one screen: the pull request link and CI status, whose approval
GitHub is waiting for, the trace, every finding by severity, QA's map of
requirements to tests, and screenshots. Then:

- **Fix these findings** (pick which): the builder fixes them on the
  same pull request, the checks that cover them run again, and you see
  the report again. Each finding you didn't pick is **waived**: you give
  a one-line reason, recorded under your name.
- **Looks good, I'll merge it.**
- **Stop for now.**

## Step 8. People review and merge

**Who:** the reviewers, then a person with merge rights. Never an agent.

GitHub asks the code owners in `.github/CODEOWNERS` to review. With
branch protection on ([Branch protection](branch-protection.md)), the
pull request can't merge until:

- the **Flagship gate** check passes, and
- a code owner for every changed area has approved. The pull request
  was opened by an agent acting for you, so you count as its author and
  can't approve it yourself.

Then a person merges it. Flagship never merges.

## Step 9. After the merge

**Who:** you start it; the main session tidies up.

The builders' last tasks archived the change folder into
`specs/changes/archive/<date>-add-export-csv/` (with its audit record)
and moved it to Recently merged in `specs/state.md`, in the same pull
request.

Run `/flagship:next`. It notices the merge and offers to:

1. switch you back to `dev` and pull, and remove the change's worktrees
   and local branches. While a change is in flight, Flagship keeps its
   progress in your checkout's `specs/state.md` without committing it;
   the merged pull request carries the final version, so it drops the
   local edit first (asking if you changed anything else in that file);
2. run `doc-sync` (tiers 2 and 3) to check the status docs and the
   design docs against the code;
3. turn this change into a **recipe** (`/flagship:recipe`) if it's a
   kind that will repeat, so the next one runs as tier 1;
4. start the next item under Next in `specs/state.md`.

Moving work on from `dev` to `test` or `main` is a pull request a person
opens. Flagship never opens promotion pull requests.

## Variations

**Tier 0 (tiny).** After you agree to the shortcut, the main session
makes the change on `flagship/<id>` from the base, runs the checks it can
affect, and opens a pull request. No spec, no agents, no audit record.
The gate still runs.

**Tier 1 (recipe).** No planner: the main session writes the change
folder from the recipe, the content-writer fills in the words, one
builder builds, and the code-reviewer reads the diff against the recipe.

**Tier 3 (high-impact).** As tier 2, plus the `architect` reviews the
spec before you approve and the pull request after. Builders run on the
`builder (high-impact)` model, which you approve with the spec. When the
files are in a security area (by default Patient data, Auth and
security, Infra and deploy) and in a path listed under `## Deployment`,
the `security-reviewer` drafts a threat model that marks every item of
the security checklists; it goes into `design.md`, and you sign it off by
approving. See [Security review](security-review.md).

**A team, in slices.** One approval covers the spec; each engineer
builds a slice with `/flagship:apply <id> --slice <name>` in its own
pull request, and each slice's merge is its own yes. See
[Slicing](slicing.md).

**A hotfix to `main`.** At approval, ask for the pull request to go into
`main`; it's recorded as `**Pull request into:** main` in
`proposal.md`. After it merges, `next` and every report remind you to
merge `main` back into `dev` with a pull request until it's done. See
[Branches](branches.md).

## Related

- [Getting started](getting-started.md)
- [People and roles](people-and-roles.md)
- [The CI gate](ci-gate.md)
- [What blocks and how to unblock it](blocks.md)
- [The audit record](audit-record.md)

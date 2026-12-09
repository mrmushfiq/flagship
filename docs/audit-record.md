# The audit record

Each change can keep an audit record: `record.md` in its change folder. It
shows who approved the change, which agent built it on which model, what
checked it, and what happened to each finding. This page covers its format,
who writes it, what the gate checks, and how an auditor reads it. Read it if
you work in the regulated profile, review changes there, or audit them.

## Where it lives

`specs/changes/<id>/record.md`, next to `proposal.md`. When the change is
archived, the folder moves to `specs/changes/archive/<yyyy-mm-dd>-<id>/`
and the record moves with it.

A change split into slices keeps more than one file. See
[Slices](#slices).

## The format

The file is one Markdown table under a fixed header:

```text
# Audit record

Append-only. Flagship's skills add a row at each step; never edit or
delete one. The CI gate checks that rows are only added.

| When (UTC) | Who | Event | Detail | Commit |
|---|---|---|---|---|
| 2026-12-06 14:02 | @dana | approved | spec, tier 2 fp:3f9a0c41b2d7 |  |
| 2026-12-06 14:31 | agent:backend-engineer | built | claude-sonnet-5-5 high | `151d035` |
```

| Column | What it holds |
|---|---|
| When (UTC) | The time the row was added, in UTC: `YYYY-MM-DD HH:MM`. |
| Who | A person as `@login`, or an agent as `agent:<role>`. |
| Event | One of the ten events below. |
| Detail | One line. Some events need a set form, below. |
| Commit | A commit, when the row is about one (for example the branch head after a build). Empty otherwise. |

## People and agents

**A person** is named by their GitHub login, `@dana`. When a skill records
something you did, it runs `record.mjs` with `--who me`, which looks up your
login with `gh`. If `gh` isn't signed in, it uses your `git config
user.name`. Sign in with `gh auth login` so the record names you by
login. An approval or a waiver with no name (empty, or `unknown`) is
refused.

**An agent** is named by its role: `agent:backend-engineer`,
`agent:code-reviewer`. The model goes in Detail. For a `built` row, Detail
is the model and effort the harness ran the agent on, as `models.mjs`
resolved it or the CLI's subagent line shows. It is never the agent's own
claim about its model.

`record.mjs` writes the name it is given. The gate checks it: each
approval or waiver a pull request adds must name the person who opened the
pull request or someone who approved it on GitHub (see
[Names are checked against GitHub](#names-are-checked-against-github)).
The approval that lets a pull request merge is still a code owner's review
on GitHub (see [reviewers.md](reviewers.md)).

Some rows can only be a person's. `record.mjs` refuses these:

```text
an approval is a person's: --who must be @login, not an agent
a waiver is a person's: --who must be @login, not an agent
built is an agent's row: --who agent:<role>
```

## Events

| Event | Written when | Who | Detail |
|---|---|---|---|
| `approved` | The owner approves the spec. | A person | What was approved: `spec, tier 2`. `record.mjs` adds the spec's fingerprint, `fp:<12 characters>` (see [The spec fingerprint](#the-spec-fingerprint)) |
| `opened` | The pull request opens. | Whoever the skill records | `#<number> into <target>`, such as `#42 into dev` |
| `built` | A builder agent returns. | An agent | The model and effort it ran on; Commit is the branch head |
| `check` | The trace, the copy check or CI runs. | Whoever the skill records | The result |
| `review` | A checker agent returns its summary. | An agent | The summary |
| `finding` | A checker reports a blocking or should-fix finding. | An agent | `F<n> [<severity>] <role>: <one line>` |
| `fixed` | A fix round for a finding lands. | A person or an agent | Starts with the finding id (`F1`); Commit is the fix |
| `waived` | The owner declines to fix a finding, or accepts a failed gate check. | A person | `F<n>: <reason>`, or `check <gate check>: <reason>` ([Waiving a failed check](blocks.md#waiving-a-failed-check)) |
| `allowed` | A person approves a call the guard asked about. The guard's after-call hook writes it. | A person | The rule, never the command's text: `guard asked (Bash): pushing to dev needs your approval ...` |
| `note` | Anything else worth keeping, such as a correction. | A person or an agent | Free text |

A record with one row of each event:

```text
| When (UTC) | Who | Event | Detail | Commit |
|---|---|---|---|---|
| 2026-12-06 14:02 | @dana | approved | spec, tier 2 fp:3f9a0c41b2d7 |  |
| 2026-12-06 14:31 | agent:backend-engineer | built | claude-sonnet-5-5 high | `151d035` |
| 2026-12-06 14:32 | @dana | opened | #42 into dev |  |
| 2026-12-06 14:33 | @dana | check | trace: no findings |  |
| 2026-12-06 14:40 | agent:code-reviewer | review | code-reviewer: 1 blocking, 1 should fix |  |
| 2026-12-06 14:40 | agent:code-reviewer | finding | F1 [blocking] code-reviewer: CSV header row missing |  |
| 2026-12-06 14:40 | agent:code-reviewer | finding | F2 [should fix] code-reviewer: name the helper |  |
| 2026-12-06 15:05 | agent:backend-engineer | fixed | F1 | `0351b7f` |
| 2026-12-06 15:06 | @dana | waived | F2: out of scope; ticket 88 |  |
| 2026-12-06 15:10 | @dana | note | the F2 waiver names the wrong ticket; it is ticket 89 |  |
```

When no agent role is given, `record.mjs` names the person running it, so a
row the skill writes on your machine without `agent:<role>` names you.

In the file, a `|` inside Detail is written as `\|` so the table stays
intact.

## Who writes the rows

The skills write every row, automatically, as the change goes. Nobody edits
the file by hand.

- `/flagship:propose` writes `approved` when the owner picks "Approve and
  build", naming the owner by their GitHub login. It also writes the
  `finding` rows from the security reviewer's threat model, when there is
  one.
- `/flagship:apply` writes `built` when each builder returns (commit: the
  branch head), `opened` when the pull request opens, `check` for the trace, the copy check and CI, `review` for
  each checker's summary, `finding` for each blocking or should-fix finding,
  `fixed` when a fix round lands (with the commit), and `waived` when the
  owner declines a fix, with their one-line reason.

Under the skills, each row is one call to:

```text
node .flagship/scripts/record.mjs <change-folder> --event <event> --detail "<text>" [--who <who>] [--commit <sha>] [--slice <name>]
```

It prints, for example, `Recorded in specs/changes/add-export-csv/record.md:
approved by @dana (spec fingerprint 3f9a0c41b2d7).` and creates the file
with its header the first time.

## The spec fingerprint

An approval means "I approve this exact spec". So when the owner approves,
`record.mjs` adds a fingerprint of the change folder to the `approved`
row: `spec, tier 2 fp:3f9a0c41b2d7`. It is a short hash of every Markdown
file in the folder: the proposal, the spec deltas, `design.md`,
`tasks.md`, `copy.md` and `design-ux.md`.

It leaves out what changes legitimately after the approval:

- the record files themselves (`record*.md`);
- the `**Status:**` line in `proposal.md`;
- the ticks in `tasks.md` (`- [x]` counts as `- [ ]`);
- the `## Threat model` section of `design.md`, which the security reviewer
  updates as findings are fixed. The area's reviewers sign it off on the
  pull request.

The fingerprint survives the move into the archive and a squash merge.

The gate's Spec approved check recomputes it. If anything else in the
folder changed after the newest spec approval, the check fails, even if
Status still says Approved:

```text
specs/changes/add-export-csv/record.md:9: the spec changed after @dana approved it (fingerprint 3f9a0c41b2d7 then, 81c2e07d4a95 now). The owner reads it again and approves it, which records a new approval; until then Status is Draft
```

**To unblock:** the owner reads the changed spec and approves it again
(`/flagship:apply` asks when Status isn't Approved or the fingerprint
doesn't match). That adds a new
`approved` row with the new fingerprint. Nobody else can approve it for
them: the gate checks the name too.

## Findings

Each blocking or should-fix finding from a checker gets a `finding` row with
an id: `F1`, `F2`, and so on. Each one must end in one of two ways:

1. **Fixed.** The builder fixes it on the same pull request, after the
   owner says yes to that fix round. The skill adds a `fixed` row whose
   Detail starts with the id (`F1`) and names the fix commit.
2. **Waived.** The owner decides not to fix it. The skill asks for a
   one-line reason and adds a `waived` row by the owner: `F2: <reason>`. An
   agent can't waive, and a waiver without a reason is refused:

   ```text
   a waiver names the finding and a reason: --detail "F2: <reason>"
   ```

The owner decides which. Until every finding is fixed or waived, the gate's
Audit record check fails with:

```text
specs/changes/add-export-csv/record.md: finding F1 is neither fixed nor waived; the owner decides which
```

The `fixed` or `waived` row must be in the same file as its `finding` row.

## Slices

A change split into slices (see [slicing.md](slicing.md)) keeps:

- `record.md`: the approval, which covers every slice;
- `record-<slice>.md`: that slice's rows (built, checks, reviews, findings).

Each slice writes its own file, so two slices built at once never edit the
same file, and git never has a conflict to resolve in the record.

The gate checks:

- **A slice's pull request** (branch `flagship/<id>.<slice>`): `record.md`
  and `record-<slice>.md`, and a `built` row for each builder role with
  tasks in that slice.
- **The final pull request**, and any change without slices: `record.md`
  and the `record-<slice>.md` of every slice in `tasks.md`.
- **Behind a feature flag** there is no final pull request: each slice
  merges into the base. So the closing slice's pull request (the slice
  with the closing tasks) checks every slice's file instead.

A missing slice file fails, for example `specs/changes/<id>/record-frontend.md:
missing; ...`.

## What the gate checks

The gate's Audit record check (see [ci-gate.md](ci-gate.md)) runs the same
checks as `record.mjs --check`, against the pull request's base:

1. **Every record file exists.**
2. **Append-only.** Each version of the file, from the base branch
   through every commit of the pull request to the last one, must start
   with the version before it. A row changed or removed on the base, or in
   any commit of the pull request, fails:

   ```text
   specs/changes/<id>/record.md: rows were changed or removed since origin/main; the record is append-only (add a row that corrects it instead)
   specs/changes/<id>/record.md: rows were changed or removed in commit 3f2a9c1 (since origin/main); the record is append-only (add a row that corrects it instead)
   ```

   So a record that is new in this pull request is checked too: rewriting
   a row in a later commit is caught, even though the record didn't exist
   on the base.
3. **Rows are valid**: a known event, and the rules above (approvals and
   waivers by people, `built` by agents, finding ids in place).
4. **A person approved**: an `approved` row whose Who isn't an agent.
5. **Every builder is recorded**: a `built` row for each builder role
   (`frontend-engineer`, `backend-engineer`) that has tasks.
6. **Every finding is fixed or waived.**
7. **Every commit is real and in this pull request**: `commit <sha> doesn't
   exist`, or `commit <sha> isn't part of this pull request's history`. A
   commit a squash merge dropped is found through the pull request the
   `opened` row names (see [Read a record as an auditor](#read-a-record-as-an-auditor)).
8. **The names are real** (in the gate only): see the next section.

The spec fingerprint is checked too: by `record.mjs --check`, and in the
gate by the Spec approved check.

## Names are checked against GitHub

The Who column is text, so anyone could type someone else's name. The
gate closes that gap. In CI it runs with `--pr <number>` and asks GitHub
who opened the pull request and who approved it. Each `approved` or
`waived` row **this pull request adds** must name one of those people:

```text
specs/changes/add-export-csv/record.md:9: the approval names @dana, who neither opened pull request #42 nor approved it on GitHub. @dana approves the pull request on GitHub (a review with "Approve"), and the gate runs again
```

- Rows already on the base branch were checked when they came in, so a
  slice's pull request doesn't need the owner who approved the spec.
- The usual case passes at once: the builder opens the pull request under
  the owner's GitHub account, so the owner is its author.
- When someone else opened it, the named person approves the pull request
  on GitHub. The workflow runs the gate again on every submitted review.
- A name GitHub can't confirm, such as an email, fails: name people as
  `@login`.
- Run locally without `--pr`, the gate doesn't check names and says so.

Who approves an exception: there is none. The named person confirms on
GitHub.

When it passes, `record.mjs --check` prints `<folder>: the audit record
holds up: append-only, approved by a person, built, and every finding
resolved.`

## When it is required

- **In the regulated profile**, every change with a change folder needs a
  record. A missing one fails the gate with `record.md: missing; the skills
  write it as the change goes (approval, build, checks, findings)`. See
  [profiles.md](profiles.md).
- **In any profile**, once a change has a `record.md` (or, on a slice
  branch, its `record-<slice>.md`), the gate checks it.
- Otherwise the check shows `– skipped`. A tier-0 pull request has no change
  folder and so no record.

## Correct a mistake

Never edit or delete a row. The gate fails if a row that is on the base
branch changes. To correct one:

1. Leave the wrong row as it is.
2. Add a row that says what is wrong and what is right. Use `note` for a
   wrong detail or commit, by the person correcting it:

   ```text
   node .flagship/scripts/record.mjs specs/changes/<id> --event note --detail "the F2 waiver names the wrong ticket; it is ticket 89" --who me
   ```

3. For a finding raised in error, the owner waives it with that reason:
   `--event waived --detail "F3: raised in error, <why>" --who me`.
4. Commit the record with the pull request.

A `note` can't fix a row whose commit doesn't exist or isn't in the pull
request's history: the check keeps failing until that commit is reachable
from the pull request's head.

## Read a record as an auditor

After the change merges, its folder is under
`specs/changes/archive/<yyyy-mm-dd>-<id>/`. To review it:

1. Open the folder. `proposal.md` has the Status line (`Approved <date> by
   owner`), the tier, and under Clarifications who chose the tier and when.
   The spec, `tasks.md` and `design.md` (with any threat model) say what was
   approved. The check in step 4 confirms they are unchanged since the
   approval, through the fingerprint.
2. Read `record.md`, and each `record-<slice>.md` for a sliced change, top
   to bottom. Check: an `approved` row by a person before the first `built`
   row (the script doesn't check the order; you do); a `built` row for each builder with its model; a `review` row for
   each checker; and for each `finding`, a later `fixed` (with a commit) or
   `waived` (by a person, with a reason).
3. Check that rows were only added. Every version of the file is in git:

   ```text
   git log --follow -p -- specs/changes/archive/<yyyy-mm-dd>-<id>/record.md
   ```

4. Run the record check against the folder:

   ```text
   node .flagship/scripts/record.mjs specs/changes/archive/<yyyy-mm-dd>-<id> --check
   ```

   If your team squash-merges pull requests, the commits in the record are
   not in `main`'s history. GitHub keeps them under the pull request's own
   ref, `refs/pull/<number>/head`. The check reads the number from the
   `opened` row, fetches that ref from `origin` once (as
   `refs/remotes/origin/pr/<number>`), and finds the commits there. A
   record with no `opened` row still reports them as `isn't part of this
   pull request's history`, with a hint.
5. Match the record with the pull request on GitHub: the gate comment (the
   review packet), and the code owner's approving review.

## Related

- [ci-gate.md](ci-gate.md): the Audit record check and the review packet
- [reviewers.md](reviewers.md): who approves on GitHub
- [people-and-roles.md](people-and-roles.md): the owner, reviewers and agents
- [profiles.md](profiles.md): the regulated profile
- [slicing.md](slicing.md): slices and their record files
- [security-review.md](security-review.md): threat-model findings
- [scripts.md](scripts.md): `record.mjs` and the other scripts

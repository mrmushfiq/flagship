# The CI gate

The Flagship gate is the CI job that checks every pull request against its
approved spec and posts a review packet on it. This page covers how the job
runs, what each check looks for, what a failure looks like and how to fix
it. Read it if you open, review or merge pull requests in a Flagship repo.

## How it runs

`/flagship:init` writes `.github/workflows/flagship.yml`. It runs on every
`pull_request` event, and again each time someone submits a review
(`pull_request_review`), with one job named **Flagship gate**. The rerun on
a review lets an approval on GitHub confirm a name in the audit record (see
[Audit record](#6-audit-record)).

1. `actions/checkout@v4` with `fetch-depth: 0`. The gate needs the base
   branch's history to compute the diff.
2. `actions/setup-node@v4` with Node 20.
3. **Check the pull request against its spec**:

   ```text
   node .flagship/scripts/gate.mjs --base "origin/$BASE_REF" --head HEAD --head-ref "$HEAD_REF" --pr "$PR_NUMBER" --out flagship-gate.md
   ```

   The branch names come from the pull request author, so the workflow
   passes them through the environment (`BASE_REF`, `HEAD_REF`), never
   straight into the command. `--pr` with `GH_TOKEN` lets the gate ask
   GitHub, read-only, who opened the pull request and who approved it.
4. **Post the review packet**: runs even when step 3 failed, but only if
   `flagship-gate.md` was written and the pull request comes from a branch
   in the same repo (not a fork):

   ```text
   node .flagship/scripts/gate.mjs --post flagship-gate.md --pr "$PR_NUMBER"
   ```

The job needs `contents: read` and `pull-requests: write`.

The gate only stops a merge if a repo admin makes "Flagship gate" a
required status check. Without branch protection, GitHub shows a red check
and still lets the pull request merge. See
[branch-protection.md](branch-protection.md).

A person can accept a failed check instead of fixing it: a `waived` row
(`check <name>: <reason>`) in the pull request turns it into **⚠️ waived
by @them**, which counts as passing. In CI the name must belong to someone
who opened or approved the pull request on GitHub. Spec approved and Audit
record can't be waived. See
[Waiving a failed check](blocks.md#waiving-a-failed-check).

## How the gate finds the change

The gate looks for one change folder (`specs/changes/<id>/`, or an archived
`specs/changes/archive/<yyyy-mm-dd>-<id>/`):

1. **From the diff.** If the changed files touch exactly one change folder,
   that is the change.
2. **From the branch name.** If the diff touches no change folder, the gate
   reads the head branch name. `flagship/<id>` names the change.
   `flagship/<id>.<slice>` names the change and one slice of it (see
   [slicing.md](slicing.md)).
3. **Otherwise, none.** The pull request is tier 0: a plain pull request with
   no spec.

The slice comes only from the branch name, and only when the branch's
`<id>` matches the change found. With a slice, the trace and the audit
record check only that slice's tasks and record file.

Three special cases:

- **More than one change folder.** One pull request carries one change.
  Spec approved fails with "This pull request changes 2 change folders:
  ..." and the trace is skipped. Move the other change to its own
  branch and pull request.
- **A promotion or back-merge.** When the pull request comes from a
  protected branch (`dev` into `main`, or `main` back into `dev`), every
  change in it already passed the gate on its way there. The self-check,
  CODEOWNERS and the sensitive-data scan still run; the spec, record,
  copy and trace checks are skipped with "Promotion pull request from
  dev".
- **The setup pull request.** When the base branch has no
  `specs/project.md` yet, the pull request is setting Flagship up. The
  same three checks run; the rest start with the next pull request.

## The review packet

The gate writes the packet as Markdown to `--out`, to the job summary
(`$GITHUB_STEP_SUMMARY`) and to the log. The post step puts it on the pull
request as one comment. On each push the gate runs again and **updates the
same comment** instead of adding a new one: it finds the comment that starts
with `<!-- flagship-gate -->`. The step logs `Posted the gate comment on
#<n>.` the first time and `Updated the gate comment on #<n>.` after that.

For a pull request from a fork, the post step is skipped. Read the packet in
the job summary instead.

The comment holds, in order:

- **`## Flagship gate`** and one line: `Every check passed.` or
  `<n> checks failed. Each says how to fix it below.`
- **A table of checks**: `✅ pass`, `❌ fail` or `– skipped` for each.
- **For the reviewer to judge** (not failures): things a person should look
  at that the gate does not fail on. Today these come from the sensitive-data
  scan, for example:

  ```text
  - src/server/export/csv.ts:3: a log line names a patient field: `console.log("export for", patient.dateOfBirth);`
  ```

  Other kinds: `possible patient data (<rule>)`, an exposure rule, and
  `a third-party script on a page (PB-04 for public apps)`.
- **One block per failed check**: what failed (the check's own output) and
  **How to fix**.
- **The review packet** from the trace: `### Review packet: <title>
  (<id>), tier <n>`, the spec folder and its Status, the number of files
  and lines changed, then:
  - **Findings**: what the Trace check fails on, or `None.`
  - **Files, riskiest first**: high-impact files first, then by kind (data,
    infra, server, shared, client, tests, docs, specs), then by lines
    changed. Each row has the owner, why it ranks there, lines, and the task
    that covers it (`**none**` when no task does).
  - **Requirements and tests**: each requirement and scenario, its test, and
    whether that test is `changed`, `unchanged` or `missing`.
  - **Notes** (not failures), such as `R1: its tests exist but none changed
    in this pull request` or `T002: none of its files changed`.

Reviewers: start with the top of the file table and the "for the reviewer
to judge" list. See [security-review.md](security-review.md) and
[sensitive-data.md](sensitive-data.md).

## The checks

The gate runs these checks in this order. A pull request with no change
folder (tier 0) runs only Repo self-check, CODEOWNERS in step, Sensitive
data and Trace; Spec approved shows as skipped.

There is no flag to skip a check. Where an exception exists, it goes through
a file a named person approves, as each check says below.

### 1. Repo self-check

**What it checks.** `spec-lint.mjs --self-check`: `specs/project.md`,
`specs/constitution.md` and `specs/state.md` parse; the Owners, High-impact,
Models and Approved models sections are valid; every reviewer is
`@user`, `@org/team` or an email; and every file in the repo matches exactly
one Owners row. In the [regulated profile](profiles.md) it also needs
reviewers on every high-impact area and on the rule files (see
[reviewers.md](reviewers.md)).

**Failure looks like:**

```text
unowned: .github/CODEOWNERS
1 finding.
```

```text
specs/project.md:23: High-impact area "Data model" has no reviewers; the regulated profile needs a person or team (@org/team) to approve changes there
```

**How to fix.** Fix `specs/project.md`, `specs/constitution.md` or
`specs/state.md` as listed. An unowned file needs an Owners row. Two rows
that match a file equally (`collision: <file> (...)`) need one made more
specific.

**Exceptions.** None. The fix is a change to `specs/project.md`, which is a
rule file: in the regulated profile its row's reviewers must approve that
pull request.

### 2. CODEOWNERS in step

**What it checks.** `codeowners.mjs --check`: `.github/CODEOWNERS` matches
what Flagship generates from the Reviewers columns in `specs/project.md`.

**Failure looks like:**

```text
.github/CODEOWNERS doesn't match the Reviewers in specs/project.md. Run: node .flagship/scripts/codeowners.mjs --write, and commit it in this pull request. Don't edit CODEOWNERS by hand: change specs/project.md.
```

**How to fix.**

1. Change reviewers only in `specs/project.md`.
2. Run `node .flagship/scripts/codeowners.mjs --write`.
3. Commit `.github/CODEOWNERS` in the same pull request.

**Exceptions.** A CODEOWNERS file Flagship didn't write is not checked; the
check passes with a note. See [reviewers.md](reviewers.md).

### 3. Sensitive data

**What it checks.** Only the lines this pull request adds, for secrets and
other sensitive data. The full list of rules is in
[sensitive-data.md](sensitive-data.md).

**Failure looks like:**

```text
src/server/export/csv.ts:2: secret: AWS access key (AKIA…)

How to fix (secrets):
- Do instead: read it from an environment variable or your secret store (process.env.API_KEY, AWS Secrets Manager, Azure Key Vault); never write a real key into code, tests or logs.
- If it is a fake value that only looks real: put it in a folder listed under "Sensitive data > Allowed" in specs/project.md. Adding a folder there is its own pull request, approved by whoever reviews specs/project.md (the Reviewers on its row in the Owners table; in the regulated profile, the rule-file reviewers).
- If a real key was exposed: rotate it now; deleting it from the file doesn't remove it from history.
```

**How to fix.** Each finding says what to do instead. Removing a real key in
a later commit is not enough: it stays in the branch history, so rotate it.

**Exceptions.** Each finding names its own exception and who approves it. For
a fake value that looks real, the exception is a folder under "Sensitive
data > Allowed" in `specs/project.md`, added in its own pull request and
approved by whoever reviews `specs/project.md`.

### 4. Spec approved

**What it checks.** The `**Status:**` line in the change's `proposal.md`
starts with `Approved` or `Merged`. When the change has a `record.md`, the
spec must also be unchanged since the newest approval: the gate recomputes
the fingerprint stored in the `approved` row (see
[The spec fingerprint](audit-record.md#the-spec-fingerprint)).

**Failure looks like:**

```text
specs/changes/add-export-csv/proposal.md: Status: Draft
```

```text
specs/changes/add-export-csv/proposal.md: Status: Approved 2026-12-06 by owner
specs/changes/add-export-csv/record.md:9: the spec changed after @dana approved it (fingerprint 3f9a0c41b2d7 then, 81c2e07d4a95 now). The owner reads it again and approves it, which records a new approval; until then Status is Draft
```

**How to fix.** The owner reads the spec and approves it. `/flagship:propose`
or `/flagship:apply` asks, sets `**Status:** Approved <date> by owner`, and
records the approval with the spec's fingerprint. Any edit to the change
folder after approval needs a new approval. Ticks in `tasks.md`, the
Status line, the record and the threat model don't count as edits.

**Exceptions.** None. Only the owner, a person, approves a spec. See
[people-and-roles.md](people-and-roles.md).

### 5. Spec lint

**What it checks.** `spec-lint.mjs <change-folder>`: the mechanical half of
the analyze checklist. Among others: a Tier line; no `[NEEDS
CLARIFICATION]` markers left; every requirement has scenarios with GIVEN,
WHEN and THEN; every task names a role, cites a requirement and has a
`Files:` line; a task's files have one owner, and that owner is the task's
role; a task in a high-impact area makes the change tier 3; slices are
well formed; `design.md` has its Constitution check and Test plan; a
threat model where one is needed; an `## Architecture` section that says
"No change." or lists only real design docs (see
[Design docs](architecture.md#what-is-checked)); and `copy.md` when Copy
is yes.

**Failure looks like:**

```text
specs/changes/add-export-csv/proposal.md:31: [NEEDS CLARIFICATION] left
specs/changes/add-export-csv: 1 [NEEDS CLARIFICATION] markers; at most 0 before approval
specs/changes/add-export-csv/tasks.md:16: T004 cites R3, which no spec defines
3 findings.
```

**How to fix.** Fix each finding in the change folder. If the meaning of the
spec changed, the owner approves it again.

**Exceptions.** A task may change a file another role owns only if
`design.md` lists it under "Ownership exceptions" (file and role). That is
part of the spec, so the owner approves it with the spec.

### 6. Audit record

**What it checks.** Runs in the regulated profile, or whenever the change
has a `record.md` (or, for a slice, its `record-<slice>.md`). The record is
append-only since the base branch, has an approval by a person, has a
`built` row for each builder role with tasks, every finding is fixed or
waived, and every commit it names is in this pull request's history. With
`--pr` (always, in CI), each approval or waiver this pull request adds must
name the pull request's author or someone who approved it on GitHub.
Otherwise it shows as skipped. Details are in
[audit-record.md](audit-record.md).

**Failure looks like:**

```text
specs/changes/add-export-csv/record.md: missing; the skills write it as the change goes (approval, build, checks, findings)
specs/changes/add-export-csv/record.md: no approval by a person ("approved", by @login)
specs/changes/add-export-csv/record.md: no "built" row for backend-engineer, which has tasks (who built it, on which model)
```

```text
specs/changes/add-export-csv/record.md: finding F1 is neither fixed nor waived; the owner decides which
```

```text
specs/changes/add-export-csv/record.md:9: the approval names @dana, who neither opened pull request #42 nor approved it on GitHub. @dana approves the pull request on GitHub (a review with "Approve"), and the gate runs again
```

**How to fix.** Let the skills write the record: `/flagship:propose` records
the approval, `/flagship:apply` the build, checks and findings. A finding
needs a `fixed` row, or a `waived` row by a person with a reason. Never edit
or delete a row; add one that corrects it. A name GitHub can't confirm:
that person approves the pull request on GitHub, and the gate runs again
by itself. If the gate says it couldn't ask GitHub, the workflow step is
missing `GH_TOKEN`: restore it from Flagship's template.

**Exceptions.** A finding can be waived, but only by a person, with a
reason. The owner decides. The record itself can't be skipped in the
regulated profile.

### 7. Approved copy

**What it checks.** Runs only when the change has `copy.md`, and not on a
slice's pull request: strings can arrive in a later slice, so the final
pull request into the base branch checks them all.
`check-copy.mjs` checks that every string in the Text column of "Strings"
and every paragraph under "Long text" appears in the paths listed under
"Copy sources" in `specs/project.md` (test files skipped). It ignores
differences in whitespace, string escapes and HTML entities. It does not
ignore quotes or wording.

**Failure looks like:**

```text
1 of 1 approved strings are missing or changed:
- "Export as CSV"
  closest: "Export CSV" (src/components/ExportButton.tsx:1)
```

If `specs/project.md` has no "Copy sources", the check fails with
`specs/project.md lists no "## Copy sources"; add the files or folders that
hold user-facing strings`.

**How to fix.** Use the approved words from `copy.md` exactly. If the words
should change, change `copy.md` and get the owner's yes for the new words.

**Exceptions.** None. Any change to approved copy is the owner's own yes.

### 8. Trace

**What it checks.** `trace.mjs`, the same script that builds the review
packet:

- every changed file has one owner in `specs/project.md`;
- in a change, every changed file is listed by a task (or is in the test
  plan). The change's own folder, `specs/state.md` and the living spec of
  each capability the change touches don't need a task;
- in a slice, each file belongs to that slice's tasks;
- every requirement has a test, and every test the test plan names exists
  (a row whose Kind is `manual` is a check a person runs, so it counts as
  the requirement's test and is shown as `manual`, with no file to find);
- every design doc the change's `design.md` lists is in the pull request
  (the docs need no task; a slice's pull request is exempt, because they
  came with the spec);
- with no change folder (tier 0), no changed file is in a high-impact path.

**Failure looks like:**

```text
src/components/Other.tsx: no task in tasks.md lists it (scope creep); add it to a task and get the owner's yes, or take it out
```

```text
db/schema.ts: high-impact (Data model), but the pull request has no change folder; a tier-0 change can't touch a high-impact path
```

```text
R2: the test plan names e2e/export.spec.ts, which is not in the pull request or the repo
```

Others: `<file>: no owner in specs/project.md`, `<file>: matches equally
specific Owners rows (<patterns>)`, `R<n> (<name>): no test in the test
plan`, and in a slice `<file>: belongs to T003 (slice backend), not to slice
frontend`.

**How to fix.**

- A requirement with no test: add the test the test plan names.
- A tier-0 pull request that touches a high-impact path needs a change
  folder: run `/flagship:propose`.
- A file with no owner: add an Owners row in `specs/project.md` that covers
  it.
- A file that matches two equally specific Owners rows: make one row more
  specific. `node .flagship/scripts/owners.mjs --explain <file>` shows which
  rows match.
- Scope creep: see below.

An Owners row is a rule change, so whoever reviews `specs/project.md`
approves it.

**Exceptions.** Only through the spec: adding a file to a task is a spec
change the owner approves.

## Scope creep

A file no task lists is scope creep. The approved spec says which files the
change touches; a file outside it was never approved. There are two ways
out. `/flagship:apply` asks the owner which:

1. **Take it out** (recommended). The builder removes the file from the
   pull request. Push, and the gate runs again.
2. **Add it to a task.** Add the file to a task's `Files:` line in
   `tasks.md`. That changes the spec, so Status goes back to Draft. Spec
   approved now fails until the owner approves again; then push, and the
   gate runs again.

The owner, a person, decides which. Adding the file to a task is a change
to the approved spec, so it always needs the owner's new approval.

## Run the gate locally

You can run the same checks before you push. In the repo:

1. Fetch the base branch: `git fetch origin`.
2. Run the gate. Use the branch name so it finds a slice or a change the
   diff doesn't show:

   ```text
   node .flagship/scripts/gate.mjs --base origin/<base> --head HEAD --head-ref "$(git branch --show-current)"
   ```

   `--base` defaults to `origin/<base>` (or the local `<base>`), where
   `<base>` is "Pull requests go to" under "Branches" in `specs/project.md`,
   else `main`. `--head` defaults to `HEAD`. Add `--out <file>` to save the
   packet, or `--root <dir>` to point at another checkout.
3. Read the packet it prints. Each failed check says how to fix it.

To see only the review packet, run `node .flagship/scripts/trace.mjs` with
the same `--base`, and `--slice <name>` for a slice; `--json` prints it as
JSON. Every script is listed in [scripts.md](scripts.md).

Don't run `--post` locally. It needs `gh`, `GH_TOKEN` and
`GITHUB_REPOSITORY`, and it writes to the pull request.

## Exit codes

| Code | `gate.mjs --base ...` | `gate.mjs --post ...` |
|---|---|---|
| 0 | Every check passed. | The comment was posted or updated. |
| 1 | A check failed. | `gh` failed; the step fails. |
| 2 | Usage error: an unknown option, no `specs/project.md`, or a base or head that isn't a commit. | Usage error: `GITHUB_REPOSITORY` is not set, or `--pr` is not a number. |

A missing base looks like `origin/main: no such commit; fetch it first
(actions/checkout with fetch-depth: 0)`. With exit 2 no packet is written,
so nothing is posted.

## Related

- [reviewers.md](reviewers.md): who GitHub asks to approve, and CODEOWNERS
- [audit-record.md](audit-record.md): the record the Audit record check reads
- [branch-protection.md](branch-protection.md): making the gate required
- [sensitive-data.md](sensitive-data.md): every Sensitive data rule
- [slicing.md](slicing.md) and [branches.md](branches.md): slice branches
- [scripts.md](scripts.md): every script and its options

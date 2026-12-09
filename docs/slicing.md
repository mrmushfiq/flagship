# Splitting a change across engineers

This page covers slices: one approved change split into parts, so several engineers can build and review their parts at the same time, each in its own pull request. It explains when Flagship offers slices, how they are written, how they merge, and how to see where each one stands.

Read it if you are a tech lead planning work for a team, an engineer building one slice, or a reviewer of slice pull requests. Read [branches.md](branches.md) first if branch names like `flagship/<id>` are new to you.

## When slices are offered

Slicing is a choice, never a default. `/flagship:propose` offers it only for a tier-2 or tier-3 change whose tasks need more than one builder role (both `frontend-engineer` and `backend-engineer`). It asks the owner:

- **One pull request** (recommended for one engineer): the change is built and reviewed as a whole.
- **Slices for a team**: each engineer builds and reviews their part in its own pull request, in parallel once the contract lands.

If the owner picks slices, it asks two more things:

- **How half-built work stays away from users**: an integration branch (recommended) or a feature flag. See [Merge modes](#merge-modes).
- **Who builds each slice** (optional): a GitHub handle per slice.

Flagship never slices a change without the owner's choice. "The owner" here is the person who approves specs; see [people-and-roles.md](people-and-roles.md).

## How slices are written

The planner agent writes `tasks.md` from the template `specs/_templates/tasks-sliced.md`, and spells out the contract in the `## Contracts` section of `design.md`. A sliced `tasks.md` looks like this:

```markdown
# Tasks: Export tasks as CSV

Branch: `flagship/add-export-csv`
Merge: integration

## Slice: contract
Owner: backend-engineer
Assignee: @ana
Depends on: none

- [ ] T001 [backend-engineer] Add the export types (R1)
      Files: `src/server/export/types.ts`

## Slice: backend
Owner: backend-engineer
Assignee: @ben
Depends on: contract

### Tests first

- [ ] T002 [backend-engineer] Test the CSV builder (R1)
      Files: `src/server/export/csv.test.ts`

### Implementation

- [ ] T003 [backend-engineer] Build the CSV (R1)
      Files: `src/server/export/csv.ts`

## Slice: frontend
Owner: frontend-engineer
Assignee: @chen
Depends on: contract

- [ ] T004 [frontend-engineer] Test the Export button (R2)
      Files: `src/components/ExportButton.test.tsx`
- [ ] T005 [frontend-engineer] Add the Export button (R2)
      Files: `src/components/ExportButton.tsx`

## Slice: integration
Owner: qa-engineer
Assignee: @ana
Depends on: backend, frontend

- [ ] T006 [qa-engineer] Run the acceptance scenarios (R1, R2)
      Files: `e2e/export.spec.ts`

### Close

- [ ] T007 [qa-engineer] Run the full check from `AGENTS.md` and record each result in the pull request
- [ ] T008 [qa-engineer] Archive the change
- [ ] T009 [qa-engineer] Update `specs/state.md`
      Files: `specs/state.md`
```

The shape:

- **A contract slice first.** It adds the shared types and stub endpoints from the Contracts section of `design.md`. It depends on nothing, lands first, and carries the spec. Every other slice depends on it, directly or through another slice.
- **One slice per owner.** Each slice has one `Owner:` role, and every task in it is for that role.
- **`Assignee:`** is the person who builds it, as a GitHub `@handle`. It is optional; leave the line out if nobody is picked yet.
- **`Depends on:`** names the slices that must merge first, separated by commas, or `none`.
- **A closing slice last.** It waits for every other slice. It holds the acceptance tests and the closing tasks: the full check, the archive, and the update to `specs/state.md`.

`spec-lint.mjs` checks these rules before anyone builds. It fails the spec when:

- a task is outside every slice ("T000 is outside every slice; in a sliced change each task belongs to one "## Slice:"");
- a task's role isn't its slice's owner;
- a file is in two slices ("... is in more than one slice (backend, frontend); two pull requests would change it");
- a slice has no `Owner:` or no `Depends on:` line, or no tasks;
- the first slice depends on anything, or a later slice doesn't depend on the first;
- a slice depends on itself, on a slice that doesn't exist, or on a loop of slices;
- the closing tasks are in more than one slice, or their slice doesn't wait for every other slice;
- a slice name uses anything but lowercase letters, digits and dashes (the name becomes part of a branch name);
- the `Merge:` line is missing or isn't `integration` or ``flag `<name>` ``;
- slices depend on each other and `design.md` has no `## Contracts` section, or it says "None.".

The Contracts section is what lets each engineer work alone. It names every endpoint, request and response shape, error and shared type the slices build against.

## Merge modes

A slice's pull request has to merge somewhere before the whole change is done. The `Merge:` line in `tasks.md` says where.

### Integration branch (the default)

```markdown
Merge: integration
```

Each slice merges into the change's own branch, `flagship/<change-id>`. Nothing reaches the base until every slice is in. Then one final pull request takes `flagship/<change-id>` into the base. Users never see half the change, and you don't need a feature flag.

### Feature flag

```markdown
Merge: flag `task-export`
```

A feature flag is a switch in your code that decides whether users see a feature. The code ships, but stays hidden until someone turns the switch on. Many teams use a flag service or a config setting for this. If your repo has no flag system, use the integration branch.

With a flag, each slice merges straight into the base, and the first slice adds the flag. Pull requests are smaller and land sooner, and there is no final pull request. The trade-off is that half-built code sits in the base, hidden behind the flag.

| | Integration branch | Feature flag |
|---|---|---|
| Slice pull requests go into | `flagship/<change-id>` | the base (or the change's target) |
| Final pull request | yes, one, into the base | none |
| Needs a flag system | no | yes |
| Half-built code in the base | never | yes, behind the flag |

## Approvals

- **One approval for the spec.** The owner approves the spec once. That covers building every slice: branches, builds, pull requests and their review.
- **A separate yes for each slice's merge.** Each slice's pull request is merged by a person, like any pull request. Its code owners review it as usual (see [reviewers.md](reviewers.md)). Agents never approve or merge.
- **The final pull request** (integration mode) is also merged by a person.

### A contract change sends the spec back

If a slice's work needs a change to the Contracts section, that slice stops. The spec goes back to Draft, and the owner approves the new contract before any slice continues. Slices that already merged stay merged.

- **What triggers it:** a builder finds the agreed contract doesn't work, such as a field that's missing from a shared type.
- **What to do instead:** describe the needed change to the owner. The planner updates `design.md`, and other slices wait.
- **Who approves:** the owner, by approving the spec again.

## Building one slice

Each engineer builds their slice from their own machine:

```text
/flagship:apply <change-id> --slice <name>
```

In integration mode, the spec is committed only on `flagship/<change-id>` until the final pull request merges, so your checkout of the base has no `specs/changes/<change-id>/` folder. You don't need to switch branches: `/flagship:apply` and `/flagship:next` read the spec from `origin` (`slices.mjs <change-id>` does it, after `git fetch origin`). In flag mode, the spec reaches the base with the first slice; until then it is read from that slice's branch.

The skill (the main session) then:

1. Runs `git fetch origin` and `slices.mjs`, and shows the slice table.
2. Without `--slice`, asks which slice to build. It recommends a `ready` slice assigned to you (from `gh api user --jq .login`), then other `ready` slices. It never builds a `waiting` slice; it says what the slice waits for. For a `pushed` slice, it offers fix rounds instead, since someone is already building it.
3. Works out where the slice merges. In integration mode that is `flagship/<change-id>`. If that branch isn't on `origin` yet (the first slice), it creates it from `origin/<target>` with only the spec committed, and pushes it. In flag mode it is the target.
4. Creates `flagship/<change-id>.<slice>` from that branch, and pushes it.
5. Launches only the slice's owner agent, told to do only the tasks under `## Slice: <name>`, tick them in `tasks.md`, and open the pull request into the merge branch. The agent touches no file another slice lists.
6. Runs the same checks as for any change on the slice's pull request: the copy check, the trace, then review. QA runs in the last slice, against everything merged so far.
7. Reports and asks which findings to fix. A person merges the slice's pull request.

Ticking the tasks matters: slice status is read from the ticks (see below).

## Slice status

Nobody edits a status table, so two engineers never conflict over one. `slices.mjs` works out each slice's state from git:

```sh
git fetch origin
node .flagship/scripts/slices.mjs specs/changes/add-export-csv
```

If the folder isn't in your checkout, pass the change id instead (`slices.mjs add-export-csv`). It reads the spec from `origin/flagship/<change-id>`, a slice branch, or the base, and starts its output with the branch it read from.

```text
add-export-csv: slices merge into flagship/add-export-csv

| Slice | Owner | Assignee | Waits for | Tasks | State |
|---|---|---|---|---|---|
| contract | backend-engineer | @ana |  | 1/1 | merged |
| backend | backend-engineer | @ben | (merged) | 0/2 | pushed |
| frontend | frontend-engineer | @chen | (merged) | 0/2 | ready |
| integration | qa-engineer | @ana | backend, frontend | 0/4 | waiting |

When every slice is merged, one pull request takes flagship/add-export-csv into dev.
```

| State | Meaning |
|---|---|
| `merged` | All its tasks are ticked in `tasks.md` on the branch it merges into. Each slice's pull request ticks its own tasks, so this holds after squash merges too. |
| `pushed` | Its branch `flagship/<id>.<slice>` exists (on `origin`, or in your checkout): someone is building it or it is in review. |
| `ready` | Everything it depends on has merged, and nobody has started it. |
| `waiting` | Something it depends on hasn't merged. The Waits for column lists what. |

"(merged)" in the Waits for column means everything the slice depends on has merged.

Options:

- `--assignee @chen` shows only the slices assigned to that handle.
- `--json` prints the same facts as JSON.
- `--root <dir>` names the repo root if you run it from elsewhere.

Run `git fetch origin` first. The script reads the branches on `origin`, so without a fetch it shows an old state. `/flagship:next` runs it for every sliced change in flight, and shows the slices assigned to you, the ones `ready` to start, and the ones `waiting`.

## The gate keeps a slice to its own files

The CI gate reads the pull request's branch name. For `flagship/<id>.<slice>` it checks the diff against that slice's tasks only:

- A changed file that another slice's task lists fails the gate: "src/components/ExportButton.tsx: belongs to T005 (slice frontend), not to slice backend".
- A changed file no task lists fails as scope creep, as for any change.
- Only the requirements the slice's tasks cite must have tests in this pull request.

You can run the same check yourself before you push:

```sh
node .flagship/scripts/trace.mjs specs/changes/add-export-csv --base origin/flagship/add-export-csv --slice backend
```

- **What triggers it:** a slice's pull request changes a file that belongs to another slice, or to no task.
- **What to do instead:** take the file out of this pull request. If it belongs to another slice, it goes in that slice's pull request. If the work really needs it, add it to a task in `tasks.md`; that changes the spec, so it goes back to Draft.
- **Who approves an exception:** the owner, by approving the changed spec.

See [ci-gate.md](ci-gate.md) for every check the gate runs.

## The audit record per slice

A sliced change keeps the approval in `record.md`, and each slice's rows in its own `record-<slice>.md`, such as `record-backend.md`. Two slices never append to one file at once, so git never has to merge them. The skills write these files; nobody edits them by hand.

The gate checks the record when the profile is regulated, or when the change has one:

- a slice's pull request answers for `record.md` (the approval) and its own `record-<slice>.md`;
- the final pull request answers for every record file;
- behind a feature flag there is no final pull request, so the closing slice's pull request (the slice with the closing tasks) answers for every record file.

See [audit-record.md](audit-record.md).

## The final pull request

In integration mode, when every slice has merged, `slices.mjs` says so:

```text
Every slice is merged: open the final pull request from flagship/add-export-csv into dev.
```

Run `/flagship:apply <change-id>` (or follow `/flagship:next`, which recommends it). It opens one pull request from `flagship/<change-id>` into the target, and runs the full trace on it: every requirement across all slices must have its test. The owner merges it.

In flag mode there is no final pull request: each slice is already in the base.

## Worked example: a team of three

Ana is the tech lead and approves specs for the team. Ben builds backend work, Chen frontend work. The base is `dev`, and the change is a CSV export of the task list: an endpoint (R1) and an Export button (R2).

1. **Ana proposes the change.** She runs `/flagship:propose "export the task list as CSV"`. It is tier 2, and the tasks need both builder roles, so the skill asks: one pull request, or slices for a team. Ana picks slices, then the integration branch, and gives the handles: `@ana` for the contract and the closing slice, `@ben` for the backend, `@chen` for the frontend.
2. **The planner writes the slices.** It writes `tasks.md` like the example above, and a Contracts section in `design.md` with the endpoint, its CSV response, and the `ExportRow` type. `spec-lint.mjs` passes.
3. **Ana approves.** The approval screen lists each slice with its owner, assignee and what it waits for, and the merge mode. Ana picks Approve and build. This one approval covers every slice.
4. **Ana builds the contract slice.** `/flagship:apply add-export-csv --slice contract` creates `flagship/add-export-csv` from `origin/dev` with the spec, pushes it, then creates `flagship/add-export-csv.contract`. The backend-engineer agent adds the types, ticks T001, and opens a pull request into `flagship/add-export-csv`. The gate and the reviewers check it, and Ana merges it.
5. **Ben and Chen start at the same time.** Each runs:

   ```sh
   git fetch origin
   git switch flagship/add-export-csv
   node .flagship/scripts/slices.mjs specs/changes/add-export-csv --assignee @ben
   ```

   Ben's backend slice shows `ready`. He runs `/flagship:apply add-export-csv --slice backend`. Chen does the same with `--slice frontend`. Each gets their own branch and pull request into `flagship/add-export-csv`.
6. **Each slice is reviewed alone.** Ben's pull request changes only the backend files. If it had touched `src/components/ExportButton.tsx`, the gate would fail it: that file belongs to Chen's slice. Each pull request gets its own review, and a person merges each one.
7. **Ana builds the closing slice.** Once both have merged, the integration slice turns `ready`. Ana runs `/flagship:apply add-export-csv --slice integration`. The qa-engineer agent runs the acceptance tests against everything merged, then does the closing tasks: the full check, the archive, and `specs/state.md`.
8. **The final pull request.** When `slices.mjs` reports "Every slice is merged", Ana runs `/flagship:apply add-export-csv`. It opens one pull request from `flagship/add-export-csv` into `dev`, with the full trace. A person merges it.
9. **Promotion.** The change is now in `dev`. Taking `dev` to `main` is a separate pull request that a person opens when the team releases. See [branches.md](branches.md#promotion-pull-requests).

## Related

- [branches.md](branches.md): base branch, branch names and where pull requests go
- [walkthrough.md](walkthrough.md): one change from goal to merge
- [people-and-roles.md](people-and-roles.md): who approves, who builds, who merges
- [ci-gate.md](ci-gate.md): the checks on every pull request
- [audit-record.md](audit-record.md): the record each slice adds to
- [scripts.md](scripts.md): `slices.mjs`, `trace.mjs` and `spec-lint.mjs`

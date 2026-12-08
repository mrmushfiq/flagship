# Design docs and architecture

Flagship keeps one current picture of how your system is built: design
docs with diagrams, and the decision records behind them. Agents read
them before they write a spec, and update them in the same pull request
as the code that changes what they describe. A person approves every
edit. This page covers where the docs live in a new or existing repo,
when they change and who changes them, what is checked, and who approves.

Read it if you set up Flagship, own changes, review design docs, or ask
"where is the architecture written down?".

## What Flagship keeps

| Kind | What it is | Who trusts it |
|---|---|---|
| **Current doc** | Describes the code as it is today: components, data flow, where it runs. Usually with mermaid diagrams. | Agents read it as fact and keep it up to date. |
| **Reference doc** | History: an old design, a proposal that was never fully built. | Agents may read it for background, but never treat it as how the code works, and never update it. |
| **Decision record** | One decision that ruled out an alternative, with its context and consequences: `0004-export-runs-in-a-worker.md`. | Agents cite the decisions a change relies on. An accepted decision's text never changes. |

The behavior of the product (what it does) stays in the living specs,
`specs/<capability>/spec.md`. The design docs say how it is built.

All three are listed in one place, the `## Architecture` section of
`specs/project.md`:

```markdown
## Architecture
- Folder: `docs/architecture`
- Decision records: `docs/decisions`

| Doc | Covers | Status |
|---|---|---|
| `ARCHITECTURE.md` | the whole system | current |
| `docs/design/billing-2023.md` | the 2023 billing design, before the rewrite | reference |
```

- **Folder**: every `.md` file in it is a current doc. New docs go here.
- **Decision records**: the folder of decision records.
- **The table**: docs that live somewhere else, each marked `current` or
  `reference`. A doc in the folder can be listed as `reference` too.

Without the section, nothing about design docs is required. `/flagship:init`
always writes it.

## Set up

`/flagship:init` asks about design docs as part of its questions (see
[Getting started](getting-started.md)).

### A new repo (greenfield)

Init finds no design docs, so it writes:

- `docs/architecture/overview.md`: a starter with a context diagram, a
  components table, data flow and where it runs, for you or the planner
  to fill in;
- `docs/decisions/README.md`: the decision record format;
- an Owners row for each folder (`planner`, kind `docs`), with the
  architecture reviewers if you name any.

Init doesn't ask about the docs. The first change that adds a component
fills the overview in.

### An existing repo (brownfield)

Nothing moves. Init looks for design docs where teams usually keep them:

- `ARCHITECTURE.md`, and files or folders named `architecture`, `design`
  or `arch`;
- any Markdown file with a ```` ```mermaid ```` diagram;
- an existing decision folder (`docs/adr/`, `docs/decisions/`, `adr/`),
  which it keeps as the decision records folder.

It skips `specs/`, READMEs, changelogs and tool folders. Then it asks you
one question: **"Which of these describe the code as it is today?"**

| You tick it | It becomes | What agents do |
|---|---|---|
| Yes | `current` | Trust it, and update it whenever a change alters what it describes |
| No | `reference` | Read it for background only |

Every doc starts unticked, so a doc stays `reference` unless you say so.
Docs already in `docs/architecture/` aren't asked about: that is the
folder, so they are current.
**An outdated doc marked current misleads agents more than no doc at all.**
Tick only docs someone keeps up to date.

If the repo has code but no current doc, init offers to draft one later
(the recommended answer is "not now"). See
[Ask for docs any time](#ask-for-docs-any-time).

### Reviewers for the design docs

Init asks who approves changes to the design docs, such as
`@org/architects`. They go on the Owners rows for the folder, the
decision records, and each current doc elsewhere, so `.github/CODEOWNERS`
asks them to review. In the [regulated profile](profiles.md) they are
required, and default to the rule-file reviewers. They are people:
agents never approve.

## When the docs change

Architecture comes in automatically while a spec is written, but only
when the change alters the architecture. You can also ask for docs at
any time.

| Stage | What happens | Who does it | Who approves |
|---|---|---|---|
| **Init, once** | Registers existing docs in place, current or reference; a new repo gets the overview and the decisions folder. | Init asks; you answer | You, at init |
| **Propose: read** | For tier 2 and 3, the planner reads the current docs the change touches and the decisions it relies on. Reference docs only as background. | `planner` agent | |
| **Propose: decide** | The planner checks the change against the [triggers](#architecture-triggers). None: `design.md` says "No change." One applies: the planner edits the current docs (and diagrams) right then, adds a decision record marked Proposed if the change picks one option over others, and lists each file in `design.md`. | `planner` agent | |
| **Analyze** | The architect reviews the edited docs against the code and the design, and reports findings. It runs for every change that edits a design doc, tier 2 included, and never approves. | `architect` agent | |
| **Spec approval** | The approval screen shows each doc's diff and each new decision record. You approve them with the spec. The decision records become Accepted. | | **You (the owner)** |
| **Branch** | The doc edits are committed with the spec on `flagship/<change-id>`. | `/flagship:apply` | |
| **Pull request** | The docs reach the base in the same pull request as the code. GitHub asks the design-doc reviewers, through CODEOWNERS. | | **Design-doc reviewers**; a person merges |
| **After merge** | `doc-sync` runs `arch.mjs` and reports drift: a broken diagram, a path a doc names that no longer exists, a doc not verified in 180 days. It only reports. | `doc-sync` agent | |
| **Any time** | You ask, for example `/flagship:propose document the billing flow`: a docs-only pull request. | You ask; the planner drafts; the architect checks | Design-doc reviewers |

The planner edits the docs at propose time, not during the build, so you
approve the real words and diagrams, not a promise to write them.

### Architecture triggers

A change alters the architecture when it:

- adds, removes or splits a component or service;
- adds an external integration or a new runtime dependency;
- changes how data moves between components, or where it is stored;
- changes where something runs, or what it is exposed to;
- changes a public contract (an API, an event or a file format).

### By tier

- **Tier 0 and 1: never.** A tiny change or a recipe that would hit a
  trigger stops and moves up a tier, as it does for a high-impact path.
- **Tier 2:** the planner checks the triggers and edits docs only if one
  applies. The architect reviews any doc it edits.
- **Tier 3:** the same. The architect reviews the whole design as well.

## The Architecture section of design.md

Every tier-2 and tier-3 `design.md` has an `## Architecture` section.
Either:

```markdown
## Architecture

No change.
```

or a table of what the change edits:

```markdown
## Architecture

| Doc | Change |
|---|---|
| `docs/architecture/overview.md` | adds the export worker to the component diagram |
| `docs/architecture/export-flow.md` | new: the export data flow |
| `docs/decisions/0004-export-runs-in-a-worker.md` | new decision: exports run in a background worker |
```

Each row is a current doc, a new doc in the folder, or a new decision
record. Never a reference doc.

## Decision records

A decision record is one Markdown file in the decision records folder,
named `NNNN-title.md` and numbered after the last one:

```markdown
# 0004. Export runs in a background worker

- **Status:** Proposed
- **Date:** 2026-12-07
- **Change:** `add-export-csv`

## Context
## Decision
## Options considered
## Consequences
```

| Status | Means | Set by |
|---|---|---|
| Proposed | Drafted with a spec, not yet approved | The planner |
| Accepted | The owner approved the change that carries it | `/flagship:propose`, on your approval |
| Superseded by NNNN | A later decision replaced it | The planner, in the change that adds NNNN |

Nobody edits an accepted decision's text. To change course, a new record
supersedes it, and the old one's Status line is the only edit. Existing
records in another format, such as adr-tools' `## Status` heading, are
read as they are.

## Ask for docs any time

To document or refresh the architecture without changing code, ask:

```text
/flagship:propose document the billing flow
/flagship:propose draft an architecture overview from the code
```

1. Flagship treats it as a tier-0, docs-only pull request.
2. The planner writes or refreshes the current docs from the code, and
   sets `Last verified` to today.
3. The architect checks each claim against the code and lists what it
   couldn't confirm. Fixes go back through the planner.
4. Flagship opens the pull request. The design-doc reviewers approve it,
   and a person merges it.

A diagram worked out from code can be wrong. That is why a person
reviews it.

## Diagrams

- Write diagrams in mermaid, inside the Markdown. They diff like text,
  GitHub renders them, and agents can read and edit them.
- Keep each diagram small and about one thing: a context diagram, a
  component diagram, one data flow. Several small diagrams beat one huge
  one.
- Name real paths in backticks (`src/server/export/**`), so the check
  can tell when one disappears.
- Each current doc carries `Last verified: <yyyy-mm-dd>`: the last day
  someone read the whole doc against the code.

Diagrams are checked lightly, as text, by `arch.mjs`. Nothing renders
them in CI.

## What is checked

### When the spec is written (spec-lint and the gate's Spec lint check)

Only when `specs/project.md` has an `## Architecture` section, and only
for a change with a `design.md` (tiers 2 and 3).

| Message | What to do | Who approves |
|---|---|---|
| `no "## Architecture" section: write "No change." or list the design docs this change updates (see specs/_templates/design.md)` | The planner adds the section. | The owner, with the spec |
| `"## Architecture" says neither "No change." nor which design docs this change updates` | Say "No change." or fill the table. | The owner, with the spec |
| `<doc> is a reference doc (history only): don't update it; describe the change in a current doc, or a new one in <folder>/` | Edit a current doc instead. To make the old doc current again, see [Change which docs are current](#change-which-docs-are-current). | The owner, with the spec |
| `<doc> isn't a design doc under "## Architecture" in specs/project.md: put it in <folder>/, or register it there first (a rule change)` | Move the new doc into the folder, or register it in its own pull request. | Whoever reviews `specs/project.md`, for a registration |
| `<doc>: a decision record is named <decisions>/NNNN-title.md, numbered after the last one` | Rename it. | The owner, with the spec |
| `<doc> doesn't exist: the planner writes the doc change with the spec, so the owner approves the actual text` | The planner writes the doc. `--draft` skips this while drafting. | The owner, with the spec |

### On the pull request (the gate's Trace check)

The docs that `design.md` lists need no task in `tasks.md`. In an
unsliced change, or a sliced change's final pull request, each one must
be in the pull request:

```text
docs/architecture/overview.md: design.md's Architecture section says this change updates it, but the pull request doesn't change it; commit the approved doc change with the spec
```

**To fix:** commit the doc edit that was approved with the spec. If it
was lost, the planner writes it again, and since the doc is part of what
was approved, the owner approves it again.

A doc edit that `design.md` doesn't list is scope creep, like any other
file no task lists (see [The CI gate](ci-gate.md#scope-creep)).

### The repo self-check

| Message | What to do |
|---|---|
| `specs/project.md:<line>: Architecture doc status "<value>" must be current or reference` | Fix the status. |
| `specs/project.md:<line>: Architecture doc <path> doesn't exist; fix the path, or take the row out` | Fix or remove the row. |
| Regulated: `<doc> is a current architecture doc, but its Owners row (...) has no reviewers; give it reviewers (such as @org/architects), so a person approves each change to the design` | Add reviewers to that Owners row, then run `codeowners.mjs --write`. |
| Regulated: `<folder>/ holds the architecture docs, but its Owners row (...) has no reviewers; ...` | The same, for the folder's row. |

Each fix changes `specs/project.md`, so it goes in its own pull request,
approved by whoever reviews `specs/project.md`.

### After a merge (doc-sync and arch.mjs)

`doc-sync` runs `node .flagship/scripts/arch.mjs` and reports what it
finds. Nothing fails or blocks. You can run it yourself at any time:

| Finding | What to do |
|---|---|
| `<doc>:<line>: the mermaid block doesn't start with a diagram type (flowchart, sequenceDiagram, erDiagram, ...)` | Start the block with its type. |
| `<doc>:<line>: the mermaid block is never closed` | Close it with ```` ``` ````. |
| ``<doc>:<line>: names `<path>`, which no longer exists; update the doc to match the code`` | Update the doc. |
| `<doc>: last verified <date>, <n> days ago; read it against the code, fix what changed, and update the date` | Read it against the code, or ask for a refresh. |
| `<doc>: no "Last verified: <yyyy-mm-dd>" line; ...` | Add the line after checking the doc. |
| `<decisions>/<file>: a decision record is named NNNN-title.md` | Rename it. |
| `<decisions>/<file>: no Status of Proposed, Accepted, Superseded, Deprecated or Rejected` | Add the Status line. |

Reference docs aren't checked. `--max-age <days>` changes the 180 days.
A fix is a docs-only pull request; ask for it with `/flagship:propose`.

## Change which docs are current

The `## Architecture` section is in `specs/project.md`, a rule file. To
mark a doc current or reference, register a new doc elsewhere, or move
the folder:

1. Edit the section in its own pull request.
2. If you mark a doc current, read it against the code first, and set
   its `Last verified` date.
3. If its Owners row needs reviewers (always for a current doc in the
   regulated profile), add them, and run
   `node .flagship/scripts/codeowners.mjs --write`.
4. Whoever reviews `specs/project.md` approves it, and a person merges it.

## Who does what

| | Who | Never |
|---|---|---|
| Decides whether the architecture changes, edits the docs, drafts decision records | `planner` agent | Edits a reference doc or an accepted decision's text |
| Checks the edits against the code | `architect` agent | Edits files, or approves |
| Reports drift after a merge | `doc-sync` agent | Edits files |
| Approves the doc edits with the spec | The owner | |
| Approves the pull request that carries them | The design-doc reviewers, through CODEOWNERS | |
| Decides which docs are current | You, at init; then whoever reviews `specs/project.md` | |

## Related

- [Walkthrough](walkthrough.md): one change from goal to merge
- [People and roles](people-and-roles.md): the planner, the architect and doc-sync
- [Reviewers and CODEOWNERS](reviewers.md): how the design-doc reviewers get asked
- [The CI gate](ci-gate.md): Spec lint and Trace
- [Getting started](getting-started.md): the init question about design docs
- [Scripts reference](scripts.md#archmjs): `arch.mjs`

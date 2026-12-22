# Flagship

Flagship is a plugin for Claude Code and GitHub Copilot that runs a
spec-driven agent crew in any repository. You state a goal; Flagship
picks how much process it needs, writes a spec for your approval, has
builders implement it in a pull request, has independent checkers review
it, and asks you before every decision that is yours. It is for a
developer or small team that wants agents to do the work without giving
up control of what ships.

It combines living specs, change folders and archiving (from OpenSpec)
with a versioned constitution, marked clarifications, test-first tasks
and an analyze step (from GitHub Spec Kit), and adds file ownership,
cost tiers, owner gates, per-repo models and one state file any tool can
resume from.

## What sets it apart

- **Built for regulated teams.** One setting, the `regulated` profile,
  requires human reviewers on every high-impact area, the rule files and
  the design docs. It keeps an audit record for every change, stops on
  patient data (SSNs, Medicare numbers, MRNs) as agents write and again
  in CI, and adds HIPAA Security and SOC 2 change-management principles
  to the constitution. See [docs/profiles.md](docs/profiles.md).
- **Approvals that hold.** An approval stores a fingerprint of the spec,
  so an edit made afterwards fails the CI gate until the owner approves
  again. In CI, every approval in the record must name the pull
  request's author or someone who approved it on GitHub.
- **File ownership.** `specs/project.md` says who owns which files and
  which areas are high-impact, and init writes `CODEOWNERS` from it.
  Builders stay in their own files, and the gate fails any file no task
  lists.
- **Asks, never locks you out.** Flagship stops and asks a person, then
  records who said yes: a guarded agent call, a waived gate check. Hard
  locking is GitHub's branch protection, which your admin chooses.
- **Splitting work across a team.** A large change can be split into
  slices, one per engineer, each in its own pull request and built in
  parallel once the shared contract lands. One spec approval covers
  every slice, and an integration branch or a feature flag keeps
  half-built work away from users. See [docs/slicing.md](docs/slicing.md).
- **Design docs that stay current.** When a change alters the
  architecture, the planner updates the docs and diagrams and drafts a
  decision record with the spec. You approve the actual text, and it
  lands in the same pull request as the code. See
  [docs/architecture.md](docs/architecture.md).
- **Process sized to the change.** Four tiers, from a typo (no agents)
  to a high-impact change (the architect reviews twice), so small fixes
  stay cheap.

**See it run:** [an end-to-end example](examples/clinic-reminders/README.md)
on a sample clinic app, from setup to a merged feature, with every pull
request public.

**Documentation:** [docs/README.md](docs/README.md) lists every feature
and links to the details, starting with a step-by-step walkthrough.

## Install

**Claude Code**

```text
/plugin marketplace add mrmushfiq/flagship
/plugin install flagship@flagship
/flagship:init
```

**Copilot CLI** (VS Code picks up plugins installed this way)

```text
copilot plugin marketplace add mrmushfiq/flagship
copilot plugin install flagship@flagship
```

Then run the `init` skill once in Claude Code or Copilot.

**For everyone who clones the repo.** `init` writes the plugin into
`.claude/settings.json` and `.github/copilot/settings.json`
(`extraKnownMarketplaces` and `enabledPlugins`). Commit both: Claude Code
offers the plugin after a teammate trusts the folder, and Copilot enables
it by default (members can turn it off locally; the cloud agent always
uses the repo setting).

**Without either plugin.** `/flagship:init --vendor` copies the agents,
skills (renamed `flagship-<name>`), scripts and guard hook into the repo.
`--vendor codex` also writes Codex agents. Don't enable the plugin and a
vendored copy together; every agent and hook would run twice.

**Names in each harness**

| Thing | Claude Code (plugin) | Copilot | Vendored / Codex |
|---|---|---|---|
| Skills | `/flagship:init`, `/flagship:next`, `/flagship:propose`, ... | `/flagship:next`, ... (Copilot CLI) | `/flagship-init`, ... |
| Role agents | `flagship:planner`, `flagship:backend-engineer`, ... | `flagship:planner`, ... (Copilot CLI); a repo override is `planner` | `planner`, ... |
| Coordinator | the main session | the `flagship:flagship` agent (Copilot CLI) | the main session |

## What `init` writes

```text
AGENTS.md                     facts every agent needs; at most 60 lines
CLAUDE.md                     @AGENTS.md (Claude Code reads it everywhere)
<area>/AGENTS.md              rules for a high-impact folder, if you want them
specs/constitution.md         your principles, versioned
specs/state.md                where things stand
specs/project.md              owners, high-impact areas, design docs, models, role notes
specs/README.md               the process
specs/_templates/, specs/recipes/, specs/changes/archive/
.claude/settings.json         permissions + the plugin (merged, your keys kept)
.github/copilot/settings.json the plugin (merged)
.github/PULL_REQUEST_TEMPLATE.md   only if you have none
.github/workflows/flagship.yml     the CI gate (unless you opt out)
.flagship/scripts/            the scripts the gate runs, so CI needs no download
.github/CODEOWNERS            from the Reviewers in specs/project.md, if none exists
specs/security/               security checklists (Regulated, or when you set deployment types)
docs/architecture/overview.md a starter design doc, when the repo has none (existing ones stay put)
docs/decisions/README.md      the decision record format
```

Three files to know:

- **`specs/constitution.md`**: 3 to 9 principles, each with MUST and
  SHOULD rules and how it is checked. It wins over everything else.
- **`specs/state.md`**: what's in flight, what's next, what waits on
  you. About 40 lines of pointers.
- **`specs/project.md`**: who owns which files, which areas are
  high-impact, which design docs describe the system, which models run
  each role, and notes per role.

`init` detects your layout, asks at most four questions (plus one round
in the regulated profile), drafts the
constitution from your existing rules and README, and waits for you to
ratify it. It never replaces an existing `AGENTS.md` or spec file; it
shows a merge instead.

## The flow

```text
/flagship:init            once
/flagship:next            whenever you're unsure: where things stand, what to do
/flagship:propose <goal>  writes the spec; you approve with one click
/flagship:apply <id>      builds, reviews, asks which findings to fix; you merge
```

Every skill ends with what to do next, as a ready-to-run command.

| Tier | When | Agents | Rough cost |
|---|---|---|---|
| 0. Tiny | No behavior change, no new words: a typo, a doc fix, a minor bump | None; a plain pull request | A few thousand tokens |
| 1. Recipe | Follows a recipe in `specs/recipes/` | content-writer, one builder at medium, a quick review | About 3 agent runs |
| 2. New | Anything else | planner, writers, builders, review, QA | About 6 to 9 agent runs |
| 3. High-impact | Touches a high-impact area or trigger | Tier 2 plus the architect twice, builders on Opus | The most |

Taking a shortcut is your call. `propose` always asks before tier 0 or 1,
saying what the shortcut skips. When the impact is unclear it asks about
the specific doubt ("other tools may read this file; treat it as a public
contract?") and recommends the higher tier. A change that turns out to
need more stops and asks to move up.

## Owners and high-impact areas

Every file belongs to exactly one role, through the Owners table in
`specs/project.md`. The most specific pattern wins: a literal path beats
a glob, then a longer literal prefix, then a file-name pattern over a
folder pattern. So `src/app/**` (pages) and `src/app/**/route.ts` (server
routes) can share a folder. Each row has a kind (`client`, `server`,
`data`, `infra`, `shared`, `tests`, `docs`, `specs`), which `init` uses to
propose owners and the planner uses to split tasks. A task whose files
have two owners is split. Check a path with
`node .flagship/scripts/owners.mjs --explain <path>`.

High-impact areas are where a mistake is expensive, hard to undo, or
reaches users or data: the data model, auth and security, public
contracts, infra and deploy, user data leaving the device, dependencies,
and any area you add. Each has optional paths and triggers. A change is
tier 3 when a task touches one of the paths, the planner finds a trigger,
or you say so. To add an area, add a row to the High-impact table;
`spec-lint` enforces it from then on.

## Roles and models

| Role | Does | Default model | Effort |
|---|---|---|---|
| planner | Writes the change folder | `claude-opus-5-5` | medium |
| content-writer | Writes and fact-checks user-facing words | `claude-opus-5-5` | medium |
| ux-designer | Audits, directions, visual spec, critique | `claude-opus-5-5` | high |
| architect | Reviews high-impact specs and pull requests | `claude-opus-5-5` | high |
| frontend-engineer | Builds `client` tasks, opens the pull request | `claude-sonnet-5-5` | high |
| backend-engineer | Builds `server`, `data` and `infra` tasks | `claude-sonnet-5-5` | high |
| qa-engineer | Acceptance map and extra tests | `claude-sonnet-5-5` | medium |
| code-reviewer | Reviews each pull request | `claude-opus-5-5` | medium |
| security-reviewer | Drafts the threat model for sensitive high-impact changes; a person signs it off | `claude-opus-5-5` | high |
| doc-sync | Checks status docs against `main` | `claude-haiku-5-5` | low |

Specs and reviews decide what everything else does, so they run on Opus.
Builders and QA spend most of the tokens on well-scoped work, so they run
on Sonnet, and every pull request gets an Opus review. doc-sync is a
search, so it runs on Haiku.

Where a role's model comes from, first match wins:

1. **This change:** an escalation in `proposal.md` → Models, approved
   with the spec.
2. **This repo:** `specs/project.md` → Models, a row per role plus
   `default` and `builder (high-impact)`.
3. **Flagship's default** in the agent file.

There is no per-user level: plugin `userConfig` values are not
substituted into agent frontmatter in our tests, and an unset one breaks
the agent.

A cell holds a full id (`claude-opus-5-5`), an alias (`opus`) or
`inherit`. A full id pins a model until someone edits the table; an alias
moves to each new release. In Claude Code, `propose` and `apply` pass the
resolved model and effort each time they launch an agent, but a launch
accepts only an alias, so a pinned id from another release runs as its
alias (`models.mjs` says so). To pin exact ids, vendor the agents. An
agent you launch by hand uses its file's default. `/flagship:models`
shows every role's model and its source, edits the table and regenerates
the files below.

In Copilot, Flagship's agents carry no model, so they run on the
session's model. For a role with a Copilot model in the table,
`/flagship:models` writes `.github/agents/<role>.agent.md` with that model.
Copilot lists it as `<role>` beside the plugin's `flagship:<role>`, and
the skills launch it when the file exists. Copilot cells use Copilot's
ids, with dots (`claude-sonnet-5.5`); `copilot help config` lists them.
In Codex the resolved values are written into `.codex/agents/*.toml`.

Escalation: a builder whose tasks touch a high-impact area runs on the
`builder (high-impact)` row (Opus by default), approved with the spec.
Fable is for a big architecture decision, chosen by you for that change,
naming the spend.

## Approvals

| Covered by approving a spec | Always its own yes |
|---|---|
| Committing the spec on its branch | Any change to approved copy |
| Building, in worktrees where the harness has them | Each round of fixes from findings |
| Pushing `flagship/*` branches | Merging |
| Opening the pull request | Production migrations and infrastructure applies |
| Code review, QA and the visual critique | Spend, accounts, Fable runs |
| | Widening the change |

The approval is written into `proposal.md`, so it carries across tools.
Any edit to the change after approval sets it back to draft.

## Enforcement

Prompts are guidance. These are enforced:

- **CI gate** (`.github/workflows/flagship.yml`, the "Flagship gate"
  check): on every pull request, the repo self-check, CODEOWNERS in
  step, a scan of the added lines for secrets and patient data, the
  spec's approval, `spec-lint`, the audit record, the approved copy and
  a trace of every changed file against its task. With branch
  protection, nothing merges without it and a code owner's approval;
  this is the real control. See [docs/ci-gate.md](docs/ci-gate.md) and
  [docs/branch-protection.md](docs/branch-protection.md).
- **Guard hook** (`scripts/guard.mjs`, PreToolUse): asks a person before a push to
  `main`, `master`, the base branch or any other protected branch in any
  form, a secret (and patient-like data in the regulated profile) in
  anything an agent writes, any use of a data file (`*.dump`,
  `exports/**`, ...), a force push without
  `--force-with-lease`, any shell command or file read or write naming a
  `.env*` file (except `.env.example`), and the owner-only commands in
  `specs/project.md`. It runs in Claude Code and Copilot CLI, inside
  subagents too. It never denies outright: the person decides, and a
  PostToolUse hook records who approved in the change's audit record.
  If it can't find `specs/project.md` it still asks about the rest and
  warns. Every question says what to do instead and how to change the
  rule: [docs/blocks.md](docs/blocks.md). The Codex export has no guard hook: in
  Codex these rules rest on `AGENTS.md` and the agents' instructions.
- **Settings:** `.claude/settings.json` asks before the same pushes,
  `.env` reads and owner-only commands, and before merging or installing
  a package. Flagship writes no `deny` rules. Copilot has no per-repo permission rules; the hook is the
  guard there.
- **Scripts:** `spec-lint` checks the analyze items a script can check,
  `check-copy` checks the shipped words against the approved ones, and
  `owners` checks ownership.
- **Read-only roles** (architect, code-reviewer, security-reviewer,
  doc-sync) have no edit
  tools in Claude Code. Copilot and Codex can't remove the shell from
  them, so there it is an instruction.

## Switching tools

Any tool starts from `AGENTS.md`, then `specs/state.md`; the change
folder holds everything else. Claude Code, Copilot and Codex all read
`AGENTS.md` (Claude Code through `CLAUDE.md`'s `@AGENTS.md`). No separate
handoff file is needed.

## Support matrix

Filled from the checks run for this release. "Not tested" means the
surface needs the manual checklist in `docs/surface-tests.md`.

| Feature | Claude Code | Claude in VS Code | Copilot in VS Code | Copilot CLI | Copilot cloud agent | Codex |
|---|---|---|---|---|---|---|
| Skills | works | not tested | not tested | works (`/flagship:next` run end to end) | not tested | not tested (exported) |
| Agents | works | not tested | not tested | works (launched `flagship:qa-engineer`) | not tested | not tested (exported) |
| Coordinator | n/a | n/a | not tested | loads; not exercised | not tested | n/a |
| Worktrees | not tested | not tested | missing (one builder at a time) | missing | missing | missing |
| Guard hook | works | not tested | not tested | works (shell, file tool, subagent) | not tested | missing |
| Read-only roles | works (tools list) | not tested | partial (shell stays) | partial (shell stays) | partial (shell stays) | partial (instruction only) |
| Model control | works (alias and effort per launch) | not tested | not tested | partial: no per-launch model; a repo override's model is requested, but none could be confirmed running | not tested | not tested (written into TOML) |

Tested with Claude Code 2.1.330 and Copilot CLI 1.0.120. In Copilot, trust
the model on the CLI's line for each subagent, not the agent's own
report: one agent named a different model than the CLI showed.

## Compared with OpenSpec and Spec Kit

| | OpenSpec | Spec Kit | Flagship |
|---|---|---|---|
| Living specs, change folders, deltas, archive | yes | no | yes, from OpenSpec |
| Constitution with versioning | no | yes | yes, from Spec Kit |
| Clarifications, analyze step | partial | yes | yes, plus a script for the mechanical checks |
| Works across many AI tools | yes | yes | Claude Code, Copilot, Codex |
| Agent crew with independent review and QA | no | no | yes |
| File ownership and high-impact areas | no | no | yes |
| Cost tiers | no | no | yes |
| Size | small | moderate | moderate |

OpenSpec is lighter if you want only specs and deltas. Spec Kit has a
wider set of commands and templates for the spec itself. Flagship is for
when agents also build and review, and you want the gates.

## Writing a recipe

After a tier-2 change of a kind that will repeat has merged, run
`/flagship:recipe <archived change folder>`. It writes
`specs/recipes/<name>.md`: when to use it, the steps, the tier-1 change
folder, the facts the content-writer picks, and the test lists the
builder extends. The next change of that kind runs as tier 1.

## Amending the constitution

Run `/flagship:constitution <what to change>`. It applies the change,
bumps the version (MAJOR for a removed or redefined principle, MINOR for
an added one, PATCH for wording), writes a Sync Impact Report for review,
flags any principle nobody can check, and stops. The amendment goes in
through a tier-0 pull request, with the report in its description.

## Development

```text
node --test                           all tests (Node 20 or later, no dependencies)
node scripts/build-copilot.mjs        regenerate plugin.json and com.github.copilot/
node scripts/build-copilot.mjs --check   CI: generated files match their sources
claude plugin validate . --strict     run locally; CI doesn't log in to Claude
claude --plugin-dir .                 load this checkout for one session
```

`agents/` is the source for every agent. Never edit `plugin.json` or
`com.github.copilot/` by hand. `fixtures/` holds the sample repos the
tests use.

## License

MIT

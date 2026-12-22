# Scripts reference

This page lists every script Flagship ships: what it does, how to run it, each flag, its exit codes, and an example. The skills and the CI gate run these for you; you run them yourself to check something, to debug a failed gate, or in your own automation.

Read it if you are an engineer, a reviewer chasing a gate failure, or a repo admin wiring Flagship into CI.

## Before you start

- **Node 20 or later.** The scripts are plain Node.js modules with no dependencies: there is nothing to install.
- **Where they are.** In the plugin, they live at `${CLAUDE_PLUGIN_ROOT}/scripts/`. `/flagship:init` copies them, with their `lib/` helpers, into `.flagship/scripts/` in your repo, so the CI gate can run them without the plugin. (It does this when you keep the CI gate on, which is the default.) Each copy carries a note: "copied by flagship init for the CI gate; do not edit. Rerun /flagship:init to update."
- **How to run them.** From anywhere in your repo:

  ```sh
  node .flagship/scripts/<name>.mjs
  ```

- **Which repo.** Most scripts find the repo by walking up from the current folder to the one that holds `specs/project.md`. Pass `--root <dir>` to name it instead. Without either, they stop with "no specs/project.md at --root, or here or above; run /flagship:init first, or pass --root" and exit 2.
- **Exit codes.** Almost every script uses the same three: **0** means done or no findings, **1** means findings or problems, **2** means a usage error (a wrong flag, or a missing file or folder). Each script below lists its own.
- **Some scripts need the rest of the plugin.** `export.mjs` and `build-copilot.mjs` read the plugin's `agents/` and `skills/` folders, so run them from the plugin, not from `.flagship/scripts/`. `init.mjs --write` needs the init templates: from the plugin, or from a vendored copy in `.claude/skills/flagship-init/` or `.agents/skills/flagship-init/`. `packs.mjs` also works from `.flagship/scripts/`: init copies the packs into `.flagship/packs/`.

| Group | Scripts |
|---|---|
| [Setup](#setup) | `init.mjs`, `owners.mjs`, `codeowners.mjs`, `settings.mjs`, `packs.mjs` |
| [Specs and changes](#specs-and-changes) | `spec-lint.mjs`, `check-copy.mjs`, `branches.mjs`, `slices.mjs`, `record.mjs`, `arch.mjs` |
| [CI](#ci) | `gate.mjs`, `trace.mjs` |
| [Data and security](#data-and-security) | `scan.mjs`, `guard.mjs` |
| [Models and export](#models-and-export) | `models.mjs`, `export.mjs`, `build-copilot.mjs` |

## Setup

### init.mjs

The mechanical half of `/flagship:init`. It finds your stack and folders, and writes the files from the answers the skill confirms with you. You rarely run it by hand.

```text
node .flagship/scripts/init.mjs --detect [--root <dir>]
node .flagship/scripts/init.mjs --write <answers.json> [--root <dir>] [--dry-run]
```

| Flag | What it does |
|---|---|
| `--detect` | Prints JSON: what it found (package manager, frameworks, test runners, CI, Docker, infrastructure, workspace packages, existing files, the base and protected branches), open questions, and a draft `answers` object. |
| `--write <answers.json>` | Writes the files from the answers. It never replaces an existing `AGENTS.md`, spec file or pull request template: it reports them and saves the proposed text in a temp folder. It merges `.claude/settings.json` and `.github/copilot/settings.json`, keeping every existing key. |
| `--dry-run` | With `--write`: prints the plan ("Planned (dry run, nothing written):") and writes nothing. |
| `--root <dir>` | The repo to set up. Default: the current folder. |

Exit codes: 0 done. 1 problems in the answers, each printed as `answers: ...`. 2 usage error.

```sh
node .flagship/scripts/init.mjs --detect
```

### owners.mjs

Says who owns a file, by the `## Owners` table in `specs/project.md`. The most specific pattern wins. See [people-and-roles.md](people-and-roles.md).

```text
node .flagship/scripts/owners.mjs <path>... [--root <dir>]
node .flagship/scripts/owners.mjs --unowned [--root <dir>]
node .flagship/scripts/owners.mjs --explain <path>... [--root <dir>]
```

| Flag | What it does |
|---|---|
| `<path>...` | Prints the owner, kind and matching row for each path. |
| `--unowned` | Lists every file in the repo that no row covers, and every file two equally specific rows match (a collision). |
| `--explain <path>...` | Lists every row that matches each path, most specific first, and marks the one that wins. |
| `--root <dir>` | The repo root. Default: the folder above `specs/project.md`. |

Exit codes: 0 every path resolved. 1 an unowned file, a collision, or a problem in `specs/project.md`. 2 usage error.

```sh
node .flagship/scripts/owners.mjs src/server/export/csv.ts
# src/server/export/csv.ts: backend-engineer (server) via `src/server/**`, project.md:14
```

### codeowners.mjs

Builds `.github/CODEOWNERS` from the Reviewers columns in `specs/project.md`, and prints the branch-protection command for an admin. Reviewers are people: GitHub users, teams or emails. See [reviewers.md](reviewers.md) and [branch-protection.md](branch-protection.md).

```text
node .flagship/scripts/codeowners.mjs [--write | --check | --protection] [--root <dir>]
```

| Flag | What it does |
|---|---|
| (none) | Prints the CODEOWNERS file it would write. |
| `--write` | Writes `.github/CODEOWNERS`. A CODEOWNERS file Flagship didn't write is never replaced: it prints the proposed file for you to merge by hand. |
| `--check` | Fails when `.github/CODEOWNERS` doesn't match `specs/project.md`. A hand-written file passes, with a note. |
| `--protection` | Prints the `gh api` command that turns on branch protection for the base and `main`. Flagship never runs it; a repo admin does. |
| `--root <dir>` | The repo root. |

Exit codes: 0 done or up to date. 1 out of date, a problem in `specs/project.md`, or `--write` found a CODEOWNERS file Flagship didn't write. 2 usage error.

```sh
node .flagship/scripts/codeowners.mjs --check
# .github/CODEOWNERS matches the Reviewers in specs/project.md.
```

### settings.mjs

Keeps the ask rules in `.claude/settings.json` in step with `specs/project.md`: a push to each protected branch, and each owner-only command. They are `ask` rules, so Claude Code asks a person, who can approve; Flagship never writes `deny` rules. Init writes them once; they drift when the Branches or Owner-only commands sections change. It changes only the entries Flagship wrote, which init lists in `.flagship/claude-ask.json`; your own rules stay. Deny rules Flagship 0.1.0 wrote (listed in `.flagship/claude-deny.json`) move to `ask`.

```text
node .flagship/scripts/settings.mjs [--check | --write] [--root <dir>]
```

| Flag | What it does |
|---|---|
| `--check` (default) | Lists each rule that is `missing` (the project calls for it), `stale` (Flagship wrote it, and the project no longer calls for it), or `deny, should ask` (a deny rule Flagship 0.1.0 wrote). |
| `--write` | Adds the missing rules, removes the stale ones, moves Flagship's old deny rules to ask, and writes `.flagship/claude-ask.json`. |
| `--root <dir>` | The repo root. |

Exit codes: 0 in step, fixed, or no `.claude/settings.json`. 1 out of step (with `--check`), or the settings file isn't valid JSON. 2 usage error.

The self-check notes drift (`note: .claude/settings.json has 3 ask rules out of step ...`) but doesn't fail on it: the guard reads `specs/project.md` on every call, so a stale rule only asks more than it should, and a missing one is still caught by the guard.

```sh
node .flagship/scripts/settings.mjs --write
# added: Bash(git push * staging)
# removed: Bash(terraform apply*)
# Updated .claude/settings.json. Commit it with the specs/project.md change.
```

### packs.mjs

Ready-made constitution principles for a regulated team (`hipaa-security`, `soc2-change`), numbered to follow the articles already in `specs/constitution.md`. `/flagship:constitution` and `/flagship:init` use it.

```text
node .flagship/scripts/packs.mjs --list
node .flagship/scripts/packs.mjs <pack> [--root <dir>]
node .flagship/scripts/packs.mjs <pack> --add [--root <dir>]
```

| Flag | What it does |
|---|---|
| `--list` | Lists the packs with a one-line summary each. |
| `<pack>` | Prints the pack, numbered after your last article. |
| `--add` | Adds the pack after the last article under `## Principles`. It skips a pack already there, and it doesn't bump the constitution's version: the constitution skill does that, and the owner approves the amendment. |
| `--root <dir>` | The repo root. |

Exit codes: 0 done. 1 the pack is already in the constitution. 2 usage error, an unknown pack, no packs folder, or no `specs/constitution.md` for `--add`.

```sh
node .flagship/scripts/packs.mjs soc2-change --add
```

## Specs and changes

### spec-lint.mjs

The checks on a change folder that a script can do: tier line, clarification markers, requirements with GIVEN/WHEN/THEN scenarios, tasks with owners, files and requirement ids, slice rules, the test plan, the Constitution check, copy and the threat model. `--self-check` checks the repo's own Flagship files. The gate runs both.

```text
node .flagship/scripts/spec-lint.mjs <change-folder> [--draft] [--root <dir>]
node .flagship/scripts/spec-lint.mjs --self-check [--root <dir>]
```

| Flag | What it does |
|---|---|
| `<change-folder>` | The folder to check, such as `specs/changes/add-export-csv`. It must hold `proposal.md`. |
| `--draft` | Allows up to three `[NEEDS CLARIFICATION]` markers, for a spec still waiting on the owner's answers. Without it, none are allowed. |
| `--self-check` | Checks `specs/project.md`, `specs/constitution.md` and `specs/state.md`, the Models table, the regulated profile's reviewers, approved models, and that every file has exactly one owner. |
| `--root <dir>` | The repo root. |

Exit codes: 0 no findings. 1 findings, one per line, then a count. 2 usage error.

```sh
node .flagship/scripts/spec-lint.mjs specs/changes/add-export-csv
# specs/changes/add-export-csv: passes the mechanical analyze checks.
```

### check-copy.mjs

Checks that every approved string in a change's `copy.md` appears in the code exactly. It reads the Text column of `## Strings` and the paragraphs and list items under `## Long text`, and searches the paths under `## Copy sources` in `specs/project.md`, skipping test files. It evens out whitespace, string escapes, HTML entities and JSX spacing, but not quotes or wording. Each missing string is shown with the closest match.

```text
node .flagship/scripts/check-copy.mjs <copy.md> [--root <dir>]
```

| Flag | What it does |
|---|---|
| `<copy.md>` | The change's `copy.md`. |
| `--root <dir>` | The repo root. Default: the nearest folder above `copy.md` that holds `specs/project.md`. |

Exit codes: 0 every string found. 1 missing or changed strings. 2 usage error, including when `specs/project.md` lists no `## Copy sources` or they hold no text files.

```sh
node .flagship/scripts/check-copy.mjs specs/changes/add-export-csv/copy.md
```

### branches.mjs

Where you are: the base branch, the protected branches, your current branch, and a change's branch and pull request target. The skills read it to decide where to branch from and whether to switch your checkout. See [branches.md](branches.md).

```text
node .flagship/scripts/branches.mjs [--change <id>] [--root <dir>]
node .flagship/scripts/branches.mjs --detect [--root <dir>]
```

It prints JSON:

| Field | Meaning |
|---|---|
| `base`, `protected` | From `## Branches` in `specs/project.md`. |
| `current`, `clean` | Your current branch, and whether you have uncommitted changes to tracked files. |
| `switch` | Your `git config flagship.switch` value: `ask`, `always` or `never`. Default `ask`. |
| `change` | With `--change`: the change's branch, its `target` (the "Pull request into" line in `proposal.md`, else the base), `onBranch`, `exists` (locally or on `origin`), and `worktree` (another worktree that has the branch checked out, or null). |
| `backMerge` | Only when the base isn't `main` and both are on `origin`: the count of commits on `origin/main` that the base lacks (a hotfix to merge back), with a message, or null. |

| Flag | What it does |
|---|---|
| `--change <id>` | Adds the `change` field for that change id. |
| `--detect` | Prints what init proposes instead: the base, the protected and release branches found on `origin` and locally, and the question to ask, if any. Doesn't need `specs/project.md`. |
| `--root <dir>` | The repo root. |

Exit codes: 0 done. 2 usage error.

```sh
node .flagship/scripts/branches.mjs --change add-export-csv
```

### slices.mjs

Where each slice of a sliced change stands, worked out from git: `merged`, `pushed`, `ready` or `waiting`. Run `git fetch origin` first; it reads the branches on `origin`. See [slicing.md](slicing.md#slice-status).

```text
node .flagship/scripts/slices.mjs <change-folder | change-id> [--assignee @name] [--json] [--root <dir>]
```

| Flag | What it does |
|---|---|
| `<change-folder>` or `<change-id>` | The change. When the folder isn't in your checkout (a sliced change's spec lives on `flagship/<id>` until it merges), it reads the spec from `origin`: the integration branch, then a slice branch, then the base. The table starts with `(The spec isn't in this checkout; read from origin/flagship/<id>.)`, and `--json` has `readFrom`. Nothing is switched or checked out. |
| `--assignee @name` | Shows only the slices assigned to that GitHub handle. |
| `--json` | Prints JSON instead of a table. |
| `--root <dir>` | The repo root. Default: the nearest folder above the change folder that holds `specs/project.md`. |

Exit codes: 0 done. 1 the change isn't split into slices ("... isn't split into slices: one pull request builds it."). 2 usage error, or no `tasks.md` here or on any of those branches.

```sh
git fetch origin
node .flagship/scripts/slices.mjs specs/changes/add-export-csv --assignee @chen
```

### record.mjs

The audit record: who approved a change, which agent and model built it, what checked it, and what happened to each finding. It appends rows to `record.md` in the change folder (or `record-<slice>.md` for a slice), and checks the record the way the gate does. The skills write the rows; nobody edits the file by hand. See [audit-record.md](audit-record.md).

```text
node .flagship/scripts/record.mjs <change-folder> --event <event> --detail "<text>" [--who <who>] [--commit <sha>] [--slice <name>]
node .flagship/scripts/record.mjs --approvals --event waived|note --detail "<text>" [--who <who>] [--root <dir>]
node .flagship/scripts/record.mjs <change-folder> --check [--slice <name>] [--base <ref>] [--head <ref>] [--root <dir>]
```

| Flag | What it does |
|---|---|
| `--event <event>` | One of `approved`, `opened`, `built`, `check`, `review`, `finding`, `fixed`, `waived`, `allowed`, `note`. The guard writes `allowed`. |
| `--detail "<text>"` | The row's text. A `finding` starts with its id (`F1 [blocking] code-reviewer: ...`), `fixed` with the finding id (`F1`), `waived` with the id and a reason (`F2: <reason>`) or a failed gate check and a reason (`check Trace: <reason>`), and `opened` with the pull request (`#42 into dev`). An `approved` row whose detail starts with `spec` gets the spec's fingerprint added (`fp:3f9a0c41b2d7`). |
| `--who <who>` | A person as `@login`, or an agent as `agent:<role>`. Default (or `me`): you, from `gh`, else `git config user.name`. `approved` and `waived` must be a person; `built` must be an agent. |
| `--commit <sha>` | The commit the row is about. |
| `--slice <name>` | Writes to, or checks, `record-<slice>.md` as well as `record.md`. |
| `--approvals` | Writes to `.flagship/approvals.md` instead of a change folder: a person's waiver on a pull request with no change folder (tier 0). |
| `--check` | Checks the record: rows only added since `--base`, an approval by a person, the spec unchanged since that approval (its fingerprint), a `built` row for every builder with tasks, every finding fixed or waived, and every named commit part of the pull request. A commit a squash merge dropped is looked up in `refs/pull/<n>/head` of the pull request an `opened` row names, fetched from `origin` once. |
| `--base <ref>`, `--head <ref>` | With `--check`: the range to compare. `--head` defaults to `HEAD`. |
| `--root <dir>` | The repo root. |

Exit codes: 0 row added, or the record holds up. 1 problems in the record. 2 usage error, including a row that breaks the rules above (such as an agent approving).

```sh
node .flagship/scripts/record.mjs specs/changes/add-export-csv --event approved --detail "spec, tier 2" --who me
```

### arch.mjs

A light check of the design docs listed under "## Architecture" in `specs/project.md`, for `doc-sync` to report after a merge. It reads the text; it never renders a diagram. Reference docs aren't checked. See [architecture.md](architecture.md#after-a-merge-doc-sync-and-archmjs).

```text
node .flagship/scripts/arch.mjs [--max-age <days>] [--json] [--root <dir>]
```

| Flag | What it does |
|---|---|
| (none) | Checks each current doc: every mermaid block starts with a diagram type and is closed; every repo path it names in backticks exists; `Last verified: <yyyy-mm-dd>` is there and recent. Checks each decision record: named `NNNN-title.md`, with a Status. |
| `--max-age <days>` | How old `Last verified` may be. Default 180. |
| `--json` | Prints the findings as JSON. |
| `--root <dir>` | The repo root. |

Exit codes: 0 nothing to report, or no `## Architecture` section. 1 findings. 2 usage error.

```sh
node .flagship/scripts/arch.mjs
# docs/architecture/overview.md:5: names `db/schema.ts`, which no longer exists; update the doc to match the code
```

## CI

### gate.mjs

Every check a pull request must pass, run by `.github/workflows/flagship.yml`. It writes the review packet and posts it as one pull request comment. See [ci-gate.md](ci-gate.md).

The checks: the repo self-check, CODEOWNERS in step with `specs/project.md`, sensitive data in the added lines, and the trace. With a change folder, also: the spec is approved (and unchanged since, when it has a record), spec-lint, the audit record (required in the regulated profile, or when the change has one), and the approved copy when there is a `copy.md`.

```text
node .flagship/scripts/gate.mjs [--base <ref>] [--head <ref>] [--head-ref <branch>] [--pr <number>] [--out <file>] [--root <dir>]
node .flagship/scripts/gate.mjs --post <file> --pr <number>
```

| Flag | What it does |
|---|---|
| `--base <ref>` | What to compare with. Default: `origin/<base>`, else the local base branch. CI passes `origin/$BASE_REF`, the pull request's base. |
| `--head <ref>` | The pull request's head. Default `HEAD`. |
| `--head-ref <branch>` | The pull request's branch name. When the diff doesn't name the change, the gate finds it, and the slice, from `flagship/<id>` or `flagship/<id>.<slice>`. |
| `--pr <number>` | Asks GitHub (with `gh`, signed in or `GH_TOKEN`) who opened the pull request and who approved it. Each approval or waiver the pull request adds to the audit record must name one of them. Without it, names aren't checked. CI always passes it. |
| `--out <file>` | Also writes the packet (Markdown) to this file. It always goes to stdout, and to `$GITHUB_STEP_SUMMARY` when that is set. |
| `--root <dir>` | The repo root. |
| `--post <file> --pr <number>` | Posts the packet as one pull request comment, or updates the one posted before. Needs `gh`, `GH_TOKEN`, and `GITHUB_REPOSITORY` naming the repo. |

Exit codes: 0 every check passed. 1 a check failed. 2 usage error, or a commit that doesn't exist. A missing base says "fetch it first (actions/checkout with fetch-depth: 0)".

```sh
git fetch origin
node .flagship/scripts/gate.mjs --base origin/dev --head-ref "$(git branch --show-current)"
```

### trace.mjs

The review packet: a pull request's diff set against its approved spec. It finds changed files no task covers (scope creep), files with no owner, requirements with no test, tests the plan names that don't exist, and a change with no change folder that touches a high-impact path. It lists the changed files riskiest first, with owner, task and lines, and each requirement with its test. Without a folder, it finds the change folder the diff touches; a diff with none is a tier-0 change.

```text
node .flagship/scripts/trace.mjs [<change-folder>] [--base <ref>] [--head <ref>] [--slice <name>] [--json] [--root <dir>]
```

| Flag | What it does |
|---|---|
| `<change-folder>` | The change to trace against. Optional. |
| `--base <ref>` | What to compare with. Default: `origin/<base>` from `specs/project.md`, else the local base branch. |
| `--head <ref>` | Default `HEAD`. |
| `--slice <name>` | Checks the diff against that slice's tasks only. A file another slice lists is a finding. See [slicing.md](slicing.md#the-gate-keeps-a-slice-to-its-own-files). |
| `--json` | Prints JSON instead of Markdown. |
| `--root <dir>` | The repo root. |

Exit codes: 0 no findings. 1 findings. 2 usage error, such as no base to compare with, a ref that doesn't exist, an unknown slice, or a diff that touches more than one change folder without a folder named.

```sh
node .flagship/scripts/trace.mjs specs/changes/add-export-csv --base origin/dev
```

## Data and security

### scan.mjs

Scans the lines a pull request adds for secrets and patient-like data. It is the CI backstop to the guard hook, which only runs where the plugin is on. It skips folders under "Sensitive data > Allowed" in `specs/project.md` and never prints a value in full. See [sensitive-data.md](sensitive-data.md).

| Finding | Effect |
|---|---|
| `secret` | Always fails. |
| `patient` | Fails when "Patient data" is `block`; a warning when `warn`. |
| `log` | A log line that names a patient field: a note for the reviewer, never a failure. |
| `exposure` | Infrastructure code that opens a resource to the internet: fails in a path whose deployment type is `internal-onprem` or `internal-cloud`, a note elsewhere. |
| `tracker` | A third-party script added to a page: a note (checklist item PB-04 for public apps). |

```text
node .flagship/scripts/scan.mjs [--base <ref>] [--head <ref>] [--json] [--root <dir>]
node .flagship/scripts/scan.mjs --files <path>... [--json] [--root <dir>]
```

| Flag | What it does |
|---|---|
| `--base <ref>` | What to compare with. Default: `origin/<base>`, else the local base branch. |
| `--head <ref>` | Default `HEAD`. |
| `--files <path>...` | Scans whole files instead of a diff. |
| `--json` | Prints JSON. |
| `--root <dir>` | The repo root. |

Exit codes: 0 nothing that fails. 1 findings that fail. 2 usage error.

```sh
node .flagship/scripts/scan.mjs --files test/fixtures/patients.json
```

### guard.mjs

The hook that runs before every agent tool call in Claude Code and Copilot. It stops and asks a person before pushes to protected branches, force pushes without `--force-with-lease`, reading or writing `.env*` files (except `.env.example`), owner-only commands from `specs/project.md`, data files, and writes or commands that hold a secret or (when "Patient data" is `block`) patient-like data. It never denies outright: the person decides, and a second hook after the call records who approved. Where nobody can answer (Copilot's cloud agent, a headless run), the harness treats the question as a refusal. Every question says what to do instead and how to change the rule. See [blocks.md](blocks.md).

You don't run it by hand. The plugin wires it in with `node "${CLAUDE_PLUGIN_ROOT}/scripts/guard.mjs"`; a vendored copy uses `node "$CLAUDE_PROJECT_DIR/.flagship/scripts/guard.mjs"` in `.claude/settings.json`.

```text
node .flagship/scripts/guard.mjs [--after] < <hook input JSON>
```

It reads the hook input on stdin, in Claude Code's form (`tool_name`, `tool_input`, `cwd`) or Copilot's (`toolName`, `toolArgs`, `cwd`). With `--after` (the PostToolUse hook) it never decides anything: if the call that just ran is one it asks about, a person approved it, so it appends an `allowed` row with their login to the change's audit record (from the `flagship/<id>` branch), else to `.flagship/approvals.md`. The row names the rule, never the command's text.

Always exits 0. To ask, it prints `permissionDecision: "ask"` with the reason: under `hookSpecificOutput` for Claude Code, at the top level for Copilot CLI (VS Code gets both). Otherwise it prints `{}` (no decision). If the guard itself hits an error, it allows the call with a warning, because a crashing hook would deny every call in Copilot.

```sh
echo '{"tool_name":"Bash","tool_input":{"command":"git push origin dev"}}' | node .flagship/scripts/guard.mjs
```

## Models and export

### models.mjs

The model and effort each agent role runs on, and where each value came from: the `## Models` table in `specs/project.md`, a change's Models line in `proposal.md`, or Flagship's defaults. `/flagship:models` and the skills use it before launching agents.

```text
node .flagship/scripts/models.mjs [--role <role>] [--change <dir>] [--target claude|copilot|codex] [--root <dir>]
```

| Flag | What it does |
|---|---|
| `--role <role>` | One role only, such as `backend-engineer`. Default: every role. |
| `--change <dir>` | Applies that change's model escalations from `proposal.md`. |
| `--target <t>` | `claude` (default), `copilot` or `codex`. For Claude Code, `launch` in the output is what to pass when launching the agent (null means pass nothing). |
| `--root <dir>` | The repo root. Without it and with no `specs/project.md` found, it uses Flagship's defaults. |

Exit codes: 0 resolved. 1 problems, such as an unknown model id or alias, a model not in "Approved models", or a bad Models row. 2 usage error, including a `--root` with no `specs/project.md` or a `--change` folder with no `proposal.md`.

```sh
node .flagship/scripts/models.mjs --role backend-engineer --change specs/changes/add-export-csv
```

### export.mjs

Copies Flagship into a repo, for people who can't install the plugin. `/flagship:init --vendor` runs it. Models and efforts come from `specs/project.md` and are written into the files; every file carries a "do not edit" note. Run it from the plugin: it reads the plugin's `agents/` and `skills/` folders.

| Target | Writes |
|---|---|
| `claude` | `.claude/agents/<role>.md`, `.claude/skills/flagship-<skill>/`, `.flagship/scripts/`, and the guard hook in `.claude/settings.json`. Don't enable the plugin as well: every agent and hook would run twice. |
| `codex` | `.codex/agents/<role>.toml`, `.agents/skills/flagship-<skill>/`, `.flagship/scripts/`. Codex reads `AGENTS.md` as it is. |

```text
node <plugin>/scripts/export.mjs --target claude|codex [--root <dir>]
```

| Flag | What it does |
|---|---|
| `--target claude\|codex` | Required. What to write. |
| `--root <dir>` | The repo. Default: the nearest folder holding `specs/project.md`, else the current folder. |

Exit codes: 0 done. 2 usage error.

```sh
node <plugin>/scripts/export.mjs --target codex
```

### build-copilot.mjs

Generates Flagship's Copilot files from its Claude-format sources. Most of it is for developing Flagship itself. In your repo, `/flagship:models` uses `--repo` to write a Copilot agent file for each role whose Copilot model is set in `specs/project.md`. Run it from the plugin: it reads the plugin's `agents/` folder.

```text
node <plugin>/scripts/build-copilot.mjs
node <plugin>/scripts/build-copilot.mjs --check
node <plugin>/scripts/build-copilot.mjs --repo <dir>
```

| Flag | What it does |
|---|---|
| (none) | Writes `plugin.json` and `com.github.copilot/` in the plugin. |
| `--check` | Changes nothing; fails if writing would change anything. Flagship's own CI uses it. |
| `--repo <dir>` | Writes `.github/agents/<role>.agent.md` in that repo for each role with a Copilot model, and removes the ones it wrote before that are no longer needed. It skips a file there that Flagship didn't write. |

Exit codes: 0 done or up to date. 1 `--check` found differences. 2 usage error, or no `specs/project.md` in the `--repo` folder.

```sh
node <plugin>/scripts/build-copilot.mjs --repo .
```

## Related

- [ci-gate.md](ci-gate.md): what the gate checks and how to fix each failure
- [blocks.md](blocks.md): what the guard and the gate block, and who approves exceptions
- [branches.md](branches.md): `branches.mjs` and the base branch
- [slicing.md](slicing.md): `slices.mjs` and `trace.mjs --slice`
- [audit-record.md](audit-record.md): `record.mjs` and the record format
- [sensitive-data.md](sensitive-data.md): what `scan.mjs` and the guard look for
- [getting-started.md](getting-started.md): installing Flagship and running init

# Getting started

This page takes you from nothing to a repo set up for Flagship: install
the plugin, run `/flagship:init` from start to finish, ratify the
constitution and commit the setup. Read it if you are the person setting
Flagship up in a repo, usually the tech lead. The last step hands over to
a repo admin.

## Before you start

- **A GitHub repository** you can open pull requests on. The CI gate
  runs as a GitHub Actions workflow.
- **Node.js** on your machine. Flagship's scripts are plain Node scripts
  with no dependencies; the CI gate runs them on Node 20.
- **The GitHub CLI**, signed in (`gh auth status`). The skills use it to
  open pull requests and to name you in the audit record.
- **The answers to a few questions**: who owns which folders, which
  areas are high-impact, and, for a regulated team, who reviews what.

You (a person) run init and answer its questions. The agent in your
session does the detecting, drafting and writing. Nothing is final until
you ratify the constitution and commit the setup.

## 1. Install

Pick the tool you use. Everyone on the team can use a different one; they
all read the same files.

### Claude Code

Run these in a Claude Code session:

```text
/plugin marketplace add mrmushfiq/flagship
/plugin install flagship@flagship
/flagship:init
```

### Copilot CLI

```text
copilot plugin marketplace add mrmushfiq/flagship
copilot plugin install flagship@flagship
```

Then run `/flagship:init` once in a Copilot CLI session.

### VS Code

Copilot in VS Code picks up plugins installed with Copilot CLI. Install
with the Copilot CLI commands above, then check that Flagship appears on
VS Code's Agent Plugins page.

Claude in VS Code and Copilot in VS Code are marked "not tested" in the
README's support matrix. If you rely on either, run the checks in
[surface-tests.md](surface-tests.md) first.

### For everyone who clones the repo

Init writes the plugin into two settings files: `.claude/settings.json`
and `.github/copilot/settings.json` (`extraKnownMarketplaces` and
`enabledPlugins`). Commit both. Then:

- Claude Code offers the plugin after a teammate trusts the folder.
- Copilot enables it by default. A member can turn it off locally; the
  Copilot cloud agent always uses the repo setting.

### A vendored copy (no plugin)

For teammates who use neither plugin, run init with `--vendor`:

```text
/flagship:init --vendor
```

This copies the agents, the skills (renamed `flagship-<name>`), the
scripts and the guard hook into the repo: `.claude/agents/`,
`.claude/skills/flagship-*/`, `.flagship/scripts/` and the hook entry in
`.claude/settings.json`. In a vendored copy the skills are
`/flagship-init`, `/flagship-next` and so on.

`/flagship:init --vendor codex` also writes Codex agents
(`.codex/agents/*.toml`) and skills (`.agents/skills/flagship-*/`).
Codex has no guard hook; there the rules rest on `AGENTS.md` and the
agents' instructions.

Don't enable the plugin and a vendored copy together. Every agent and
hook would run twice.

## 2. Run init

Start it from the repo root:

```text
/flagship:init
```

The agent works through these steps and shows its progress as a task
list.

1. **Detect.** The agent runs `init.mjs --detect`. It finds your package
   manager, frameworks, test runners, CI, Docker, infrastructure code,
   workspace packages, any existing `AGENTS.md`, `CLAUDE.md`, settings,
   specs, rule files (such as `.cursorrules` or `CONTRIBUTING.md`) and
   old handoff or TODO docs. It then reads your README, the rule files
   and the handoff docs. You do nothing yet.
2. **Ask.** The agent asks at most four questions, plus one extra round
   in the regulated profile. Each comes with a recommended option first.
   See [The questions](#the-questions) below.
3. **Draft the constitution.** From your rule files, README, CI checks
   and guardrails, the agent drafts 3 to 9 principles, each with MUST and
   SHOULD rules, a **Why:** line and a **Checked by:** line. It doesn't
   invent principles your sources don't support. The draft stays
   `**Ratified**: pending`.
4. **Dry run.** The agent shows what it would write. See
   [The dry run](#3-the-dry-run).
5. **Write.** The agent writes the files. See
   [What gets written](#4-what-gets-written).
6. **Ratify.** You approve the constitution, change it, or keep it as a
   draft. See [Ratify the constitution](#5-ratify-the-constitution).
7. **Check.** The agent runs the repo checks and fixes what they find.
8. **Report.** The agent lists what it wrote, shows the branch-protection
   step for a repo admin, and suggests committing the setup.
9. **First goal.** The agent asks for your first goal and offers items
   from any old handoff or TODO list. Your answer runs
   `/flagship:propose "<goal>"`.

### The questions

You answer these. The agent proposes an answer for each from what it
detected.

1. **Owners.** The agent shows the proposed Owners table: a pattern, the
   agent role that writes those files, and a kind (`client`, `server`,
   `data`, `infra`, `shared`, `tests`, `docs`, `specs`). It lists folders
   no row covers. You confirm the table and assign every uncovered folder
   and every `shared` package (its owner owns the contract).
2. **High-impact areas** (pick several). These are areas where a mistake
   is expensive, hard to undo, or reaches users or data. The detected
   areas come pre-selected with their paths: Data model, Auth and
   security, Public contracts, Infra and deploy, User data leaving the
   device and Dependencies. An area for billing code is offered only
   when billing code was found. Patient data is pre-selected when
   patient folders were found, and always in the regulated profile. You
   can add areas or name high-value pages.
   In the same round, if detection found design docs (an
   `ARCHITECTURE.md`, a design folder, Markdown with mermaid diagrams):
   **"Which of these describe the code as it is today?"** Ticked docs are
   `current`: agents trust them and keep them up to date. The rest are
   `reference`: history only. Nothing moves. With no design docs, init
   writes a starter overview instead and doesn't ask. See
   [Design docs and architecture](architecture.md#set-up).
3. **Check commands and base branch.** Asked only when detection left a
   command blank or unsure, or found a `dev`, `develop` or `development` branch (pull
   requests would then go there) or two candidates for the base branch.
   You confirm once; it isn't asked again per change.
4. **Owner-only commands, secret files and the profile.**
   - Owner-only commands are commands no agent may run: production
     migrations, deploys, `terraform apply`, anything that connects to a
     production database. The guard hook asks you before an agent runs one.
   - Secret files default to `.env` and `.env.local`.
   - **Profile**: `standard` (recommended for most repos) or `regulated`
     (for healthcare and other audited code: human reviewers required on
     high-impact areas and on the files that hold rules). See
     [profiles.md](profiles.md) to choose.

**Reviewers** are optional in the standard profile and required in the
regulated one. When you name them, the agent asks, for each high-impact
area and for the rule files, which people or GitHub team approve changes:
`@org/team` (recommended), `@user` or an email. You can also give
reviewers per Owners row. Reviewers are people, not agents. GitHub asks
them to review, and with branch protection one of them must approve
before a merge.

### The regulated round

If you chose `regulated`, the agent asks one more round of up to four
questions:

1. **Reviewers.** As above, for every high-impact area and for the rule
   files: `specs/project.md`, `specs/constitution.md`,
   `.github/CODEOWNERS`, `.github/workflows/**` and `.flagship/**`. Both
   are required: init refuses to write without them. Also who approves
   changes to the design docs (such as `@org/architects`); if you name
   no one, the rule-file reviewers do.
2. **Approved models.** The models your agreements cover (a business
   associate agreement, zero data retention), or "any model". The
   recommended answer is the Claude models your organization has
   cleared. Once listed, every role must use one of them.
3. **Fake-data folders.** Folders of made-up test data the scan skips,
   such as `test/fixtures/**`. Also any data dumps or exports agents must
   never open; the defaults are `*.dump`, `*.bak`, `exports/**` and
   `dumps/**`.
4. **Where each app runs.** For each app folder, one of:
   - `internal-onprem`: staff tools on your own servers, over the VPN;
   - `internal-cloud`: staff tools on AWS or Azure in a private network;
   - `public`: patient-facing, on the open internet.

   This decides which security checklists in `specs/security/` a
   sensitive change must clear. The gate also fails infrastructure code
   that opens an internal app to the internet.

In the regulated profile, patient data scanning is set to `block`. Clearly
fake values pass: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a 1900 birth date. See
[sensitive-data.md](sensitive-data.md).

## 3. The dry run

Before writing anything, the agent saves your answers to a temp file and
runs `init.mjs --write <file> --dry-run`. Nothing is written. It prints a
plan, one line per file:

```text
Planned (dry run, nothing written):
  create AGENTS.md
  create CLAUDE.md
  create specs/README.md
  create specs/project.md
  ...
  create .github/workflows/flagship.yml
  copy   .flagship/scripts/ (24 files, for the CI gate)
  create .github/CODEOWNERS (from the Reviewers)
  create .claude/settings.json: adds 3 entries
           + permissions
           + extraKnownMarketplaces
           + enabledPlugins
```

What the words mean:

- `create`: a new file.
- `copy`: scripts copied to `.flagship/scripts/`.
- `same`: the file already has this content.
- `keep`: the file exists and init won't replace it. For `AGENTS.md`,
  spec files and pull request templates, the real run saves its proposed
  text in a temp folder. The agent merges that text into your file and
  shows you the diff.
- `merge`: a settings file that exists; the lines after it are the
  entries init adds. Init never removes or changes an existing settings
  key.
- `change CLAUDE.md (add @AGENTS.md as the first line)`: your existing
  `CLAUDE.md` gains the import and keeps everything else.

Read the plan. If something is wrong, say so and the agent changes the
answers. Then it runs the same command without `--dry-run`.

## 4. What gets written

| File | What it is | When |
|---|---|---|
| `AGENTS.md` | Facts every agent needs: stack, commands, branches, secret files, owner-only commands. At most 60 lines. | Always (kept if it exists) |
| `CLAUDE.md` | `@AGENTS.md`, so Claude Code reads it | New, or `@AGENTS.md` added to yours |
| `<folder>/AGENTS.md` | Rules for one high-impact folder | For each area you want rules for |
| `specs/README.md` | The process | Always |
| `specs/project.md` | Profile, branches, owners, high-impact areas, owner-only commands, sensitive data, deployment, architecture, approved models, copy sources, models, role notes | Always |
| `specs/constitution.md` | Your principles, versioned | Always |
| `specs/state.md` | Where things stand, about 40 lines | Always |
| `specs/_templates/` | `proposal.md`, `spec.md`, `design.md`, `tasks.md`, `tasks-sliced.md`, `copy.md`, `design-ux.md` | Always |
| `specs/recipes/README.md` | How recipes work | Always |
| `specs/changes/archive/.gitkeep` | Where finished changes go | Always |
| `specs/security/` | Security checklists: `README.md`, `hipaa.md`, `internal.md`, `cloud.md`, `public.md` | Regulated, or when you gave a deployment type |
| `docs/architecture/overview.md` | A starter design doc: context diagram, components, data flow, where it runs | When the repo has no current design doc |
| `docs/decisions/README.md` | The decision record format (in your existing ADR folder, if you have one) | When missing |
| `.flagship/claude-ask.json` | The ask rules Flagship manages in `.claude/settings.json`, so `settings.mjs` can keep them in step | Always |
| `.flagship/approvals.md` | A person's approvals made outside a change: guarded calls they let through, and gate waivers on tier-0 pull requests | Once someone approves one |
| `.github/PULL_REQUEST_TEMPLATE.md` | The pull request template | Only if you have none |
| `.github/workflows/flagship.yml` | The CI gate: runs on every pull request and posts the review packet as one comment | Always |
| `.flagship/scripts/` | Copies of Flagship's scripts, which the CI gate runs | Always |
| `.github/CODEOWNERS` | Generated from the Reviewers columns | When you named reviewers and no CODEOWNERS exists |
| `.claude/settings.json` | Permissions and the plugin (merged) | Always |
| `.github/copilot/settings.json` | The plugin (merged) | Always |

Some details worth knowing:

- **`.flagship/scripts/`.** Every copied script starts with a "do not
  edit" note. When you update the plugin, rerun `/flagship:init` to
  update the copies. Files in that folder that Flagship didn't write are
  kept.
- **`.github/CODEOWNERS`.** If you already have a CODEOWNERS file (in
  `.github/`, the repo root or `docs/`), init keeps it. The agent shows
  the output of `node .flagship/scripts/codeowners.mjs` as the proposed
  file for you to merge by hand. See [reviewers.md](reviewers.md).
- **`.claude/settings.json`.** Init adds:
  - `allow`: your check commands, read-only git and `gh` commands,
    `git add` and `git commit`, pushes to `flagship/*` branches,
    `gh pr create`, and Flagship's scripts;
  - `ask`: merging (`gh pr merge`), `git push --force-with-lease`,
    `git worktree remove`, package installs, and also reading your secret
    files, `cat .env*`, pushes to protected branches, force pushes, and
    your owner-only commands. Init writes no `deny` rules: Flagship asks,
    it never locks you out (GitHub's branch protection does the locking).
    When the protected branches or owner-only commands change later,
    `node .flagship/scripts/settings.mjs --write` brings these in step.
    Init lists the rules it manages in `.flagship/claude-ask.json`.
- **Regulated: the rule files get their own Owners rows.** Each of
  `specs/project.md`, `specs/constitution.md`, `.github/CODEOWNERS`,
  `.github/workflows/**` and `.flagship/**` gets a row with the rule-file
  reviewers, so nobody loosens a rule in their own pull request.
- **Regulated: two constitution packs.** After your own articles, init
  adds two packs, numbered to follow them:
  - `hipaa-security`: Patient data is need-to-know; Patient data stays
    where it belongs; Encrypted and signed in, everywhere; Sensitive
    changes get a security review.
  - `soc2-change`: Changes are approved, then reviewed; Nobody approves
    their own work; Every change leaves a record; Agents write deploys,
    people run them.

When init finishes it prints `Done:` and the same list as the dry run,
with the real outcome of each line.

## 5. Ratify the constitution

The constitution (`specs/constitution.md`) wins over everything else
Flagship does. Only a person ratifies it.

1. The agent shows the draft in full, packs included.
2. You choose one of:
   - **Ratify as 1.0.0** (recommended). The agent sets `Ratified` and
     `Last Amended` to today.
   - **Change something.** Say what; the agent edits the draft and shows
     it again.
   - **Keep it as a draft.** It stays `**Ratified**: pending`. You can
     ratify later.
3. Later changes go through `/flagship:constitution <what to change>`,
   which bumps the version and stops for your approval.

## 6. The checks init runs

The agent runs these and fixes anything they find, then runs them again:

| Command | What it checks |
|---|---|
| `node .flagship/scripts/spec-lint.mjs --self-check` | `specs/project.md`, `specs/constitution.md` and `specs/state.md` parse, every file has one owner, and (regulated) every high-impact area and rule file has reviewers |
| `node .flagship/scripts/owners.mjs --unowned` | No file is missing an owner. An unowned file means a missing Owners row. |
| `node .flagship/scripts/codeowners.mjs --check` | `.github/CODEOWNERS` matches the Reviewers in `specs/project.md` |
| `node .flagship/scripts/models.mjs` | Every role's model and where it comes from; fails when a role uses a model outside Approved models |

On a clean setup the self-check prints:

```text
Self-check passed: project.md, constitution.md and state.md parse, and every file has one owner.
```

## 7. Commit the setup

You decide when to commit. Init suggests a tier-0 pull request: no spec,
no agents, just the setup files.

1. Create a branch and commit everything init wrote, including both
   settings files, `.github/workflows/flagship.yml`, `.flagship/scripts/`
   and `.github/CODEOWNERS` if it was written.
2. Open a pull request against your base branch.
3. A teammate reviews it. Pay most attention to `specs/project.md` (the
   owners, reviewers and profile) and `specs/constitution.md`.
4. Merge it.

The CI gate runs on this pull request too.

On the setup pull request, the base branch has no `specs/project.md`
yet, so the gate checks only the setup itself: the self-check, CODEOWNERS
and the sensitive-data scan. The spec, record, copy and trace checks are
skipped with "this pull request sets Flagship up", and start with the
next pull request.

## 8. Next, for a repo admin

At the end of the real run, init prints:

```text
Next, for a repo admin: make the gate and the reviewers binding with branch protection.
Print the exact command with: node .flagship/scripts/codeowners.mjs --protection
```

Until a repo admin turns on branch protection, the gate and the
reviewers are advice: GitHub shows a failed check and asks the
reviewers, but still lets a pull request merge. The agent shows the
command and can save it to a file for the admin. It never runs it.

Hand this to a person with admin rights on the GitHub repository, after
the setup pull request has merged: [branch-protection.md](branch-protection.md).

If any app folder is `internal-cloud`, init also suggests adding Checkov
(https://www.checkov.io) to CI. It checks Terraform, CloudFormation and
Bicep against cloud security rules, beyond the gate's internet-exposure
check. This is a suggestion; init doesn't add it.

## If init refuses your answers

`init.mjs --write` checks the answers first and writes nothing if
something is wrong. The agent shows each problem and asks you to fix the
answer. Common ones:

| Message (shortened) | What triggered it | What to do |
|---|---|---|
| `owners[N] (...) needs an owner role` | An Owners row, often a `shared` workspace package, has no owner | Pick the role that writes those files |
| `the regulated profile needs ruleReviewers` | Regulated, but no one approves rule-file changes | Name a person or team (`@org/team`) |
| `the regulated profile needs reviewers for the high-impact area "..."` | Regulated, and a selected area has no reviewers | Name reviewers for that area, or unselect it |
| `deployment[N] type "..." is not one of internal-onprem, internal-cloud, public` | A typo in where an app runs | Use one of the three types |
| `no constitution pack "..."` | A pack name that doesn't exist | Use `hipaa-security` or `soc2-change` |

There is no exception for the regulated checks at init time. If you can't
name reviewers yet, choose `standard` now and switch later
([profiles.md](profiles.md)).

## What to do next

- Follow one change from goal to merge: [walkthrough.md](walkthrough.md).
- Not sure what to do? Run `/flagship:next`. It reads `specs/state.md`
  and tells you where things stand and what to run.
- Start a change with `/flagship:propose "<goal>"`.

## Related

- [README.md](README.md): the docs index
- [walkthrough.md](walkthrough.md): one change, start to finish
- [profiles.md](profiles.md): standard or regulated
- [branch-protection.md](branch-protection.md): for the repo admin
- [people-and-roles.md](people-and-roles.md): who does what
- [reviewers.md](reviewers.md): Reviewers and CODEOWNERS
- [ci-gate.md](ci-gate.md): what the gate checks
- [sensitive-data.md](sensitive-data.md): secrets and patient data
- [scripts.md](scripts.md): every script and its flags
- [surface-tests.md](surface-tests.md): checks per tool

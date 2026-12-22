# People and roles: who does what

Flagship splits the work between people and agents. People decide:
they approve specs, review pull requests, merge, and grant exceptions.
Agents do the work they're given: they write specs, build, test and
review, and report back. This page lists every role on both sides, what
each may and may not do, and where that is enforced.

Read it before setting up the Reviewers columns in `specs/project.md`,
and whenever you're unsure who should approve something.

## The short version

- **Only people approve.** A spec, a pull request, a waived finding, an
  exception, a change to the rules: each needs a person's yes.
- **Agents never approve and never merge.** A pull request an agent
  opens counts as opened by you, its author, so GitHub won't let you
  approve your own change either; another person reviews it.
- **Agents stay in their lane.** Each file belongs to one role, and a
  builder edits only its own files. Reviewers can't edit at all.
- **What's enforced, not just asked.** The CI gate plus branch
  protection decide what merges. The guard hook and settings on each
  laptop are early warnings that stop most mistakes before they reach a
  pull request.

## People

| Person | Who it usually is | What they do | Where it's set |
|---|---|---|---|
| **Owner** | The person running the skills for a change | Approves the spec (and the tier, copy, model escalations and threat model with it), answers the planner's questions, decides which findings to fix or waive (with a reason), says when to stop. Runs owner-only commands, such as production migrations. | Whoever runs `/flagship:propose`; recorded by GitHub login in the audit record |
| **Code owner reviewer** | A teammate or team who knows the area | Reviews and approves pull requests that touch their files on GitHub | Reviewers column of the Owners and High-impact tables in `specs/project.md`, written to `.github/CODEOWNERS` |
| **High-impact area reviewer** | Senior engineers or a team for data, auth, infra, patient data | Approves changes inside their area; inside the area they take over from the folder's reviewers | Reviewers column of the High-impact table |
| **Rule-file reviewer** | Tech lead, security or compliance lead | Approves any change to the rules: `specs/project.md`, `specs/constitution.md`, `.github/CODEOWNERS`, `.github/workflows/**`, `.flagship/**`. This is how every exception is granted (an Allowed folder for fake data, a new owner-only command, a change of profile). | Their own rows in the Owners table; required in the Regulated profile |
| **Design-doc reviewer** | An architect, a tech lead, or a team such as `@org/architects` | Approves each pull request that changes a design doc or decision record | The Owners rows for the architecture folder, the decision records and each current doc; required in the Regulated profile. See [Design docs](architecture.md) |
| **Repo admin** | Whoever administers the GitHub repo | Turns on branch protection so the gate and reviewers bind. Flagship prints the command and never runs it. | GitHub settings; see [Branch protection](branch-protection.md) |
| **Slice assignee** | An engineer on a team | Builds one slice of a shared change with `/flagship:apply <id> --slice <name>` | `Assignee:` in a sliced `tasks.md`; see [Slicing](slicing.md) |
| **Person who merges** | Anyone with merge rights, once the checks and approvals pass | Merges the pull request, and opens promotion pull requests (`dev` into `main`) and hotfix back-merges | GitHub |
| **Auditor** | Compliance, an external auditor | Reads `record.md` in the archived change folder: who approved, which agent and model built it, what checked it, how each finding ended | Read-only; see [The audit record](audit-record.md) |

A reviewer can be a GitHub user (`@name`), a team (`@org/team`,
recommended) or an email address linked to a GitHub account.

## Agents

All ten are launched by the main session (the Claude Code or Copilot
session where you run `/flagship:...`), never by each other. Each gets a
brief and returns a result to the main session, which shows it to you.

| Role | What it does | Can edit files? | Default model, effort |
|---|---|---|---|
| `planner` | Writes the change folder: proposal, spec, design, tasks. When the change alters the architecture, edits the current design docs and drafts a decision record, with the spec. Returns its open questions for you. | Docs in the change folder, and the design docs its `design.md` lists; never a reference doc or an accepted decision | Opus, medium |
| `content-writer` | Writes and fact-checks every user-facing word in `copy.md` | `copy.md` and drafts | Opus, medium |
| `ux-designer` | Audits screens, offers directions, writes `design-ux.md`, critiques screenshots | Its design files | Opus, high |
| `architect` | Reviews high-impact specs, and any spec that edits a design doc, before approval; reviews high-impact pull requests after | No (read-only) | Opus, high |
| `security-reviewer` | Drafts the threat model for a tier-3 change in a security area: data flow, where patient data goes, attack paths, every checklist item marked. A person signs it off. | No (read-only) | Opus, high |
| `frontend-engineer` | Builds `client` tasks, tests first; opens the pull request | Only files the Owners table gives it | Sonnet, high |
| `backend-engineer` | Builds `server`, `data` and `infra` tasks, tests first; writes infrastructure and migrations but never applies them | Only files the Owners table gives it | Sonnet, high |
| `qa-engineer` | Maps every requirement to a test or a named gap, adds edge-case tests | Tests only, on its own branch (`flagship/qa-<change-id>`) in its own pull request into the change's branch; never pushes to the builder's branch | Sonnet, medium |
| `code-reviewer` | Reviews each pull request against the spec, the constitution and the packet | No (read-only) | Opus, medium |
| `doc-sync` | After a merge, checks status docs and design docs against the code (`arch.mjs`) | No (read-only) | Haiku, low |

Change a role's model in the Models table of `specs/project.md` with
`/flagship:models`. In the Regulated profile, an **Approved models**
list limits every role to the models your agreements cover.

### What no agent may do

| Never | Enforced by |
|---|---|
| Approve a spec, a pull request, a waiver or an exception | The audit record rejects an `approved` or `waived` row by `agent:<role>`; GitHub doesn't let the pull request's author approve it |
| Merge, or push to `main`, `master`, the base branch or another protected branch | Guard hook and settings ask rules (a person can approve, recorded), branch protection (locks) |
| Force push without `--force-with-lease` | Guard hook |
| Read, write or name a `.env*` file (except `.env.example`) | Guard hook, settings |
| Run an owner-only command (production migrations, deploys, `terraform apply`, ...) | Guard hook, settings; the list is in `specs/project.md` |
| Write a secret, or patient-like data in the Regulated profile | Guard hook on each write; the CI gate's scan on every added line |
| Open a data file (`*.dump`, `*.bak`, `exports/**`, `dumps/**`) | Guard hook |
| Edit files outside its role, or outside its tasks | `spec-lint` (task owners), the CI gate's trace (scope creep) |
| Edit anything, for a read-only role | No edit tools in Claude Code; an instruction in Copilot and Codex, where the shell can't be removed |
| Build before the spec is approved | The skills; the CI gate fails a pull request whose spec isn't Approved |
| Decide something that is yours: a tier shortcut, copy, a fix round, widening the change | The skills ask you each time |

When something is blocked, [What blocks and how to unblock it](blocks.md)
says what to do instead and which person can approve an exception.

## Who approves what

| Decision | Who | How it's recorded |
|---|---|---|
| The tier, when it's a shortcut (0 or 1) or unclear | Owner | Clarifications in `proposal.md` |
| The spec, its copy, model escalations, the threat model, its design doc edits and decision records | Owner | `**Status:** Approved` in `proposal.md`; `approved` row in `record.md` |
| Adding an unplanned file to a task (scope creep) | Owner | The spec goes back to Draft and is approved again |
| Each round of fixes | Owner | `fixed` rows in `record.md` |
| Not fixing a finding | Owner, with a reason | `waived` row in `record.md` |
| The pull request | Code owner reviewers (not the author) | GitHub review; required with branch protection |
| A pull request that changes a design doc | Design-doc reviewers | GitHub review |
| Which design docs are current | You at init; then whoever reviews `specs/project.md` | `## Architecture` in `specs/project.md` |
| Merging | A person with merge rights | GitHub |
| A change to `specs/project.md`, the constitution, CODEOWNERS, the workflow or `.flagship/` | Rule-file reviewer | GitHub review of its own pull request |
| An exception (Allowed folder, profile change, approved models) | Rule-file reviewer | Same: it's a change to `specs/project.md` |
| A constitution amendment | Owner drafts, rule-file reviewer approves | `/flagship:constitution`, then a tier-0 pull request |
| Branch protection | Repo admin | GitHub settings |
| Production migrations, deploys, infrastructure applies | A person, outside Flagship | Owner-only commands in `specs/project.md` |

## Related

- [Walkthrough](walkthrough.md)
- [Reviewers and CODEOWNERS](reviewers.md)
- [Branch protection](branch-protection.md)
- [Standard and Regulated profiles](profiles.md)
- [What blocks and how to unblock it](blocks.md)

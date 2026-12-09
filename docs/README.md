# Flagship documentation

Flagship runs a crew of AI agents in your repository under rules you
control. You state a goal; an agent writes a spec; you approve it;
agents build it in a pull request and review it; CI checks it; people
approve and merge it. Every step that's a decision waits for a person.

This page lists everything in the docs. Each line says what the page
covers, so you can jump straight to what you need.

## Start here: read in this order

If you're new, these four pages take you from nothing to your first
merged change. Read them in order.

1. **[Getting started](getting-started.md)**: install the plugin, run
   `init`, answer its questions, commit the setup.
2. **[Walkthrough](walkthrough.md)**: one change from goal to merge,
   step by step, saying who does each step (you, an agent, CI or a
   reviewer).
3. **[People and roles](people-and-roles.md)**: who the people are
   (owner, reviewers, rule-file reviewers, admin), what each of the ten
   agents does, and what no agent may ever do.
4. **[What blocks and how to unblock it](blocks.md)**: every block and
   failure, what to do instead, and who can approve an exception. Keep
   it open when something stops you.

To see the whole flow on a real repo first, read the
[end-to-end example](../examples/clinic-reminders/README.md): a recorded
run on a sample clinic app in the regulated profile, from `init` to a
merged tier-3 feature, with the pull requests, gate results and audit
record.

## Features

Each feature in a line, with its page.

| Feature | In a line | Page |
|---|---|---|
| Setup | `init` detects your layout, asks a few questions, writes the specs folder, settings, CI and CODEOWNERS | [Getting started](getting-started.md) |
| Profiles | **Standard** for most repos; **Regulated** for healthcare and other audited code: required reviewers, patient-data blocking, audit record, security checklists | [Profiles](profiles.md) |
| Specs and tiers | Every change gets as much process as it needs (tier 0 to 3), and a spec you approve before anything is built | [Walkthrough](walkthrough.md) |
| People and agents | People approve and merge; agents write, build and review; ten roles, each with its own files | [People and roles](people-and-roles.md) |
| CI gate | One required check on every pull request: setup, CODEOWNERS, sensitive data, approval, audit record, spec, copy, and a trace of every file against its task | [The CI gate](ci-gate.md) |
| Review packet | A pull request comment, updated on each push: riskiest files first, each file against its task, each requirement against its test | [The CI gate](ci-gate.md#the-review-packet) |
| Reviewers and CODEOWNERS | Name the people who approve each area; Flagship writes `.github/CODEOWNERS` and keeps it in step | [Reviewers and CODEOWNERS](reviewers.md) |
| Branch protection | The repo admin's one-time step that makes the gate and reviewers binding | [Branch protection](branch-protection.md) |
| Branches | Work branches from your base (`dev`, say), pull requests go into it, hotfixes can target `main`; Flagship offers to switch your checkout | [Branches](branches.md) |
| Slicing | Split one change across several engineers, each with their own pull request, against one approved spec | [Slicing](slicing.md) |
| Sensitive data | Secrets, patient-like data and data files stop the agent and ask you as it writes, and fail in CI; fake values pass | [Sensitive data](sensitive-data.md) |
| Audit record | `record.md` per change: who approved, which agent and model built it, what checked it, how each finding ended | [The audit record](audit-record.md) |
| Design docs | One current picture of how the system is built, with diagrams and decision records; the planner updates it with the spec when a change alters the architecture, and you approve the actual text | [Design docs and architecture](architecture.md) |
| Security review | Deployment types, checklists (HIPAA, internal, cloud, public), a threat model for sensitive changes, constitution packs | [Security review](security-review.md) |
| Blocks and exceptions | Every block, how to unblock it, and who approves | [What blocks and how to unblock it](blocks.md) |
| Scripts | Every script, its flags and exit codes | [Scripts reference](scripts.md) |
| Surface tests | Manual checks for each tool (Claude Code, VS Code, Copilot CLI, the Copilot cloud agent) | [Surface tests](surface-tests.md) |

## By role: where to look

- **An engineer using Flagship day to day**: [Walkthrough](walkthrough.md),
  [Branches](branches.md), [What blocks](blocks.md).
- **The owner of a change**: [Walkthrough](walkthrough.md) steps 3 and 7
  (your two decisions), [People and roles](people-and-roles.md#who-approves-what).
- **A reviewer**: [The CI gate](ci-gate.md#the-review-packet) (what the
  packet tells you), [Reviewers and CODEOWNERS](reviewers.md),
  [Security review](security-review.md) if you sign off threat models.
- **A tech lead setting it up**: [Getting started](getting-started.md),
  [Profiles](profiles.md), [Reviewers and CODEOWNERS](reviewers.md).
- **A repo admin**: [Branch protection](branch-protection.md).
- **A team splitting work**: [Slicing](slicing.md).
- **An architect, or whoever keeps the design docs**:
  [Design docs and architecture](architecture.md).
- **Compliance or an auditor**: [Profiles](profiles.md),
  [The audit record](audit-record.md), [Sensitive data](sensitive-data.md),
  [Security review](security-review.md).

## The rules in one screen

What Flagship holds to, in plain words. Each links to the detail.

1. Nothing is built until a person approves its spec. ([Walkthrough](walkthrough.md#step-3-approve-the-spec))
2. Only people approve, merge or grant exceptions. Agents never do. ([People and roles](people-and-roles.md))
3. Every file belongs to one role; a builder edits only its own files,
   and a pull request changes only the files its tasks list. ([The CI gate](ci-gate.md))
4. Nobody pushes to `main`, `master`, the base branch or another
   protected branch; changes go through pull requests. ([Branches](branches.md))
5. Secrets always stop an agent and fail the gate. Patient-like data does
   too in the Regulated profile. Agents don't open data dumps or exports
   without a person's yes. ([Sensitive data](sensitive-data.md))
6. Production commands (migrations, deploys, infrastructure applies) are
   run by people, never agents. ([What blocks](blocks.md))
7. Every pull request passes the Flagship gate and a code owner's
   review before it merges, once branch protection is on. ([Branch protection](branch-protection.md))
8. When a change alters the architecture, its design docs change in the
   same pull request, and you approve the actual text with the spec. ([Design docs](architecture.md))
9. In the Regulated profile, every change keeps an append-only record,
   and sensitive changes get a threat model a person signs off. ([The audit record](audit-record.md), [Security review](security-review.md))
10. Standing exceptions live in `specs/project.md`, never in an inline
    comment, and each one is its own pull request approved by whoever
    reviews `specs/project.md`. A one-off exception is a person's yes when
    the guard asks, or a waiver of a failed gate check, and both are
    recorded. ([What blocks](blocks.md))
11. Flagship never locks a person out: it warns, or asks and records.
    Locking is GitHub's branch protection.

The CI gate plus branch protection are the real control. The guard hook
and settings on each laptop are early warnings: they stop and ask before
most mistakes reach a pull request, but only where the plugin is
installed.

## Commands at a glance

```text
/flagship:init               set Flagship up in a repo (once)
/flagship:next               where things stand and what to do next
/flagship:propose "<goal>"   write a spec for your approval
/flagship:apply <id>         build it, review it, ask which findings to fix
/flagship:apply <id> --slice <name>   build one slice of a shared change
/flagship:models             see and change which model runs each role
/flagship:constitution "<change>"     amend the principles, or add a pack
/flagship:recipe <folder>    turn a merged change into a repeatable recipe
```

The repo's own README covers installing, the support matrix across
tools, and how Flagship compares with OpenSpec and Spec Kit.

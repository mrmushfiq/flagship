# Changelog

## Unreleased

**Flagship never locks a person out.** It warns, or it stops, asks a
person and records who said yes. Hard locking is GitHub's branch
protection.

- The guard asks instead of denying (`permissionDecision: "ask"`). A
  PostToolUse hook records each approval as an `allowed` row, with your
  login, in the change's audit record, or in `.flagship/approvals.md`
  with no change in flight. The row names the rule, never the command.
  An agent with nobody to ask is still refused.
- Init writes `ask` rules, not `deny` rules, into `.claude/settings.json`.
  `settings.mjs --write` moves the deny rules 0.1.0 wrote to `ask`; the
  ledger is now `.flagship/claude-ask.json`.
- A person can waive a failed gate check with a reason:
  `record.mjs ... --event waived --detail "check <name>: <reason>"`, or
  `record.mjs --approvals ...` on a tier-0 pull request. The gate shows
  it as waived by them, and in CI checks the name against the pull
  request. Spec approved and Audit record can't be waived.

Fixes for what the [clinic example run](examples/clinic-reminders/README.md#what-the-run-found-in-flagship)
found.

- The test plan has a `manual` kind for checks a person runs. The trace
  counts such a row as the requirement's test and shows it as `manual`
  instead of looking for a file.
- A slice's pull request skips the copy check; the final pull request
  into the base checks every approved string.
- `codeowners.mjs --protection` notices when one person is every
  reviewer and prints a version they can merge under: pull requests and
  the gate required, no approval count.
- The docs and init's report say agents open pull requests with your
  own `gh` login, so GitHub counts you as the author.
- The approval screen shows each builder's model and effort from
  `models.mjs`, so it matches what launches.
- Propose's approval option is "Approve", and it tells you to type
  `/flagship:apply <id>`; only a person can start the build.
- The guard no longer blocks a `cat` or `tee` heredoc whose text
  mentions `.env`.
- Init adds `.claude/worktrees/` to `.gitignore`. After a merge, apply
  drops the in-flight `specs/state.md` edit before pulling, and asks
  first if you changed anything else in it.
- doc-sync knows docs in the architecture folder need no table row.

## 0.1.0 (2026-12-08)

First version.

- Skills: `init`, `next`, `constitution`, `propose`, `apply`, `recipe`,
  `models`, portable across Claude Code and Copilot.
- Ten role agents, with Copilot agents and a coordinator generated from
  them.
- Scripts: `owners`, `spec-lint`, `check-copy`, `models`, `guard`,
  `init`, `build-copilot`, `export`.
- Codex export and a vendored Claude Code copy.
- A worked example mapping an existing agent setup onto Flagship.
- The CI gate: `trace` writes a review packet (riskiest files first,
  every file against its task, every requirement against its test) and
  `gate` runs it with the approval, spec-lint and copy checks on every
  pull request. `init` writes the workflow and copies the scripts into
  `.flagship/scripts/`.
- Human reviewers: a Reviewers column in the Owners and High-impact
  tables becomes `.github/CODEOWNERS` (`codeowners`), checked by the
  gate. `codeowners --protection` prints the branch-protection command
  for an admin. The regulated profile requires reviewers on high-impact
  areas and on the files that hold rules.
- Branches: `init` finds a `dev` branch and records it as the base in
  `specs/project.md`; branches start from it and pull requests go into
  it, unless a change names another target (a hotfix into `main`). The
  guard and the settings deny pushes to every protected branch.
  `branches` tells the skills where you are; `apply` asks before
  switching your checkout (`git config flagship.switch`), and `next`
  reminds you to merge a hotfix back.
- Feature slicing: a change that needs more than one builder can be
  split for a team. `tasks.md` groups tasks into slices (owner,
  assignee, what each waits for) with a contract in `design.md`; each
  slice is built on `flagship/<id>.<slice>` and reviewed in its own pull
  request, merging into an integration branch or behind a flag.
  `spec-lint` checks the slices, `slices` works out their status from
  git, and `trace --slice` keeps a slice to its own files.
- Sensitive data: the guard scans what agents write for secrets (always
  blocked) and patient-like data (blocked in the regulated profile), and
  blocks data dumps and exports; `scan` checks every added line in the
  gate, and flags log lines that name patient fields for the reviewer.
  Each block says what to do instead and how to get an exception.
  An Approved models list fails any role set outside it. `init`
  proposes a Patient data high-impact area.
- The audit record: `record` appends who approved, which agent and model
  built, what checked, and each finding fixed or waived (by a person,
  with a reason) to `record.md` in the change folder; a slice writes its
  own file. The gate checks it is append-only and complete; required in
  the regulated profile.
- Security review: `## Deployment` in `specs/project.md` says where each
  app runs (internal-onprem, internal-cloud or public), and
  `specs/security/` holds a checklist per concern (HIPAA, internal,
  cloud, public). A tier-3 change touching patient data, auth or
  infrastructure gets a threat model from the new read-only
  `security-reviewer` that marks every applicable item; `spec-lint`
  fails a missing or unmarked item, and a person signs it off. The scan
  fails infrastructure code that opens an internal app to the internet
  and notes third-party scripts on pages. Constitution packs
  (`hipaa-security`, `soc2-change`, via `packs`) are added by `init` in
  the regulated profile and by `/flagship:constitution` on request.
- Design docs: `## Architecture` in `specs/project.md` registers the
  design docs (a folder of current docs, others marked current or
  reference) and the decision records. `init` registers existing docs
  in place, or writes a starter overview. When a change alters the
  architecture, the planner edits the docs and drafts a decision record
  with the spec, the architect reviews them, and the owner approves the
  actual text; they land in the same pull request as the code.
  `spec-lint` and the trace check it, and `arch` gives `doc-sync` a
  light check of diagrams, named paths and "Last verified" dates.
- The spec approval carries a fingerprint of the change folder, so the
  gate fails a spec edited after approval.
- With `--pr`, the gate checks each approval or waiver a pull request
  adds against who opened and approved it on GitHub; the workflow runs
  again on each submitted review.
- An `opened` row names the pull request, so a record stays checkable
  after a squash merge (through `refs/pull/<n>/head`).
- `settings` keeps the deny rules in `.claude/settings.json` in step
  with `specs/project.md`.
- Behind a feature flag, the closing slice checks every slice's record.
- `slices` reads a sliced spec from origin when it isn't in the
  checkout.
- The `Secrets:` line is gone from Sensitive data: secrets are always
  blocked.

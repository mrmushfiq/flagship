# Changelog

## 0.1.0 (unreleased)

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

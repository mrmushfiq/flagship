# Changelog

## 0.1.0 (unreleased)

First version.

- Skills: `init`, `next`, `constitution`, `propose`, `apply`, `recipe`,
  `models`, portable across Claude Code and Copilot.
- Nine role agents, with Copilot agents and a coordinator generated from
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

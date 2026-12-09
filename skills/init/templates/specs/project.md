# Project: {{project}}

The scripts parse this file. Keep the headings and table columns as they
are.

## Profile
- Profile: `{{profile}}`

`standard` or `regulated`. Regulated turns on the stricter checks: every
high-impact area and every file that holds rules needs human reviewers.

## Branches
- Pull requests go to: `{{base}}`
- Protected: {{protected}}

Branches start from the base, and pull requests target it. Agents never
push to a protected branch. Promotion between them (such as `dev` to
`main`) is a pull request a person opens.

## Owners
Most specific pattern wins. Every file must match a row.
| Pattern | Owner | Kind | Reviewers |
|---|---|---|---|
{{owners}}

How a file's owner is found: a literal path beats a glob, then more
leading literal folders beat fewer, then a file-name pattern beats a
folder pattern, then more literal characters. A pattern without a slash
(`*.md`) matches at any depth; `/*` is every top-level file. Kinds:
client, server, data, infra, shared, tests, docs, specs. Check with
`owners.mjs --explain <path>`.

Owner is the agent role that writes the files. Reviewers are people:
GitHub users (`@name`), teams (`@org/team`) or emails. They become
`.github/CODEOWNERS` (`codeowners.mjs --write`), so GitHub asks them to
review, and with branch protection one of them must approve the merge.
Agents never approve. Leave the cell blank for no required reviewer.

## High-impact
A change is tier 3 when a task touches one of these paths, the planner
finds a trigger, or the owner says so.
| Area | Paths | Triggers | Reviewers |
|---|---|---|---|
{{highImpact}}

Reviewers here take over from the Owners row's reviewers for files in the
area: the experts approve, such as `@org/security` for auth.

## Owner-only commands
Commands no agent may run. The guard hook blocks them.
{{ownerOnly}}

## Sensitive data
- Patient data: `{{patientData}}`
- Allowed: {{allowed}}
- Data files: {{dataFiles}}

Agents' writes are scanned as they happen (the guard), and every pull
request's added lines in CI (the gate). Secrets (keys, tokens, passwords
in connection strings) are always blocked. Patient data (SSNs, Medicare
numbers, labeled MRNs and dates of birth) is `block`, `warn` or `off`;
fake values pass: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00,
MRN 00000, a birth date in 1900.
Allowed lists folders of fake data that are never scanned. Agents never
open Data files. Change this section only in its own pull request; in
the regulated profile a rule-file reviewer must approve it.

## Deployment
| Paths | Type |
|---|---|
{{deploymentRows}}

- Security review for: {{securityAreas}}

Where each app runs: `internal-onprem` (your servers, over the VPN),
`internal-cloud` (AWS or Azure in a private network, over the VPN) or
`public` (the open internet). A tier-3 change whose files are in one of
the areas above and in a path listed here needs a threat model in
`design.md` that marks every item of the checklists in `specs/security/`
for that type; the `security-reviewer` drafts it and a person signs it
off. Infrastructure code that opens a resource to the internet fails the
gate in an internal path. Leave the table empty to turn this off.

## Architecture
- Folder: `{{architectureFolder}}`
- Decision records: `{{decisionsFolder}}`

| Doc | Covers | Status |
|---|---|---|
{{architectureRows}}

Design docs agents read and keep up to date. Every `.md` in the folder is
**current**: it describes the code as it is now. Docs elsewhere are listed
in the table. A **reference** doc is history: agents may read it for
background, but never treat it as how the code works today, and never
update it. When a change alters the architecture, its `design.md` names
the docs it updates and the planner edits them with the spec, so the
owner approves the actual text and diagrams. The architect reviews them,
and the reviewers on the docs' Owners row approve the pull request.
Decision records are `NNNN-title.md`, with Status Proposed or Accepted.

## Approved models
{{approvedModels}}

When this lists models (ids or aliases), every role must use one of
them; `models.mjs` and the self-check fail otherwise. Use it for the
models your agreements cover (a business associate agreement, zero data
retention).

## Copy sources
Paths `check-copy` searches for approved strings.
{{copySources}}

## Models
Blank cells use the next level: a row for the role, then `default`, then
Flagship's default. A cell holds a full id (`claude-opus-5-5`), an alias
(`opus`, `sonnet`, `haiku`, `fable`) or `inherit`. Change it with
`/flagship:models`.
| Role | Claude model | Claude effort | Copilot model | Codex model | Codex effort |
|---|---|---|---|---|---|
| default | | | | | |
| builder (high-impact) | opus | high | | | |

## Role notes
{{roleNotes}}

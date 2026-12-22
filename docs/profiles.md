# Profiles: standard and regulated

Flagship has two profiles. `standard` fits most repos. `regulated` is for
healthcare and other audited code: it requires human reviewers on the
risky areas and on the rule files, an audit record for every change, and
blocks patient data. This page shows exactly what each turns on, how to
choose, and how to switch later. Read it before you answer init's profile
question, or when your team's obligations change.

## Where the profile lives

The profile is one line in the `## Profile` section of
`specs/project.md`:

```markdown
## Profile
- Profile: `regulated`
```

The value is `standard` or `regulated`. A missing section means
`standard`. Any other value is a self-check error.

## What each profile turns on

| | Standard | Regulated |
|---|---|---|
| **Patient data scanning** (`Sensitive data > Patient data`) | `off` by default. You can set `warn` or `block`. | `block`, set by init |
| **Secrets scanning** | Always `block` | Always `block` |
| **Reviewers on high-impact areas** | Optional | Required on every area. Init refuses answers without them; the self-check fails without them. |
| **Reviewers on the rule files** | Optional (through the Owners rows that cover them) | Required. Each rule file gets its own Owners row with the rule-file reviewers. |
| **Audit record** (`record.md` in the change folder) | Checked only when the change has one | Required for every pull request with a change folder |
| **Security checklists** (`specs/security/`) | Written only if you gave a deployment type | Always written |
| **Constitution packs** | None by default | `hipaa-security` and `soc2-change`, added after your articles |
| **Patient data high-impact area** | Pre-selected when init finds patient folders | Always pre-selected |
| **Deployment table** (where each app runs) | Empty unless you fill it | Asked in the regulated round |
| **Approved models** | `(none: any model)` unless you list some | Asked in the regulated round |
| **Reviewers on the design docs** | Optional | Required on the architecture folder and every current design doc; the rule-file reviewers by default. See [Design docs](architecture.md). |

The rule files are `specs/project.md`, `specs/constitution.md`,
`.github/CODEOWNERS`, `.github/workflows/**` and `.flagship/**`.

In `.github/CODEOWNERS`, the rule files' lines come last, so their
reviewers take over even inside a high-impact area. For example, when
init puts `.github/workflows/**` in the Infra and deploy area, GitHub
still asks the rule-file reviewers for a workflow change.

### What the rows mean

**Patient data scanning.** The guard scans what agents write as they
write it, and the CI gate scans the lines each pull request adds. It
looks for SSNs, Medicare numbers, labeled MRNs and labeled dates of
birth. The three modes:

- `block`: the guard stops the agent's write, and the gate's Sensitive
  data check fails.
- `warn`: the guard allows the write with a warning, and the gate lists
  it for the reviewer to judge. It doesn't fail.
- `off`: patient data isn't scanned. Secrets still are.

Clearly fake values pass in every mode: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a
date of birth in 1900. Folders listed under `Allowed` are never scanned.
See [sensitive-data.md](sensitive-data.md).

**Reviewers.** Reviewers are people: GitHub users (`@name`), teams
(`@org/team`) or emails. Flagship writes them into `.github/CODEOWNERS`,
so GitHub asks them to review. With branch protection, one of them must
approve before a merge. Agents never approve. In the regulated profile,
`node .flagship/scripts/spec-lint.mjs --self-check` (the gate's Repo
self-check) fails when a high-impact area or a rule file has no
reviewers. See [reviewers.md](reviewers.md).

**Audit record.** Who approved the change, which agent and model built
it, what checked it, and what happened to each finding. The skills write
it; nobody edits it by hand. The skills write one for every change, in
either profile. In the standard profile the gate checks it when it is
there and skips the check when it isn't. In the regulated profile the gate's Audit
record check fails when it is missing, when rows were changed or removed,
when no person approved, when a builder with tasks has no `built` row, or
when a finding is neither fixed nor waived by a person. A tier-0 pull
request has no change folder, so no record. See
[audit-record.md](audit-record.md).

**Security checklists.** For a tier-3 change whose files are in a
security area (by default Patient data, Auth and security, and Infra and
deploy) and in a path in the Deployment table, the security-reviewer
agent drafts a threat model in `design.md` that marks every item of the
checklists for that deployment type. A person signs it off. `spec-lint`
and the gate fail when an item is missing. This applies in either
profile once the Deployment table has rows; the regulated profile just
always writes the checklists. See [security-review.md](security-review.md).

| Deployment type | Checklists |
|---|---|
| `internal-onprem` | `hipaa.md`, `internal.md` |
| `internal-cloud` | `hipaa.md`, `internal.md`, `cloud.md` |
| `public` | `hipaa.md`, `internal.md`, `cloud.md`, `public.md` |

The Deployment table also drives one gate check in either profile:
infrastructure code that opens a resource to the internet fails the gate
in a path marked `internal-onprem` or `internal-cloud`.

**Constitution packs.** Ready-made principles, numbered after your own:

- `hipaa-security`: Patient data is need-to-know; Patient data stays
  where it belongs; Encrypted and signed in, everywhere; Sensitive
  changes get a security review.
- `soc2-change`: Changes are approved, then reviewed; Nobody approves
  their own work; Every change leaves a record; Agents write deploys,
  people run them.

**Approved models.** When the `## Approved models` section lists models,
every role must use one of them. `node .flagship/scripts/models.mjs` and
the self-check fail otherwise. This works in either profile; the
regulated round is where init asks for it.

### What is the same in both

- The guard hook asks a person before pushes to protected branches,
  force pushes without `--force-with-lease`, any command or file access
  naming a `.env*` file (except `.env.example`), and your owner-only
  commands, and records who approved.
- Secrets are always caught: the guard asks, the gate fails (a person
  can waive it, on the record).
- The spec is approved by a person before anything is built.
- The CI gate runs on every pull request.
- The gate and the reviewers bind only with branch protection, which a
  repo admin turns on ([branch-protection.md](branch-protection.md)).

## How to choose

Choose **regulated** if any of these is true:

- The code handles patient data or other data under HIPAA.
- You answer to an audit (SOC 2 or similar) that asks who approved each
  change and how.
- You may only send code or data to models covered by an agreement (a
  business associate agreement, zero data retention).
- You need a second person to approve every change to the rules
  themselves.

Choose **standard** otherwise. Also choose standard for now if you can't
yet name reviewers for every high-impact area and the rule files: init
refuses the regulated profile without them. You can switch later.

## Switching profiles

The profile is in `specs/project.md`, a rule file. Change it in a pull
request of its own. A person makes the change; an agent can draft it,
but never approves it.

### Who must approve

- **From regulated to standard:** a rule-file reviewer, the Reviewers on
  the `specs/project.md` row of the Owners table. This loosens the rules,
  so treat it like any rule change.
- **From standard to regulated:** whoever the `specs/project.md` row's
  Reviewers name, if anyone. In the same pull request you name the
  rule-file reviewers who approve changes from then on.

Approval is binding only with branch protection's "require review from
code owners". Without it, GitHub asks the reviewers but doesn't wait for
them.

### From standard to regulated

All of these go in one pull request, or the gate fails:

1. In `## Profile`, set ``- Profile: `regulated` ``.
2. In `## High-impact`, fill the Reviewers cell of every row. Consider
   adding a Patient data row if you don't have one.
3. In `## Owners`, give each rule file its own row with reviewers:
   `specs/project.md`, `specs/constitution.md`, `.github/CODEOWNERS`,
   `.github/workflows/**` and `.flagship/**`. A rule file covered only by
   a wider row with no reviewers (such as `specs/**`) fails the
   self-check with "holds rules, but its Owners row ... has no
   reviewers".
4. In `## Sensitive data`, set ``- Patient data: `block` ``. The profile
   line alone doesn't change scanning; the scan reads this line.
5. Fill `## Deployment` and `## Approved models` if they apply.
6. Run `node .flagship/scripts/codeowners.mjs --write` and commit
   `.github/CODEOWNERS`. Otherwise the gate's "CODEOWNERS in step" check
   fails.
7. Run `node .flagship/scripts/spec-lint.mjs --self-check`. It must pass.
8. Add the security checklists if `specs/security/` is missing. Rerunning
   `/flagship:init` with the regulated profile writes files that are
   missing and keeps every file that exists.
9. Add the constitution packs with `/flagship:constitution` (for
   example, "add the HIPAA pack"). It appends the pack, bumps the version
   (MINOR) and stops for the owner's approval. A constitution amendment
   goes in through its own tier-0 pull request.

From then on, every pull request with a change folder needs an audit
record. The skills already write one for each change; check an open
change with `node .flagship/scripts/record.mjs <change-folder> --check`.

### From regulated to standard

1. In `## Profile`, set ``- Profile: `standard` ``.
2. Decide what to keep. Reviewers, patient data `block`, the Deployment
   table, Approved models, the checklists and the packs all keep working
   in the standard profile until you remove them. What stops is the
   requirement: the self-check no longer demands reviewers, and the gate
   no longer demands an audit record.
3. Removing a constitution pack is a constitution amendment
   (`/flagship:constitution`), with its own approval.
4. If you change any Reviewers cell, run
   `node .flagship/scripts/codeowners.mjs --write` and commit
   `.github/CODEOWNERS` in the same pull request.

## Related

- [getting-started.md](getting-started.md): the profile question in init
- [reviewers.md](reviewers.md): Reviewers and CODEOWNERS
- [sensitive-data.md](sensitive-data.md): patient data and secrets
- [audit-record.md](audit-record.md): the record and when it is required
- [security-review.md](security-review.md): threat models and checklists
- [branch-protection.md](branch-protection.md): making reviewers binding
- [ci-gate.md](ci-gate.md): every gate check
- [blocks.md](blocks.md): what blocks and how to get an exception

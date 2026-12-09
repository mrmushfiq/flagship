# Security review

This page covers how Flagship reviews sensitive changes: deployment
types, the security checklists, when a change needs a threat model, what
the security-reviewer agent does and what a person signs off, the CI
checks for internet exposure, and the constitution packs for regulated
teams. Read it if you own `specs/project.md`, review high-impact changes,
or work on a healthcare codebase.

## Deployment types

Each app folder has a deployment type. It decides which checklists a
sensitive change must clear, and whether infrastructure code that opens a
resource to the internet fails the gate.

| Type | Means |
|---|---|
| `internal-onprem` | Staff tools on your own servers, reached over the VPN |
| `internal-cloud` | Staff tools on AWS or Azure in a private network, reached over the VPN |
| `public` | Patient-facing apps on the open internet |

A VPN controls who can reach an app, not what they can do once inside. So
internal apps get the same HIPAA and "behind the VPN" checklists as public
ones; the type adds lists where the risk concentrates.

## The Deployment table

The types live in `## Deployment` in `specs/project.md`:

```markdown
## Deployment
| Paths | Type |
|---|---|
| `apps/staff/**` | `internal-onprem` |
| `infra/staff/**` | `internal-cloud` |
| `apps/portal/**`, `infra/portal/**` | `public` |

- Security review for: Patient data, Auth and security, Infra and deploy
```

- **Paths** are globs in backticks, comma-separated. When several rows
  match a file, the most specific pattern wins, as in the Owners table.
- **Type** is one of the three above. Anything else fails the self-check:
  `unknown deployment type "cloud" (use internal-onprem, internal-cloud, public)`.
  A row with no paths fails too: `Deployment row has no paths`.
- A file that matches no row has no deployment type. It needs no threat
  model, and internet exposure in it is only a note.
- **Leave the table empty to turn this off.** With no rows, no change
  needs a threat model and exposure never fails the gate.

`/flagship:init` asks where each app runs in the regulated profile and
fills the table. Change it later in its own pull request; it holds rules,
so whoever reviews `specs/project.md` approves it (see [Reviewers](reviewers.md)).

## "Security review for:" areas

The `- Security review for:` line under the Deployment table names
High-impact areas, by their names in the `## High-impact` table. Only
files in those areas can trigger a threat model. The default, also used
when the line is missing, is:

```text
Patient data, Auth and security, Infra and deploy
```

An area on this line works only if the High-impact table has a row with
that name and paths. If your High-impact table has no "Patient data" row,
patient code never triggers a threat model. Add the row with its paths.

## The checklists

`/flagship:init` writes the checklists to `specs/security/` in the
regulated profile, and in any profile when you give deployment types:

| File | Items | Covers |
|---|---|---|
| `hipaa.md` | H-01 to H-11 | HIPAA Security Rule technical safeguards and minimum necessary: access control, unique IDs, emergency access, automatic logoff, audit controls, integrity, authentication, TLS, encryption at rest, no patient data in logs or sent to a service without a business associate agreement |
| `internal.md` | IN-01 to IN-08 | What still goes wrong behind a VPN: inside misuse, stolen credentials, shared workstations, web flaws, broken object access, plain HTTP inside the network, data leaving the app, unpatched dependencies and servers |
| `cloud.md` | CL-01 to CL-08 | AWS or Azure: accidental exposure, least privilege, secrets in a secret store, business associate agreement coverage, managed-key encryption, cloud audit logs, no console changes, the instance metadata service |
| `public.md` | PB-01 to PB-08 | Patient-facing apps: object-level authorization, accounts, proxy access, tracking scripts, over-sharing APIs, notifications, uploads, before launch |

Which lists apply depends on the deployment type:

| Type | Checklists |
|---|---|
| `internal-onprem` | `hipaa.md`, `internal.md` |
| `internal-cloud` | `hipaa.md`, `internal.md`, `cloud.md` |
| `public` | `hipaa.md`, `internal.md`, `cloud.md`, `public.md` |

When a change touches more than one type, it clears every list of every
type it touches.

Edit the lists to fit your organization. Keep each item as a bullet that
starts with its bold ID, such as `- **H-01** Access control: ...`: the
scripts find items by that pattern. Keep the IDs stable, because past
threat models refer to them. The lists are rule files in practice, so
change them in their own pull request.

### The HIPAA Security Rule update

`hipaa.md` says a proposed update to the Security Rule, published in
January 2025, would make encryption and MFA mandatory. It is a proposal.
Check its current status before you rely on it or treat the checklist as
the whole rule. The security-reviewer agent always marks it "re-check
before relying on it", and marks any regulatory fact it didn't read the
source for in that run as **VERIFY**.

## When a change needs a threat model

`spec-lint` requires a `## Threat model` in the change's `design.md` when
all of these are true:

1. The proposal is tier 3.
2. The Deployment table has at least one row.
3. A file listed in a task in `tasks.md` is in a High-impact area named on
   the "Security review for:" line.
4. That same file matches a Deployment row.

Without a threat model, spec-lint reports:

```text
specs/changes/<id>/design.md: no "## Threat model": this tier-3 change touches internal-onprem code in a security area, so the security reviewer marks every item of specs/security/hipaa.md, specs/security/internal.md
```

Below tier 3, or when no task file is in both a security area and a
deployment path, no threat model is needed. A task that touches a
High-impact path already forces tier 3: spec-lint fails a lower tier with
`T003 touches db/schema.ts, in the high-impact area "Data model", but the proposal is tier 2; make it tier 3`.

## The security-reviewer agent

`security-reviewer` is a read-only agent. It drafts the threat model; it
never approves anything.

- **Read-only.** In Claude Code it has only Read, Grep, Glob and Bash,
  and its instructions limit the shell to reading (`git log`, `git show`,
  `git diff`, `gh pr view`, `gh pr diff`, `rg`). Copilot and Codex can't
  take the shell away from an agent, so there read-only is an instruction.
  It never opens `.env*` files or data files.
- **When it runs.** `/flagship:propose` launches it at the Analyze step,
  next to the architect, when spec-lint says the change needs a threat
  model. `/flagship:apply` launches it again on the pull request, for a
  tier-3 change whose `design.md` has a threat model, to check the built
  code against it.
- **What it returns.** A `## Threat model` section: the data flow, which
  patient fields go where, the three to five most likely attack paths,
  one table per checklist with every item marked, and numbered findings
  (F1, F2, ...) marked blocking or non-blocking. It closes with its role
  and model and the line "Sign-off: a person, not this review."
- **Its rules.** It can't mark an item `checked` on a guess; if it
  couldn't verify it, the item is a `finding` saying what to verify. It
  flags any task that would have an agent apply infrastructure.
- **Who writes it into the spec.** The main session pastes the threat
  model into `design.md` word for word, and records each finding in the
  change's `record.md`.
- **Who signs off.** A person. At Analyze, the owner sees the deployment
  types and every item marked `finding`, and signs the threat model off by
  approving the spec. On the pull request, the human reviewers of the
  area (the Reviewers in the High-impact table, through CODEOWNERS)
  approve the merge. A `finding` stays until it is fixed, or a person
  waives it with a reason in the audit record.

## The threat model format

In `design.md`:

```markdown
## Threat model

Data flow: ...

### hipaa (internal-onprem: services/records/**)

| ID | Status | Note |
|---|---|---|
| H-01 | checked | Access goes through requireRole("clinician"). |
| H-02 | n/a | No new storage. |
| H-03 | finding | The export URL carries the patient id. See F1. |
```

- One table per checklist, under its own `###` heading. The first column
  header must be `ID`.
- **Status** is `checked` (how, in a few words), `n/a` (why it doesn't
  apply) or `finding` (what is wrong).
- Every item of every list that applies needs a row. Rows for other IDs
  are ignored.
- A table inside an HTML comment (`<!-- ... -->`) counts as nothing. An
  example table left commented out marks no items.

## What spec-lint and the gate fail on

`spec-lint` runs at Analyze, and the CI gate runs it again on the change
folder (the "Spec lint" check). It fails on:

| Message | Fix |
|---|---|
| `no "## Threat model": this tier-3 change touches ...` | Run the security reviewer and paste its threat model into `design.md` |
| `threat model doesn't mark IN-03 (specs/security/internal.md): checked, n/a or finding` | Add a row for that item |
| `threat model row H-01: status must be checked, n/a or finding` | Fix the Status cell |
| `specs/security/cloud.md is missing; restore it from Flagship's templates (init writes it in the regulated profile)` | Restore the checklist file from Flagship's `skills/init/templates/specs/security/` |

The script checks only that nothing was skipped. Whether each mark is
right is the reviewer's judgment, signed off by a person.

## Internet exposure in infrastructure code

The CI gate reads added lines of infrastructure code for common ways to
make a resource reachable from the internet. Infrastructure code means
`.tf`, `.tfvars`, `.hcl` and `.bicep` files, and YAML, JSON, TypeScript or
Python files under a folder named `k8s`, `kubernetes`, `helm`, `charts`,
`infra`, `terraform`, `cloudformation`, `cdk`, `deploy` or `pulumi`.

| Rule (as shown) | Matches |
|---|---|
| open to the internet (0.0.0.0/0) | `0.0.0.0/0` or `::/0` |
| public storage ACL | `acl = "public-read..."` |
| public access block turned off | `block_public_acls`, `block_public_policy`, `restrict_public_buckets` or `ignore_public_acls` set to `false` |
| publicly accessible database | `publicly_accessible = true`, or `"PubliclyAccessible": true` |
| internet-facing load balancer | `internet-facing`, or `internal = false` |
| Azure public network access | `public_network_access_enabled`, `allow_blob_public_access` or `allow_nested_items_to_be_public` set to `true`, or `publicNetworkAccess: "Enabled"` |
| Kubernetes LoadBalancer service | `type: LoadBalancer` |

What happens depends on the file's deployment type:

| Type | Result |
|---|---|
| `internal-onprem` or `internal-cloud` | The "Sensitive data" check **fails** |
| `public` | A note for the reviewer |
| No type (no Deployment row matches) | A note for the reviewer, marked "(no deployment type)" |

A failure looks like this:

```text
infra/staff/main.tf:2: internet exposure in internal-cloud code: open to the internet (0.0.0.0/0) (cidr_blocks = ["0.0.0.0/0"])

How to fix (internet exposure):
- Do instead: keep it private: reach it over the VPN or a private endpoint, and restrict network rules to your internal ranges.
- If it really must be public: it isn't an internal app any more. Change its type to public under Deployment in specs/project.md, in its own pull request, approved by whoever reviews specs/project.md (the Reviewers on its row in the Owners table; in the regulated profile, the rule-file reviewers), and run the public checklist (specs/security/public.md).
```

The guard does not check for exposure; only the gate does. The patterns
catch common cases. The cloud checklist (CL-01) asks the reviewer to read
every infrastructure change for the rest.

### Third-party scripts on pages

The gate also notes a script from another site added to a page file
(`.html`, `.jsx`, `.tsx`, `.vue`, `.svelte`, `.astro`, `.erb`, `.hbs`,
`.liquid`, `.php`, `.ejs`): a `<script src=` pointing at another host, or
known analytics and tracking names such as Google Tag Manager, Google
Analytics, the Facebook pixel, Hotjar, Mixpanel, Segment, FullStory,
Heap, Amplitude, PostHog and Microsoft Clarity.

This is always a note, never a failure, in every deployment type:

```text
src/app/page.tsx:1: a third-party script on a page (PB-04 for public apps): `<script src="https://cdn.segment.com/a.js"></script>`
```

The reviewer decides. On signed-in pages of a public app, a tracking
script can send patient data to a third party (checklist item PB-04).

## Checkov for internal-cloud

Flagship's exposure check is a short list of patterns. For deeper checks
of Terraform, CloudFormation and Bicep against cloud security rules,
consider adding Checkov (https://www.checkov.io) to your CI. Flagship
does not run it. When a Deployment row is `internal-cloud`,
`/flagship:init` prints a note suggesting it. Adding it is a change to
`.github/workflows/`, which is a rule file, so a rule-file reviewer
approves it.

## Constitution packs

Packs are ready-made principles for regulated teams, added to
`specs/constitution.md` and numbered after your last article.

| Pack | Adds |
|---|---|
| `hipaa-security` | Patient data is need-to-know; Patient data stays where it belongs; Encrypted and signed in, everywhere; Sensitive changes get a security review |
| `soc2-change` | Changes are approved, then reviewed; Nobody approves their own work; Every change leaves a record; Agents write deploys; people run them |

Each article says what checks it, such as the threat model items, the
gate's Sensitive data check, or the self-check's Approved models.

The regulated profile adds both at init, unless you choose otherwise. To
add one later:

1. Run `/flagship:constitution add the HIPAA pack` (or the SOC 2 pack).
   The skill lists the packs, adds the one you named, bumps the version
   (MINOR) and writes a Sync Impact Report.
2. The owner reviews and approves the amendment.
3. It goes in through a tier-0 pull request, with the report in its
   description. `specs/constitution.md` is a rule file, so whoever reviews
   `specs/project.md` approves the pull request.

The script behind it is `packs.mjs`:

```text
node packs.mjs --list                    names and summaries
node packs.mjs <pack>                    prints the pack, numbered after your articles
node packs.mjs <pack> --add              adds it to specs/constitution.md
```

`--add` skips a pack that is already there (exit 1, "is already in
specs/constitution.md") and does not bump the version: it prints "Bump
the version (MINOR) and have the owner approve the amendment." The copy
in `.flagship/scripts/` finds the packs only when Flagship is vendored
(`/flagship:init --vendor`); otherwise use `/flagship:constitution`.

## Related

- [Sensitive data](sensitive-data.md): secrets, patient data, data files, approved models
- [Blocks and failures](blocks.md)
- [Profiles](profiles.md)
- [Reviewers](reviewers.md)
- [Audit record](audit-record.md)
- [The CI gate](ci-gate.md)
- [Walkthrough](walkthrough.md)

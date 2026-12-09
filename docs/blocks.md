# Blocks and failures

This page lists every stop and failure Flagship can raise, with the
message you see, what to do instead, and who can grant an exception. If
an agent was stopped, a pull request check went red, or a script printed
findings, find the message here.

**Flagship never locks a person out.** It warns, or it stops and asks a
person, and records who said yes:

- **On your machine,** the guard asks before a risky agent call. If you
  approve, the call runs and an `allowed` row with your name goes into
  the change's audit record (or `.flagship/approvals.md` when no change
  is in flight). If you refuse, the agent does it the usual way. An agent
  with nobody to ask (Copilot's cloud agent, a headless run) is refused.
- **On a pull request,** a person can waive a failed gate check with a
  reason (see [Waiving a failed check](#waiving-a-failed-check)). Spec
  approved and Audit record can't be waived: they are the approval and
  its record.
- **Hard locking is GitHub's job.** Whether a red gate or a missing
  review stops a merge is branch protection, which a repo admin chooses
  ([Branch protection](branch-protection.md)).

## How to read this

Each entry says:

- **Trigger:** what causes it.
- **Message:** what you see. Parts in `<angle brackets>` change with the
  case.
- **Do instead:** the fix.
- **Exception:** how to get past it on purpose, if you can.
- **Who approves:** always a person, never an agent.

The people named:

- **The owner:** the person who approves specs and decides on findings
  for a change.
- **A code owner reviewer:** a person or team in the Reviewers column of
  `specs/project.md` for the files changed. GitHub asks them through
  `.github/CODEOWNERS`.
- **A rule-file reviewer:** the Reviewers on the Owners row for a file
  that holds rules: `specs/project.md`, `specs/constitution.md`,
  `.github/CODEOWNERS`, `.github/workflows/**` and `.flagship/**`. In the
  regulated profile these rows must have reviewers. In the standard
  profile a row may have none: then GitHub asks no one in particular, and
  your team decides who reviews. Block messages say "whoever reviews
  specs/project.md" for this reason.
- **A repo admin:** sets branch protection on GitHub. Without it, the
  gate and the reviewers don't stop a merge (see
  [Branch protection](branch-protection.md)).

"Its own pull request" means a pull request that changes only that rule,
so the reviewer sees exactly what is loosened.

## Contents

**The guard hook (on your machine)**

- [Push to a protected branch](#push-to-a-protected-branch)
- [Push while on a protected branch](#push-while-on-a-protected-branch)
- [Force push without --force-with-lease](#force-push-without---force-with-lease)
- [git push --all or --mirror](#git-push---all-or---mirror)
- [Reading or writing a .env file](#reading-or-writing-a-env-file)
- [A command that names a .env file](#a-command-that-names-a-env-file)
- [Owner-only command](#owner-only-command)
- [Secret in a write or command](#secret-in-a-write-or-command)
- [Patient data in a write or command](#patient-data-in-a-write-or-command)
- [Data file](#data-file)
- [Guard warnings that are not blocks](#guard-warnings-that-are-not-blocks)
- [When you approve a guarded call](#when-you-approve-a-guarded-call)

**The CI gate (on every pull request)**

- [Reading the gate comment](#reading-the-gate-comment)
- [Waiving a failed check](#waiving-a-failed-check)
- [The gate can't start](#the-gate-cant-start)
- [Repo self-check](#repo-self-check)
- [CODEOWNERS in step](#codeowners-in-step)
- [Sensitive data: secret](#sensitive-data-secret)
- [Sensitive data: patient data](#sensitive-data-patient-data)
- [Sensitive data: internet exposure](#sensitive-data-internet-exposure)
- [Notes for the reviewer (not failures)](#notes-for-the-reviewer-not-failures)
- [Spec approved](#spec-approved)
- [Spec lint](#spec-lint)
- [Audit record](#audit-record)
- [Approved copy](#approved-copy)
- [Trace: scope creep](#trace-scope-creep)
- [Trace: other findings](#trace-other-findings)

**spec-lint (on a change folder)**

- [Tier and clarifications](#tier-and-clarifications)
- [Requirements and tasks](#requirements-and-tasks)
- [Threat model](#threat-model)
- [Design and copy](#design-and-copy)
- [Slices](#slices)

**Init and the self-check**

- [Regulated reviewers missing](#regulated-reviewers-missing)
- [Approved models](#approved-models)
- [Other self-check findings](#other-self-check-findings)
- [Init refuses the answers](#init-refuses-the-answers)

---

## The guard hook

The guard runs before every agent tool call in Claude Code and Copilot
CLI, subagents included. When a call matches one of the rules below, it
stops the call and asks you, showing the message. It does not see
commands you type yourself, and it does not run in Codex, where these
rules rest on `AGENTS.md` and the agents' instructions. The CI gate is
the backstop.

Every entry below has the same exception: **approve the call when the
guard asks.** Approve only if you mean it; the approval is recorded. The
"Exception" line in each entry is how to change the rule itself, so it
stops asking.

### Push to a protected branch

- **Trigger:** an agent runs `git push` to a protected branch, in any
  form (`origin main`, `HEAD:main`, `feature:refs/heads/master`,
  `git -C . push ...`, after `&&`). Protected means `main`, `master`, the
  base branch (`Pull requests go to:` in `## Branches` of
  `specs/project.md`) and every branch listed under `Protected:` there.
- **Message:**
  `flagship guard: pushing to <branch> needs your approval: it is protected (specs/project.md, Branches). Usually: push a flagship/<change-id> branch and open a pull request into <base>; a person merges it.`
- **Do instead:** push a `flagship/<change-id>` branch and open a pull
  request into the base. A person merges it.
- **Exception:** approve the call when asked. To change which branches are
  protected, change `## Branches` in `specs/project.md` in its own pull
  request. In the same pull request, run
  `node .flagship/scripts/settings.mjs --write` so the ask rules in
  `.claude/settings.json` match, and commit it. See
  [Branches](branches.md).
- **Who approves:** a rule-file reviewer for the `specs/project.md`
  change. The merge into a protected branch is a person's, with the code
  owner reviewers' approval when branch protection requires it.

### Push while on a protected branch

- **Trigger:** an agent runs a bare `git push` (no branch named) while
  the current branch is protected.
- **Message:**
  `flagship guard: you are on <branch>, which is protected, so this push would update it and needs your approval. Usually: push a flagship/<change-id> branch and open a pull request into <base>; a person merges it.`
- **Do instead:** switch to or create a `flagship/<change-id>` branch,
  push that, and open a pull request.
- **Exception:** approve the call when asked. See the entry above.
- **Who approves:** the person the guard asks; a person merges the pull request.

### Force push without --force-with-lease

- **Trigger:** `git push --force`, `-f` (also inside combined flags such
  as `-fu`), or a refspec starting with `+`, without
  `--force-with-lease`.
- **Message:**
  `flagship guard: a force push without --force-with-lease can overwrite other people's commits, so it needs your approval. Usually: use --force-with-lease on your own branch.`
- **Do instead:** `git push --force-with-lease` on your own branch. In
  Claude Code, the settings `/flagship:init` writes ask you before each
  `--force-with-lease` push. Branch protection on GitHub decides whether
  any force push to a protected branch is allowed at all.
- **Exception:** approve the call when asked, or force push from your
  own terminal. Branch protection decides what GitHub accepts.
- **Who approves:** the person the guard asks.

### git push --all or --mirror

- **Trigger:** `git push --all` or `git push --mirror`.
- **Message:**
  `flagship guard: git push --all or --mirror would push protected branches, so it needs your approval. Usually: push your branch by name.`
- **Do instead:** push your branch by name:
  `git push -u origin flagship/<change-id>`.
- **Exception:** approve the call when asked.
- **Who approves:** the person the guard asks.

### Reading or writing a .env file

- **Trigger:** an agent's file tool (read, write, edit, search pattern)
  names a file whose name starts with `.env`, other than `.env.example`.
  `.env`, `.env.local`, `apps/api/.env.production` and a search for
  `**/.env*` all ask first.
- **Message:**
  `flagship guard: <path> may hold secrets; agents don't read or write .env files (only .env.example), so this needs your approval.`
- **Do instead:** put variable names and fake values in `.env.example`.
  For what a secret is used for, read the code that loads it. A person
  edits real `.env` files.
- **Exception:** approve the call when asked. `.env.example` never asks.
- **Who approves:** the person the guard asks.

### A command that names a .env file

- **Trigger:** an agent's shell command names a `.env*` file other than
  `.env.example`, such as `cat .env`, `source .env && npm start` or
  `head -n 3 .env.local`. Text that `cat` or `tee` writes to a file
  through a heredoc (`cat > notes.md <<'EOF'` ... `EOF`) doesn't count:
  it's being written, not read. A heredoc fed to `bash`, `node` or
  another program does count, because that runs it.
- **Message:**
  `flagship guard: the command names <file>, which may hold secrets; agents don't read .env files (only .env.example), so this needs your approval.`
- **Do instead:** as above. Code can read variables from the
  environment at runtime; the agent doesn't need the file.
- **Exception:** approve the call when asked.
- **Who approves:** the person the guard asks.

### Owner-only command

- **Trigger:** an agent's shell command contains a command listed under
  `## Owner-only commands` in `specs/project.md` (extra spaces don't
  matter), such as `npm run db:migrate:prod` or `terraform apply`.
- **Message:**
  `flagship guard: "<command>" is owner-only (specs/project.md): the owner runs it, or approves this call.`
- **Do instead:** the agent writes the change and its rollback; the
  owner runs the command.
- **Exception:** approve the call when asked. To change the list, change
  `## Owner-only commands` in `specs/project.md` in its own pull request.
  In the same pull request, run `node .flagship/scripts/settings.mjs
  --write` so the ask rules in `.claude/settings.json` match, and commit
  it.
- **Who approves:** a rule-file reviewer.

### Secret in a write or command

- **Trigger:** the text an agent writes into a file, or a shell command,
  matches a secret rule: an AWS, GitHub, Slack, Google, Anthropic or
  OpenAI key or token, a private key header, a live payment key, an Azure
  storage key, a JSON web token, or a password in a connection string.
  Secrets are asked about in every profile and mode. The full list is in
  [Sensitive data](sensitive-data.md#secrets).
- **Message:**
  ```text
  flagship guard: stopped for approval. This looks like a real <rule> in <file>.
  Do instead: read it from an environment variable or your secret store (process.env.API_KEY, AWS Secrets Manager, Azure Key Vault); never write a real key into code, tests or logs.
  If it is a fake value that only looks real: put it in a folder listed under "Sensitive data > Allowed" in specs/project.md. Adding a folder there is its own pull request, approved by whoever reviews specs/project.md (the Reviewers on its row in the Owners table; in the regulated profile, the rule-file reviewers).
  If a real key was exposed: rotate it now; deleting it from the file doesn't remove it from history.
  ```
- **Do instead:** read the value from an environment variable or a
  secret store. In a connection string, use a reference such as
  `${DB_PASSWORD}`, which passes.
- **Exception:** a fake value that only looks real goes in a folder
  listed under Allowed in "Sensitive data". Adding the folder is its own
  pull request changing "Sensitive data" in `specs/project.md`. There is
  no inline ignore comment.
- **Who approves:** a rule-file reviewer.
- **If the key is real:** rotate it now. See
  [If a real secret was committed](sensitive-data.md#if-a-real-secret-was-committed).

### Patient data in a write or command

- **Trigger:** Patient data is `block` in "Sensitive data", and the text
  an agent writes or runs looks like a social security number, a
  Medicare number (MBI), a labeled medical record number or a labeled
  date of birth. Files under an Allowed folder are not scanned.
- **Message:**
  ```text
  flagship guard: stopped for approval. This looks like patient data (<rule>) in <file>.
  Do instead: use clearly fake values, which pass the check: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a date of birth in 1900 (1900-01-01). Never copy real records into code, fixtures, snapshots or logs.
  If it is fake data that only looks real: put it in a folder listed under "Sensitive data > Allowed" in specs/project.md. Adding a folder there is its own pull request, approved by whoever reviews specs/project.md (the Reviewers on its row in the Owners table; in the regulated profile, the rule-file reviewers).
  If real patient data was written anywhere: stop and tell your privacy or security officer; it may be a reportable breach.
  ```
  With `warn`, the call goes through with
  `flagship guard: warning: this looks like patient data (<rule>) ...`.
- **Do instead:** fake values: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a birth date
  in 1900. There is no fake Medicare number that passes; keep those test
  values in an Allowed folder.
- **Exception:** an Allowed folder for fake data, or a different Patient
  data mode (`warn` or `off`), each in its own pull request changing
  "Sensitive data" in `specs/project.md`.
- **Who approves:** a rule-file reviewer.
- **If the data is real:** stop and tell your privacy or security
  officer.

### Data file

- **Trigger:** an agent's file tool names a path, or a shell command
  names a word with a `.` or `/`, that matches "Data files" in
  "Sensitive data" (default `*.dump`, `*.bak`, `exports/**`, `dumps/**`).
  For example `pg_restore prod.dump` or reading `exports/visits.csv`.
- **Message:**
  ```text
  flagship guard: stopped for approval. <path> is a data file ("Sensitive data > Data files" in specs/project.md); agents don't open data dumps or exports without your approval.
  Do instead: work from the schema, a small fake sample in an allowed folder, or a description of the data. A person opens the file if needed.
  If this kind of file holds no real data: take its pattern out of "Data files" in specs/project.md, in its own pull request, approved by whoever reviews specs/project.md (the Reviewers on its row in the Owners table; in the regulated profile, the rule-file reviewers).
  ```
- **Do instead:** give the agent the schema, a small fake sample in an
  Allowed folder, or a description. A person opens the file if needed.
- **Exception:** take the pattern out of "Data files", in its own pull
  request changing "Sensitive data" in `specs/project.md`.
- **Who approves:** a rule-file reviewer.

### Guard warnings that are not blocks

These print a warning and let the call through without asking.

| Message | Means | Do |
|---|---|---|
| `flagship guard: no specs/project.md found, so owner-only commands are not checked` | The guard found no `specs/project.md` at or above the working folder. Push, `.env`, secret and default data-file rules still apply. | Run `/flagship:init`, or run the agent inside the repo. |
| `flagship guard: could not read the hook input; allowing the call` | The harness sent input the guard couldn't parse. | Report it with your harness version. |
| `flagship guard: <error>; allowing the call` | The guard hit an internal error. It lets the call through, because a crashing hook would deny every call in Copilot. | Report it. The CI gate still checks the pull request. |

### When you approve a guarded call

The call runs. A second hook, after the call, writes an `allowed` row
with your login: to the change's `record.md` (or `record-<slice>.md`)
when you are on its `flagship/<id>` branch, else to
`.flagship/approvals.md`. The row names the rule, never the command's
text, which might hold the secret itself. Commit it with the work; the
gate lists it for the reviewer. In Claude Code, the `.claude/settings.json`
rules init wrote are `ask` rules too, so the two prompts agree.

---

## The CI gate

The gate runs `node .flagship/scripts/gate.mjs` on every pull request
(the "Flagship gate" job) and posts one comment, updated on each push.
It stops a merge only when a repo admin makes "Flagship gate" a required
status check. See [The CI gate](ci-gate.md).

### Reading the gate comment

- A table: each check with ✅ pass, ❌ fail, ⚠️ waived (by whom) or
  – skipped.
- **For the reviewer to judge (not failures):** notes for a person to
  look at.
- For each failed check, a "what failed and how to fix it" block with
  the script's output, a **How to fix:** line and an **Or accept it:**
  line saying how a person waives it.
- The review packet: changed files riskiest first, with owner and task,
  and each requirement with its test.

A pull request with no change folder is tier 0: only the self-check,
CODEOWNERS, Sensitive data and Trace run, and "Spec approved" shows as
skipped.

### Waiving a failed check

A person can accept a failed check instead of fixing it. The waiver is a
row in the pull request, so it's reviewed and kept:

```text
node .flagship/scripts/record.mjs specs/changes/<id> --event waived \
  --detail "check Approved copy: the label is shortened on purpose" --who me
```

With no change folder (tier 0), use
`record.mjs --approvals --event waived --detail "check Trace: <reason>"`,
which writes `.flagship/approvals.md`. Commit and push; the gate runs
again and shows the check as **⚠️ waived by @you**, with the reason. In
`/flagship:apply`, pick **Waive a failed gate check** and it records your
waiver for you.

- **Which checks:** any except Spec approved and Audit record, which are
  the owner's approval and its record.
- **Who:** a person, never an agent. In CI the gate checks the name
  against GitHub: the person must have opened or approved the pull
  request. Until then the check stays failed and says so.
- **Outside the regulated profile,** a record with only waivers or
  guard approvals doesn't switch on the Audit record check.
- **Whether a red check stops a merge** is branch protection, set by a
  repo admin.

### The gate can't start

- **Trigger:** the base branch isn't in the checkout, or there's no
  `specs/project.md`. The script exits 2 and posts no packet.
- **Message:**
  `origin/<base>: no such commit; fetch it first (actions/checkout with fetch-depth: 0)`,
  or
  `no specs/project.md at --root, or here or above; run /flagship:init first, or pass --root`.
- **Do instead:** keep `fetch-depth: 0` on `actions/checkout` in
  `.github/workflows/flagship.yml`; make sure `specs/project.md` is
  committed.
- **Exception:** none.
- **Who approves:** a rule-file reviewer for any workflow change.

### Repo self-check

- **Trigger:** `spec-lint --self-check` finds a problem in
  `specs/project.md`, `specs/constitution.md` or `specs/state.md`, a file
  no Owners row covers, an unapproved model, or missing regulated
  reviewers.
- **Message:** the findings, one per line, such as `unowned: infra/staff/main.tf`,
  then `<n> findings.`
- **How to fix (from the gate):** "Fix `specs/project.md`,
  `specs/constitution.md` or `specs/state.md` as listed; an unowned file
  needs an Owners row."
- **Exception:** fix each finding (the entries under
  [Init and the self-check](#init-and-the-self-check) cover each one), or
  a person [waives the check](#waiving-a-failed-check).
- **Who approves:** a rule-file reviewer, since the fix changes a rule
  file.

### CODEOWNERS in step

- **Trigger:** `.github/CODEOWNERS` doesn't match the Reviewers in
  `specs/project.md`, is missing while reviewers are named, or
  `specs/project.md` has a parse problem.
- **Message:**
  `.github/CODEOWNERS doesn't match the Reviewers in specs/project.md. Run: node .flagship/scripts/codeowners.mjs --write, and commit it in this pull request. Don't edit CODEOWNERS by hand: change specs/project.md.`
  or
  `.github/CODEOWNERS is missing, but specs/project.md names reviewers. Run: node .flagship/scripts/codeowners.mjs --write, and commit it in this pull request.`
- **Do instead:** change reviewers only in `specs/project.md`, run
  `node .flagship/scripts/codeowners.mjs --write`, and commit
  `.github/CODEOWNERS` in the same pull request.
- **Exception:** a CODEOWNERS file Flagship didn't write is not checked
  (the check passes and says so).
- **Who approves:** a rule-file reviewer. Both files hold rules.

### Sensitive data: secret

- **Trigger:** a line the pull request adds matches a secret rule, in any
  file outside an Allowed folder.
- **Message:** `<file>:<line>: secret: <rule> (<first four characters>…)`,
  then "How to fix (secrets):" with the same advice as the guard.
- **Do instead:** read it from an environment variable or a secret store.
- **Exception:** a fake value goes in an Allowed folder, in its own pull
  request changing "Sensitive data" in `specs/project.md`. No inline
  ignore comment exists.
- **Who approves:** a rule-file reviewer.
- **If it's real:** removing the line makes the check pass, but the key
  stays in the branch history. Rotate it. The gate says: "A real key
  stays in the branch history: rotate it." See
  [Sensitive data](sensitive-data.md#if-a-real-secret-was-committed).

### Sensitive data: patient data

- **Trigger:** Patient data is `block`, and an added line outside an
  Allowed folder looks like patient data.
- **Message:** `<file>:<line>: patient data: <rule> (<first four characters>…)`,
  then "How to fix (patient data):".
- **Do instead:** fake values: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a birth date
  in 1900.
- **Exception:** an Allowed folder, or the `warn` or `off` mode, in its
  own pull request changing "Sensitive data" in `specs/project.md`.
- **Who approves:** a rule-file reviewer.
- **If it's real:** tell your privacy or security officer.

### Sensitive data: internet exposure

- **Trigger:** an added line of infrastructure code opens a resource to
  the internet (`0.0.0.0/0`, a public ACL, a publicly accessible
  database, an internet-facing load balancer and similar), in a path
  whose type in `## Deployment` is `internal-onprem` or
  `internal-cloud`.
- **Message:**
  ```text
  <file>:<line>: internet exposure in <type> code: <rule> (<the line>)

  How to fix (internet exposure):
  - Do instead: keep it private: reach it over the VPN or a private endpoint, and restrict network rules to your internal ranges.
  - If it really must be public: it isn't an internal app any more. Change its type to public under Deployment in specs/project.md, in its own pull request, approved by whoever reviews specs/project.md (the Reviewers on its row in the Owners table; in the regulated profile, the rule-file reviewers), and run the public checklist (specs/security/public.md).
  ```
- **Do instead:** keep the resource private: VPN or a private endpoint,
  network rules limited to your internal ranges.
- **Exception:** if it must be public, change the path's type to
  `public` under `## Deployment` in its own pull request, and clear the
  public checklist. See [Security review](security-review.md).
- **Who approves:** a rule-file reviewer.

### Notes for the reviewer (not failures)

These appear under "For the reviewer to judge" and never fail the gate.
A code owner reviewer reads each one and decides.

| Note | Means |
|---|---|
| `a log line names a patient field` | A log call names a field such as `patient`, `mrn` or `dob`. Check it doesn't log the value. |
| `possible patient data (<rule>)` | Patient data is `warn`, and a line looks like patient data. |
| `<rule> (public)` or `<rule>` with no type | Internet exposure in a public path, or a path with no deployment type. |
| `a third-party script on a page (PB-04 for public apps)` | A page loads a script from another site or an analytics tool. On signed-in pages of a public app it can send patient data out. |

### Spec approved

- **Trigger:** the change's `proposal.md` has a Status that doesn't
  start with `Approved` or `Merged`; or the change has a `record.md` and
  the spec changed after the newest approval (its fingerprint differs).
- **Message:** `specs/changes/<id>/proposal.md: Status: Draft` (or
  `(none)`), or `specs/changes/<id>/record.md:<line>: the spec changed
  after @<login> approved it (fingerprint <old> then, <new> now). ...`
- **How to fix (from the gate):** "The owner reads the spec and approves
  it (`/flagship:propose` or `/flagship:apply` asks), which sets
  `**Status:** Approved <date> by owner` and records the approval with the
  spec's fingerprint. Any edit to the spec after approval needs a new
  approval."
- **Exception:** none. A pull request with no change folder skips this
  check (tier 0).
- **Who approves:** the owner. The skill sets Approved only after the owner says yes.

### Spec lint

- **Trigger:** `spec-lint` finds problems in the change folder.
- **Message:** the findings, then `<n> findings.` Each is listed under
  [spec-lint findings](#spec-lint-findings) below.
- **How to fix (from the gate):** "Fix each finding in the change folder;
  the owner approves the spec again if its meaning changed."
- **Exception:** see each finding.
- **Who approves:** the owner, when the fix changes the spec's meaning.

### Audit record

Runs in the regulated profile, and for any change that has a
`record.md`. See [Audit record](audit-record.md).

- **Trigger and message:** one or more of:

  | Message | Fix |
  |---|---|
  | `<folder>/record.md: missing; the skills write it as the change goes (approval, build, checks, findings)` | The skills write it. For an approval made outside them, record it: `node .flagship/scripts/record.mjs <folder> --event approved --detail "spec, tier <n>" --who me`. |
  | `<folder>/record.md: rows were changed or removed since <base>; the record is append-only (add a row that corrects it instead)` | Restore the earlier rows exactly. Add a `note` row to correct something. |
  | `<folder>/record.md: no approval by a person ("approved", by @login)` | The owner approves the spec; the skill records it under their login. |
  | `<folder>/record.md: no "built" row for <role>, which has tasks (who built it, on which model)` (for a slice, `record-<slice>.md`) | `/flagship:apply` records it. Add it with `--event built --who agent:<role>`. |
  | `<folder>/record.md: finding <F1> is neither fixed nor waived; the owner decides which` | A `fixed` row, or a `waived` row by a person with a reason. |
  | `...: commit <sha> doesn't exist` or `...: commit <sha> isn't part of this pull request's history` | Name a commit that is in this pull request. After a squash merge, an `opened` row naming the pull request lets the check find it (`--event opened --detail "#<n> into <target>"`). |
  | `...: the approval names @<login>, who neither opened pull request #<n> nor approved it on GitHub. ...` (or `the waiver names ...`) | That person approves the pull request on GitHub; the gate runs again on the review. |
  | `...: the approval names <who>, which GitHub can't confirm; name the person as @login` | Record the person as `@login`, not an email. |
  | `couldn't ask GitHub who opened and approved #<n>: ...` | The workflow step needs `GH_TOKEN`; restore it from Flagship's template. |
  | `...: unknown event "<event>"` | Use one of: approved, opened, built, check, review, finding, fixed, waived, allowed, note. |
  | `...: an approval is a person's: --who must be @login, not an agent` | Only a person approves. |
  | `...: a waiver is a person's: --who must be @login, not an agent` | Only a person waives. |
  | `...: a waiver names the finding, or the gate check, and a reason: ...` | Add the finding ID (`F2: <reason>`) or the check (`check Trace: <reason>`) and a reason. |

- **How to fix (from the gate):** "A finding needs a fixed row, or a
  waived row by a person with a reason. Never edit or delete a row; add
  one that corrects it."
- **Exception:** a finding can be waived, with a reason. The record
  itself has no exception.
- **Who approves:** the owner decides fix or waive. The waiver row names
  the person, and GitHub confirms the name: the person must have opened
  or approved the pull request.

### Approved copy

- **Trigger:** the change has `copy.md`, and an approved string is
  missing or changed in the Copy sources.
- **Message:** `<n> of <m> approved strings are missing or changed:`,
  each with the closest match found.
- **How to fix (from the gate):** "Use the approved words from `copy.md`
  exactly, or change `copy.md` and get the owner's yes for the new
  words."
- **Exception:** change `copy.md`, which changes the spec, or a person
  [waives the check](#waiving-a-failed-check).
- **Who approves:** the owner.

### Trace: scope creep

- **Trigger:** the pull request changes a file no task in `tasks.md`
  lists (and the approved test plan doesn't name).
- **Message:**
  `<file>: no task in tasks.md lists it (scope creep); add it to a task and get the owner's yes, or take it out`
- **Do instead:** take the file out of the pull request (the builder
  removes it).
- **Exception:** add the file to a task in `tasks.md`. That changes the
  spec, so Status goes back to Draft until the owner approves again. Or a
  person [waives the check](#waiving-a-failed-check).
- **Who approves:** the owner.

### Trace: other findings

| Message | Do instead | Who approves |
|---|---|---|
| `<file>: no owner in specs/project.md` | Add an Owners row that covers it. | A rule-file reviewer |
| `<file>: matches equally specific Owners rows (<patterns>)` | Make one row more specific. Check with `node .flagship/scripts/owners.mjs --explain <path>`. | A rule-file reviewer |
| `R<n> (<name>): no test in the test plan` (or `in tasks.md`) | Add the test the test plan should name, and name it there. | The owner, if the spec changes |
| `R<n>: the test plan names <file>, which is not in the pull request or the repo` | Add the test the plan names. If the row is a check a person runs (no test runner for it), set its Kind to `manual`. | Not needed; the owner, if the spec changes |
| `<file>: high-impact (<area>), but the pull request has no change folder; a tier-0 change can't touch a high-impact path` | Run `/flagship:propose` for a tier-3 change. | The owner approves the spec |
| `<file>: belongs to <task> (slice <name>), not to slice <this slice>` | Move the file to its own slice's pull request. | Not needed |
| `<doc>: design.md's Architecture section says this change updates it, but the pull request doesn't change it; commit the approved doc change with the spec` | Commit the doc edit approved with the spec. If it was lost, the planner writes it again. | The owner approves it again, since it is part of the spec |
| `This pull request changes <n> change folders: <ids>.` (Spec approved) | Split the pull request: one change per pull request. A promotion from a protected branch (`dev` into `main`) is exempt. | Not needed |

---

## spec-lint findings

`node .flagship/scripts/spec-lint.mjs specs/changes/<id>` runs during
`/flagship:propose` (Analyze) and in the gate. Each finding starts with
the file and line. Fixes go to whoever wrote that file; the owner
approves the spec again if its meaning changed.

### Tier and clarifications

| Message | Do instead | Exception and who approves |
|---|---|---|
| `no "**Tier:**" line in Impact (tier 1, 2 or 3, with the reason)` | Add the line. | None |
| `tier 0 changes have no change folder; open a pull request instead` | Delete the folder and open a plain pull request. | None |
| `[NEEDS CLARIFICATION] left` and `<n> [NEEDS CLARIFICATION] markers; at most 0 before approval` | The owner answers each question; the planner records it. `--draft` allows up to three while drafting. | None |

### Requirements and tasks

| Message | Do instead | Exception and who approves |
|---|---|---|
| `no spec delta (specs/<capability>/spec.md)` | Add the spec delta. | None |
| `R<n> is used twice` / `requirement name "<name>" is used twice in this capability` | Renumber or rename. | None |
| `R<n> has no "#### Scenario:"` / `scenario "<name>" has no GIVEN, WHEN, THEN` | Add the scenario or its missing parts. | None |
| `no tasks.md` | Add `tasks.md`. | None |
| `<task> is out of order (after T<nnn>)` | Renumber. | None |
| `<task> names no owner role ("[frontend-engineer]")` / `unknown role "<role>"` | Name one of the ten roles. | None |
| `<task> cites R<n>, which no spec defines` / `<task> cites no requirement (R1, ...) and is not a closing task` / `R<n> has no task` | Link every task to a requirement and every requirement to a task. | None |
| `<task> has no "Files:" line` | List the task's files. | None |
| `<task>: <file> has no owner in specs/project.md` | Add an Owners row. | A rule-file reviewer |
| `<task> spans more than one owner (...); split it` | Split the task by owner. | None |
| `<task> is for <role>, but <files> belongs to <owner>` | Give the task to the owner role. | An `## Ownership exceptions` row in `design.md`, for this change only; the owner approves it with the spec |
| `<task> touches <file>, in the high-impact area "<area>", but the proposal is tier <n>; make it tier 3` | Make it tier 3. | None |

### Threat model

Required for a tier-3 change whose task files are in a security area and
a deployment path. See [Security review](security-review.md).

| Message | Do instead | Who approves |
|---|---|---|
| `no "## Threat model": this tier-3 change touches <type> code in a security area, so the security reviewer marks every item of <checklists>` | Run the security-reviewer agent (`/flagship:propose` does it at Analyze) and paste its threat model into `design.md`. | A person signs off by approving the spec; the agent never does |
| `threat model doesn't mark <ID> (specs/security/<list>.md): checked, n/a or finding` | Add a row for the item. A commented-out table counts as nothing. | Same |
| `threat model row <ID>: status must be checked, n/a or finding` | Fix the Status cell. | Same |
| `specs/security/<list>.md is missing; restore it from Flagship's templates (init writes it in the regulated profile)` | Restore the checklist file. | A rule-file reviewer, if your team treats the lists as rules |

There is no exception for skipping an item. Mark it `n/a` with a reason
if it doesn't apply.

### Design and copy

| Message | Do instead |
|---|---|
| `no design.md (required for tier <n>)` | Tier 2 and 3 need `design.md`. |
| `no "## Constitution check" section` | Add it. |
| `"<cell>" is not an article number (I, II, ...)` / `article <n> is not in specs/constitution.md` | Cite a real article, or write `None`. |
| `no "## Test plan" section` / `test plan does not name R<n> scenario "<name>"` | Name every scenario in the test plan. |
| `Copy: yes, but there is no copy.md` | Have the content-writer write `copy.md`. |
| `claim "<claim>" has no source` | Add the source for the claim in `copy.md`. |

These have no exceptions. The owner approves the spec again if a fix
changes its meaning.

### Architecture

Checked when `specs/project.md` has an `## Architecture` section. See
[Design docs and architecture](architecture.md#what-is-checked).

| Message | Do instead | Who approves |
|---|---|---|
| `no "## Architecture" section: write "No change." or list the design docs this change updates (see specs/_templates/design.md)` | The planner adds the section. | The owner, with the spec |
| `"## Architecture" says neither "No change." nor which design docs this change updates` | Say "No change." or fill the table. | The owner, with the spec |
| `<doc> is a reference doc (history only): don't update it; ...` | Describe the change in a current doc, or a new one in the folder. | The owner, with the spec |
| `<doc> isn't a design doc under "## Architecture" in specs/project.md: ...` | Put the new doc in the architecture folder, or register it first in its own pull request. | Whoever reviews `specs/project.md`, for a registration |
| `<doc>: a decision record is named <folder>/NNNN-title.md, numbered after the last one` | Rename it. | The owner, with the spec |
| `<doc> doesn't exist: the planner writes the doc change with the spec, so the owner approves the actual text` | The planner writes it (`--draft` skips this while drafting). | The owner, with the spec |

### Slices

A sliced change has more rules: each slice has an `Owner:` and a
`Depends on:` line, every task is in one slice, no file is in two slices,
the first slice depends on nothing, every other slice depends on the
first, closing tasks sit in one slice that depends on every other slice, there is a `Merge:` line, and
slices that wait on each other have a `## Contracts` section in
`design.md`. Each message names what's missing. See
[Slicing](slicing.md). There are no exceptions; the owner approves the
slicing with the spec.

---

## Init and the self-check

`node .flagship/scripts/spec-lint.mjs --self-check` runs in
`/flagship:init` and as the gate's "Repo self-check".

### Regulated reviewers missing

- **Trigger:** the profile is `regulated`, and a High-impact area has no
  Reviewers, or a rule file's Owners row has none.
- **Message:**
  `specs/project.md:<line>: High-impact area "<area>" has no reviewers; the regulated profile needs a person or team (@org/team) to approve changes there`
  or
  ``specs/project.md:<line>: <rule file> holds rules, but its Owners row (`<pattern>`) has no reviewers; give it its own row with reviewers, so nobody loosens a rule in their own pull request``
- **Do instead:** add people or a team (`@org/team`, `@user` or an
  email) to the Reviewers column. Give each rule file its own Owners row
  with reviewers. Then run
  `node .flagship/scripts/codeowners.mjs --write` and commit
  `.github/CODEOWNERS` in the same pull request.
- **Exception:** switch to the standard profile under `## Profile`. That
  turns off the stricter checks for everyone; decide it as a team.
- **Who approves:** whoever the repo already requires for
  `specs/project.md`. Once reviewers are set, later rule changes need a
  rule-file reviewer. A repo admin turns on branch protection so the
  reviewers bind (`node .flagship/scripts/codeowners.mjs --protection`
  prints the command; Flagship never runs it).

### Design docs without reviewers (regulated)

- **Trigger:** the profile is `regulated`, and the Owners row that covers
  the architecture folder, or a current design doc, has no reviewers.
- **Message:**
  ``specs/project.md:<line>: <doc> is a current architecture doc, but its Owners row (`<pattern>`) has no reviewers; give it reviewers (such as @org/architects), so a person approves each change to the design``
  or the same for `<folder>/ holds the architecture docs`.
- **Do instead:** add reviewers to that Owners row (an `@org/architects`
  team, say), run `node .flagship/scripts/codeowners.mjs --write`, and
  commit both files in one pull request.
- **Exception:** mark the doc `reference` under `## Architecture`, if it
  no longer describes the code.
- **Who approves:** whoever reviews `specs/project.md`.

### Approved models

- **Trigger:** `## Approved models` lists models, and a role resolves to
  a model not on the list. `node .flagship/scripts/models.mjs` exits 1
  for the same reason.
- **Message:**
  `<role>: Claude model <model> (<source>) is not in Approved models (specs/project.md)`,
  `<role>: Copilot model <model> is not in Approved models (specs/project.md)`,
  or
  `<role>: Claude model "inherit" can't be checked against Approved models; set an approved model`.
- **Do instead:** set the role to an approved model with
  `/flagship:models`.
- **Exception:** add the model to Approved models, in its own pull
  request changing `specs/project.md`, after confirming your agreements
  (such as a business associate agreement) cover it.
- **Who approves:** a rule-file reviewer.

### Other self-check findings

| Message | Do instead |
|---|---|
| `unowned: <file>` | Add an Owners row that covers the file. |
| `collision: <file> (...)` | Make one of the matching rows more specific. |
| `no "## Owners" table` / `no "## High-impact" table` | Restore the section. |
| `unknown owner "<x>"` / `unknown kind "<x>" (use client, server, data, infra, shared, tests, docs, specs)` / `Owners row has no pattern` | Fix the Owners row. |
| `"<x>" is not a reviewer (use @user, @org/team or an email)` | Fix the Reviewers cell. |
| `unknown deployment type "<x>" (use internal-onprem, internal-cloud, public)` / `Deployment row has no paths` | Fix the Deployment row. |
| `unknown profile "<x>" (use standard or regulated)` | Fix `## Profile`. |
| `Architecture doc status "<x>" must be current or reference` / `Architecture row has no doc` / `Architecture doc <path> doesn't exist; fix the path, or take the row out` | Fix the `## Architecture` table. See [Design docs](architecture.md#change-which-docs-are-current). |
| `unknown Models row "<x>"`, `unknown Claude model "<x>" (...)`, `unknown Claude effort "<x>" (...)`, `unknown Codex effort "<x>" (...)` | Fix the Models table, or use `/flagship:models`. |
| `article <n> has no "**Checked by:**"; a principle nobody can check is a wish` / `article <n> is out of order` / `no articles` / a bad Version, Ratified or Last Amended line | Amend the constitution with `/flagship:constitution`. |
| `no "Updated: YYYY-MM-DD" line` / `no "## Now" table` / `<n> lines; keep it near 40 (pointers, not history)` | Fix `specs/state.md`. |

All of these are fixes to rule files: whoever reviews `specs/project.md` approves the
pull request. The constitution also needs the owner's approval of the
amendment.

### Init refuses the answers

`/flagship:init` checks its answers before writing and stops (exit 1)
with lines starting `answers:`, such as:

- `answers: the regulated profile needs ruleReviewers: the people or team (@org/team) who approve changes to the rule files`
- `answers: the regulated profile needs reviewers for the high-impact area "<area>"`
- `answers: deployment[0] type "cloud" is not one of internal-onprem, internal-cloud, public`
- `answers: no constitution pack "<name>"`
- `answers: owners[<n>] (...) needs an owner role, got "<x>"`

Answer the question init asks again. In the regulated profile, name the
people or teams who review; agents can't fill that in for you.

## Related

- [Sensitive data](sensitive-data.md)
- [Security review](security-review.md)
- [The CI gate](ci-gate.md)
- [Branch protection](branch-protection.md)
- [Reviewers](reviewers.md)
- [People and roles](people-and-roles.md)
- [Audit record](audit-record.md)
- [Branches](branches.md)
- [Slicing](slicing.md)
- [Scripts](scripts.md)

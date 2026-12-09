# Sensitive data

This page covers how Flagship keeps secrets, patient data and data dumps
out of your repository: what is scanned, where, what each rule matches,
and what to do when something is blocked. Read it if you write code with
Flagship's agents, review their pull requests, or own `specs/project.md`.

## Where the checks run

There are two checks. They use the same rules.

| Check | Runs | Reads | Result |
|---|---|---|---|
| The guard | On your machine, before every agent tool call, in Claude Code and Copilot CLI (subagents too) | The text an agent writes into a file, and every shell command an agent runs | Stops the call and asks you; your yes is recorded |
| The CI gate | On every pull request, in GitHub Actions (the "Sensitive data" check) | Every line the pull request adds | Fails the check |

The guard only sees what an agent does. It does not see what you type in
your own terminal, and it does not run in Codex (see the support matrix in
the main README). The CI gate is the backstop: it reads every added line,
whoever wrote it.

Details of each:

- **The guard** scans the new text of a write or edit (the whole new file
  or the replacement text) and the full text of a shell command. It does
  not scan files an agent reads, except to block data files and `.env`
  files by name.
- **The CI gate** runs `node .flagship/scripts/scan.mjs` on the pull
  request's diff against the base branch. It reads only added lines, in
  the net diff from the base to the head. Binary files are not read.
- **Neither** scans a path under an **Allowed** folder (see below).

To scan files before you commit, run:

```text
node .flagship/scripts/scan.mjs --files <path>...
```

Without `--files`, it scans the added lines against the base branch
(`--base <ref>` to choose another). Add `--json` for JSON. It exits 1 when
something fails, so it works in a pre-commit hook too. It never prints a
value in full: a finding shows only the first four characters, such as
`AKIA…`.

## The "Sensitive data" section

Every setting lives in one section of `specs/project.md`:

```markdown
## Sensitive data
- Patient data: `block`
- Allowed: `test/fixtures/**`
- Data files: `*.dump`, `*.bak`, `exports/**`, `dumps/**`
```

| Line | Values | Default when missing |
|---|---|---|
| Patient data | `block`, `warn` or `off` | `off` (`/flagship:init` writes `block` in the regulated profile) |
| Allowed | Folders of fake data, as globs in backticks | none |
| Data files | Files agents never open, as globs in backticks | `*.dump`, `*.bak`, `exports/**`, `dumps/**` |

Secrets have no line: they are always blocked, in every profile, and no
setting turns that off.

Change this section only in its own pull request. It holds rules, so a
rule-file reviewer approves it: the Reviewers on the Owners row that
matches `specs/project.md`. In the regulated profile that row must have
reviewers, or the self-check fails. In the standard profile, if the row
has no reviewers, GitHub asks no one in particular, and your team decides
who reviews. See [Reviewers](reviewers.md).

There is no inline ignore comment. You can't mark one line as "not a
secret". The only ways past a rule are fake values that the rule lets
through, an Allowed folder, or the setting itself.

## Secrets

Secrets are always blocked, by the guard and by the gate, in every
profile and every Patient data mode.

| Rule (as shown in messages) | What it matches |
|---|---|
| AWS access key | `AKIA` or `ASIA` followed by 16 capital letters or digits, such as `AKIA…` |
| AWS secret key | `aws_secret_access_key` set to a 40-character value |
| GitHub token | `ghp_`, `gho_`, `ghu_`, `ghs_` or `ghr_` followed by 36 or more characters; `github_pat_` followed by 50 or more |
| Slack token | `xoxa-`, `xoxb-`, `xoxp-`, `xoxr-` or `xoxs-` followed by 10 or more characters |
| private key | A PEM `BEGIN ... PRIVATE KEY` header line (RSA, EC, DSA, OPENSSH, PGP, ENCRYPTED or none) |
| Google API key | `AIza` followed by 35 characters |
| Anthropic API key | `sk-ant-` followed by 20 or more characters |
| OpenAI API key | `sk-` or `sk-proj-` followed by 32 or more letters and digits |
| live payment key | `sk_live_` or `rk_live_` followed by 20 or more characters |
| Azure storage key | `AccountKey=` or `SharedAccessKey=` followed by a 40-character or longer key |
| JSON web token | Three dot-separated parts, the first two starting `eyJ` |
| password in a connection string | `scheme://user:password@host` with a real-looking password |

In a connection string, placeholders and environment references are not
secrets and pass: `${DB_PASSWORD}`, `$DB_PASSWORD`, `<password>`, `***`,
`xxx`, `password`, `pass`, `pwd`, `secret`, `changeme`, `example`,
`test`, `%s` and `{password}`. For example,
`postgres://app:${DB_PASSWORD}@db:5432/app` passes.

**What you see.** In the guard:

```text
flagship guard: blocked. This looks like a real AWS access key in src/server/aws.ts.
Do instead: read it from an environment variable or your secret store (process.env.API_KEY, AWS Secrets Manager, Azure Key Vault); never write a real key into code, tests or logs.
```

In the gate, the "Sensitive data" check fails with a line such as
`src/server/a.ts:1: secret: AWS access key (AKIA…)`, followed by
"How to fix (secrets):" and the same advice.

**Do instead.** Read the value from an environment variable or your secret
store (AWS Secrets Manager, Azure Key Vault). Never write a real key into
code, tests or logs.

**Exception.** If the value is fake and only looks real, put it in a
folder listed under Allowed. Adding a folder is its own pull request that
changes "Sensitive data" in `specs/project.md`, approved by whoever reviews
`specs/project.md`. An agent never approves it.

### If a real secret was committed

Deleting the line does not undo the leak. The gate reads the pull
request's net diff, so once you remove the line the check passes, but the
key is still in the branch's commits, and anyone who fetched the branch
has it.

1. Rotate the key now: revoke it at the provider and issue a new one.
   This is the step that matters.
2. Put the new key in your secret store or an environment variable, and
   change the code to read it from there.
3. Push the fix. The gate passes when no added line holds the key.
4. Tell whoever owns security for the repo that the old key was exposed,
   and since when. They decide whether to rewrite the branch history.
   Rewriting history is a person's job: the guard asks before any agent
   force push.

## Patient data

Patient data rules apply when Patient data is `block` or `warn`. With
`off`, they don't run.

| Mode | The guard | The CI gate |
|---|---|---|
| `block` | Stops the write or command and asks you | Fails the "Sensitive data" check |
| `warn` | Lets it through, with a warning | A note for the reviewer, not a failure |
| `off` | Nothing | Nothing |

| Rule (as shown in messages) | What it matches | Fake values that pass |
|---|---|---|
| social security number | `123-45-…` style: three digits, two, four, with dashes | Any number starting `000`, `666` or `9`, or with `00` in the middle or `0000` at the end, such as `000-00-0000` |
| Medicare number (MBI) | The 11-character Medicare Beneficiary Identifier format, dashes optional | Any value starting with `0`, such as `0AA0-AA0-AA00`. Real Medicare numbers start with 1 to 9. |
| medical record number | A label (`MRN`, `medical record number`, `medical_record_no`, `medical record #` and similar) followed by a value with five or more digits | A value whose digits are all zero, such as `MRN 00000` |
| date of birth | A label (`DOB`, `date of birth`, `birth_date` and similar), then `:` or `=`, then a date such as `1962-03-14` or `03/14/1962` | Any date in 1900, such as `1900-01-01` |

The rules catch common formats, not every kind of patient data. A name and
an address in free text don't match. Human review covers the rest.

**What you see.** In the guard, with `block`:

```text
flagship guard: blocked. This looks like patient data (social security number) in src/server/seed.ts.
Do instead: use clearly fake values, which pass the check: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a date of birth in 1900 (1900-01-01). Never copy real records into code, fixtures, snapshots or logs.
```

With `warn`, the call goes through and the guard prints:

```text
flagship guard: warning: this looks like patient data (social security number) in src/server/seed.ts. Use fake values (SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a date of birth in 1900). The CI gate reports it too.
```

In the gate, `block` fails the check with a line such as
`src/server/a.ts:3: patient data: social security number (123-…)`. `warn`
lists it under "For the reviewer to judge" as possible patient data.

**Do instead.** Use clearly fake values: SSN 000-00-0000, Medicare number 0AA0-AA0-AA00, MRN 00000, a
birth date in 1900. Never copy real records into code, fixtures,
snapshots or logs.

**Exception.** If the data is fake and only looks real, put it in a folder
listed under Allowed, in its own pull request that changes "Sensitive
data" in `specs/project.md`, approved by whoever reviews `specs/project.md`. To change
the mode (`block`, `warn`, `off`), the same applies.

**If real patient data was written anywhere,** stop and tell your privacy
or security officer. It may be a reportable breach. Removing it from the
file does not remove it from the branch history.

## Log lines that name patient fields

The CI gate also looks for log calls that name a patient field. This is
never a failure, in any mode. It is a note for the reviewer to judge,
because a log line naming `patient.mrn` may or may not log the value.

It matches a log call (`console.log` and friends, `logger.*`, `log.info`
and friends, `logging.*`, `print`, `println`, `System.out.print*`,
`fmt.Print*`) whose line names `ssn`, `social_security…`, `dob`,
`date_of_birth`, `birth_date`, `mrn`, `medical_record…`, `diagnos…` or
`patient…`.

In the gate comment, under "For the reviewer to judge":

```text
src/server/a.ts:2: a log line names a patient field: `logger.info(patient.mrn);`
```

**What the reviewer does.** Check what the log writes. If it writes a
patient value, ask for a fix: log an internal ID or nothing. The guard
does not check log lines.

## Data files

Data files are dumps and exports that may hold real records. Agents can't
read them, write them, or name them in a shell command. The defaults are
`*.dump`, `*.bak`, `exports/**` and `dumps/**`. A pattern without a slash,
such as `*.dump`, matches at any depth.

The guard checks every path an agent's file tool names, and every word of
a shell command that contains a `.` or a `/`. So `pg_restore prod.dump`
and `head -5 exports/visits.csv` stop and ask first.

**What you see:**

```text
flagship guard: blocked. prod.dump is a data file ("Sensitive data > Data files" in specs/project.md); agents never open data dumps or exports.
Do instead: work from the schema, a small fake sample in an allowed folder, or a description of the data. A person opens the file if needed.
```

**Do instead.** Give the agent the schema, a small fake sample in an
Allowed folder, or a description of the data. If someone needs to look at
the file, a person opens it.

**Exception.** If a kind of file holds no real data, take its pattern out
of Data files, in its own pull request that changes "Sensitive data" in
`specs/project.md`, approved by whoever reviews `specs/project.md`. To add a pattern
(say, `*.sql.gz`), the same applies.

## Allowed folders for fake data

List folders of made-up test data under Allowed, such as
`test/fixtures/**`. Neither the guard nor the CI gate scans a file in an
Allowed folder, for secrets or patient data. That is the point: fixtures
can hold values shaped like real ones.

Because nothing in them is scanned, keep the list short and the folders
narrow. A reviewer reading a pull request that adds an Allowed folder
should ask: will anything other than fake data ever go here?

Adding a folder is its own pull request that changes "Sensitive data" in
`specs/project.md`, approved by whoever reviews `specs/project.md`.

## Owner-only commands

Commands listed under `## Owner-only commands` in `specs/project.md` are
for a person to run, never an agent: production migrations,
`terraform apply`, deploys, anything that connects to a production
database. The guard stops an agent's command and asks you when it
contains a listed command (extra spaces don't matter):

```text
flagship guard: "npm run db:migrate:prod" is owner-only (specs/project.md): the owner runs it, or approves this call.
```

**Do instead.** The agent writes the change and its rollback. The owner
runs the command.

**Exception.** Approve the call when the guard asks; it's recorded. To
change the list, open a pull request that changes `## Owner-only commands`
in `specs/project.md`; whoever reviews `specs/project.md` approves it. In
the same pull request run `node .flagship/scripts/settings.mjs --write`,
which keeps the ask rules in `.claude/settings.json` in step.

If `specs/project.md` can't be found, the guard can't read the list and
warns: `flagship guard: no specs/project.md found, so owner-only commands are not checked`.

## Approved models

Patient data must not reach a service, including an AI model, that your
agreements don't cover. `## Approved models` in `specs/project.md` lists
the models your business associate agreement (or zero data retention
agreement) covers, as ids or aliases:

```markdown
## Approved models
- `claude-sonnet-5-5`
- `opus`
```

When the list is empty, there is no check. When it lists models, every
role's resolved model must be on it, for Claude Code and for any Copilot
or Codex model set in the Models table. Aliases count as the id they point
to today (`opus` is `claude-opus-5-5`), and dots count as dashes, so
Copilot's `claude-sonnet-5.5` matches `claude-sonnet-5-5`.

`node .flagship/scripts/models.mjs` and the self-check (the gate's "Repo
self-check") fail with lines such as:

```text
doc-sync: Claude model claude-haiku-5-5 (default) is not in Approved models (specs/project.md)
```

A role set to `inherit` fails too, because it can't be checked:
`<role>: Claude model "inherit" can't be checked against Approved models; set an approved model`.

A Copilot or Codex role with no model set runs on the session's model,
which Flagship can't see. `models.mjs` prints a note for that, not a
failure: make sure people pick an approved model in their session, or set
the Copilot or Codex model column.

This is a check on configuration. It does not stop someone from picking
another model by hand in a session.

**Do instead.** Set the role to an approved model in the Models table with
`/flagship:models`.

**Exception.** Add the model to Approved models, in its own pull request
that changes `specs/project.md`, approved by whoever reviews `specs/project.md`. First
confirm that your agreements cover it.

## Related

- [Blocks and failures](blocks.md): every message Flagship can show, and what to do
- [Security review](security-review.md): deployment types, checklists and threat models
- [The CI gate](ci-gate.md)
- [Reviewers](reviewers.md)
- [Profiles](profiles.md)
- [People and roles](people-and-roles.md)
- [Scripts](scripts.md)

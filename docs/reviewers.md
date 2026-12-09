# Reviewers and CODEOWNERS

This page covers who GitHub asks to approve a pull request in a Flagship
repo: the Reviewers columns in `specs/project.md`, and the
`.github/CODEOWNERS` file Flagship generates from them. Read it if you set
up a repo, name reviewers, or administer branch protection.

## Reviewers are people

A reviewer is a person or a team of people. GitHub asks them to review, and
with "require review from code owners" turned on, a merge needs one of them
to approve.

Agents never approve. Flagship's checker agents report findings to the
owner; the code-reviewer, for example, does not edit, push, comment on or
approve the pull request. The builder agent
opens the pull request with `gh pr create`, under the GitHub account it runs
as. GitHub does not let a pull request's author approve their own pull
request. The approval that lets a change merge always comes from a reviewer
named in `specs/project.md`.

**The account agents run as is usually yours.** Agents use the `gh` login
on the machine, so the person running Flagship is the author of every pull
request it opens, and GitHub won't count that person's approval. For "nobody
approves their own work" to hold on GitHub, either name a second reviewer
(or a team) in each Reviewers cell, or sign `gh` in as a separate bot
account for agent work. A repo with one person can't have both; see the
one-person version in [branch-protection.md](branch-protection.md).

## The Reviewers column

Two tables in `specs/project.md` have a Reviewers column, the last one in
each row:

```text
## Owners
| Pattern | Owner | Kind | Reviewers |
|---|---|---|---|
| `src/server/**` | backend-engineer | server | @acme/backend, dana@example.com |
| `db/**` | backend-engineer | data | @acme/data |
| `docs/**`, `*.md` | planner | docs | |

## High-impact
| Area | Paths | Triggers | Reviewers |
|---|---|---|---|
| Auth and security | `src/server/auth/**` | permissions, sessions, secrets handling | @acme/security |
```

A cell holds any number of reviewers, separated by commas or spaces.
Backticks are allowed. Each one is:

| Form | Example | Means |
|---|---|---|
| `@user` | `@dana` | One GitHub user |
| `@org/team` | `@acme/security` | A GitHub team |
| An email | `dana@example.com` | One person, by email |

Anything else is a problem the self-check reports, for example:

```text
specs/project.md:12: "acme-team" is not a reviewer (use @user, @org/team or an email)
```

An empty cell is allowed outside the regulated profile. It means nobody is
asked to review those files.

## Area reviewers take over

An Owners row's reviewers review the files that row owns. Inside a
high-impact area with reviewers, the **area's reviewers take over**: for a
file in `src/server/auth/**` above, GitHub asks `@acme/security`, not
`@acme/backend`. They replace the owner row's reviewers for those files;
they are not added to them.

A high-impact area with no reviewers, or with no paths (such as
"Dependencies"), adds nothing: the Owners row's reviewers apply.

## The rule files

Some files hold the rules every pull request is checked against:

- `specs/project.md`
- `specs/constitution.md`
- `.github/CODEOWNERS`
- `.github/workflows/**`
- `.flagship/**`

If anyone could change these in their own pull request, they could loosen a
rule and merge in one step. In the regulated profile each rule file must be
covered by an Owners row that has reviewers (the self-check fails a rule
file with no row, or a row with no reviewers). Those people are the **rule-file
reviewers**. They approve any change to the rules, including exceptions that
live in `specs/project.md`, such as a folder under "Sensitive data >
Allowed" (see [sensitive-data.md](sensitive-data.md)).

`/flagship:init` gives each rule file its own row when you name rule-file
reviewers: always in the regulated profile, and in the standard profile if
you choose to. For example:

```text
| `specs/project.md` | planner | specs | @acme/leads |
| `.flagship/**` | backend-engineer | infra | @acme/leads |
```

## The design docs

The architecture folder, the decision records folder and each current
design doc elsewhere have Owners rows of their own (owner `planner`, kind
`docs`). Their Reviewers are the **design-doc reviewers**, such as
`@acme/architects`: GitHub asks them to review any pull request that
changes the design. In the regulated profile those rows must have
reviewers; init uses the rule-file reviewers when you name no one else.
See [architecture.md](architecture.md).

```text
| `docs/architecture/**` | planner | docs | @acme/architects |
| `docs/decisions/**` | planner | docs | @acme/architects |
```

## Generate CODEOWNERS

GitHub reads reviewers from `.github/CODEOWNERS`. Flagship writes that file
from the Reviewers columns, so `specs/project.md` stays the one place you
edit. `codeowners.mjs` has four modes:

| Command | What it does |
|---|---|
| `node .flagship/scripts/codeowners.mjs` | Prints the file it would write (`--print` is the default). |
| `node .flagship/scripts/codeowners.mjs --write` | Writes `.github/CODEOWNERS`. |
| `node .flagship/scripts/codeowners.mjs --check` | Fails when `.github/CODEOWNERS` is out of date. The gate runs this as "CODEOWNERS in step". |
| `node .flagship/scripts/codeowners.mjs --protection` | Prints the branch-protection command for a repo admin to run. It changes nothing. |

Each takes `--root <dir>` to point at another checkout.

To change who reviews something:

1. Edit the Reviewers cell in `specs/project.md`.
2. Run `node .flagship/scripts/codeowners.mjs --write`. It prints
   `Wrote .github/CODEOWNERS.`
3. Commit both files in the same pull request.

If you skip step 2, the gate fails with:

```text
.github/CODEOWNERS doesn't match the Reviewers in specs/project.md. Run: node .flagship/scripts/codeowners.mjs --write, and commit it in this pull request. Don't edit CODEOWNERS by hand: change specs/project.md.
```

Don't edit `.github/CODEOWNERS` by hand. The next `--write` replaces it, and
`--check` fails until it matches.

If no row names a reviewer, there is nothing to generate: `--print` says
`No Reviewers in specs/project.md, so there is no CODEOWNERS to generate.`
and `--check` passes.

## The order of the lines

GitHub uses the **last** line in CODEOWNERS that matches a file. Flagship
orders the lines so that line is the one Flagship would pick:

1. A header that says the file is generated and how to regenerate it.
2. `# Owners`: one line per Owners pattern, least specific first. The most
   specific match comes last, which is the row Flagship uses for ownership.
3. `# High-impact areas: their reviewers take over`: one line per pattern of
   each area that has reviewers, least specific first. These come after
   the owner lines, so they win inside the area.
4. `# Rule files: their reviewers approve any change to the rules`: one
   line per rule file whose Owners row has reviewers. These come last, so
   the rule-file reviewers are asked even when a rule file sits in a
   high-impact area (`.github/workflows/**` in Infra and deploy, say).

For the table above, the result looks like:

```text
# Generated by Flagship from specs/project.md. Do not edit:
# change the Reviewers columns there, then run
#   node .flagship/scripts/codeowners.mjs --write
# The last matching line wins. A line with no reviewers means nobody is asked.

# Owners
*.md
/db/** @acme/data
/docs/**
/src/server/** @acme/backend dana@example.com

# High-impact areas: their reviewers take over
/src/server/auth/** @acme/security
```

An Owners row with no reviewers still gets a line, with nobody on it. That
keeps GitHub's choice the same as Flagship's: a less specific line's
reviewers don't apply to those files.

Patterns with a slash are anchored at the repo root (`src/app/**` becomes
`/src/app/**`). CODEOWNERS can't express `[` or `!`, so a pattern with them
is left out with a message such as:

```text
skipped `src/app/[id]/**` (frontend-engineer (client)): CODEOWNERS can't express "[" or "!"; give the folder a pattern without them
```

GitHub then uses whichever other line matches those files. Give the folder a
pattern without `[` or `!` if its reviewers matter.

## A CODEOWNERS file you wrote yourself

Flagship never overwrites a CODEOWNERS file it didn't write. It counts as
hand-written when `.github/CODEOWNERS` doesn't start with Flagship's header,
or when there is no `.github/CODEOWNERS` but there is a `CODEOWNERS` at the
root or in `docs/`.

With a hand-written file:

- `--write` keeps it, prints `.github/CODEOWNERS exists and Flagship didn't
  write it, so it is kept.`, prints the file it would have written, and
  exits 1.
- `--check` passes with a note, so the gate's "CODEOWNERS in step" passes.
  Your file is not checked against `specs/project.md`.

To have Flagship keep it in step:

1. Move each rule in your file into the Reviewers column of the matching
   Owners or High-impact row in `specs/project.md`.
2. Delete your CODEOWNERS file.
3. Run `node .flagship/scripts/codeowners.mjs --write`.
4. Compare the new file with your old one, and commit both files in one
   pull request.

## Make reviews required

CODEOWNERS on its own only asks people to review. To require their approval,
a repo admin turns on branch protection. Flagship never changes repo
settings. Run:

```text
node .flagship/scripts/codeowners.mjs --protection
```

It prints a `gh api` command per branch (the base branch from "Branches" in
`specs/project.md`, and `main`) for the admin to run. It turns on: pull
requests only, the "Flagship gate" check must pass, one approval from a code
owner, new commits dismiss earlier approvals, and the same rules for admins.
See [branch-protection.md](branch-protection.md).

## The regulated profile

In the [regulated profile](profiles.md), the self-check (and so the gate)
fails unless:

- every High-impact area has reviewers:

  ```text
  specs/project.md:23: High-impact area "Data model" has no reviewers; the regulated profile needs a person or team (@org/team) to approve changes there
  ```

- every rule file's Owners row has reviewers:

  ```text
  specs/project.md:17: specs/project.md holds rules, but its Owners row (`specs/**`) has no reviewers; give it its own row with reviewers, so nobody loosens a rule in their own pull request
  ```

`/flagship:init` refuses to set up the regulated profile without rule-file
reviewers. It writes `.github/CODEOWNERS` and points you to
`codeowners.mjs --protection`. Without branch protection, none of these
reviewers is required, so the admin step is part of the setup.

## Related

- [people-and-roles.md](people-and-roles.md): owners, reviewers and agents
- [branch-protection.md](branch-protection.md): making reviews and the gate required
- [ci-gate.md](ci-gate.md): the "CODEOWNERS in step" and "Repo self-check" checks
- [profiles.md](profiles.md): the regulated profile
- [sensitive-data.md](sensitive-data.md): exceptions the rule-file reviewers approve
- [scripts.md](scripts.md): every script and its options

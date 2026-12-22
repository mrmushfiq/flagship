# Branch protection

This page is for a repo admin: a person with admin rights on the GitHub
repository. It explains how to make Flagship's CI gate and reviewers
binding with branch protection, how to check it worked, and what happens
without it. Do this once, after the pull request that set up Flagship has
merged. Flagship never applies these settings itself.

## Why this step exists

Flagship adds two things to GitHub:

- **The CI gate**: a GitHub Actions job named `Flagship gate`
  (`.github/workflows/flagship.yml`) that runs on every pull request.
- **Reviewers**: `.github/CODEOWNERS`, generated from the Reviewers
  columns in `specs/project.md`. These are people (GitHub users or
  teams), never agents.

On their own, both are advice. GitHub shows a failed gate and asks the
reviewers, but still lets anyone with write access merge. Branch
protection is what makes a failed gate or a missing approval stop the
merge.

Flagship's local checks don't replace this. The guard hook and the
`.claude/settings.json` rules run only on the machine of someone who has
the plugin on. They are early warnings. Someone without the plugin, or
with it turned off, isn't stopped by them. CI plus branch protection is
the real control.

## Who does what

| Step | Who |
|---|---|
| Print the command (`codeowners.mjs --protection`) | Anyone; the init agent shows it and offers to save it for you |
| Run the command, or set it in the web UI | A repo admin (a person) |
| Approve pull requests on protected branches | The reviewers in `.github/CODEOWNERS` (people) |

No agent runs the protection command or changes repo settings. The init
skill is told never to run it.

## Before you start

1. The setup pull request has merged, so `.github/workflows/flagship.yml`,
   `.flagship/scripts/` and `specs/project.md` are on the base branch.
2. You have admin rights on the repository.
3. For the command-line route: the GitHub CLI is installed and signed in
   as you (`gh auth status`).
4. Every person and team named in `.github/CODEOWNERS` has write access
   to the repository. GitHub only requests reviews from code owners who
   do.

## 1. Print the command

From the repo root:

```text
node .flagship/scripts/codeowners.mjs --protection
```

It reads `specs/project.md` and prints one command per branch. It
changes nothing. Pass `--root <dir>` to run it from somewhere else. If it
prints `no specs/project.md at --root, or here or above`, you are not in
a repo set up with Flagship.

For a repo whose base branch is `main`, it prints:

```text
Branch protection makes the gate and the reviewers binding: without it,
GitHub shows them but still lets a pull request merge. It needs a repo
admin. Flagship never changes repo settings; an admin runs this once per
branch (replace OWNER/REPO):

gh api --method PUT repos/OWNER/REPO/branches/main/protection --input - <<'JSON'
{
  "required_status_checks": {
    "strict": true,
    "contexts": [
      "Flagship gate"
    ]
  },
  "enforce_admins": true,
  "required_pull_request_reviews": {
    "require_code_owner_reviews": true,
    "dismiss_stale_reviews": true,
    "required_approving_review_count": 1
  },
  "restrictions": null
}
JSON

What it turns on: pull requests only, the "Flagship gate" check must pass,
one approval from a code owner (the Reviewers in specs/project.md), and new
commits dismiss earlier approvals. enforce_admins applies it to admins too.
The same settings are in Settings > Branches (or Rules > Rulesets).
```

Which branches: the base branch (`Pull requests go to:` under
`## Branches` in `specs/project.md`), then every branch listed as
protected there (`main`, `master` and any under `Protected:`) that
exists in your clone or on `origin`. If your base is `dev` and the repo
has `main` but no `master`, you get two blocks, one for `dev` and one for
`main`. Run `git fetch origin` first so it sees every branch.

## What each setting does

| Setting | GitHub web UI name | Effect |
|---|---|---|
| `required_status_checks.contexts: ["Flagship gate"]` | Require status checks to pass before merging, with `Flagship gate` selected | A pull request can't merge until the gate passes |
| `required_status_checks.strict: true` | Require branches to be up to date before merging | The branch must include the latest base before it merges, so the gate ran on what will actually land |
| `required_pull_request_reviews` | Require a pull request before merging | No direct pushes; every change goes through a pull request |
| `required_approving_review_count: 1` | Require approvals: 1 | At least one approving review |
| `require_code_owner_reviews: true` | Require review from Code Owners | For files that have reviewers in `.github/CODEOWNERS`, the approval must come from one of them |
| `dismiss_stale_reviews: true` | Dismiss stale pull request approvals when new commits are pushed | A new push clears earlier approvals, so reviewers approve what merges, not an older version |
| `enforce_admins: true` | Do not allow bypassing the above settings | Admins are held to the same rules |
| `restrictions: null` | (Restrict who can push: off) | No extra limit on who may push; the pull request rule above still applies |

Two consequences to plan for:

- **The author can't approve their own pull request.** GitHub doesn't
  count it. Agents open pull requests with the `gh` login of whoever runs
  them, so the person running Flagship is the author of every pull
  request it opens. Make sure each Reviewers cell names at least one
  person other than that person; a team (`@org/team`) is easiest.
- **One person reviewing everything.** If every Reviewers cell names the
  same single person, requiring an approval would block every merge,
  theirs included. `--protection` notices this and prints a one-person
  version: pull requests and a passing gate are required, approvals are
  not. The gate still checks that the audit record's approvals name
  someone who opened or approved the pull request. When a second
  reviewer joins, add them to `specs/project.md` and print the command
  again.
- **Lines with no reviewers ask nobody.** A file whose CODEOWNERS line
  has no reviewers needs only the one approval, from anyone with write
  access. See [reviewers.md](reviewers.md).

## 2. Apply it from the command line

1. Copy the first block, from `gh api` through the closing `JSON` line.
2. Replace `OWNER/REPO` with your repository, for example
   `acme/clinic-portal`.
3. Run it in a terminal. `gh` prints the protection GitHub saved, as
   JSON.
4. Repeat for each block the command printed. Skip a block for a branch
   your repo doesn't have; GitHub returns an error for it.

This call replaces the branch's current protection settings. If the
branch is already protected, compare first
(`gh api repos/OWNER/REPO/branches/main/protection`) and add any required
checks you already use to `contexts` before you run it.

## 2 (alternative). Apply it in the GitHub web UI

The same settings, by hand, for each branch the command printed:

1. Open the repository on GitHub and go to **Settings > Branches**.
2. Add a branch protection rule (GitHub may call it a classic branch
   protection rule). For **Branch name pattern**, enter the branch name,
   such as `main`.
3. Turn on **Require a pull request before merging**, then:
   - **Require approvals**, set to 1;
   - **Dismiss stale pull request approvals when new commits are
     pushed**;
   - **Require review from Code Owners**.
4. Turn on **Require status checks to pass before merging**, then:
   - **Require branches to be up to date before merging**;
   - search for `Flagship gate` and select it. GitHub lists only checks
     that have run recently, so if it isn't there, open any pull request
     first and let the gate run.
5. Turn on **Do not allow bypassing the above settings**.
6. Save. Repeat for the next branch.

Rulesets (**Settings > Rules > Rulesets**) can do the same: target the
branch, require a pull request with one approval, code owner review and
dismissal of stale approvals, require the `Flagship gate` status check,
and leave the bypass list empty.

## 3. Check that it worked

1. Read the saved settings back:

   ```text
   gh api repos/OWNER/REPO/branches/main/protection
   ```

   Look for `"Flagship gate"` under `required_status_checks`,
   `"require_code_owner_reviews": true`, and `enforce_admins` enabled.
2. Open a small test pull request that changes a file with reviewers,
   such as `specs/project.md` in the regulated profile. Check that:
   - GitHub requests review from the reviewers in `.github/CODEOWNERS`;
   - the `Flagship gate` check appears as **Required**;
   - the merge button stays disabled until the gate passes and a code
     owner approves.
3. Try a direct push to the protected branch from your own machine, not
   through an agent. GitHub should reject it.
4. Close the test pull request without merging.

## What a block looks like, and what to do

Once protection is on, GitHub stops a merge in two cases.

**The gate failed.**
- Trigger: a check in the `Flagship gate` job failed. The gate posts one
  comment on the pull request listing each check and, for each failure,
  what failed and how to fix it.
- Do instead: fix what the comment says and push. See
  [ci-gate.md](ci-gate.md) and [blocks.md](blocks.md).
- Exception: some checks have their own route, always decided by a
  person. A review finding can be waived in the audit record, with a
  reason ([audit-record.md](audit-record.md)). Fake data that looks real
  goes in a folder under `Sensitive data > Allowed`, added in its own
  pull request that whoever reviews `specs/project.md` approves
  ([sensitive-data.md](sensitive-data.md)). [blocks.md](blocks.md) lists
  every block and its route. Branch protection itself has no Flagship
  exception.

**A code owner hasn't approved.**
- Trigger: the pull request changes files with reviewers in
  `.github/CODEOWNERS`, and none of them has approved since the last
  push.
- Do instead: ask the reviewers GitHub requested. To change who reviews,
  edit the Reviewers columns in `specs/project.md`, run
  `node .flagship/scripts/codeowners.mjs --write` and commit
  `.github/CODEOWNERS` in the same pull request. Don't edit CODEOWNERS by
  hand; the gate's "CODEOWNERS in step" check fails if it doesn't match.
- Exception: none in Flagship. The only way around protection is for an
  admin to change it. Because `enforce_admins` is on, that is a
  deliberate settings change, not a merge-button override. Agree as a
  team who may do that and when.

## Without branch protection

| What | With protection | Without it |
|---|---|---|
| Guard hook and settings (local) | Early warning on machines with the plugin | The same: early warning only |
| `Flagship gate` failing | Merge blocked | A red check; merge still allowed |
| Reviewers in CODEOWNERS | One must approve | Asked to review; merge still allowed |
| Direct push to the branch | Rejected | Allowed for anyone with write access. Agents are stopped only where the guard hook runs (Claude Code and Copilot CLI with the plugin or a vendored copy). |

In the regulated profile, the constitution pack `soc2-change` names
branch protection as how "Changes are approved, then reviewed" is
checked. Without it, that principle isn't enforced.

## Related

- [getting-started.md](getting-started.md): the setup before this step
- [ci-gate.md](ci-gate.md): every check in the gate
- [reviewers.md](reviewers.md): Reviewers and CODEOWNERS
- [profiles.md](profiles.md): what the regulated profile requires
- [blocks.md](blocks.md): what blocks and how to get an exception
- [people-and-roles.md](people-and-roles.md): who does what
- [branches.md](branches.md): base and protected branches
- [scripts.md](scripts.md): `codeowners.mjs` and its flags

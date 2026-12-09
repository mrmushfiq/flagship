# Branches and pull requests

This page covers where Flagship's branches start, what they are called, where their pull requests go, and which branches nobody pushes to directly. It also covers when Flagship switches your checkout to a pull request branch and how to merge a hotfix back.

Read it if you build changes with Flagship, review its pull requests, or set up the repo. Repo admins should also read [branch-protection.md](branch-protection.md).

## The base branch

The base branch is where pull requests go and where new branches start. Many teams use `main`. Teams with a development branch use `dev` or `develop`.

The base is recorded once, in the `## Branches` section of `specs/project.md`:

```markdown
## Branches
- Pull requests go to: `dev`
- Protected: `main`, `master`, `dev`
```

Write each branch name in backticks, as above. Plain comma-separated names also work; every script, the guard included, reads the section the same way.

If the section is missing, the base is `main`, and `main` and `master` are protected.

### How init picks it

`/flagship:init` looks at the branches on `origin` and in your checkout:

- If exactly one of `dev`, `develop` or `development` exists, init proposes it as the base and asks you once: "Pull requests will go to dev, and branches start from it. OK?"
- If more than one exists, it asks which one: "Pull requests could go to dev or develop: which one?"
- Otherwise the base is `main` (or `master` if that is the only one), and init doesn't ask.

You answer once, for the whole repo. Flagship doesn't ask again for each change. To change it later, see [Change the base branch later](#change-the-base-branch-later).

## Protected branches

A protected branch is one that agents never push to. The list always includes `main`, `master` and the base. Init also proposes any release branches it finds on `origin`: `test`, `testing`, `qa`, `staging`, `uat` or `release`. You can add others to the `Protected:` line.

Three things keep work off these branches:

1. **The guard hook**, which runs before every tool call an agent makes in Claude Code and Copilot. It stops and asks you before:
   - `git push` to a protected branch, in any form,
   - a plain `git push` while you are on a protected branch,
   - `git push --all` and `git push --mirror`,
   - a force push without `--force-with-lease`.
2. **`.claude/settings.json`**, which init writes with ask rules for pushes to each protected branch.
3. **GitHub branch protection**, which a repo admin turns on. This is the only one of the three that locks: it also stops people pushing from their own terminal. Flagship itself never locks a person out; it asks and records. See [branch-protection.md](branch-protection.md).

When an agent tries such a push, the guard stops it and asks you, with a message like this:

```text
flagship guard: pushing to dev needs your approval: it is protected (specs/project.md, Branches). Usually: push a flagship/<change-id> branch and open a pull request into dev; a person merges it.
```

- **What triggers it:** an agent tries to push to a branch on the protected list.
- **What to do instead:** push a `flagship/<change-id>` branch and open a pull request into the base. A person merges it.
- **Who approves an exception:** you, when the guard asks; your approval is recorded in the change's audit record (or `.flagship/approvals.md`). Branch protection on GitHub still decides whether GitHub accepts the push. To stop being asked, change which branches are protected: a person edits the `## Branches` section of `specs/project.md` in its own pull request. Whoever reviews `specs/project.md` approves it: the Reviewers on its row in the Owners table, which the regulated profile requires (see [profiles.md](profiles.md) and [reviewers.md](reviewers.md)).

For every other kind of block, see [blocks.md](blocks.md).

## Branch names

| Branch | What it holds | Starts from |
|---|---|---|
| `flagship/<change-id>` | One change: its spec, then the build | `origin/<target>` |
| `flagship/<change-id>.<slice>` | One slice of a change split across engineers | the branch the slice merges into |

- `<change-id>` is the change folder's name, such as `add-export-csv`.
- `<slice>` is the slice name from `tasks.md`, in lowercase letters, digits and dashes, such as `flagship/add-export-csv.backend`. See [slicing.md](slicing.md).
- A tier-0 change (no spec) also gets a `flagship/<change-id>` branch.

Agents may push `flagship/*` branches. The approval of a spec covers that. The CI gate also reads the branch name to find the change, and the slice, when the diff alone doesn't say. See [ci-gate.md](ci-gate.md).

## Where pull requests go

By default, a change's pull request goes into the base. The builder agent opens it with `gh pr create --base <target>`.

A change can go somewhere else. Its `proposal.md` has this line under Impact:

```markdown
- **Pull request into:** `main`
```

The most common case is a hotfix that must reach production without waiting for the next promotion:

1. You ask for the change with `/flagship:propose`, and you say it is a hotfix for `main`.
2. Flagship sets `` **Pull request into:** `main` `` in `proposal.md`, and records your choice under Clarifications.
3. The approval screen shows "pull request into `main`", so you see the target before you approve.
4. `/flagship:apply` creates `flagship/<change-id>` from `origin/main` and opens the pull request into `main`.

For a tier-0 change, there is no `proposal.md`. If you want it in `main` instead of the base, say so, and the pull request goes into `main`.

If you change the target after you approve the spec, the change goes back to Draft, and you approve it again. Any edit to the change folder after approval does that.

A change split into slices works differently: each slice's pull request goes into the change's integration branch, or into the target behind a feature flag. See [slicing.md](slicing.md).

## Promotion pull requests

Flagship never opens a pull request from one protected branch to another, such as `dev` to `test` or `test` to `main`. A person opens those, when the team decides to release. A person also merges them. Agents never approve or merge any pull request.

The gate still runs on a promotion pull request. Because it comes from a protected branch, and every change in it passed the gate on its way there, it runs only the self-check, CODEOWNERS and the sensitive-data scan, and skips the per-change checks. The same goes for a back-merge from `main` into the base.

## Merging a hotfix back into the base

When a hotfix goes into `main` and your base is `dev`, `dev` doesn't have the fix yet. Flagship reminds you until it does:

- After the hotfix merges, `/flagship:apply` reminds the owner to merge `main` back into the base with a pull request that a person opens.
- `branches.mjs` compares `origin/main` with `origin/<base>`. While `main` has commits the base lacks, it reports `backMerge` with a message such as "main has 1 commit that dev doesn't (a hotfix?): open a pull request from main into dev."
- `/flagship:next` shows that message under "where things stand" until the back-merge is done.

To do the back-merge:

1. Run `git fetch origin`. The check compares the branches on `origin`, so it can be out of date without a fetch.
2. Open a pull request from `main` into `dev` on GitHub, or with `gh pr create --base dev --head main`.
3. A person reviews and merges it. The reminder stops once `dev` has every commit from `main`.

The check runs only when the base isn't `main`, and only when both branches exist on `origin`.

## Switching your checkout to the pull request branch

Builders work on the change's branch, in their own git worktree in Claude Code or in your main checkout in Copilot. When the pull request is open, `/flagship:apply` offers to switch your checkout to `flagship/<change-id>`, so you can read the change in your editor.

What it does depends on your preference, `flagship.switch` in git config:

| Value | What happens |
|---|---|
| `ask` (default) | It asks "Switch this checkout to `flagship/<id>` to read the change in your editor?", with Switch now, I'll switch myself, or Stay here. |
| `always` | It switches without asking. |
| `never` | It doesn't ask. It tells you which branch the change is on. |

Rules it always follows:

- It switches only when your working tree is clean. It runs `git switch flagship/<change-id>` and `git pull`.
- If you have uncommitted changes, it never stashes or discards them. It lists the uncommitted files and gives you the command to run later.
- If a builder's worktree still has the branch checked out, git won't check it out twice. It offers to open that folder instead (`code <worktree>`), or to remove the worktree once the builder has pushed (`git worktree remove <worktree>`, which asks you first) and then switch.
- If you are already on the branch (as in Copilot, where builders use your checkout), it just says so.

The preference is per person. It lives in your git config, not in the repo, so it is never committed. Any value other than `ask`, `always` or `never` counts as `ask`.

### Set your switch preference

1. Pick a value: `ask`, `always` or `never`.
2. For this repo only, run:

   ```sh
   git config flagship.switch always
   ```

3. Or, for every repo on your machine, run:

   ```sh
   git config --global flagship.switch never
   ```

4. Check what Flagship sees:

   ```sh
   node .flagship/scripts/branches.mjs
   ```

   The `switch` field in the output shows your value.
5. To go back to the default, run `git config --unset flagship.switch` (add `--global` if you set it there).

## Where you are

Every `/flagship:apply` report ends with one line that says where you are:

```text
You are on `dev`. The change is on `flagship/add-export-csv`, pull request #42 into `dev`.
```

It names your current branch, the change's branch, the pull request number and its target. If you are on a different branch from the change you are working on, `/flagship:next` points that out too ("You are on `main`; the change is on `flagship/<id>`") and offers the switch.

To see the same facts yourself, run:

```sh
node .flagship/scripts/branches.mjs --change add-export-csv
```

It prints JSON with the base, the protected branches, your current branch, whether your tree is clean, your switch preference, the change's branch and target, whether you are on it, and any worktree that has it checked out. See [scripts.md](scripts.md#branchesmjs).

## Change the base branch later

Do this when your team adds or retires a development branch. A person does every step; agents don't change the base.

1. Create a branch for the edit, such as `flagship/change-base-branch`, from the current base.
2. In `specs/project.md`, change the `## Branches` section. Set `Pull requests go to:` to the new base, and add it to `Protected:`. Keep each name in backticks:

   ```markdown
   ## Branches
   - Pull requests go to: `develop`
   - Protected: `main`, `master`, `develop`
   ```

   The guard reads this file on every call, so it protects the new base as soon as the change is in your checkout.
3. In `AGENTS.md`, update the lines that name the base and the protected branches. They are under Guardrails ("No push to ...") and Pull requests ("Branch `flagship/<change-id>` from `origin/<base>` ...").
4. Bring the ask rules in `.claude/settings.json` in step: run `node .flagship/scripts/settings.mjs --write`. It adds the push rules for the new base, such as `Bash(git push * develop)`, and removes ones for a branch you took off the list. It changes only the rules Flagship wrote. See [scripts.md](scripts.md#settingsmjs).

5. Check open changes. A `proposal.md` whose `**Pull request into:**` names the old base still points there. Edit it if it should move. That sends the change back to Draft, and the owner approves it again.
6. Open a pull request with these edits. Whoever reviews `specs/project.md` approves it, and a person merges it.
7. Ask a repo admin to protect the new base on GitHub. They can print the exact command with `node .flagship/scripts/codeowners.mjs --protection`. It covers the base and `main`. See [branch-protection.md](branch-protection.md).

## Related

- [slicing.md](slicing.md): one change split across several engineers
- [branch-protection.md](branch-protection.md): making the gate and the reviewers binding on GitHub
- [blocks.md](blocks.md): everything the guard asks about and the gate fails
- [ci-gate.md](ci-gate.md): the checks every pull request runs
- [people-and-roles.md](people-and-roles.md): who approves and who merges
- [scripts.md](scripts.md): `branches.mjs` and the other scripts

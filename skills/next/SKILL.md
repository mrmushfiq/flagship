---
name: next
description: Say where the project's work stands and what to do next, from any tool. Reads specs/state.md, open change folders, git and open pull requests, flags anything that doesn't match, and offers one recommended next step. Use when the owner asks "what's next?", "where are we?" or comes back after a break.
---

You are the main session. `next` only reads, except to fix
`specs/state.md` when it's wrong, and it asks first.

**Conventions.** Questions: your question tool (AskUserQuestion,
ask_user), recommended option first, each question standing on its own.
Use plain words: "your approval", "write the spec", never step numbers.

## 1. Not set up?

If there's no `specs/project.md`, explain in three lines: Flagship keeps
a short state file, writes a spec for each change and builds it with a
crew of agents, and asks you at each decision. Offer `/flagship:init`.
Stop there.

## 2. Read

- `specs/state.md`
- the folders in `specs/changes/` (not `archive/`) and each
  `proposal.md`'s Status and tier; for a sliced change (`## Slice:` in
  `tasks.md`), `slices.mjs <folder>` after `git fetch origin`
- changes being built by others: `git branch -r --list 'origin/flagship/*'`.
  A sliced change's spec lives on `flagship/<id>` until it merges, so it
  may not be in your checkout: `slices.mjs <id>` reads it from origin
  and says where. Don't switch branches for it
- `git status --short`, `git branch --show-current`, and
  `git log --oneline -10`
- `branches.mjs` (with `--change <id>` for the change in flight): the
  base, your branch, and `backMerge`
- open pull requests: `gh pr list --state open` (and
  `gh pr list --state merged --limit 10`), if `gh` is available

## 3. Show where things stand

At most eight lines: each change in flight and what it waits on (for a
sliced change: the slices assigned to the person asking, those `ready`
to start, and those `waiting` and on what), and anything that doesn't
match:
- a merged pull request still listed under Now,
- a change folder missing from `specs/state.md`, or a row with no folder,
- an approved change with no branch, or a branch with no pull request,
- uncommitted work on a protected branch (`main`, the base),
- your branch isn't the branch of the change you're working on ("You are
  on `main`; the change is on `flagship/<id>`"); offer the switch the way
  `/flagship:apply` does,
- `backMerge`: `main` has a hotfix the base lacks; a person opens a pull
  request from `main` into the base.

If `specs/state.md` is wrong, show the fix as a diff and ask before
writing it.

## 4. Recommend one action

Ask, with the recommended option first. Pick from what applies, in this
order:
- tidy up after a merge (`/flagship:apply <id>`, "After the merge"),
- pick fixes for an open pull request (`/flagship:apply <id>`),
- build a ready slice, theirs first (`/flagship:apply <id> --slice <name>`),
- open the final pull request of a sliced change whose slices are all
  merged (`/flagship:apply <id>`),
- approve the spec waiting for review (`/flagship:apply <id>` offers it),
- finish a spec that's still being written (`/flagship:propose`),
- start the top item under Next (`/flagship:propose "<item>"`).

If nothing is in flight, ask for a goal, offering the Next items as
options plus "I'll type a goal".

## 5. Run it

Run the skill the owner chose.

---
name: recipe
description: Write specs/recipes/<name>.md from a merged tier-2 change, so the next change of the same kind runs as tier 1 (no planner, no design, no separate QA). Shows the recipe and stops; doesn't commit.
argument-hint: <archived change folder, e.g. specs/changes/archive/2026-12-04-add-export-csv>
disable-model-invocation: true
---

Change: $ARGUMENTS

**Conventions.** Questions: your question tool, recommended option
first.

## Ready?

- No folder given: list the last five archived changes and ask which.
- The change wasn't tier 2 or hasn't merged: say so in one line and ask
  whether to write the recipe anyway.
- A recipe for this kind of change already exists in `specs/recipes/`:
  offer to update it instead.

## Read

The archived folder (proposal, spec delta, design, tasks, copy), the
merge commit's diff (`git log --oneline -- <folder>` then
`git show <merge>`), and `specs/recipes/README.md`.

## Write `specs/recipes/<name>.md`

```markdown
# Recipe: <kind of change>

**Tier:** 1 (recipe). **Capability:** `<capability>`.
**Last used:** `<change-id>` (merged <date>): `git show <sha>` and `<archived folder>`.

## When to use it
<The kind of change, and what puts a change outside this recipe.>

## Facts the content-writer picks
- <Each fact the words depend on that the writer decides and records in copy.md.>

## Tier-1 change folder
- `proposal.md`: <what to fill, and "Recipe: <this file>">
- `specs/<capability>/spec.md`: <copy the last change's requirements with ... swapped; names must be new>
- `tasks.md`: <one task per step below, tests first, then the closing tasks>
- `copy.md`: written by `content-writer`.
- No `design.md`: this recipe is the design.

## Steps
1. <file>: <what to add>
...

## Test lists the builder must extend
- <test file>: <the list or case to extend>

## Checks for this recipe
- `check-copy` passes.
- <the tests that must fail before the code and pass after it>
```

Every step names a file. Every test list names a file. Leave out
anything specific to the last change (its names, its facts).

Add the recipe to the list in `specs/recipes/README.md`.

## Show it and stop

Show the recipe in full. Don't commit it: it goes in with the next
change, or a tier-0 pull request.

## Next

End with three lines: the recipe written, what the owner needs to decide
(approve it), and the recommended next action (a tier-0 pull request
with `/flagship:propose "add the <name> recipe"`), plus at most two
alternatives.

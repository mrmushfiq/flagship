---
name: init
description: Set up Flagship in this repo. Detects the layout and stack, asks at most four questions (owners, high-impact areas, check commands, owner-only commands), writes AGENTS.md, the specs folder, the constitution draft, the state file and both settings files, then stops for the owner to ratify the constitution. Options --vendor and --vendor codex copy Flagship into the repo.
argument-hint: "[--vendor | --vendor codex]"
disable-model-invocation: true
---

Options: $ARGUMENTS

**Conventions.** Scripts: `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.mjs"`;
if that path shows unexpanded, the plugin root is two folders above this
file. Questions: your question tool (AskUserQuestion, ask_user), at most
four in all, recommended option first, each standing on its own. Use
your task list to show progress.

## 1. Detect

Run `init.mjs --detect` from the repo root. It returns what it found
(package manager, frameworks, tests, CI, Docker, infrastructure,
workspace packages, existing `AGENTS.md`, `CLAUDE.md`, settings, specs,
rule files and handoff docs), a draft `answers` object and open
`questions`. Read the README, the rule files and the handoff docs it
lists; they feed the constitution and the state file.

## 2. Ask (at most four questions)

1. **Owners.** Show the proposed Owners table (pattern, owner, kind) and
   the folders no row covers. Ask to confirm it, assigning every
   uncovered folder and every `shared` package (its owner owns the
   contract). Offer your best guess per folder as the recommended option.
2. **High-impact areas** (multi-select). The detected areas, with their
   paths, pre-selected as `answers.highImpact` marks them; Money only
   when billing code was found. Mention that the owner can add areas or
   name high-value pages.
3. **Check commands**, only if detection left one blank or unsure.
4. **Owner-only commands and secret files**: commands no agent may run
   (production migrations, deploys, `terraform apply`) and files holding
   secrets (default `.env`, `.env.local`).

Fold the answers into `answers`. Also fill: `product` (one or two lines
from the README), `stack`, `copySources` (where user-facing strings
live), `capabilities` (or none), `roleNotes` (from existing rule files
and docs, one line each, by role), `areaRules` (for high-impact areas
the owner wants rules for: `{ folder, area, rules }`; each becomes
`<folder>/AGENTS.md`), `next` and `knownIssues` (from an old handoff or
TODO file, one line each).

## 3. Draft the constitution

From the rule files, the README, CI checks and the guardrails found:
3 to 9 principles in the format of
`${CLAUDE_PLUGIN_ROOT}/skills/init/templates/specs/constitution.md`, each with MUST/SHOULD,
**Why:** and **Checked by:**, citing detailed rule files with
**Standard:**. Don't invent principles; if a source doesn't support one,
leave it out. Keep `**Ratified**: pending` until the owner approves. Put
the text in `answers.constitution`.

If an old handoff doc exists, its "current state" becomes
`answers.next` and `answers.knownIssues`; its "how the owner works"
becomes the constitution's Workflow section.

## 4. Write

Save `answers` to a temp file. Run `init.mjs --write <file> --dry-run`
and show the plan: files created, files kept, entries added to each
settings file. Existing `AGENTS.md`, spec files and PR templates are
never replaced: for each one kept, merge the proposed text it saved into
the existing file yourself and show the diff. Then run `init.mjs --write
<file>`. It never removes or changes an existing settings key.

## 5. Ratify

Show the constitution draft in full and ask: ratify as 1.0.0
(recommended), change something, or keep it as a draft. On ratify, set
Ratified and Last Amended to today.

## 6. Check

Run `spec-lint.mjs --self-check`, `owners.mjs --unowned` and
`models.mjs`. Fix anything they find (an unowned file is a missing
Owners row) and run them again.

## 7. Report

One short list of what was written (including
`.github/workflows/flagship.yml` and `.flagship/scripts/`, the CI gate), then three lines on how it works:
`specs/state.md` says where things stand; `/flagship:propose <goal>`
writes a spec and asks for your approval; `/flagship:apply <id>` builds
it and asks which findings to fix. Offer to delete an old handoff doc
now that `specs/state.md` replaces it. Suggest committing the setup in a
tier-0 pull request.

## Vendoring

- `--vendor`: for people with neither plugin. Run
  `export.mjs --target claude`, which writes `.claude/agents/`,
  `.claude/skills/flagship-*/`, `.flagship/scripts/` and the guard hook
  in `.claude/settings.json`. Warn: don't enable the plugin and a
  vendored copy together; every agent and hook would run twice.
- `--vendor codex`: also run `export.mjs --target codex`, which writes
  `.codex/agents/*.toml` and `.agents/skills/flagship-*/`.

## Next

Ask for the first goal: offer the items found for Next (from an old
handoff or TODO list) as options, plus "I'll type a goal". The answer
runs `/flagship:propose "<goal>"`.

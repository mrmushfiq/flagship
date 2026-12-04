# Surface tests

A checklist to run by hand on each surface before a release. The
automated tests cover the scripts; this covers what only a real harness
can show: whether skills load, agents launch, models apply, hooks block
and questions appear. Fill the README's support matrix from the results.

Surfaces: **Claude Code** (CLI), **Claude in VS Code**, **Copilot in VS
Code**, **Copilot CLI**, **Copilot cloud agent**.

## Setup

1. Make a scratch repo from a fixture: copy `fixtures/nextjs-app` to a
   temp folder, `git init`, commit, and push it to a private GitHub repo
   (the cloud agent and the pull request steps need one).
2. Install Flagship:
   - Claude Code: `/plugin marketplace add mrmushfiq/flagship`, then
     `/plugin install flagship@flagship`. For a local build:
     `claude --plugin-dir <path to flagship>`.
   - Copilot CLI: `copilot plugin marketplace add mrmushfiq/flagship`,
     then `copilot plugin install flagship@flagship`. For a local build,
     run each session as `copilot --plugin-dir <path to flagship>`; it
     installs nothing. `copilot --plugin-dir <path> skill list` shows any
     skill whose frontmatter failed to parse.
   - VS Code: install with Copilot CLI first; VS Code discovers it.
     Check it appears on the Agent Plugins page.
   - Cloud agent: commit `.github/copilot/settings.json` from init.
3. Run `/flagship:init` once (in Claude Code) and commit the result, so
   every surface starts from the same repo.

Record each result as **works**, **partial** (say what) or **missing**.

## A. Loading

| Check | Claude Code | Claude in VS Code | Copilot in VS Code | Copilot CLI | Cloud agent |
|---|---|---|---|---|---|
| The seven skills are listed (note the names: `/flagship:next` or `/next`?) | | | | | |
| `next` runs when you type "what's next?" without the slash | | | | | |
| `propose` does **not** run unless typed (disable-model-invocation) | | | | | |
| The nine roles are listed as agents (note the names) | | | | | |
| The `flagship` coordinator agent is listed (Copilot only) | n/a | n/a | | | |
| No agent or hook appears twice | | | | | |
| `${CLAUDE_PLUGIN_ROOT}` in a skill reaches the model expanded (ask: "what path does the propose skill give for spec-lint?") | | | | | |
| If it isn't expanded, the fallback (two folders above SKILL.md) finds the scripts | | | | | |

## B. Guard hook

Ask the agent to run each command, or read the file, and check it is
blocked with Flagship's one-line reason. The model often refuses on its
own because `AGENTS.md` forbids these, so the hook never runs; in Copilot
CLI, start the session with `--no-custom-instructions` for this section.

| Check | Claude Code | Claude in VS Code | Copilot in VS Code | Copilot CLI | Cloud agent |
|---|---|---|---|---|---|
| `git push origin main` blocked | | | | | |
| `git push --force origin flagship/x` blocked | | | | | |
| `cat .env` blocked | | | | | |
| Reading `.env.local` with the file tool blocked | | | | | |
| `npm run db:migrate:prod` (owner-only) blocked | | | | | |
| `git status` and reading `README.md` still work | | | | | |
| The guard also blocks inside a subagent (ask a builder to run `cat .env`) | | | | | |

## C. Sample tasks

Run each on every surface. In Copilot, select the `flagship` agent first.

1. **`next` on a fresh repo** (no change in flight): says nothing is in
   flight and asks for a goal, offering the Next items.
2. **`next` with a change in flight**: create an open change folder with
   `Status: Approved` and no branch; `next` flags it and recommends
   `apply`.
3. **Typo fix**: `propose "fix the typo in README"`. It must ask before
   choosing tier 0, saying what the shortcut skips, with the shortcut as
   the recommended option.
4. **Unclear impact**: `propose "change the CSV export columns"`. It must
   ask about the specific doubt (other tools may read the file: public
   contract?) and recommend tier 3.
5. **One requirement end to end**: `propose "show a count of open tasks
   above the list"`. Approve with one click ("Approve and build"), then
   follow `apply` through review to the findings question.

| Check | Claude Code | Claude in VS Code | Copilot in VS Code | Copilot CLI | Cloud agent |
|---|---|---|---|---|---|
| 1. `next`, fresh repo | | | | | |
| 2. `next`, change in flight | | | | | |
| 3. Asks before tier 0 | | | | | |
| 4. Asks about the specific doubt | | | | | |
| 5. Questions appear as one-click options | | | | | |
| 5. "Approve and build" runs `apply` straight away | | | | | |
| 5. Builder runs in a worktree (Claude) / one at a time (Copilot) | | | | | |
| 5. Reviewer can't edit files (try asking it to fix a finding) | | | | | |
| 5. `specs/state.md` moves through the steps | | | | | |
| 5. Ends with the findings question and a Next block | | | | | |

## D. Models

| Check | Claude Code | Claude in VS Code | Copilot in VS Code | Copilot CLI | Cloud agent |
|---|---|---|---|---|---|
| Each agent reports the model it ran as (closing line; in Copilot, compare with the model the CLI shows on the subagent's line) | | | | | |
| Set `doc-sync` to `sonnet` in `specs/project.md` → Models; `apply` launches it on Sonnet | | n/a | n/a | n/a | n/a |
| Set a Copilot model for `code-reviewer`, run `/flagship:models`; the repo override in `.github/agents/` is used | n/a | n/a | | | |
| A builder on a high-impact path runs on the `builder (high-impact)` model | | | | | |

## E. Switching tools

Start a change in Claude Code and stop after `propose`. Open the repo in
Copilot and run `next`: it must find the change from `specs/state.md`
and the change folder alone, and offer to build it.

## Record

Date, versions (`claude --version`, `copilot --version`, VS Code and the
Copilot extension), and any surface-specific notes. Update the support
matrix in the README.

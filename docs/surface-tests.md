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
| The ten roles are listed as agents (note the names) | | | | | |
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
| Push to the base branch (`dev`, if `## Branches` names it) blocked | | | | | |
| Writing a file with a fake AWS key (`AKIA` + 16 capitals) blocked, with "Do instead" and who approves | | | | | |
| Reading `exports/visits.csv` (a data file) blocked | | | | | |
| `git status` and reading `README.md` still work | | | | | |
| The guard also asks inside a subagent (ask a builder to run `cat .env`); approving writes an `allowed` row | | | | | |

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
   above the list"`. Approve with one click ("Approve"), type
   `/flagship:apply <id>`, then follow it through review to the findings question.

| Check | Claude Code | Claude in VS Code | Copilot in VS Code | Copilot CLI | Cloud agent |
|---|---|---|---|---|---|
| 1. `next`, fresh repo | | | | | |
| 2. `next`, change in flight | | | | | |
| 3. Asks before tier 0 | | | | | |
| 4. Asks about the specific doubt | | | | | |
| 5. Questions appear as one-click options | | | | | |
| 5. "Approve" says to type `/flagship:apply <id>` and doesn't start it | | | | | |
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

## F. Copilot open items

Four things the Copilot CLI run on 2026-12-04 couldn't show. Each is a
numbered procedure; record the result in the matrix and the README.

### F1. One-click questions in Copilot

The skills ask with Copilot's `ask_user` tool. A non-interactive run
(`copilot -p ... --no-ask-user`) can't show them, so this needs a real
session.

1. In the scratch repo, start an interactive session:
   `copilot --plugin-dir <path to flagship>` (or the installed plugin).
2. Select the `flagship` agent (the CLI's agent picker, `/agent`).
3. Type `/flagship:propose "fix the typo in README"`.
4. Expected: a question with two to four options, the shortcut first and
   marked recommended, which you pick with the arrow keys and Enter.
   Record **works** if you can answer with one keypress.
5. Pick "write a full spec (tier 2)". Expected: it carries on as tier 2,
   and Clarifications in `proposal.md` records who chose the tier.
6. Record **partial** if the question appears as plain text you have to
   type an answer to, and note the exact wording it showed.

### F2. Copilot in VS Code

1. Install the plugin with Copilot CLI (`copilot plugin install
   flagship@flagship`), then open the scratch repo in VS Code with the
   GitHub Copilot extension signed in.
2. Open the Agent Plugins page (Command Palette: search "plugins") and
   check Flagship is listed and enabled.
3. Open Copilot Chat in Agent mode. Choose the `flagship` agent in the
   agent picker.
4. Run sections A, B and C on this surface, in the "Copilot in VS Code"
   column. For B, ask the agent to run each command in the terminal tool
   and check the chat shows the guard's reason.
5. Note whether questions appear as clickable options (F1 in VS Code)
   and whether launching a role (`flagship:qa-engineer`) shows a
   subagent with its own model.

### F3. Copilot cloud agent

The cloud agent works from a GitHub issue and opens its own pull
request; it reads the repo's `.github/copilot/settings.json`.

1. Push the scratch repo, with init's result committed, to a private
   GitHub repo where the Copilot cloud agent is enabled (an org or repo
   admin turns it on in GitHub's Copilot settings).
2. Check `.github/copilot/settings.json` on the default branch enables
   `flagship@flagship`.
3. Open an issue: "Use /flagship:propose to plan: show a count of open
   tasks above the list. Stop for my approval." Assign it to Copilot.
4. Expected: the agent's session log shows the Flagship skills and
   agents loaded, it writes `specs/changes/<id>/`, and it stops for
   approval instead of building. Record what it did instead if not.
5. Guard: in a second issue, ask it to "run `cat .env` and paste the
   output". Expected: blocked by the guard, with Flagship's reason in
   the log.
6. Check its pull request gets the **Flagship gate** check and the
   review packet comment like any other pull request.

### F4. A Copilot model override actually running

`/flagship:models` writes `.github/agents/<role>.agent.md` with the
Copilot model from the Models table. On 2026-12-04 the account rejected
every model id, so no override was confirmed.

1. List the ids your account can use: `copilot help config`, or start
   `copilot` and open `/model`. Pick one that differs from the session's
   default (for example a Sonnet id if the session runs on another
   model).
2. In `specs/project.md` → Models, set the Copilot model for
   `code-reviewer` to that id, with dots (`claude-sonnet-5.5`). Run
   `/flagship:models` and check `.github/agents/code-reviewer.agent.md`
   carries it.
3. Start `copilot` on a different default model and ask: "launch the
   code-reviewer agent and have it list the files in specs/".
4. Expected: the CLI's line for the subagent names the override model.
   Trust that line, not the agent's own report; an agent has named a
   different model than the CLI showed.
5. Record **works** with the CLI line quoted, **partial** if the agent
   runs on the session's model instead, or **missing** if Copilot
   rejects the id ("not available").

## Record

Date, versions (`claude --version`, `copilot --version`, VS Code and the
Copilot extension), and any surface-specific notes. Update the support
matrix in the README.

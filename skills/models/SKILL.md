---
name: models
description: Show which model and effort each Flagship role runs on in Claude Code, Copilot and Codex, and where each value comes from; change them in specs/project.md and regenerate the files that depend on them.
argument-hint: (none, or what to change, e.g. "builders on opus")
disable-model-invocation: true
---

Request: $ARGUMENTS

**Conventions.** Scripts: `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.mjs"`;
if that path shows unexpanded, the plugin root is two folders above this
file, or `.flagship/` in a vendored repo. Questions: your question tool,
recommended option first.

## 1. Show

Run `models.mjs --target claude`, `--target copilot` and `--target codex`.
Show one table: role, then for each target the model, effort and source
(`change`, `repo: <row>`, `default`, `session`). List any notes (a pinned
id that can only launch as its alias) and problems.

Explain once, in two lines: a full id (`claude-sonnet-5-5`) pins a model
until someone edits the table; an alias (`sonnet`) moves to each new
release. Flagship's defaults are full ids.

## 2. Ask what to change

Unless the request already says, ask with options such as:
- keep the defaults (recommended when nothing is wrong),
- a cheaper setup (for example builders and QA on `sonnet` at `medium`),
- a stronger setup for high-impact builders (`builder (high-impact)` on
  `opus` at `high`),
- a Copilot or Codex model for every role (`default` row).

Name the cost of anything stronger. Fable is for big architecture
decisions only, chosen by the owner per change (in `proposal.md` Models),
not as a default.

## 3. Edit

Change only the `## Models` table in `specs/project.md`. A cell holds a
full id, an alias or `inherit`; blank means the next level. Run
`models.mjs` again: an unknown id is an error, so fix it before going on.
Show the diff.

## 4. Regenerate

- Copilot: Flagship's own Copilot agents carry no model. If any role now
  has a Copilot model, run `build-copilot.mjs --repo .` to write
  `.github/agents/<role>.agent.md` for those roles. Copilot lists these
  as `<role>` beside the plugin's `flagship:<role>`; the skills launch
  `<role>` when its file exists. If none has one, it removes the ones it wrote before.
- Vendored copies: if `.flagship/` exists, run the plugin's
  `export.mjs --target claude` (and `--target codex` if `.codex/agents/`
  exists) to rewrite them with the new values. Use the plugin's copy,
  `${CLAUDE_PLUGIN_ROOT}/scripts/export.mjs`: the one in
  `.flagship/scripts/` can't run, because it needs the plugin's agents
  and skills to copy.

Show what changed. Don't commit; it goes in a tier-0 pull request.

## Next

End with three lines: what changed, what the owner needs to decide
(approve the change), and the recommended next action (a tier-0 pull
request with `/flagship:propose "change the models: <summary>"`), plus at
most two alternatives.

# Project: {{project}}

The scripts parse this file. Keep the headings and table columns as they
are.

## Owners
Most specific pattern wins. Every file must match a row.
| Pattern | Owner | Kind |
|---|---|---|
{{owners}}

How a file's owner is found: a literal path beats a glob, then more
leading literal folders beat fewer, then a file-name pattern beats a
folder pattern, then more literal characters. A pattern without a slash
(`*.md`) matches at any depth; `/*` is every top-level file. Kinds:
client, server, data, infra, shared, tests, docs, specs. Check with
`owners.mjs --explain <path>`.

## High-impact
A change is tier 3 when a task touches one of these paths, the planner
finds a trigger, or the owner says so.
| Area | Paths | Triggers |
|---|---|---|
{{highImpact}}

## Owner-only commands
Commands no agent may run. The guard hook blocks them.
{{ownerOnly}}

## Copy sources
Paths `check-copy` searches for approved strings.
{{copySources}}

## Models
Blank cells use the next level: a row for the role, then `default`, then
Flagship's default. A cell holds a full id (`claude-opus-5-5`), an alias
(`opus`, `sonnet`, `haiku`, `fable`) or `inherit`. Change it with
`/flagship:models`.
| Role | Claude model | Claude effort | Copilot model | Codex model | Codex effort |
|---|---|---|---|---|---|
| default | | | | | |
| builder (high-impact) | opus | high | | | |

## Role notes
{{roleNotes}}

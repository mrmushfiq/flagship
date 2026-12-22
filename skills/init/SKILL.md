---
name: init
description: Set up Flagship in this repo. Detects the layout and stack, asks at most four questions (owners, high-impact areas, check commands, owner-only commands and the profile; one more round when regulated, for reviewers, approved models, fake-data folders and where each app runs), writes AGENTS.md, the specs folder, the constitution draft, the state file, both settings files, the CI gate and CODEOWNERS, then stops for the owner to ratify the constitution. Options --vendor and --vendor codex copy Flagship into the repo.
argument-hint: "[--vendor | --vendor codex]"
disable-model-invocation: true
---

Options: $ARGUMENTS

**Conventions.** Scripts: `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.mjs"`;
if that path shows unexpanded, the plugin root is two folders above this
file. Questions: your question tool (AskUserQuestion, ask_user), at most
four in all, plus one round for the regulated profile, recommended
option first, each standing on its own. Use
your task list to show progress.

## 1. Detect

Run `init.mjs --detect` from the repo root. It returns what it found
(package manager, frameworks, tests, CI, Docker, infrastructure,
workspace packages, existing `AGENTS.md`, `CLAUDE.md`, settings, specs,
rule files and handoff docs), a draft `answers` object and open
`questions`. Read the README, the rule files and the handoff docs it
lists; they feed the constitution and the state file.

## 2. Ask (at most four questions, plus the regulated round)

1. **Owners.** Show the proposed Owners table (pattern, owner, kind) and
   the folders no row covers. Ask to confirm it, assigning every
   uncovered folder and every `shared` package (its owner owns the
   contract). Offer your best guess per folder as the recommended option.
2. **High-impact areas** (multi-select). The detected areas, with their
   paths, pre-selected as `answers.highImpact` marks them; Money only
   when billing code was found. Mention that the owner can add areas or
   name high-value pages.
   In the same round, **design docs** (`answers.architecture`), only when
   detection found some outside `docs/architecture/`
   (`architecture.docs`): "Which of these describe the code as it is
   today?" (multi-select). Ticked docs become `current`: agents trust
   them and keep them up to date in each change that alters what they
   describe. The rest stay `reference`: history, read for background
   only. An outdated doc marked current misleads agents more than no
   doc, so recommend current only for docs someone keeps up to date.
   Docs stay where they are. New docs go in `docs/architecture/`, and
   decision records in `architecture.decisions` (an existing ADR folder,
   or `docs/decisions/`). With no design docs at all, init writes a
   starter `docs/architecture/overview.md`; don't ask.
3. **Check commands**, only if detection left one blank or unsure, and
   the **base branch** when detection asks (`answers.branches`: a `dev`,
   `develop` or `development` branch was found, so pull requests would go there and
   branches start from it; or there were two candidates). Confirm once;
   it isn't asked again per change.
4. **Owner-only commands and secret files**: commands no agent may run
   (production migrations, deploys, `terraform apply`, anything that
   connects to a production database) and files holding secrets (default
   `.env`, `.env.local`). Ask in the same round:
   **profile**, standard (recommended for most repos) or regulated (for
   healthcare and other audited code: human reviewers required on
   high-impact areas and on the files that hold rules).
5. **The regulated round** (regulated only, one call of up to four
   questions):
   - **Reviewers**, below.
   - **Approved models**: the models your agreements cover (a business
     associate agreement, zero data retention), or "any model".
     Recommended: the Claude models your organization has cleared.
   - **Fake-data folders**: folders of made-up test data the scan skips
     (`answers.sensitive.allowed`, such as `test/fixtures/**`), and any
     data dumps or exports to add to `answers.sensitive.dataFiles`.
   - **Where each app runs**: for each app folder, `internal-onprem`
     (staff tools on your own servers, over the VPN), `internal-cloud`
     (staff tools on AWS or Azure in a private network) or `public`
     (patient-facing, on the open internet). It decides which security
     checklists in `specs/security/` a sensitive change must clear, and
     the gate fails infrastructure code that opens an internal app to the
     internet. Recommended: what the README, infrastructure code or
     deploy config suggests. Into `answers.deployment` as
     `[{ paths: ["apps/staff/**"], type: "internal-onprem" }]`.
   Patient data scanning is `block` in the regulated profile; say so,
   and that fake values pass (SSN 000-00-0000, MRN 00000, a 1900 birth
   date).

   **Reviewers** (regulated, or when the owner wants them): for each
   high-impact area, and for the rule files (`specs/project.md`,
   `specs/constitution.md`, `.github/CODEOWNERS`, `.github/workflows/**`,
   `.flagship/**`), which people or GitHub team approve changes
   (`@org/team` recommended, `@user`, or an email). Say plainly: these are
   people, not agents; GitHub asks them to review and, with branch
   protection, one of them must approve before a merge. Optional per
   Owners row too. Also ask who approves changes to the **design docs**
   (`answers.architecture.reviewers`, such as `@org/architects`); in the
   regulated profile they are required, and default to the rule-file
   reviewers.

Pre-select the Patient data high-impact area when detection found
patient folders, and always in the regulated profile. Fold reviewers into `answers.highImpact[].reviewers`,
`answers.owners[].reviewers` and `answers.ruleReviewers`; the profile
into `answers.profile`; approved models into `answers.approvedModels`;
and set `answers.sensitive.patient` to `block` when regulated. The
regulated profile also writes the security checklists and adds two
constitution packs after your articles, HIPAA security and SOC 2 change
management (`answers.packs`; `[]` for none; `packs.mjs --list` shows
them). If `existing.codeowners` is true, init keeps that
file: show `codeowners.mjs` output as the proposed file to merge.

Fold the answers into `answers`. Also fill: `product` (one or two lines
from the README), `stack`, `copySources` (where user-facing strings
live), `capabilities` (or none), `roleNotes` (from existing rule files
and docs, one line each, by role), `areaRules` (for high-impact areas
the owner wants rules for: `{ folder, area, rules }`; each becomes
`<folder>/AGENTS.md`), `next` and `knownIssues` (from an old handoff or
TODO file, one line each).

## 3. Draft the constitution

From the rule files, the README, CI checks and the guardrails found:
3 to 9 principles (plus any packs) in the format of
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

Run `spec-lint.mjs --self-check`, `owners.mjs --unowned`,
`codeowners.mjs --check` and `models.mjs`. Fix anything they find (an unowned file is a missing
Owners row) and run them again.

## 7. Report

One short list of what was written (including
`.github/workflows/flagship.yml` and `.flagship/scripts/`, the CI gate,
and `.github/CODEOWNERS` when there are reviewers). Then say that the
gate and the reviewers bind only with branch protection, which needs a
repo admin: show `codeowners.mjs --protection` and offer to save it for
them. Never run it yourself. If every reviewer is the same person,
say plainly that agents open pull requests with their `gh` login, so
GitHub will count them as the author and won't take their approval; the
command prints the one-person version for that reason. When a folder is `internal-cloud`, suggest
adding Checkov to CI for the infrastructure code (init prints the
note). Then three lines on how it works:
`specs/state.md` says where things stand; `/flagship:propose <goal>`
writes a spec and asks for your approval; `/flagship:apply <id>` builds
it and asks which findings to fix. Offer to delete an old handoff doc
now that `specs/state.md` replaces it. Suggest committing the setup in a
tier-0 pull request. If the repo had code but no current design doc,
offer, as an option with "not now" recommended, to draft one from the code
later: `/flagship:propose document the architecture`, a docs-only pull
request the architect checks against the code. A diagram worked out from
code can be wrong, so a person reviews it.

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

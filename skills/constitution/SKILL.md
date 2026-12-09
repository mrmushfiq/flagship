---
name: constitution
description: Amend specs/constitution.md, the project's versioned principles. Applies the owner's change in MUST/SHOULD form, bumps the version by the Governance rules, writes a Sync Impact Report for review, flags principles nobody can check, shows the diff and stops. Adapted from Spec Kit's constitution command.
argument-hint: '<what to change, e.g. "add a principle: every API change keeps old clients working">'
disable-model-invocation: true
---

Change: $ARGUMENTS

Only the owner amends the constitution. You draft; they approve.

**Conventions.** Scripts: `node "${CLAUDE_PLUGIN_ROOT}/scripts/<name>.mjs"`;
if that path shows unexpanded, the plugin root is two folders above this
file, or `.flagship/` in a vendored repo. Questions: your question tool,
recommended option first.

## Steps

1. **Load** `specs/constitution.md`. If it's missing, start from the
   template at
   `${CLAUDE_PLUGIN_ROOT}/skills/init/templates/specs/constitution.md` and fill the project name. If no change was given, ask what to
   change.
2. **Packs.** If the owner asks for a pack ("add the HIPAA pack"), run
   `packs.mjs --list`, then `packs.mjs <pack> --add`: it appends the
   pack's articles, numbered after the last one, and skips a pack
   already there. Packs: `hipaa-security`, `soc2-change`. Then bump the
   version (MINOR) and go on from step 5 (Sync Impact Report).
3. **Apply the change.** Each principle has a short name, MUST and SHOULD
   rules, one **Why:** line and a **Checked by:** (a test, lint rule,
   script or review step). Keep it to 3 to 9 principles and about 80
   lines, plus any packs. Detailed standards stay in their own files; cite them with
   **Standard:**. Articles are numbered I, II, III in order; renumbering
   is a MAJOR change, so add new ones at the end.
4. **Bump the version** in the header line:
   - MAJOR: a principle or governance rule removed or redefined;
   - MINOR: a principle or section added, or materially expanded;
   - PATCH: wording, clarifications, typos.
   Set Last Amended to today (YYYY-MM-DD). The first ratification sets
   Ratified and Last Amended to today and the version to 1.0.0.
5. **Sync Impact Report.** Put an HTML comment at the top of the file:
   ```
   <!-- Sync Impact Report
   Version: 1.2.0 -> 1.3.0 (MINOR: principle added)
   Added: VI. Old clients keep working
   Changed: none
   Removed: none
   Follow-ups: add a contract test to CI (VI is checked by it)
   -->
   ```
   Follow-ups name what must change elsewhere: a lint rule, a test, a
   role note. Templates cite articles by number and never copy their
   text, so they don't need edits unless an article is renumbered or
   removed; list any design or proposal that cites a removed article.
6. **Flag** every principle without a **Checked by:** ("a principle
   nobody can check is a wish") and offer a way to check it. Run
   `spec-lint.mjs --self-check` and report its constitution findings.
7. **Show the diff and stop.** Don't commit. The amendment goes through
   a tier-0 pull request: when the owner approves, move the Sync Impact
   Report into the pull request description and remove the comment from
   the file, so the committed constitution stays clean.

## Next

End with three lines: what changed and the new version, what the owner
needs to decide (approve the amendment), and the recommended next action
(open the tier-0 pull request with `/flagship:propose "amend the
constitution: <summary>"`), plus at most two alternatives.

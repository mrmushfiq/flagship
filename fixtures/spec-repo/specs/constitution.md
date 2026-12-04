# Tasklet constitution

**Version**: 1.0.0 | **Ratified**: 2026-12-04 | **Last Amended**: 2026-12-04

## Principles

### I. Small slices
- MUST keep the app working after every merged pull request.
- SHOULD keep one change to one pull request a reviewer reads in one sitting.
**Why:** a broken main blocks everyone. **Checked by:** CI on every pull request.

### II. Tests first
- MUST write the failing test before the code that makes it pass.
**Why:** a test written after the code tends to test the code, not the need. **Checked by:** review of the task order in `tasks.md`.

### III. User data stays private
- MUST NOT send a user's tasks to a third party.
**Why:** users trust us with their lists. **Checked by:** architect review on high-impact changes.

## Constraints
Next.js app, Postgres, deployed as one container.

## Workflow
Every change goes through a spec and a pull request. Only the owner merges.

## Governance
- The constitution wins over specs, briefs, agent files and AGENTS.md.
- Only the owner amends it, through `/flagship:constitution`.
- Versioning: MAJOR when a principle is removed or redefined, MINOR when one is added or materially expanded, PATCH for wording.
- Compliance: checked at analyze, in code review, and by the architect on high-impact changes.

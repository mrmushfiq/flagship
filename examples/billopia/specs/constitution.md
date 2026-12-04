# Billopia constitution

**Version**: 1.0.0 | **Ratified**: 2026-12-04 | **Last Amended**: 2026-12-04

## Principles

### I. Small working slices
- MUST leave the app working after every merged pull request.
- MUST keep one change to one user-visible thing; split anything bigger.
- SHOULD stop after each slice for the owner's green light.
**Why:** a broken main blocks everyone. **Checked by:** CI on every pull request; review of the change's size.
**Standard:** `.cursor/rules/working-style.mdc` ("The feature loop")

### II. Tests first
- MUST write the failing test before the code that makes it pass.
- MUST name each test as a sentence about behavior.
**Why:** a test written after the code tests the code, not the need. **Checked by:** task order in `tasks.md`; code review.

### III. Readable code
- MUST keep control flow linear, functions small, errors typed, and comments for why only.
- MUST NOT add an abstraction with fewer than two real callers.
**Why:** a staff engineer should read any file top to bottom. **Checked by:** code review.
**Standard:** `.cursor/rules/working-style.mdc` ("Code quality")

### IV. Money is exact
- MUST compute money in integer minor units with explicit rounding modes.
- MUST keep `src/lib/calc` at 100% coverage with property tests.
**Why:** a money bug is a legal and reputational problem. **Checked by:** the coverage threshold and fast-check suites in `src/lib/calc`; architect review.
**Standard:** `src/lib/calc/AGENTS.md`

### V. Free stays free
- MUST NOT add a watermark, download gate or document limit to the free tier.
- MUST make anonymous PDFs in the browser.
**Why:** the free tool is the product. **Checked by:** the download-without-signup browser tests; architect review of anything that sends document data to a server.

### VI. Every public page is complete
- MUST ship each public page with its sitemap entry, self-canonical, unique title and description, one H1 and share card.
**Why:** a half-listed page is invisible. **Checked by:** `sitemap.test.ts` and `e2e/seo.spec.ts`.
**Standard:** `.cursor/rules/working-style.mdc` ("Adding a page"), `.cursor/rules/design-system.mdc`

### VII. Words are approved and true
- MUST show the owner every word of new user-facing copy before it ships.
- MUST cite a primary source, with the month checked, for every legal, tax or payment claim.
**Why:** the owner signs every word; a wrong tax claim harms users. **Checked by:** `check-copy` against the approved `copy.md`; the Sources table in `copy.md`.

## Constraints
Next.js App Router on Vercel; the PDF renders in the browser; Postgres
holds only the notify list today. `documents.payload` is an immutable
snapshot. User-collected payments (Stripe Connect) and our subscription
(Paddle) are separate systems and never mix.

## Workflow
Every change goes through a spec and a pull request. The owner approves
the spec and its copy; that covers building, the branch, the pull request,
review and QA. Fixes, merging and changed copy each need their own yes.
Decisions are asked as multiple-choice questions. Any tool resumes from
`AGENTS.md` and `specs/state.md`.

## Governance
- The constitution wins over specs, briefs, agent files and AGENTS.md.
- Only the owner amends it, through `/flagship:constitution`.
- Versioning: MAJOR when a principle is removed or redefined, MINOR when
  one is added or materially expanded, PATCH for wording.
- Compliance: checked at analyze, in code review, and by the architect on
  high-impact changes. A change that must break a principle stops and
  asks the owner.

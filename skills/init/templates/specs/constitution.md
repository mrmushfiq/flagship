# {{project}} constitution

**Version**: 1.0.0 | **Ratified**: pending | **Last Amended**: pending

## Principles

### I. <Short name>
- MUST <rule>
- SHOULD <rule>
**Why:** <one line>. **Checked by:** <a test, lint rule, script or review step>.
**Standard:** `<file>` (optional)

## Constraints
<Stack and platform limits that every change must respect.>

## Workflow
<How the owner works: what needs a yes, how changes flow, how tools hand
over.>

## Governance
- The constitution wins over specs, briefs, agent files and AGENTS.md.
- Only the owner amends it, through `/flagship:constitution`, and the
  amendment goes through a tier-0 pull request.
- Versioning: MAJOR when a principle is removed or redefined, MINOR when
  one is added or materially expanded, PATCH for wording.
- Compliance: checked at analyze (the design's Constitution check), in
  code review, and by the architect on high-impact changes. A change that
  must break a principle stops and asks the owner. It is never decided in
  a design.

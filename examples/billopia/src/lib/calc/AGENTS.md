# Money (`src/lib/calc`)

Rules for files in this folder, on top of the root `AGENTS.md` and
`specs/constitution.md` (article IV). This area is high-impact: a change
here is tier 3, and its builder runs on the `builder (high-impact)` model.

- Read `plans/10-invoice-calc-engine-spec.md` first. It is the source of
  truth, with the 64-case test suite.
- Pure functions, no side effects, no framework imports.
- Money is `BigInt` integer minor units at every step: never a JS
  `number`, never a float. Handle zero-, three- and four-decimal
  currencies explicitly; an unknown currency code is an error.
- Quantities and unit prices are exact decimal strings, parsed as
  rationals, never `parseFloat`. Round once, where a line becomes minor
  units.
- Every rounding names its mode (`HALF_UP`, `HALF_EVEN`, ...). No
  `Math.round`, no `toFixed`.
- Coverage stays at 100%, with fast-check properties for the invariants
  the plan names (order-independent totals, idempotent recalculation,
  integer outputs).
- The calc types are the backend's contract. The frontend consumes them
  and never does its own money arithmetic.

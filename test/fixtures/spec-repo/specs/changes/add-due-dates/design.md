# Design: Export tasks as CSV

## Approach

A server function builds the CSV; the button links to it.

## Files

| File | Owner | Change |
|---|---|---|
| `src/server/export/csv.ts` | backend-engineer | builds the CSV |
| `src/components/ExportButton.tsx` | frontend-engineer | the button |

## Contracts

None.

## Test plan

| Requirement / scenario | Test file | Test name | Kind |
|---|---|---|---|
| R1 / User with two tasks exports | `src/server/export/csv.test.ts` | exports one row per task | unit |
| R2 / User presses Export | `e2e/export.spec.ts` | pressing Export downloads tasks.csv | browser |

## Constitution check

| Article | How it is met |
|---|---|
| II | Tests T001 and T003 come before the code |
| III. User data stays private | The CSV is built on our server and sent only to the user |

## Risks

- Large lists: stream the rows.

## How to see it

`npm run dev`, open the task list, press Export.

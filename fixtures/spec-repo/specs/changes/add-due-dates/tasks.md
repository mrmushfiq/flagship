# Tasks: Export tasks as CSV

Branch: `flagship/add-due-dates`

## Tests first

- [ ] T001 [backend-engineer] Test the CSV builder (R1)
      Files: `src/server/export/csv.test.ts`
- [ ] T002 [P] [frontend-engineer] Test the Export button (R2)
      Files: `src/components/ExportButton.test.tsx`

## Implementation

- [ ] T003 [backend-engineer] Build the CSV (R1)
      Files: `src/server/export/csv.ts`
- [ ] T004 [frontend-engineer] Add the Export button and its server call (R2)
      Files: `src/components/ExportButton.tsx`, `src/server/export/button.ts`

## Close

- [ ] T005 [frontend-engineer] Run the full check from `AGENTS.md` and record each result in the pull request
- [ ] T006 [frontend-engineer] Archive: apply the deltas to `specs/<capability>/spec.md` and move this folder to `specs/changes/archive/<yyyy-mm-dd>-add-due-dates/`
- [ ] T007 [frontend-engineer] Update `specs/state.md`: move this change to Recently merged
      Files: `specs/state.md`

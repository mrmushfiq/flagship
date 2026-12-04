# Tasks: Export tasks as CSV

Branch: `flagship/add-task-priority`

## Tests first

- [ ] T001 [backend-engineer] Test the CSV builder (R1)
      Files: `src/server/export/csv.test.ts`
- [ ] T002 [P] [frontend-engineer] Test the Export button (R2)
      Files: `src/components/ExportButton.test.tsx`

## Implementation

- [ ] T003 [backend-engineer] Build the CSV and add a priority column (R1)
      Files: `src/server/export/csv.ts`, `db/schema.ts`
- [ ] T004 [frontend-engineer] Add the Export button (R2)
      Files: `src/components/ExportButton.tsx`

## Close

- [ ] T005 [frontend-engineer] Run the full check from `AGENTS.md` and record each result in the pull request
- [ ] T006 [frontend-engineer] Archive: apply the deltas to `specs/<capability>/spec.md` and move this folder to `specs/changes/archive/<yyyy-mm-dd>-add-task-priority/`
- [ ] T007 [frontend-engineer] Update `specs/state.md`: move this change to Recently merged
      Files: `specs/state.md`

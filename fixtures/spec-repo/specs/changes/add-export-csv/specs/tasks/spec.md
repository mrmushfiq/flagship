# Tasks spec delta

## ADDED Requirements

### R1. Requirement: CSV export
The server SHALL return the user's tasks as CSV, one row per task.

#### Scenario: User with two tasks exports
- **GIVEN** a user with two tasks
- **WHEN** they request the export
- **THEN** the response is CSV with a header row and two task rows

### R2. Requirement: Export button
The task list SHALL show an Export button that downloads the CSV.

#### Scenario: User presses Export
- **GIVEN** a user on the task list
- **WHEN** they press Export
- **THEN** a file named `tasks.csv` downloads

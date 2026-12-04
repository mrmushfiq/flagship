# Project: Tasklet

## Owners
Most specific pattern wins. Every file must match a row.
| Pattern | Owner | Kind |
|---|---|---|
| `src/components/**` | frontend-engineer | client |
| `src/app/**` | frontend-engineer | client |
| `src/app/**/route.ts` | backend-engineer | server |
| `src/server/**` | backend-engineer | server |
| `db/**` | backend-engineer | data |
| `e2e/**` | qa-engineer | tests |
| `docs/**`, `*.md` | planner | docs |
| `specs/**` | planner | specs |
| `/*` | backend-engineer | infra |

## High-impact
| Area | Paths | Triggers |
|---|---|---|
| Data model | `db/**` | schema change, migration, changes to a stored shape or a shared type |
| Auth and security | `src/server/auth/**` | permissions, sessions, secrets handling |
| Dependencies | | any new dependency or major upgrade |

## Owner-only commands
Commands no agent may run. The guard hook blocks them.
- `npm run db:migrate:prod`

## Copy sources
Paths `check-copy` searches for approved strings.
- `src/components`
- `src/lib/i18n/en.ts`

## Models
Blank cells use Flagship's defaults.
| Role | Claude model | Claude effort | Copilot model | Codex model | Codex effort |
|---|---|---|---|---|---|
| default | | | | | |
| builder (high-impact) | opus | high | | | |

## Role notes
### frontend-engineer
- Every string goes through `t("key")` in `src/lib/i18n/en.ts`.

# Project: Billopia

The scripts parse this file. Keep the headings and table columns as they
are.

## Owners
Most specific pattern wins. Every file must match a row.
| Pattern | Owner | Kind |
|---|---|---|
| `src/app/**` | frontend-engineer | client |
| `src/app/api/**` | backend-engineer | server |
| `src/app/downloads/**` | backend-engineer | server |
| `src/app/dev/mockups/**` | ux-designer | client |
| `src/components/**`, `public/**` | frontend-engineer | client |
| `src/lib/templates/**`, `src/lib/pdf/**`, `src/lib/invoice/**`, `src/lib/site/**`, `src/lib/i18n/**`, `src/lib/reminder/**`, `src/lib/browser/**`, `src/lib/downloads/**` | frontend-engineer | client |
| `scripts/render-og-images.mjs` | frontend-engineer | client |
| `src/lib/calc/**` | backend-engineer | shared |
| `src/lib/db/**`, `drizzle/**`, `drizzle.config.ts`, `scripts/db-*` | backend-engineer | data |
| `src/lib/notify/**`, `src/lib/security/**`, `src/lib/monitoring/**`, `src/lib/analytics/**`, `src/lib/downloads/build/**` | backend-engineer | server |
| `next.config.ts`, `instrumentation*.ts`, `.github/**`, `.claude/**`, `.cursor/**`, `/*` | backend-engineer | infra |
| `e2e/**` | qa-engineer | tests |
| `docs/**`, `plans/**`, `*.md` | planner | docs |
| `specs/**` | planner | specs |

## High-impact
A change is tier 3 when a task touches one of these paths, the planner
finds a trigger, or the owner says so.
| Area | Paths | Triggers |
|---|---|---|
| Money | `src/lib/calc/**` | prices, totals, rounding, tax, currencies |
| Data model | `src/lib/db/**`, `drizzle/**` | schema change, migration, the `documents.payload` shape |
| Auth and security | `src/lib/security/**`, `next.config.ts` | CSP or security headers, secrets handling |
| Public contracts | `src/app/api/**` | API request or response shape, webhooks |
| User data leaving the device | | anything that sends a visitor's document data to a server or third party |
| Dependencies | | any new dependency or major upgrade |

## Owner-only commands
Commands no agent may run. The guard hook blocks them.
- `npm run db:migrate:prod`
- `scripts/db-migrate.sh --prod`
- `npx drizzle-kit push`
- `vercel --prod`
- `vercel deploy --prod`

## Copy sources
Paths `check-copy` searches for approved strings.
- `src/lib/i18n/en.ts`
- `src/lib/site`

## Models
Billopia keeps Flagship's defaults, with Opus for builders on money or
data changes.
| Role | Claude model | Claude effort | Copilot model | Codex model | Codex effort |
|---|---|---|---|---|---|
| default | | | | | |
| builder (high-impact) | claude-opus-5-5 | high | | | |

## Role notes

### frontend-engineer
- Read `.cursor/rules/design-system.mdc` and the plan it points to for the surface.
- Every string goes through `t("key")` in `src/lib/i18n/en.ts`, or a page copy file in `src/lib/site/`.
- New industry template: follow `specs/recipes/industry-template-page.md`.
- Lighthouse mobile 95 or more. No new font, icon set, UI kit or client library.

### backend-engineer
- `src/lib/calc` has its own rules in `src/lib/calc/AGENTS.md`.
- Migrations: `npm run db:generate` only; the owner migrates production.

### qa-engineer
- The notify API is stubbed in e2e; label it.
- Cases that matter most: zero- and three-decimal currencies, rounding, pages without JavaScript, keyboard focus, phone layout (16px inputs), and `e2e/seo.spec.ts`.

### ux-designer
- Visual source of truth: `.cursor/rules/design-system.mdc` (palette, the red rule, one primary button, type roles).
- Capture at 1440x900 and 390x844. One light theme; no dark mode.

### content-writer
- Guides: no sentence over 40 characters, heading or question may repeat another guide's (`pageGuides.test.ts`).
- Titles and descriptions are unique across the site.
- Legal and tax statements cite a primary source (statute, regulation, IRS or a state revenue site) with the month checked.
- Posts from the owner's accounts are owner-only. Never write them.

### code-reviewer
- Check the red rule, the one-primary-button rule and keyboard focus on UI diffs.

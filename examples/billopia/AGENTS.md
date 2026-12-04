# Billopia

Billopia is a free invoice, estimate and receipt maker: no account, no
watermark, no document limit. The PDF is made in the visitor's browser.

**Start here:** read `specs/state.md` for where things stand. The
constitution is `specs/constitution.md`; it wins over every spec, brief
and agent. This Next.js is newer than your training data: read
`node_modules/next/dist/docs/` before writing Next code.

## Stack

- Next.js 16.3 (App Router), React 19, TypeScript strict, Tailwind v4 (tokens in `src/app/globals.css`)
- `@react-pdf/renderer`, in the browser only
- Postgres on Neon through Drizzle (`src/lib/db`, `drizzle/`); tests use PGlite
- Vitest next to the code, Playwright in `e2e/`, fast-check in `src/lib/calc`
- npm, Node 20; CI runs install, lint, typecheck, test and build

## Checks

| Check | Command |
|---|---|
| Install | `npm ci` |
| Typecheck | `npm run typecheck` |
| Lint | `npx eslint src e2e scripts` |
| Unit tests | `npx vitest run` |
| Build | `npm run build` |
| Browser tests | `unset PLAYWRIGHT_BROWSERS_PATH && E2E_PORT=<port> npx playwright test e2e/templates.spec.ts e2e/seo.spec.ts` |

Full check before a pull request: typecheck, lint, unit tests, build,
then the Playwright specs the change can affect, outside any sandbox.

**Ports in worktrees.** Playwright reuses a server already on `E2E_PORT`.
Pick a port from 3100 to 3199, check `lsof -ti tcp:<port>` prints
nothing, run with `E2E_PORT=<port>`, and stop the server when done.

**Share images.** `npx next dev -p <port>`, then
`node scripts/render-og-images.mjs http://localhost:<port> && git checkout -- public/og`.
Look at each new PNG; only the new ones stay.

**Flaky timeouts.** One timeout on a loaded machine is usually load: rerun once.

## Guardrails

- Never print, log or commit `DATABASE_URL` or any secret. Never read
  `.env.local` or any other `.env*` file except `.env.example`.
- Don't query production data or inspect a user's browser storage.
- No push to `main`. Work on `flagship/<change-id>` and open a pull
  request. Only the owner merges.
- No new dependency without a one-line justification in the pull request.

## Pull requests

Branch `flagship/<change-id>` from `origin/main`. Fill in
`.github/PULL_REQUEST_TEMPLATE.md`. Commit messages are imperative and
say why.

Work goes through specs and agents: `specs/README.md` is the process,
`specs/project.md` the owners, models and role notes, and this file the
facts every agent needs.

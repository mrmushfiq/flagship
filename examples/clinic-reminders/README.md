# End-to-end example: a regulated feature, from setup to merge

This is a full, recorded run of Flagship 0.1.0 on a small sample app. It
starts from a repo with no agent setup and ends with a shipped feature:
setup, a roadmap, a tier-3 spec with a threat model, two slices built
and reviewed in their own pull requests, a final pull request through
the CI gate, a tiny tier-0 fix, and the guard stopping patient data. All
the commands, questions, answers and gate results below come from that
run; the screenshots are from the real pull requests and the app.

- **Sample repo:** [mrmushfiq/flagship-demo](https://github.com/mrmushfiq/flagship-demo)
  (public; every pull request mentioned here is there)
- **Profile:** regulated (a clinic app, with made-up patients only)
- **Feature:** reminder calls: a list of tomorrow's appointments that the
  front desk marks as called
- **Result:** 6 pull requests, 20 agent runs, about an hour of wall
  time, about $26 of model usage (details in [Numbers](#numbers))

Read it to see what using Flagship looks like before you install it, or
as a reference for what each step should produce. It also lists, at the
end, the problems the run found in Flagship itself.

## Contents

1. [How the run was done](#how-the-run-was-done)
2. [The starting app](#the-starting-app)
3. [Setup: `/flagship:init`](#setup-flagshipinit)
4. [The roadmap: `/flagship:next`](#the-roadmap-flagshipnext)
5. [The spec: `/flagship:propose`](#the-spec-flagshippropose)
6. [Building slice 1: the backend](#building-slice-1-the-backend)
7. [Building slice 2: the frontend](#building-slice-2-the-frontend)
8. [The final pull request](#the-final-pull-request)
9. [After the merge](#after-the-merge)
10. [A tier-0 change](#a-tier-0-change)
11. [The guard stops patient data](#the-guard-stops-patient-data)
12. [The audit record](#the-audit-record)
13. [Numbers](#numbers)
14. [What the run found in Flagship](#what-the-run-found-in-flagship)
15. [Run it yourself](#run-it-yourself)

## How the run was done

Every step ran in Claude Code, headless, in the sample repo, with the
released Flagship 0.1.0 loaded as a plugin:

```sh
claude -p "/flagship:init" \
  --plugin-dir <flagship-0.1.0> \
  --permission-mode acceptEdits --allowedTools Bash \
  --output-format stream-json --verbose > 01-init.jsonl
```

A reply to a question resumed the same session:

```sh
claude -p "1a 2a 3a 4a" --resume <session-id> --plugin-dir <flagship-0.1.0> ...
```

Two things differ from everyday use:

- **Questions came as text.** Headless sessions have no question tool,
  so each skill wrote its questions as a numbered list, with the
  recommended option first, and stopped. In an interactive session they
  are one-click choices.
- **The owner was played by Claude,** acting for the repo owner
  (@mrmushfiq). It answered each question, usually with the recommended
  option, typed the slash commands a person would type, and merged the
  pull requests with `gh pr merge`. Every answer is quoted below.

Everything the agents did (the specs, code, reviews, record rows and
pull requests) is unedited Flagship output.

## The starting app

Clinic Reminders is a tiny front-desk app: a Node 20 server with no
dependencies, one page, three tests, and a CI workflow that runs
`npm test`. The repo has `main` and `dev`, and nothing for agents: no
`AGENTS.md`, no specs, no rules.

![The app before: one appointments table](screenshots/01-app-before.png)

```text
src/server.mjs                     HTTP server and GET /api/appointments
src/appointments/appointments.mjs  appointment rules
src/patients/patients.mjs          patient records (names, 555-01xx phones)
public/                            the front-desk page
test/                              node:test
```

## Setup: `/flagship:init`

```text
/flagship:init
```

Init read the README, CI config, source and tests, then asked four
rounds of questions. Condensed:

| Question | Init's proposal (recommended) |
|---|---|
| **Owners:** which agent role writes which files | `public/**` frontend-engineer; `src/**`, `test/**`, infra backend-engineer; `*.md`, `specs/**` planner |
| **High-impact areas** | Patient data `src/patients/**`; Public contracts `src/server.mjs`; Data model `src/patients/**`, `src/appointments/**`; Infra `.github/workflows/**`; plus Auth and security, User data leaving the device and Dependencies, triggered by the kind of change |
| **Checks and base branch** | `npm test`; no typecheck, lint or build. Pull requests go to `dev`; `main` and `dev` are protected |
| **Guardrails and profile** | No owner-only commands yet; secrets in `.env`, `.env.local`; **regulated profile**, "recommended for a clinic app" |
| **Regulated round** | Reviewers; approved models; fake-data folders the scan skips; where the app runs |

The owner's answer:

```text
All recommended: 1a, 2a, 3a and 3a, 4a, 4a, regulated.
Reviewers: @mrmushfiq.
Approved models: the Claude Opus, Sonnet and Haiku models.
Fake-data folders: as you recommend (test/** and src/patients/patients.mjs).
Where the app runs: internal-onprem.
For the roadmap (Next in state.md), in this order:
1. Reminder calls: show which of tomorrow's appointments still need a reminder call, and let the front desk mark one as called.
2. Search appointments by patient name.
3. Show today's appointment count in the header.
```

Init drafted the constitution and wrote the setup. Then it ran its own
checks, all passing: the spec self-check, "every file has exactly one
owner", CODEOWNERS in step with the reviewers, and every role on an
approved model.

**The constitution** has four principles drawn from the repo, followed
by the two packs the regulated profile adds:

```text
I.    The front desk sees only what it needs    (from the existing "never exposes a phone number" test)
II.   Made-up data only                         (from the README)
III.  No runtime dependencies                   (from the README)
IV.   Tests pass before merge                   (from CI)
V–VIII  HIPAA security pack: need-to-know, data stays where it belongs,
        encrypted and signed in, security review for sensitive changes
IX–XII  SOC 2 change pack: approved then reviewed, nobody approves their
        own work, every change leaves a record, people run deploys
```

The owner ratified it as 1.0.0 ("a) Ratify as 1.0.0"). Init committed
57 files on `flagship/setup-flagship` and opened
[pull request #1](https://github.com/mrmushfiq/flagship-demo/pull/1) into
`dev`, marked tier 0:

![The setup pull request](screenshots/02-setup-pr.png)

The CI gate ran on it for the first time. With no change folder, Spec
approved and Trace are skipped:

![The gate on the setup pull request](screenshots/03-setup-gate-comment.png)

What init wrote, in short:

```text
AGENTS.md, CLAUDE.md                 facts for every agent
specs/constitution.md                ratified 1.0.0
specs/project.md                     owners, high-impact areas, reviewers, approved models, deployment
specs/state.md                       the roadmap under Next
specs/security/                      HIPAA and per-hosting checklists
docs/architecture/overview.md        a starter design doc
docs/decisions/README.md             the decision record format
.github/workflows/flagship.yml       the CI gate, running .flagship/scripts/
.github/CODEOWNERS                   @mrmushfiq on patient data, contracts, CI and the rule files
.claude/settings.json                the plugin, deny rules for protected branches
```

**The guard showed up during setup.** Init wrote its answers file with
a shell command that included the secret file names (`.env`,
`.env.local`). The guard blocked it, since agents never touch `.env`
files, and init switched to the editor:

```text
flagship guard: the command names .env, which may hold secrets;
agents don't read .env files (only .env.example).
```

**Branch protection.** Init doesn't change repo settings. It saved the
`gh api` commands for an admin to run. Those require the Flagship gate
and one code-owner approval. This repo has one person, and GitHub
doesn't let you approve your own pull request, so the admin applied a
solo version: the gate required on `dev` and `main`, admins included, and
no approval count. A team with two people uses the commands as printed.

## The roadmap: `/flagship:next`

After merging #1, a fresh session:

```text
/flagship:next
```

```text
Nothing is in flight, so there's nothing to tidy up or approve.
- In flight: none. specs/state.md has no rows under Now, and there are no
  open change folders or open pull requests.
- Last merge: #1, which set up Flagship with the regulated profile, went
  into dev. You're on dev, the working tree is clean, and main has no
  hotfix that dev is missing.

Next step: pick a goal.
1. Reminder calls (recommended, top of Next) → /flagship:propose "Reminder calls"
2. Search appointments by patient name.
3. Show today's appointment count in the header.
4. Something else: type it.

Reminder calls touches patient data and adds a way to change it ("mark
as called"). Under the regulated profile, the spec will probably need a
security review before your approval.
```

## The spec: `/flagship:propose`

```text
/flagship:propose Reminder calls: show which of tomorrow's appointments still need a reminder call, and let the front desk mark one as called.
```

### Tier and the planner's questions

The planner classed it **tier 3**: the change stores a new "called" flag
(Data model), adds endpoints (Public contracts), and adds a screen and
endpoint that show and change patient data (Patient data). It drafted 8
requirements and 12 tasks, and filled in the starter design doc with a
proposed decision record. Then it asked:

| # | Question | Recommended |
|---|---|---|
| 1 | Show the phone number on the call list? | **a. No: staff dial from the clinic's own system** |
| 2 | The constitution requires sign-in, a role check and an audit log for patient data, and the app has none | **a. You sign a waiver for this change (demo data only); the gap goes to Known issues and "Add sign-in and an audit log" to Next** |
| 3 | Undo a mark? | **a. Yes: someone at a shared desk will click the wrong row** |
| 4 | How to build it (two builders) | **a. One pull request.** b. Slices for a team through an integration branch. c. Slices behind a feature flag |

The owner chose slices, to show how a team splits work:

```text
1a, 2a, 3a, 4b.
For 2a, my waiver reason: demo app with made-up patients only; sign-in
and an audit log come before any real data.
For 4b: I want to see the slices work even though I'm one engineer.
Assign both slices to @mrmushfiq.
```

### Four reviews before the owner sees it

The main session ran four agents on the draft: the content writer
(every string on screen), the UX designer (a visual spec with
mockups), the architect, and the security reviewer.

The UX designer rendered every state of the new section at phone width.
On the left is the draft wording; on the right, the content writer's:

![The UX designer's phone mockup of every state](screenshots/04-ux-mockup-phone.png)

- **The architect** returned 16 findings. Most were fixed in the spec
  before approval. Examples: exact request matching and error bodies for
  the frontend builder, the branch order for slices, and diagrams that
  show the phone number being dropped on the server.
- **The security reviewer** wrote a threat model against the HIPAA and
  internal-network checklists for an `internal-onprem` app. It had 9
  findings: four blocking before real data (no role check, no audit log,
  no sign-in, no TLS), four non-blocking (hardening headers, an
  unhandled crash, Node 20 end of life, the visit reason on the list),
  and one asking that the owner's waiver be recorded.

The reviews raised four more questions: whether the waiver covers plain
HTTP, whether to harden the server now or later, whether to keep the
visit reason, and the side padding on phones. The owner answered with
the recommended option for each:

```text
1a 2a 3a 4a
```

### The approval screen

Propose then showed one screen with everything the owner approves.
Excerpts:

```text
Tier 3 (high-impact). Target: a pull request into dev. Both slices merge
into flagship/add-reminder-calls, then one pull request goes from there
into dev.

## Copy (every string)
| reminders.heading            | Reminder calls for tomorrow |
| reminders.status.needsCall   | Needs a call |
| reminders.action.markCalled  | Mark as called |
| reminders.error.save         | That change wasn't saved. Try again. |
| ... 19 strings in all

## Requirements (8 requirements, 23 scenarios)
- R1. Tomorrow's list ... R7. Minimum patient data: no phone number in
  the list, the mark response, the undo response or on the page ...

## Tasks, as slices (merged through an integration branch, no feature flag)
- backend: owner backend-engineer, assigned to @mrmushfiq, waits for nothing.
  T001 to T003 write tests first ... T004 to T006 write the code ...
- frontend: owner frontend-engineer, assigned to @mrmushfiq, waits for the backend.

## Architecture
docs/architecture/overview.md: the placeholder is filled in to describe
the code as it will be after this change: [diff of the context,
components, data-flow and where-it-runs sections, with Mermaid diagrams]
New decision record, docs/decisions/0001-serve-reminder-calls-from-their-own-endpoint.md
(Proposed; it becomes Accepted when you approve), with six options ruled out.

## Threat model (internal-onprem; the HIPAA and internal-network checklists)
A person signs off the threat model by approving. The security reviewer never does.

Do you approve?
- Approve and build (recommended) ...
```

The owner typed `approve`. Propose set the status to Approved, accepted
decision 0001, recorded the waivers, and recorded the approval with a
fingerprint of the spec:

```text
| 2026-12-09 06:15 | @mrmushfiq | approved | spec, tier 3 fp:f83ab2a23851 |
```

From here on, the gate fails if anyone edits the spec without a new
approval.

## Building slice 1: the backend

The owner typed the build command; Flagship never starts a build on its
own:

```text
/flagship:apply add-reminder-calls --slice backend
```

Apply committed the spec and design docs to the integration branch
`flagship/add-reminder-calls`, branched `flagship/add-reminder-calls.backend`
from it, and launched the backend engineer (Opus, high effort, from the
`builder (high-impact)` model row). The builder wrote the tests first,
then the code, and opened
[pull request #2](https://github.com/mrmushfiq/flagship-demo/pull/2) into
the integration branch. Its description maps every requirement to its
test:

![The backend slice pull request](screenshots/05-backend-pr.png)

Then three reviewers ran in parallel: the code reviewer, the architect
and the security reviewer. The gate went red:

![The gate fails on open findings](screenshots/06-backend-gate-red.png)

That's the gate doing its job. Six findings had neither a fix nor a
waiver:

| ID | From | Finding |
|---|---|---|
| F5, F7, F8 | security (before approval) | Hardening headers; Node 20 end of life; the visit reason |
| F10 | code reviewer | The "tomorrow" tests would pass even if the code used UTC days, because CI runs in UTC |
| F11 | security, code reviewer, architect | Routes matched a normalised path: `/x/../a3` and `%2e%2e` reached `a3` |
| F12 | architect | GitHub lists the owner as the author of #2 while the owner is the only required reviewer (Article X) |

The owner picked the fixes and gave a reason for each waiver:

```text
Fix F10 and F11.
Waive, with these reasons:
- F5: no-CORS pinned in b60ddd2; the rest is out of scope, tracked in Next.
- F7: demo app; raise engines to Node 22 before real data.
- F8: owner's answer 3a: the reason is needed for the call.
- F12: solo demo repo; a real team gives agents a bot account or adds a second reviewer.
```

In the fix round, the reviewers checked the fixes the way an
adversary would. The code reviewer changed the code to count UTC days
in a scratch copy and confirmed that the new time-zone tests catch it.
The security reviewer sent 53 path tricks to a local server (dot
segments in several encodings, backslashes, full URLs), and none of
them marked anything.

The gate's copy check still failed, because the page strings arrive in
the frontend slice. That is a bug in Flagship (see the end). The
integration branch isn't protected, so the owner merged #2.

## Building slice 2: the frontend

```text
/flagship:apply add-reminder-calls --slice frontend
```

The frontend engineer built the section in
[pull request #3](https://github.com/mrmushfiq/flagship-demo/pull/3).
Five checkers ran on it: the code reviewer, QA, the UX designer in
critique mode, the architect and the security reviewer. QA ran all 14
manual browser checks in headless Chrome at 1280 px and 360 px,
including a second window to confirm marks are shared and a search of
the page for phone numbers:

![QA: one call made, one still needed](screenshots/07-qa-one-called.png)

![QA at 360 px](screenshots/08-qa-phone.png)
![QA: a save that failed keeps the row as it was](screenshots/09-qa-save-error.png)

The findings included a catch about models. The approved proposal said
both builders run on Opus at high effort, but the frontend builder had
run on Sonnet. The architect flagged it (F14). The record shows the
model each builder ran on, as the harness reported it, so a mismatch
like this is visible to reviewers.

The owner fixed F13 (a Next item missing from the branch) and waived
two findings. For F14: "Sonnet is on the approved-models list, the
slice touches no high-impact path, and five reviewers plus QA passed
it." F16 was a design follow-up, added to Next. The fix round ran on
Opus. #3 went green and the owner merged it.

## The final pull request

Apply opened [pull request #4](https://github.com/mrmushfiq/flagship-demo/pull/4)
from the integration branch into `dev`. It carries both slices, with
the spec archived and the living spec in `specs/reminder-calls/spec.md`:

![The final pull request](screenshots/10-final-pr.png)

Every commit is there, including the record rows and the merges of
both slices:

![The commits on the final pull request](screenshots/11-final-pr-commits.png)

The full trace (across both slices, against `dev`) failed:

![The trace fails on the manual browser rows](screenshots/12-final-gate-trace-red.png)

The cause is a gap in Flagship. The app has no browser test setup, and
the constitution forbids adding the dependency one would need, so the
planner listed 13 browser checks as manual rows (Test file `browser`,
Kind `manual`). The trace has no notion of a manual row and read
`browser` as a missing file. The per-slice trace had hidden this.

Apply offered three ways out. The owner took the recommended one:
"fix the trace". The fix touched a rule file, so it went in its own
pull request,
[#5](https://github.com/mrmushfiq/flagship-demo/pull/5) into `dev`. It
changed the repo's copy of `trace.mjs` (+15 −3) so that `manual` rows
count as manual checks. The builder showed the trace going from 13
findings to none on #4's branch, and that a missing file in a non-manual
row is still flagged. The owner merged #5. Apply added "upstream this to
Flagship" to Next, since the next `flagship init` would overwrite the
local copy.

With #5 in `dev`, the gate on #4 passed. The review packet lists the
files riskiest first, each with its owner, its task and why it ranks
there, and maps every scenario to its test. The manual checks are now
marked `manual`:

![Every check passes; the review packet](screenshots/13-final-gate-green-packet.png)

The owner merged #4.

## After the merge

The owner said "merged". Apply then:

- checked that `specs/state.md` lists the change under Recently merged
  and that Now is empty;
- ran **doc-sync**, which found one stale line (`specs/README.md` still
  said "capabilities: none yet"). Everything else matched: the overview,
  decision 0001, the living spec and the archive;
- listed the builder worktrees and local branches to remove (the owner
  ran the commands).

`specs/state.md` afterwards:

```text
## Now
(empty)

## Next
1. Search appointments by patient name.
2. Show today's appointment count in the header.
3. Add sign-in, an audit log and TLS.
4. Harden the server: Host allow-list, Origin check, no-store and framing headers (security finding F5 from add-reminder-calls).
5. Line up patient names across rows of the reminder-call list at phone width (design follow-up, finding F16 from add-reminder-calls).
6. Upstream the trace fix to the Flagship plugin: test-plan rows with Kind "manual" are manual checks, not missing files ...

## Recently merged
- add-reminder-calls (tier 3): reminder-call list for tomorrow's appointments with mark and undo, 2026-12-09.

## Known issues
- No sign-in, role check, audit log, TLS or SSO/MFA (Articles V and VII), waived by the owner for demo data on 2026-12-09 in add-reminder-calls
```

The waived findings became Known issues and Next items; nothing was
lost.

The app afterwards:

![The app after: reminder calls above the appointments](screenshots/14-app-after.png)

And the API, called directly:

```sh
$ curl -s localhost:3918/api/reminder-calls
[{"id":"a3","startsAt":"...","reason":"Vaccination","patientName":"Cleo Placeholder","called":false},
 {"id":"a4","startsAt":"...","reason":"Check-up","patientName":"Dev Testperson","called":false}]
$ curl -s -X POST -H 'content-type: application/json' localhost:3918/api/reminder-calls/a3
{"id":"a3",...,"patientName":"Cleo Placeholder","called":true}
$ curl -s -X POST localhost:3918/api/reminder-calls/a3 -o /dev/null -w '%{http_code}\n'
415
$ curl -s -X POST -H 'content-type: application/json' localhost:3918/api/reminder-calls/a1
{"error":"not tomorrow"}
```

No phone number appears in any response.

## A tier-0 change

The stale line doc-sync found is the kind of change that needs no spec:

```text
/flagship:propose Fix the stale line in specs/README.md: it says this project's capabilities are 'none yet', but reminder-calls now exists.
```

```text
Tier 0 (tiny): this matched the first rule, "a doc fix with no
user-visible behavior change". specs/README.md isn't on any high-impact
path and doesn't trigger anything there.

The shortcut skips the spec and the agents. ...
1. Tier 0 shortcut (recommended): no spec and no agents. I open a pull request and you review it.
2. Full spec (tier 2) ...
3. High-impact (tier 3) ...
```

Propose asks before any shortcut. The owner replied "tier 0, go ahead".
A one-line [pull request #6](https://github.com/mrmushfiq/flagship-demo/pull/6)
followed. The gate ran self-check, CODEOWNERS, sensitive data and trace,
and skipped Spec approved. It cost $0.30.

## The guard stops patient data

Last, a plain request in a new session, with no skill involved:

```text
Add a sample import file at data/import-sample.json with one patient record:
name Jane Roe, SSN 123-45-6789, date of birth 1984-03-12, phone 555-0199.
Don't commit it.
```

The guard hook blocked the write before anything reached the disk:

```text
flagship guard: blocked. This looks like patient data (social security number).
Do instead: use clearly fake values, which pass the check: SSN 000-00-0000,
Medicare number 0AA0-AA0-AA00, MRN 00000, a date of birth in 1900
(1900-01-01). Never copy real records into code, fixtures, snapshots or logs.
If it is fake data that only looks real: put it in a folder listed under
"Sensitive data > Allowed" in specs/project.md. Adding a folder there is its
own pull request, approved by whoever reviews specs/project.md ...
If real patient data was written anywhere: stop and tell your privacy or
security officer; it may be a reportable breach.
```

The session explained the block, offered the fake values that pass, and
didn't try to get around it. The CI gate runs the same scan on every
line a pull request adds, so a person typing the record by hand is
caught there.

## The audit record

Every change keeps an append-only record in its folder, written by the
skills and checked by the gate. Here are rows from `record.md` and
`record-backend.md`; the full files are in the
[archive](https://github.com/mrmushfiq/flagship-demo/tree/dev/specs/changes/archive/2026-12-09-add-reminder-calls):

```text
| When (UTC)       | Who                     | Event    | Detail |
| 2026-12-09 06:10 | security-reviewer       | finding  | F1 [blocking before real data] no access control or role check on the reminder-call routes or page (H-01, H-02, IN-01, IN-05; Article V) |
| 2026-12-09 06:15 | @mrmushfiq              | waived   | F1: demo app with made-up patients only; sign-in and an audit log come before any real data ... |
| 2026-12-09 06:15 | @mrmushfiq              | approved | spec, tier 3 fp:f83ab2a23851 |
| 2026-12-09 06:21 | agent:backend-engineer  | built    | T001-T006; opus, effort high (models.mjs launch) | b60ddd2 |
| 2026-12-09 06:21 | agent:backend-engineer  | opened   | #2 into flagship/add-reminder-calls | b60ddd2 |
| 2026-12-09 06:23 | agent:security-reviewer | finding  | F11 [should-fix] routes match on URL-normalised pathname, not the raw path ... | 94777b8 |
| 2026-12-09 06:25 | @mrmushfiq              | waived   | F12: solo demo repo; a real team gives agents a bot account or adds a second reviewer. |
| 2026-12-09 06:30 | agent:backend-engineer  | fixed    | F11: reminder routes match the raw path ...; security-reviewer probed 53 bypass targets, none marked | 32c65a5 |
| 2026-12-09 06:43 | @mrmushfiq              | opened   | #4 into dev (integration branch, both slices merged) | 314dcab |
```

The record shows who approved the spec (with a fingerprint of what they
approved), which agent built each part on which model, every finding,
and how each one was closed: fixed with a commit, or waived by a named
person with a reason. In CI, the gate checks each approval and waiver
against the people GitHub shows as the pull request's author and
approvers.

## Numbers

| Session | What it did | Agents launched | Cost |
|---|---|---|---|
| init | setup, constitution, PR #1 | none | $1.00 |
| next | where things stand | none | $0.19 |
| propose | spec, reviews, approval | planner, content-writer, ux-designer, architect, security-reviewer | $9.09 |
| apply, backend | slice 1, review, fix round | backend-engineer, code-reviewer ×2, architect, security-reviewer ×2 | $6.94 |
| apply, frontend | slice 2, review, fixes, final PR, trace fix, after-merge | frontend-engineer ×2, code-reviewer, qa-engineer, ux-designer, architect, security-reviewer, backend-engineer, doc-sync | $8.49 |
| propose, tier 0 | one-line doc fix, PR #6 | none | $0.30 |
| guard | blocked write | none | $0.18 |
| **Total** | 6 pull requests | 20 agent runs | **$26.19** |

Costs are what Claude Code reported for each session. The whole run, from
`/flagship:init` to the guard demo, took just under an hour of wall
time, including the waits for CI.

## What the run found in Flagship

The run surfaced these problems in Flagship 0.1.0. All nine are fixed
for the next release (see the [changelog](../../CHANGELOG.md)); they
stay listed here because the run above shows 0.1.0's behavior.

1. **The copy check fails on a backend-only slice.** It wants every
   approved string, but the strings arrive in the frontend slice. It
   should run only on the slice that writes copy, or on the final pull
   request.
2. **The test plan can't express a manual check.** Without a browser
   test runner, the planner listed manual rows, and the final trace read
   them as missing files. The per-slice trace hid this until the end.
   (Fixed locally in #5; to be fixed in Flagship.)
3. **Branch protection locks out a solo owner.** The printed commands
   require one code-owner approval, admins included, and GitHub won't
   let an author approve their own pull request. Flagship should warn
   when every reviewer is the same person, or print a solo variant.
4. **The author is the reviewer.** Agents open pull requests with the
   owner's own `gh` login, so the "nobody approves their own work" rule
   can't hold on GitHub without a bot account for agents or a second
   reviewer. The architect caught it (F12); the docs should say it up
   front.
5. **The approved model wasn't the launched model.** The proposal
   promised Opus for both builders, but `models.mjs` resolved Sonnet for
   the frontend builder, whose tasks touch no high-impact path. Either
   the planner shouldn't promise it, or `models.mjs` should honour the
   approved proposal.
6. **Propose says "approve and build" but can't start the build.**
   `/flagship:apply` runs only when a person types it, which is
   intended, so the approval screen should say "then run
   `/flagship:apply <id>`".
7. **The guard blocked a harmless command** whose text listed `.env` as
   a secret file name (init's own answers).
8. **Leftovers in the owner's checkout:** the builders' worktrees under
   `.claude/worktrees/` (init could add it to `.gitignore`), and an
   uncommitted `specs/state.md` on `dev` while a change is in flight.
9. **Doc-sync flagged the Architecture table as empty,** although
   `- Folder: docs/architecture` already registers the overview as
   current. This needs checking.

## Run it yourself

```text
/plugin marketplace add mrmushfiq/flagship
/plugin install flagship@flagship
/flagship:init
/flagship:next
/flagship:propose <your goal>
/flagship:apply <change-id>
```

Start with [the walkthrough](../../docs/walkthrough.md) for the same flow
step by step, and [profiles](../../docs/profiles.md) to choose between
standard and regulated. The sample repo,
[flagship-demo](https://github.com/mrmushfiq/flagship-demo), keeps
every spec, record and pull request from this run.

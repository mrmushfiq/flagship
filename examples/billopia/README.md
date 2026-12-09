# Example: Billopia

Billopia's agent setup (a project profile, an engineering README, a
handoff doc and Cursor rule files) mapped onto Flagship. Compare these
files with what they replaced:

| Billopia before | Here |
|---|---|
| Profile: product, stack, commands, ports, share images, flaky timeouts, guardrails, pull requests | `AGENTS.md` |
| Profile's rules table and `.cursor/rules/working-style.mdc` | `specs/constitution.md`, citing the `.mdc` files as standards |
| Profile: who owns which files | `specs/project.md` → Owners, with kinds; `src/app/api/**` and `src/app/downloads/**` beat `src/app/**` by specificity |
| Profile: high-risk areas | `specs/project.md` → High-impact |
| Profile: backend money rules | `src/lib/calc/AGENTS.md` |
| Profile: other role notes | `specs/project.md` → Role notes |
| `settings.json` deny list for production migrations and deploys | `specs/project.md` → Owner-only commands, and `.claude/settings.json` |
| `docs/engineering/README.md` | Flagship's README (defaults); `specs/project.md` → Models |
| `docs/agent-handoff.md`: current state | `specs/state.md` |
| `docs/agent-handoff.md`: how the owner works, guardrails | constitution → Workflow; `AGENTS.md` → Guardrails |
| `docs/recipes/` and the handoff's recipe list | `specs/recipes/` |

Files the example doesn't repeat: `specs/README.md` and `specs/_templates/`
come from `/flagship:init` unchanged.

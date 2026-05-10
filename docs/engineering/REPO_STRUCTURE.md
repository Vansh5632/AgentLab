# Repo Structure (engineering)

> Source: `agentlab_mvp_docs/03_REPO_STRUCTURE.md`

Refer to the source for the full breakdown. Highlights:

- `packages/domain` — schema-only, imports nothing internal.
- `packages/runtime` — depends on capability packages (`providers`, `tools`, `memory`, `evals`).
- `packages/db` — depends on `domain` only.
- `apps/api` — composes everything. The web app does not depend on runtime or db.

The boundary rule is enforced by `eslint.config.mjs` using
`eslint-plugin-import`'s `no-restricted-paths` rule.

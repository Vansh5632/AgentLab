# AgentLab

AgentLab is a visual experimentation platform for AI agents. The MVP ships a single-agent
build → run → observe → evaluate → compare loop driven by a deterministic mock provider so the
demo runs without any real API keys.

This monorepo is organized as a `pnpm` workspace with `Turborepo`. The full product brief lives
in [`AGENTLAB_IMPLEMENTATION_PLAN.md`](./AGENTLAB_IMPLEMENTATION_PLAN.md) and supporting docs in
[`agentlab_mvp_docs/`](./agentlab_mvp_docs).

## Repo layout

```
apps/
  api/              Fastify HTTP + SSE server
  web/              React component library and pages for the builder/trace UI
packages/
  domain/           Zod schemas, validation, IDs, trace event taxonomy
  runtime/          executeAgentGraph stages, sink contract, cost tracker
  providers/        Provider adapter contract + deterministic mock provider
  tools/            Built-in tools (calculator, mock-search) + safety wrappers
  memory/           none + buffer_window memory strategies
  evals/            Deterministic evals + manual rating schema
  db/               Drizzle schema + repositories + run snapshot transaction
  ui/               Presentational primitives (Button, Card, Tabs, etc.)
  test-utils/       Shared factories + mocks + trace assertions
infra/seed/         Demo seeds for first-launch experience
docs/               ADRs and product/engineering docs
```

## Prerequisites

- Node.js 20+ (we test against 22)
- `pnpm` 10+

## Getting started

```bash
pnpm install
pnpm typecheck
pnpm test
```

Every package has an isolated test suite that uses the mock provider and an in-memory database,
so the full test run does not require Docker, Postgres, or any provider key.

## Browser E2E

```bash
pnpm test:e2e
REAL_OPENAI_E2E=1 pnpm test:e2e --grep @real-openai
```

The default browser suite uses the deterministic mock provider. The real OpenAI smoke test is
opt-in and reads `OPENAI_API_KEY` plus `OPENAI_MODEL` from `.env.local` or the shell.

## Run the demo

```bash
pnpm install
pnpm --filter @agentlab/api dev
```

The API listens on http://localhost:4000 by default and seeds an in-memory demo project on
startup when `DATABASE_URL` is not set. To use a persistent Postgres database, set
`DATABASE_URL` and run the seed first:

```bash
pnpm --filter @agentlab/db seed
pnpm --filter @agentlab/api dev
```

From the web layer you can drive the loop through the typed API client:

```ts
import { ApiClient } from '@agentlab/web';

const client = new ApiClient({ baseUrl: 'http://localhost:4000/api' });
const project = await client.createProject({ name: 'Demo' });
const agent = await client.createAgent(project.id, 'Demo Agent');
```

`pnpm demo` starts the API + UI tasks together via Turborepo.

## Definition of MVP Ready

The acceptance test in `tests/acceptance.test.ts` (run via `pnpm test`) covers the 10 criteria
called out in [`AGENTLAB_IMPLEMENTATION_PLAN.md`](./AGENTLAB_IMPLEMENTATION_PLAN.md):

1. Build a graph in the visual canvas
2. Validate the graph
3. Run with the mock provider
4. Live trace renders in expected order
5. Tool calls trigger paired tool.requested + tool.completed events
6. Memory writes round-trip via buffer_window
7. Deterministic evals run after final output
8. Manual rating persists and reads back
9. Compare two runs and surface metric deltas
10. End-to-end loop completes without any provider key

## Disabled-but-visible features

The following capabilities are intentionally out of MVP scope and stay disabled in the UI:

- Multi-agent orchestration
- Marketplace
- Anthropic provider adapter
- `simple_vector` memory strategy

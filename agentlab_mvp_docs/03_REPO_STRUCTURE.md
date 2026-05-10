# AgentLab Repository Structure

**Related docs:** [Index](./00_INDEX.md), [Product Vision](./01_PRODUCT_VISION_AGENT_POV.md), [Architecture](./02_SYSTEM_DESIGN_ARCHITECTURE.md), [Frontend Design](./04_FRONTEND_DESIGN_DOC.md), [Implementation Playbook](./05_AGENT_IMPLEMENTATION_BRAINSTORMING_PLAYBOOK.md)

## 1. Repo goal

The repository should help a coding agent find the correct place for every change. The product has four major layers:

1. Frontend visual builder and trace UI.
2. API orchestration and persistence.
3. Runtime execution engine.
4. Shared schemas, types, and utilities.

The recommended structure is a TypeScript monorepo using `pnpm` workspaces and Turborepo or a similar task runner.

## 2. Top-level structure

```text
agentlab/
  apps/
    web/
    api/
  packages/
    domain/
    runtime/
    providers/
    tools/
    memory/
    evals/
    db/
    ui/
    config/
    test-utils/
  infra/
    docker/
    migrations/
    seed/
  docs/
    adr/
    product/
    engineering/
  scripts/
  .env.example
  package.json
  pnpm-workspace.yaml
  turbo.json
  README.md
```

## 3. Apps

## 3.1 `apps/web`

The Next.js frontend.

```text
apps/web/
  app/
    (marketing)/
    (dashboard)/
      projects/
        page.tsx
        [projectId]/
          page.tsx
          agents/
            [agentId]/
              builder/
                page.tsx
              runs/
                [runId]/
                  page.tsx
              compare/
                page.tsx
    api-client.ts
    layout.tsx
    globals.css
  components/
    builder/
      AgentCanvas.tsx
      NodePalette.tsx
      NodeConfigPanel.tsx
      ValidationPanel.tsx
      RunToolbar.tsx
      nodes/
        InputNodeView.tsx
        LlmNodeView.tsx
        ToolNodeView.tsx
        MemoryNodeView.tsx
        OutputNodeView.tsx
    traces/
      RunTraceDrawer.tsx
      TraceTimeline.tsx
      TraceEventCard.tsx
      TraceFilters.tsx
      MetricsStrip.tsx
    compare/
      RunComparePage.tsx
      OutputDiffPanel.tsx
      ConfigDiffPanel.tsx
      TraceDiffPanel.tsx
      MetricDeltaCard.tsx
    projects/
      ProjectList.tsx
      ProjectCard.tsx
    layout/
      AppShell.tsx
      Sidebar.tsx
      Topbar.tsx
  hooks/
    useAgentGraph.ts
    useGraphValidation.ts
    useRunStream.ts
    useRunComparison.ts
  lib/
    routes.ts
    formatters.ts
    client-validation.ts
  state/
    builder-store.ts
    run-store.ts
  tests/
```

Responsibilities:

- Canvas editing.
- Node configuration forms.
- Calling API endpoints.
- Client-side graph validation preview.
- Trace stream subscription.
- Comparison rendering.

Rules:

- Do not call LLM providers from `apps/web`.
- Do not store provider API keys in frontend state.
- Do not define domain schemas here; import from `packages/domain`.
- Keep React Flow specific mapping functions isolated in builder files.

## 3.2 `apps/api`

The backend API service.

```text
apps/api/
  src/
    server.ts
    app.ts
    env.ts
    routes/
      projects.routes.ts
      agents.routes.ts
      graph-validation.routes.ts
      runs.routes.ts
      evals.routes.ts
      compare.routes.ts
      providers.routes.ts
    controllers/
      projects.controller.ts
      agents.controller.ts
      runs.controller.ts
      compare.controller.ts
    services/
      project.service.ts
      agent.service.ts
      run.service.ts
      trace-event.service.ts
      compare.service.ts
      stream.service.ts
    middleware/
      auth.middleware.ts
      error.middleware.ts
      request-id.middleware.ts
    workers/
      run-worker.ts
    tests/
```

Responsibilities:

- HTTP API.
- SSE/WebSocket trace streaming.
- Run creation and cancellation.
- Database access through `packages/db`.
- Runtime invocation through `packages/runtime`.
- Error handling and request validation.

Rules:

- Route files should be thin.
- Business logic belongs in services.
- Runtime behavior belongs in `packages/runtime`.
- Database schema belongs in `packages/db`.

## 4. Packages

## 4.1 `packages/domain`

Shared schemas and types.

```text
packages/domain/
  src/
    graph/
      agent-graph.schema.ts
      nodes.schema.ts
      edges.schema.ts
      validation.ts
      defaults.ts
    traces/
      trace-event.schema.ts
      trace-event-types.ts
    runs/
      run.schema.ts
      run-status.ts
      metrics.schema.ts
    evals/
      eval.schema.ts
    compare/
      compare.schema.ts
    providers/
      model.schema.ts
    common/
      ids.ts
      json.ts
      errors.ts
    index.ts
  tests/
```

This package is the source of truth for runtime data structures.

Use it in:

- `apps/web`
- `apps/api`
- `packages/runtime`
- tests

Do not import React, database clients, or provider SDKs here.

## 4.2 `packages/runtime`

Agent execution engine.

```text
packages/runtime/
  src/
    executeAgentGraph.ts
    buildExecutionPlan.ts
    validateExecutionPlan.ts
    context/
      RuntimeContext.ts
      TraceEventSink.ts
      CostTracker.ts
    stages/
      readInput.ts
      readMemory.ts
      buildModelRequest.ts
      callModel.ts
      executeToolCalls.ts
      formatOutput.ts
      runEvals.ts
    errors/
      runtime-errors.ts
    index.ts
  tests/
    executeAgentGraph.test.ts
    tool-call-flow.test.ts
    failure-flow.test.ts
```

Responsibilities:

- Execute validated graph snapshots.
- Emit trace events.
- Coordinate provider, tool, memory, and eval packages.
- Return final output and metrics.

Rules:

- No direct database access.
- No direct HTTP server imports.
- Accept dependencies through context injection.
- Every meaningful stage emits trace events.

## 4.3 `packages/providers`

Model provider adapters.

```text
packages/providers/
  src/
    types.ts
    registry.ts
    adapters/
      mock.adapter.ts
      openai.adapter.ts
      anthropic.adapter.ts
    cost/
      estimateCost.ts
      pricing-table.ts
    index.ts
  tests/
```

Responsibilities:

- Normalize provider APIs.
- Provide model list metadata.
- Estimate costs.
- Support deterministic mock behavior.

Rules:

- Provider SDK imports stay here.
- All provider responses become common `ModelResponse` objects.
- Tests should not require real API keys.

## 4.4 `packages/tools`

Tool registry and implementations.

```text
packages/tools/
  src/
    types.ts
    registry.ts
    validateToolInput.ts
    safety/
      redactSecrets.ts
      allowlist.ts
      timeout.ts
    builtins/
      calculator.tool.ts
      mock-search.tool.ts
      http-request.tool.ts
    index.ts
  tests/
```

Responsibilities:

- Register tools.
- Validate tool inputs.
- Execute tools safely.
- Redact secrets.

Rules:

- Do not add arbitrary code execution in MVP.
- Network tools require allowlist configuration.
- Tool output should be serializable JSON.

## 4.5 `packages/memory`

Memory strategies.

```text
packages/memory/
  src/
    types.ts
    registry.ts
    strategies/
      none.memory.ts
      buffer-window.memory.ts
      simple-vector.memory.ts
    index.ts
  tests/
```

Responsibilities:

- Read context before LLM calls.
- Write memory after runs if configured.
- Abstract storage dependency.

Rules:

- Start with `none` and `buffer-window`.
- Keep vector memory optional.
- Emit memory read/write trace payloads through runtime, not directly.

## 4.6 `packages/evals`

Evaluation logic.

```text
packages/evals/
  src/
    types.ts
    registry.ts
    deterministic/
      non-empty-output.eval.ts
      json-schema.eval.ts
      required-terms.eval.ts
      latency-threshold.eval.ts
      cost-threshold.eval.ts
    manual/
      manual-rating.schema.ts
    llm-judge/
      judge.eval.ts
      judge-prompts.ts
    index.ts
  tests/
```

Responsibilities:

- Run deterministic evals.
- Define manual rating schema.
- Optionally run LLM judge.

Rules:

- Eval results must be serializable and stored with run.
- LLM judge should use the provider adapter interface.
- Keep eval failures separate from run failures unless explicitly configured.

## 4.7 `packages/db`

Database client, schema, and repositories.

```text
packages/db/
  prisma/
    schema.prisma
  src/
    client.ts
    repositories/
      project.repository.ts
      agent.repository.ts
      run.repository.ts
      trace-event.repository.ts
      eval.repository.ts
      memory.repository.ts
    transactions/
      createRunWithSnapshot.ts
    index.ts
  tests/
```

Responsibilities:

- Database schema.
- Database access helpers.
- Repository functions.

Rules:

- Do not import frontend or runtime UI code.
- Avoid leaking ORM-specific objects into domain packages.
- Keep migrations deterministic.

## 4.8 `packages/ui`

Reusable UI primitives.

```text
packages/ui/
  src/
    components/
      Button.tsx
      Card.tsx
      Badge.tsx
      Dialog.tsx
      Tabs.tsx
      Tooltip.tsx
      EmptyState.tsx
      CodeBlock.tsx
    icons/
    tokens/
    index.ts
```

Responsibilities:

- Shared presentational components.
- Design tokens.
- No domain-specific business logic.

## 4.9 `packages/config`

Shared config.

```text
packages/config/
  eslint/
  tsconfig/
  prettier/
  tailwind/
```

## 4.10 `packages/test-utils`

Shared testing helpers.

```text
packages/test-utils/
  src/
    factories/
      graph.factory.ts
      run.factory.ts
      trace-event.factory.ts
    mocks/
      mock-provider.ts
      mock-event-sink.ts
      mock-tool.ts
    assertions/
      trace-assertions.ts
    index.ts
```

This package is important for coding agents because it prevents each test from creating its own incompatible fake graph.

## 5. Infrastructure

```text
infra/
  docker/
    docker-compose.yml
    postgres.Dockerfile
  migrations/
  seed/
    seed-demo-project.ts
    seed-demo-agent.ts
```

MVP local services:

- Postgres
- optional Redis only if a queue is introduced

## 6. Docs folder

```text
docs/
  adr/
    0001-api-framework.md
    0002-trace-storage.md
    0003-graph-schema.md
  product/
    mvp-scope.md
    roadmap.md
  engineering/
    runtime-contract.md
    provider-adapters.md
    tool-safety.md
```

The generated docs in this pack can be copied into `docs/product` and `docs/engineering` once the repo is created.

## 7. Naming conventions

### Files

- React components: `PascalCase.tsx`
- Hooks: `useThing.ts`
- Services: `thing.service.ts`
- Repositories: `thing.repository.ts`
- Schemas: `thing.schema.ts`
- Tests: `thing.test.ts`
- Runtime stages: verb phrase, e.g. `callModel.ts`

### IDs

Use prefixed IDs for readability:

- `workspace_...`
- `project_...`
- `agent_...`
- `version_...`
- `run_...`
- `event_...`
- `eval_...`
- `node_...`
- `edge_...`

### Event types

Use dot-separated names:

- `run.started`
- `llm.requested`
- `tool.completed`
- `memory.read`

## 8. Import boundaries

```mermaid
flowchart TD
    Web[apps/web] --> Domain[packages/domain]
    Web --> UI[packages/ui]
    Web --> ApiClient[API client]

    API[apps/api] --> Domain
    API --> DB[packages/db]
    API --> Runtime[packages/runtime]

    Runtime --> Domain
    Runtime --> Providers[packages/providers]
    Runtime --> Tools[packages/tools]
    Runtime --> Memory[packages/memory]
    Runtime --> Evals[packages/evals]

    DB --> Domain
    Providers --> Domain
    Tools --> Domain
    Memory --> Domain
    Evals --> Domain
```

Boundary rules:

- `packages/domain` imports no other internal package.
- `packages/runtime` imports domain, providers, tools, memory, evals.
- `apps/api` imports runtime and db.
- `apps/web` imports domain and ui, but not runtime or db.
- Provider/tool/memory packages should not import API route handlers.

## 9. First scaffold tasks

A coding agent should scaffold in this order:

1. Create workspace configuration.
2. Add `packages/domain` with graph and trace schemas.
3. Add `packages/test-utils` factories.
4. Add `packages/runtime` with mock execution.
5. Add `packages/providers` with mock adapter.
6. Add `packages/db` and migrations.
7. Add `apps/api` run endpoints.
8. Add `apps/web` canvas and trace drawer.
9. Add comparison route and frontend.
10. Add polished frontend interactions.

## 10. Example package scripts

Top-level `package.json`:

```json
{
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "test": "turbo test",
    "lint": "turbo lint",
    "typecheck": "turbo typecheck",
    "db:migrate": "pnpm --filter @agentlab/db migrate",
    "db:seed": "pnpm --filter @agentlab/db seed"
  }
}
```

Package-level scripts should be consistent:

```json
{
  "scripts": {
    "build": "tsup src/index.ts --format esm,cjs --dts",
    "test": "vitest run",
    "lint": "eslint .",
    "typecheck": "tsc --noEmit"
  }
}
```

## 11. Environment variables

`.env.example`:

```bash
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/agentlab"
APP_URL="http://localhost:3000"
API_URL="http://localhost:4000"

# Provider keys. Leave empty when using mock provider.
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""

# MVP default user/workspace
DEFAULT_USER_ID="user_dev"
DEFAULT_WORKSPACE_ID="workspace_dev"

# Tool safety
HTTP_TOOL_ALLOWED_DOMAINS="example.com,api.example.com"
TOOL_TIMEOUT_MS="10000"

# Runtime
RUN_TIMEOUT_MS="60000"
TRACE_PAYLOAD_MAX_BYTES="50000"
```

## 12. Feature ownership map

| Feature | Frontend | API | Runtime | Domain | DB |
|---|---|---|---|---|---|
| Create project | `apps/web/components/projects` | `projects.routes.ts` | none | project schema | project repo |
| Visual graph editing | `components/builder` | agents routes for save | none | graph schema | agent version repo |
| Graph validation | validation panel | graph validation route | execution plan validation | graph validation | none |
| Start run | run toolbar | runs route/service | `executeAgentGraph` | run schema | run repo |
| Stream trace | trace drawer | stream service | event sink emits | trace schema | trace repo |
| Tool calls | trace viewer | run service | tool stage | tool node schema | trace repo |
| Memory | config panel | run service | memory stage | memory node schema | memory repo |
| Manual eval | eval panel | eval route | optional eval stage | eval schema | eval repo |
| Compare runs | compare page | compare service | none | compare schema | run/trace/eval repos |

## 13. What to avoid

- Do not put all types in `apps/web`.
- Do not let React Flow node objects become the runtime schema.
- Do not make provider SDK calls in route handlers.
- Do not mutate old graph versions after a run has used them.
- Do not build matrix experiments before manual comparison works.
- Do not add arbitrary code execution tools without a sandbox.
- Do not store hidden chain-of-thought or secrets in trace events.

## 14. Repo success criteria

The repo structure is working when:

- a coding agent can locate the correct package for a change within one minute
- shared schemas compile across frontend, API, and runtime
- mock runtime tests run without external services
- the frontend can build without importing server-only packages
- API tests can run with a test database
- adding a new node type has a predictable path through domain, runtime, API, and UI

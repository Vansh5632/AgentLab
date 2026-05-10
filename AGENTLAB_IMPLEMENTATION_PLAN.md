# AgentLab Implementation Plan

This document summarizes the current understanding of the AgentLab MVP based on the documents in `agentlab_mvp_docs/`.

No implementation has started yet. This is the planning and product-understanding checkpoint before writing code.

## Product Understanding

AgentLab is a visual AI-agent experimentation platform.

The core loop is:

```text
Build graph -> Validate -> Run -> Observe trace -> Evaluate -> Compare -> Keep better config
```

AgentLab is not just a visual editor. It is a configuration system, execution runtime, trace recorder, evaluation surface, and comparison layer.

The central product question is:

```text
Which agent configuration works best for this task, and why?
```

The MVP should prove that visual agent experimentation is useful without building the full future platform.

## Core Product Promise

AgentLab should let users run agent experiments like lab tests:

1. Change one part of the configuration.
2. Run the same or similar task.
3. Inspect what happened.
4. Compare outputs, cost, latency, traces, and evals.
5. Save or promote the better configuration.

The most important technical product principle is reproducibility.

Every run must be tied to an immutable graph snapshot. A run should never depend on the current editor state after it starts.

## MVP Scope

The MVP must include:

1. Project workspace
2. Visual graph builder
3. Graph validation
4. Single-agent run execution
5. Live trace viewer
6. Manual two-run comparison
7. Basic evaluation framework
8. Provider and tool registry
9. Mock provider for local demo and tests
10. At least one real provider adapter path

## MVP Node Types

The visual builder supports these node types:

1. Input
2. LLM
3. Tool
4. Memory
5. Output

The default graph should be:

```text
Input -> LLM -> Output
```

Optional configurations can add Memory and Tool nodes:

```text
Input -> Memory -> LLM -> Tool -> LLM -> Output
```

## Runtime Constraints For MVP

The runtime should use constrained deterministic execution, not a fully generic graph engine.

MVP graph constraints:

1. Exactly one Input node
2. Exactly one LLM node
3. Exactly one Output node
4. Zero or one Memory node
5. Zero or more Tool nodes
6. No cycles
7. Tool nodes are made available to the LLM, not executed by graph traversal alone
8. Memory modifies context, not control flow

The simplified runtime flow is:

1. Read input.
2. Load memory context if configured.
3. Build model request.
4. Call model.
5. Execute allowed tool calls if requested.
6. Call model again with tool results if needed.
7. Format final output.
8. Run evals.
9. Store metrics and trace events.

## Out Of Scope For MVP

Do not build these yet:

1. Full matrix experiment runner
2. Multi-agent orchestration
3. Team comments and permissions
4. Marketplace
5. GitHub integration
6. CI/CD regression testing
7. Production deployment of agent configs
8. Enterprise audit/compliance workflows
9. Arbitrary code execution tools
10. Complex vector memory as a first dependency

These may appear as disabled navigation items or roadmap hints, but they should not consume MVP engineering effort.

## Primary Personas

### AI Engineer

Needs controlled experiments, reproducibility, trace accuracy, cost visibility, latency visibility, and config versioning.

### Product Builder

Needs fast prototyping without building agent infrastructure from scratch.

### Researcher

Needs repeatable runs, immutable history, and exportable artifacts.

### Startup Founder

Needs evidence that a cheaper or faster configuration still meets the quality bar.

## Recommended Architecture

The recommended architecture is a TypeScript-first monorepo.

Recommended stack:

1. Next.js frontend
2. React Flow for the visual builder
3. Tailwind plus shadcn/ui or Radix primitives
4. Node.js backend API
5. Fastify preferred if API becomes a separate service
6. PostgreSQL database
7. Prisma or Drizzle ORM
8. Server-Sent Events for trace streaming
9. In-process run worker for MVP
10. Mock provider for deterministic local testing

## Core System Loop

The architecture should support one reliable loop:

```text
Create graph -> Validate graph -> Execute run -> Stream trace -> Store result -> Compare runs
```

Everything else is secondary.

## Monorepo Structure

Recommended top-level structure:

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

## Package Responsibilities

### `packages/domain`

Owns shared schemas and types.

Includes:

1. Agent graph schema
2. Node schemas
3. Edge schema
4. Graph validation
5. Trace event schema
6. Run schema
7. Eval schema
8. Comparison schema
9. Shared ID helpers and errors

This package should not import React, database clients, provider SDKs, or runtime logic.

### `packages/runtime`

Executes validated graph snapshots.

Responsibilities:

1. Build execution plan.
2. Validate execution plan.
3. Read input.
4. Read memory.
5. Build model request.
6. Call provider.
7. Execute tool calls.
8. Format output.
9. Run evals.
10. Emit trace events.
11. Return final output and metrics.

The runtime should not access the database directly.

### `packages/providers`

Contains model provider adapters.

Responsibilities:

1. Mock provider
2. OpenAI adapter
3. Anthropic adapter later if desired
4. Model descriptors
5. Token usage normalization
6. Cost estimation

Provider SDK imports stay in this package.

### `packages/tools`

Contains tool registry and built-in tools.

MVP tools:

1. Calculator tool
2. Mock search tool
3. Optional HTTP request tool with allowlist controls

Tool rules:

1. Validate input schemas.
2. Add timeouts.
3. Redact secrets.
4. Avoid arbitrary code execution.
5. Keep output serializable.

### `packages/memory`

Contains memory strategies.

MVP strategies:

1. `none`
2. `buffer_window`

Optional later:

1. `simple_vector`

Memory should be abstracted so vector storage can be added later without changing the runtime contract.

### `packages/evals`

Contains evaluation logic.

MVP evals:

1. Manual pass/fail
2. Manual 1-to-5 rating
3. Manual comment
4. Non-empty output check
5. JSON schema match
6. Required terms
7. Latency threshold
8. Cost threshold

LLM-as-judge is optional and should only be added if provider settings are complete.

### `packages/db`

Owns database schema, migrations, and repositories.

Responsibilities:

1. Prisma or Drizzle schema
2. Database client
3. Project repository
4. Agent repository
5. Run repository
6. Trace event repository
7. Eval repository
8. Memory repository

ORM-specific objects should not leak into domain packages.

### `apps/api`

Owns backend HTTP and streaming API.

Responsibilities:

1. API routes
2. Request validation
3. Auth placeholder/default user
4. Persistence orchestration
5. Runtime invocation
6. Trace event sink
7. SSE streaming
8. Comparison data
9. Error handling

Routes should stay thin. Business logic belongs in services.

### `apps/web`

Owns the frontend product experience.

Responsibilities:

1. Project dashboard
2. Visual builder
3. Node palette
4. Node config panel
5. Validation panel
6. Run toolbar
7. Trace drawer
8. Run detail page
9. Comparison page
10. Typed API client

The frontend should never execute agent logic or call provider APIs directly.

## Import Boundaries

The intended import flow is:

```text
apps/web -> packages/domain
apps/web -> packages/ui

apps/api -> packages/domain
apps/api -> packages/db
apps/api -> packages/runtime

packages/runtime -> packages/domain
packages/runtime -> packages/providers
packages/runtime -> packages/tools
packages/runtime -> packages/memory
packages/runtime -> packages/evals

packages/db -> packages/domain
```

Important rules:

1. `packages/domain` imports no other internal package.
2. `apps/web` must not import runtime or database code.
3. Provider and tool packages must not import API route handlers.
4. React Flow state must not become the runtime schema.

## Core Data Model

Main entities:

1. Workspace
2. Project
3. Agent
4. AgentVersion
5. Run
6. TraceEvent
7. EvalResult
8. MemoryItem

### Project

Groups related agent experiments.

Example:

```text
Customer Support Agent
```

### Agent

Represents a named agent configuration family.

### AgentVersion

Represents a saved graph version.

Stores:

1. Version number
2. Graph JSON
3. Layout JSON
4. Creator
5. Creation timestamp

### Run

Represents one execution of one graph snapshot against one input.

Stores:

1. Status
2. Input
3. Graph snapshot
4. Final output
5. Metrics
6. Started/completed timestamps

### TraceEvent

Append-only event log for a run.

Stores:

1. Run ID
2. Sequence number
3. Event type
4. Node ID
5. Payload
6. Duration
7. Timestamp

Use a unique constraint on `(runId, sequence)`.

### EvalResult

Stores manual or automatic evaluation results attached to a run.

### MemoryItem

Stores memory content by project, agent, and namespace.

Vector embedding is optional for later.

## Agent Graph Schema

The graph schema should be shared between frontend, API, and runtime.

Conceptual shape:

```ts
export type AgentGraph = {
  schemaVersion: "1.0";
  id: string;
  name: string;
  nodes: AgentNode[];
  edges: AgentEdge[];
  metadata: {
    createdAt: string;
    updatedAt: string;
  };
};
```

Each node should have:

```ts
export type BaseNode<TType extends string, TConfig> = {
  id: string;
  type: TType;
  label: string;
  config: TConfig;
  position?: { x: number; y: number };
};
```

Runtime can ignore layout-specific fields.

Use Zod or another runtime validator. TypeScript types alone are not enough because graph JSON is loaded from the database.

## Validation Rules

Validation should catch:

1. Missing required node types
2. Duplicate required node types
3. Disconnected required nodes
4. Unsupported edge patterns
5. Cycles
6. Invalid provider/model settings
7. Invalid tool schemas
8. Missing output schema for JSON output if required
9. Unsupported memory configuration

Validation results should include:

1. Human-readable errors
2. Warnings
3. Affected node IDs where possible
4. Fix suggestions where possible

## Trace Event Model

Minimum event taxonomy:

1. `run.created`
2. `run.started`
3. `graph.validated`
4. `node.started`
5. `node.completed`
6. `llm.requested`
7. `llm.completed`
8. `tool.requested`
9. `tool.completed`
10. `memory.read`
11. `memory.write`
12. `eval.started`
13. `eval.completed`
14. `run.completed`
15. `run.failed`
16. `run.canceled`

Trace events should answer:

1. What happened?
2. When did it happen?
3. Which node caused it?
4. What input/output was involved?
5. How long did it take?
6. How many tokens or tool calls were used?
7. Did it fail?

Trace events must not include:

1. Provider API keys
2. Hidden chain-of-thought
3. Unredacted secrets
4. Large raw payloads when previews are enough

## API Surface

Recommended MVP endpoints:

```http
GET /api/projects
POST /api/projects
GET /api/projects/:projectId
PATCH /api/projects/:projectId
DELETE /api/projects/:projectId
```

```http
GET /api/projects/:projectId/agents
POST /api/projects/:projectId/agents
GET /api/agents/:agentId
PATCH /api/agents/:agentId
POST /api/agents/:agentId/versions
GET /api/agents/:agentId/versions
GET /api/agent-versions/:versionId
```

```http
POST /api/graphs/validate
```

```http
POST /api/runs
GET /api/runs/:runId
GET /api/runs/:runId/events
GET /api/runs/:runId/events/stream
POST /api/runs/:runId/cancel
```

```http
POST /api/runs/:runId/evals/manual
GET /api/runs/:runId/evals
```

```http
GET /api/compare/runs?leftRunId=run_a&rightRunId=run_b
```

## Frontend Product Understanding

The frontend should feel like a futuristic developer lab, not a generic dashboard or toy no-code editor.

Design qualities:

1. Dark-mode-first
2. Subtle grid canvas
3. Compact metric chips
4. Technical but calm UI
5. Dense but organized information
6. Smooth run-state transitions
7. Trace and canvas tightly connected

Avoid:

1. Huge marketing-style cards
2. Decorative animations that hide state
3. Excessive gradients
4. Frontend-only fake behavior
5. Making the app feel like a toy

## Main Screens

### Project Dashboard

Shows:

1. Project cards
2. Recent runs
3. New Agent action
4. Open Builder action
5. First-time empty state

### Agent Builder

Main product surface.

Layout:

```text
Topbar: Project / Agent / Version / Save / Run / Compare
Left: Node Palette
Center: Canvas
Right: Config Panel and Validation
Bottom: Run Trace Drawer
```

The user should be able to build, run, and inspect a first result without leaving the builder.

### Run Trace Drawer

Opens automatically during execution.

Shows:

1. Run status
2. Metrics strip
3. Final output preview
4. Trace timeline
5. Event details

### Run Detail Page

Permanent page for a run.

Shows:

1. Run metadata
2. Graph snapshot preview
3. Final output
4. Metrics
5. Eval results
6. Full trace timeline
7. Compare action

### Compare Runs Page

Compares two runs side by side.

Shows:

1. Config differences
2. Metric deltas
3. Output A and B
4. Trace summaries
5. Eval differences
6. Failure differences

Only show a winner when there is a clear eval signal. Otherwise display metric deltas neutrally.

## Builder Behavior

### Node Palette

Groups:

1. Core: Input, LLM, Output
2. Context: Memory
3. Capabilities: Tool
4. Future disabled: Router, Evaluator, Multi-agent Supervisor, Parallel branch

### Node Cards

Each node should show:

1. Type icon
2. Custom label
3. Status badge
4. Config summary
5. Validation indicator
6. Run activity state

### Config Panel

Clicking a node opens node-specific configuration.

Clicking empty canvas shows graph-level settings:

1. Graph name
2. Description
3. Validation summary
4. Default run input

### Run Highlighting

During execution:

1. Active node glows or pulses.
2. Completed node shows success state.
3. Failed node shows error state.
4. Trace event click focuses related node.

This connection between graph and trace is a key product moment.

## Comparison Dimensions

Compare runs by:

1. Provider/model
2. Temperature
3. System prompt change
4. Enabled tools
5. Memory strategy
6. Output text or JSON
7. Latency
8. Token usage
9. Estimated cost
10. Tool call count
11. Error count
12. Eval score
13. Trace event counts
14. Slowest step
15. Failed node/event

## Security And Safety

Rules:

1. Never send provider API keys to the browser.
2. Never store API keys in graph JSON.
3. Store provider keys in environment variables or encrypted workspace settings.
4. Redact secrets before trace persistence.
5. Do not request, store, or display hidden chain-of-thought.
6. Treat model outputs as untrusted text.
7. Escape rendered markdown where needed.
8. Validate structured outputs before storing trusted JSON.
9. Validate tool inputs with schemas.
10. Add timeouts to every tool.
11. Add allowlists for network tools.
12. Prevent arbitrary code execution unless sandboxing exists.

## Testing Strategy

### Unit Tests

Cover:

1. Graph schema validation
2. Node config validation
3. Provider adapter normalization
4. Tool input validation
5. Memory strategy behavior
6. Cost estimation
7. Comparison diff logic

### Integration Tests

Cover:

1. Create project
2. Create agent
3. Save version
4. Start run
5. Receive trace
6. Complete run
7. Failed provider call creates `run.failed`
8. Tool call emits requested/completed events
9. Comparison endpoint returns expected differences

### Frontend Tests

Cover:

1. New agent loads default graph.
2. User adds Memory node and connects it.
3. Invalid graph disables Run button.
4. Valid graph can be saved.
5. Run starts and trace drawer opens.
6. Incoming trace events render in order.
7. Failed trace event focuses failed node.
8. Compare page shows metric deltas.
9. Manual eval can be submitted.

### Mock Provider Scenarios

The mock provider is critical.

Scenarios:

1. Simple completion
2. Tool call requested
3. Invalid JSON output
4. Provider timeout
5. High token usage
6. Empty output

## Main Risks

### Risk 1: Overbuilding The Graph Engine

The MVP should not implement a fully generic DAG runtime.

Mitigation:

Use constrained graph validation and deterministic runtime stages first.

### Risk 2: React Flow State Becoming Runtime Schema

The frontend canvas is a configuration editor, not the source of runtime truth.

Mitigation:

Keep executable `AgentGraph` schema in `packages/domain`, with layout separated where possible.

### Risk 3: Frontend Built Before Shared Schemas

Building forms without shared validation can create mismatches across UI, API, and runtime.

Mitigation:

Build `packages/domain` first and import schemas everywhere.

### Risk 4: Traces Treated Like Logs

Traces are the core product surface, not server logs.

Mitigation:

Every runtime stage must emit useful structured trace events.

### Risk 5: Real Provider Complexity Too Early

Provider APIs, keys, tool calling, token accounting, and errors can slow the first vertical slice.

Mitigation:

Start with mock provider and add real provider after runtime/API/trace contracts are stable.

## Recommended First Build Target

The first implementation target should be:

```text
Mock demo AgentLab loop
```

A user can:

1. Open a seeded demo project.
2. See the default `Input -> LLM -> Output` graph.
3. Run a prompt using the mock provider.
4. Watch persisted trace events stream live.
5. See final output and metrics.
6. Submit a manual rating.
7. Run a second variant.
8. Compare both runs.

This proves the product's core value before adding real provider complexity.

## Proposed Implementation Order

1. Scaffold TypeScript monorepo and shared tooling.
2. Add `packages/domain` with graph, node, trace, run, eval, and comparison schemas.
3. Implement graph validation.
4. Add `packages/test-utils` graph and run factories.
5. Add `packages/providers` with deterministic mock adapter.
6. Add `packages/runtime` for `Input -> LLM -> Output`.
7. Add trace event sink abstraction.
8. Add database schema and migrations.
9. Add project, agent, version, run, trace, and eval repositories.
10. Add API routes for projects, agents, graph validation, runs, traces, evals, and comparison.
11. Add SSE trace streaming.
12. Add frontend shell, project dashboard, and demo project path.
13. Add React Flow builder with default graph.
14. Add node config panel and validation panel.
15. Add save and run flow.
16. Add trace drawer and live event rendering.
17. Add manual eval.
18. Add two-run comparison.
19. Add calculator tool.
20. Add memory strategy `none`, then `buffer_window`.
21. Add real provider adapter.
22. Polish UI, accessibility, demo data, and tests.

## Definition Of MVP Ready

AgentLab is MVP-ready when:

1. A graph can be saved, validated, and run end-to-end.
2. Every run has a reproducible graph snapshot.
3. Trace events stream and persist.
4. Failed runs show the affected node/event.
5. Final output, metrics, token usage, latency, and tool calls are visible.
6. Manual eval can be attached to a run.
7. Two runs can be compared accurately.
8. Mock provider tests pass without external APIs.
9. Provider secrets never appear in frontend payloads or trace records.
10. The demo project works without provider keys.


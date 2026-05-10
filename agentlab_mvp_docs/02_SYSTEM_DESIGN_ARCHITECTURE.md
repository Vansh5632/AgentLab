# AgentLab System Design and Architecture

**Related docs:** [Index](./00_INDEX.md), [Product Vision](./01_PRODUCT_VISION_AGENT_POV.md), [Repo Structure](./03_REPO_STRUCTURE.md), [Frontend Design](./04_FRONTEND_DESIGN_DOC.md), [Implementation Playbook](./05_AGENT_IMPLEMENTATION_BRAINSTORMING_PLAYBOOK.md)

## 1. Architecture goal

The MVP architecture must support one reliable loop:

```text
Create graph -> validate graph -> execute run -> stream trace -> store result -> compare runs
```

Everything else is secondary. The system should be small enough to build quickly but structured enough to grow into matrix experiments, multi-agent orchestration, team collaboration, and production exports.

## 2. Recommended MVP stack

Use a TypeScript-first monorepo to reduce context switching for the coding agent.

- **Frontend:** Next.js, React, React Flow, Tailwind, component library such as shadcn/ui or Radix primitives.
- **Backend API:** Node.js with Fastify or Next.js route handlers. Fastify is preferred if the API will become a separate service.
- **Runtime package:** TypeScript package that executes validated agent graphs.
- **Database:** PostgreSQL.
- **ORM:** Prisma or Drizzle. Prisma is easier for fast scaffolding; Drizzle is lighter and more explicit.
- **Trace storage:** PostgreSQL table with JSONB payloads for MVP.
- **Streaming:** Server-Sent Events for simplicity or WebSocket if bidirectional control is needed.
- **Queue:** In-process job runner for MVP. Add BullMQ/Redis later if concurrent runs become important.
- **Vector memory:** Optional pgvector. Do not require it for first MVP slice.
- **Auth:** Local dev user or simple auth placeholder. Add OAuth/team workspaces later.

## 3. System context

```mermaid
flowchart LR
    User[Builder / AI Engineer] --> Web[AgentLab Web App]
    Web --> API[Orchestration API]
    API --> DB[(Postgres)]
    API --> Runtime[Agent Runtime]
    Runtime --> DB
    Runtime --> Providers[LLM Providers]
    Runtime --> Tools[Tool Registry]
    Runtime --> Memory[Memory Store]
    Runtime --> Evals[Eval Engine]

    Providers --> OpenAI[OpenAI Adapter]
    Providers --> Anthropic[Anthropic Adapter]
    Providers --> Mock[Mock Adapter]

    Memory --> Buffer[Buffer Memory]
    Memory --> Vector[(pgvector / future vector DB)]

    Web <-->|SSE or WebSocket trace stream| API
```

## 4. Core components

## 4.1 Web app

Responsibilities:

- Render project dashboard.
- Render visual builder canvas.
- Edit node configuration.
- Validate graph client-side for quick feedback.
- Save graph versions.
- Start runs.
- Stream trace events.
- Render trace viewer.
- Render comparison view.

The web app should never execute agent logic. It only edits configuration and displays runtime output.

## 4.2 Orchestration API

Responsibilities:

- Own HTTP/SSE API contracts.
- Authenticate user or use MVP default user.
- Validate request payloads.
- Persist projects, agents, graph versions, runs, trace events, evals.
- Start runtime execution.
- Stream trace events to subscribers.
- Provide comparison data.

The API should call the runtime package through a stable interface. It should not embed provider-specific model logic in route handlers.

## 4.3 Agent runtime

Responsibilities:

- Accept a validated `AgentGraph`, input payload, and execution context.
- Create trace events through a callback or event sink.
- Resolve model provider adapter.
- Resolve tools from registry.
- Resolve memory strategy.
- Execute graph in a deterministic MVP flow.
- Return final output and metrics.

For MVP, the runtime does not need a generic graph engine that can execute arbitrary cycles. It can support a constrained graph shape and grow later.

## 4.4 Provider adapter layer

Responsibilities:

- Normalize requests to different LLM providers.
- Normalize responses into a common shape.
- Report token usage and latency.
- Support tool/function calling where available.
- Provide a mock adapter for tests.

Provider interface example:

```ts
export interface ModelAdapter {
  id: string;
  listModels(): Promise<ModelDescriptor[]>;
  complete(request: ModelRequest): Promise<ModelResponse>;
}
```

## 4.5 Tool registry

Responsibilities:

- Register tools with stable IDs.
- Validate tool input against schema.
- Execute tool with timeout and safety controls.
- Emit trace events before and after execution.
- Redact secrets from persisted payloads.

MVP tool interface:

```ts
export interface AgentTool<TInput = unknown, TOutput = unknown> {
  id: string;
  name: string;
  description: string;
  inputSchema: JsonSchema;
  execute(input: TInput, context: ToolExecutionContext): Promise<TOutput>;
}
```

## 4.6 Memory manager

Responsibilities:

- Load memory context before LLM request.
- Write memory after completion if configured.
- Emit trace events for reads/writes.

MVP strategies:

- `none`: returns no context.
- `buffer_window`: loads recent messages or run summaries from the same project/agent.
- `simple_vector`: optional future enhancement.

## 4.7 Eval engine

Responsibilities:

- Run deterministic checks.
- Store manual user ratings.
- Optionally run LLM-as-judge.
- Attach eval results to run.

MVP should support deterministic evals and manual rating first.

## 5. Run lifecycle

```mermaid
sequenceDiagram
    participant U as User
    participant W as Web App
    participant A as API
    participant D as Postgres
    participant R as Runtime
    participant M as Model Adapter
    participant T as Tool Registry
    participant E as Eval Engine

    U->>W: Click Run
    W->>A: POST /runs {agentVersionId, input}
    A->>D: Create run(status=queued, graphSnapshot)
    A-->>W: 202 {runId, streamUrl}
    W->>A: Subscribe to /runs/:id/events
    A->>D: Update run(status=running)
    A->>R: execute(graphSnapshot, input, eventSink)
    R->>A: emit run.started
    A->>D: Insert trace event
    A-->>W: stream trace event
    R->>R: Validate execution plan
    R->>A: emit graph.validated
    R->>R: Memory read if configured
    R->>M: complete(model request)
    M-->>R: model response / tool calls
    alt tool call requested
        R->>T: execute tool(args)
        T-->>R: tool result
        R->>M: complete(with tool result)
        M-->>R: final response
    end
    R->>E: run evals
    E-->>R: eval results
    R->>A: emit run.completed
    A->>D: Save final output, metrics, evals
    A-->>W: stream completed event
```

## 6. Runtime execution model

## 6.1 MVP graph constraints

To keep execution predictable, enforce these constraints:

- Exactly one Input node.
- Exactly one LLM node.
- Exactly one Output node.
- Zero or one Memory node.
- Zero to many Tool nodes.
- No cycles in MVP.
- Tool nodes are not executed by graph traversal alone; they become available to the LLM when connected or enabled.
- Memory node modifies context, not control flow.

## 6.2 Execution stages

```mermaid
stateDiagram-v2
    [*] --> Queued
    Queued --> Running
    Running --> ValidateGraph
    ValidateGraph --> ReadMemory
    ReadMemory --> BuildModelRequest
    BuildModelRequest --> CallModel
    CallModel --> ExecuteTools: tool_calls present
    ExecuteTools --> CallModel: send tool results
    CallModel --> FormatOutput: final response
    FormatOutput --> RunEvals
    RunEvals --> Completed

    ValidateGraph --> Failed: invalid graph
    ReadMemory --> Failed: memory error
    CallModel --> Failed: provider error
    ExecuteTools --> Failed: tool error
    FormatOutput --> Failed: output validation error
    RunEvals --> Completed: eval optional failure recorded
    Running --> Canceled
    Failed --> [*]
    Completed --> [*]
    Canceled --> [*]
```

## 7. Data model

```mermaid
erDiagram
    WORKSPACE ||--o{ PROJECT : owns
    PROJECT ||--o{ AGENT : contains
    AGENT ||--o{ AGENT_VERSION : versions
    AGENT_VERSION ||--o{ RUN : executed_as
    RUN ||--o{ TRACE_EVENT : records
    RUN ||--o{ EVAL_RESULT : evaluated_by
    RUN ||--o{ RUN_ARTIFACT : produces
    PROJECT ||--o{ MEMORY_ITEM : stores

    WORKSPACE {
        string id PK
        string name
        datetime createdAt
        datetime updatedAt
    }

    PROJECT {
        string id PK
        string workspaceId FK
        string name
        string description
        datetime createdAt
        datetime updatedAt
    }

    AGENT {
        string id PK
        string projectId FK
        string name
        string description
        string currentVersionId
        datetime createdAt
        datetime updatedAt
    }

    AGENT_VERSION {
        string id PK
        string agentId FK
        int versionNumber
        json graph
        json layout
        string createdByUserId
        datetime createdAt
    }

    RUN {
        string id PK
        string projectId FK
        string agentId FK
        string agentVersionId FK
        string status
        json input
        json graphSnapshot
        json finalOutput
        json metrics
        datetime startedAt
        datetime completedAt
        datetime createdAt
    }

    TRACE_EVENT {
        string id PK
        string runId FK
        int sequence
        string type
        string nodeId
        json payload
        int durationMs
        datetime timestamp
    }

    EVAL_RESULT {
        string id PK
        string runId FK
        string evalType
        float score
        string label
        string comment
        json metadata
        datetime createdAt
    }

    MEMORY_ITEM {
        string id PK
        string projectId FK
        string agentId FK
        string namespace
        string content
        json metadata
        vector embedding
        datetime createdAt
    }
```

## 8. Agent graph schema

The graph schema should be shared between frontend, API, and runtime.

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

export type AgentNode =
  | InputNode
  | LlmNode
  | ToolNode
  | MemoryNode
  | OutputNode;

export type AgentEdge = {
  id: string;
  source: string;
  target: string;
  label?: string;
};
```

Each node should have:

```ts
export type BaseNode<TType extends string, TConfig> = {
  id: string;
  type: TType;
  label: string;
  config: TConfig;
  position?: { x: number; y: number }; // frontend layout only; runtime can ignore
};
```

Use Zod or another runtime validator. Compile-time TypeScript types are not enough because graph JSON will be loaded from the database.

## 9. Trace event schema

```ts
export type TraceEvent = {
  id: string;
  runId: string;
  sequence: number;
  type: TraceEventType;
  nodeId?: string;
  timestamp: string;
  durationMs?: number;
  payload: Record<string, unknown>;
};
```

Recommended event payload rules:

- Include `provider`, `model`, `toolId`, `memoryStrategy`, or `evalType` when relevant.
- Include `requestPreview` and `responsePreview` instead of full raw payload when data can be large.
- Include full tool arguments only after secret redaction.
- Include `errorCode`, `message`, and `debugHint` for failures.
- Never include provider API keys.
- Never include hidden chain-of-thought.

## 10. API design

## 10.1 Projects

```http
GET /api/projects
POST /api/projects
GET /api/projects/:projectId
PATCH /api/projects/:projectId
DELETE /api/projects/:projectId
```

## 10.2 Agents and versions

```http
GET /api/projects/:projectId/agents
POST /api/projects/:projectId/agents
GET /api/agents/:agentId
PATCH /api/agents/:agentId
POST /api/agents/:agentId/versions
GET /api/agents/:agentId/versions
GET /api/agent-versions/:versionId
```

## 10.3 Graph validation

```http
POST /api/graphs/validate
```

Request:

```json
{
  "graph": {},
  "mode": "save|run"
}
```

Response:

```json
{
  "valid": true,
  "errors": [],
  "warnings": []
}
```

## 10.4 Runs

```http
POST /api/runs
GET /api/runs/:runId
GET /api/runs/:runId/events
GET /api/runs/:runId/events/stream
POST /api/runs/:runId/cancel
```

Run creation request:

```json
{
  "projectId": "project_123",
  "agentId": "agent_123",
  "agentVersionId": "version_123",
  "input": {
    "prompt": "Answer this customer support ticket...",
    "variables": {}
  }
}
```

Run creation response:

```json
{
  "runId": "run_123",
  "status": "queued",
  "streamUrl": "/api/runs/run_123/events/stream"
}
```

## 10.5 Eval results

```http
POST /api/runs/:runId/evals/manual
GET /api/runs/:runId/evals
```

Manual rating request:

```json
{
  "label": "pass",
  "score": 1,
  "comment": "Correct answer with acceptable tone."
}
```

## 10.6 Comparisons

```http
GET /api/compare/runs?leftRunId=run_a&rightRunId=run_b
```

Response should include:

- run metadata
- graph config differences
- final output comparison
- metrics comparison
- eval comparison
- trace summary comparison

## 11. Comparison engine

For MVP, comparison can be computed server-side on request.

Comparison dimensions:

1. **Configuration differences**
   - provider/model
   - temperature
   - system prompt hash or diff
   - tools enabled
   - memory strategy

2. **Output differences**
   - final text side by side
   - structured JSON diff if applicable

3. **Metric differences**
   - latency
   - token usage
   - estimated cost
   - number of tool calls
   - number of errors

4. **Eval differences**
   - manual rating
   - deterministic score
   - judge score if available

5. **Trace differences**
   - event count by type
   - failed node/event
   - longest step
   - tool call differences

## 12. Persistence strategy

## 12.1 Store graph versions as snapshots

When a user saves a graph, create an `AgentVersion`.

When a user starts a run, copy the graph into `Run.graphSnapshot`.

Why:

- Runs stay reproducible after graph edits.
- Comparisons remain meaningful.
- Future experiment matrices can pin versions.

## 12.2 Store traces append-only

Trace events should be inserted, not updated. If an event needs correction, insert another event.

Use `(runId, sequence)` unique constraint to preserve order.

## 12.3 Store metrics in run row and trace events

The final run row should contain aggregate metrics for easy listing. Detailed metrics can live in trace events.

Example aggregate metrics:

```json
{
  "latencyMs": 4210,
  "inputTokens": 1100,
  "outputTokens": 350,
  "toolCallCount": 2,
  "estimatedCostUsd": 0.0142
}
```

## 13. Runtime event sink

The runtime should not know whether events are being saved to Postgres, streamed to the browser, or printed in tests.

Use an event sink abstraction:

```ts
export interface TraceEventSink {
  emit(event: Omit<TraceEvent, "id" | "runId" | "sequence" | "timestamp">): Promise<void>;
}
```

The API layer can implement this sink to:

1. Add run ID.
2. Assign sequence number.
3. Insert into database.
4. Publish to SSE/WebSocket subscribers.

## 14. Security and safety

## 14.1 Secret handling

- Store provider API keys in environment variables or encrypted workspace settings.
- Never send API keys to the browser.
- Never store API keys in graph JSON.
- Redact secrets from trace events and errors.

## 14.2 Tool execution controls

- Add timeouts to every tool.
- Add domain allowlists for network tools.
- Validate tool inputs with schemas.
- Prevent arbitrary code execution in MVP unless sandboxing is implemented.

## 14.3 Model output safety

- Treat model outputs as untrusted text.
- Escape rendered markdown where needed.
- Validate structured outputs before storing as trusted JSON.

## 14.4 Chain-of-thought handling

Do not request, store, or display hidden chain-of-thought. Instead, traces should show:

- messages sent and received, within privacy limits
- tool calls
- tool results
- safe reasoning summaries if generated explicitly
- metrics
- eval rationales as concise summaries

## 15. Error handling

Every error should become a trace event and an API response.

Recommended error fields:

```ts
export type RuntimeErrorPayload = {
  errorCode: string;
  message: string;
  nodeId?: string;
  provider?: string;
  toolId?: string;
  debugHint?: string;
  retryable: boolean;
};
```

Examples:

- `GRAPH_INVALID`
- `MODEL_PROVIDER_NOT_CONFIGURED`
- `MODEL_TIMEOUT`
- `TOOL_SCHEMA_INVALID`
- `TOOL_TIMEOUT`
- `MEMORY_READ_FAILED`
- `OUTPUT_SCHEMA_MISMATCH`

## 16. Testing strategy

## 16.1 Unit tests

- Graph schema validation.
- Node config validation.
- Provider adapter normalization.
- Tool input validation.
- Memory strategy behavior.
- Cost estimation.
- Comparison diff logic.

## 16.2 Integration tests

- Create project -> create agent -> save version -> start run -> receive trace -> complete run.
- Failed provider call creates `run.failed` event.
- Tool call creates requested/completed events.
- Comparison endpoint returns expected differences.

## 16.3 Frontend tests

- Canvas can add nodes and save graph.
- Invalid graph shows validation errors.
- Run button creates run and opens trace drawer.
- Trace events render in order.
- Comparison view shows side-by-side output and metrics.

## 16.4 Mock provider tests

The mock provider is critical. It allows deterministic tests without real LLM calls.

Mock scenarios:

- simple completion
- tool call requested
- invalid JSON output
- provider timeout
- high token usage
- empty output

## 17. Deployment model for MVP

A simple deployment can use:

- one web/API Node process
- one Postgres database
- environment variables for provider keys
- no separate worker initially

When scaling:

- move runtime execution to worker service
- add Redis queue
- add object storage for artifacts
- add vector DB or pgvector
- add auth provider

## 18. Architecture decisions to document later

Create Architecture Decision Records when deciding:

1. Fastify vs Next.js API routes.
2. Prisma vs Drizzle.
3. SSE vs WebSocket.
4. In-process runs vs background queue.
5. pgvector vs external vector DB.
6. Provider adapters to support first.
7. How much graph flexibility to allow before a true DAG runtime is needed.

## 19. Coding-agent implementation sequence

1. Create shared graph and trace schemas.
2. Implement graph validation.
3. Implement database schema and migrations.
4. Implement mock provider adapter.
5. Implement runtime with Input -> LLM -> Output.
6. Add tool registry and one calculator tool.
7. Add memory strategy `none`, then `buffer_window`.
8. Implement run API and trace event sink.
9. Implement SSE trace streaming.
10. Implement frontend canvas and save graph.
11. Implement run drawer and trace viewer.
12. Implement manual eval.
13. Implement two-run comparison.
14. Polish UI and onboarding.

## 20. Architecture quality bar

The system is ready for MVP when:

- a graph can be saved, validated, and run end-to-end
- every run has a reproducible snapshot
- trace events stream and persist
- failures are visible in the trace viewer
- two runs can be compared accurately
- mock provider tests pass without external APIs
- provider secrets never appear in frontend payloads or trace records

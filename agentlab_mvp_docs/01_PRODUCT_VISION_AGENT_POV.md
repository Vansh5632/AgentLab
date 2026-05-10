# AgentLab Product Vision — Coding Agent POV

**Related docs:** [Index](./00_INDEX.md), [Architecture](./02_SYSTEM_DESIGN_ARCHITECTURE.md), [Repo Structure](./03_REPO_STRUCTURE.md), [Frontend Design](./04_FRONTEND_DESIGN_DOC.md), [Implementation Playbook](./05_AGENT_IMPLEMENTATION_BRAINSTORMING_PLAYBOOK.md)

## 1. Product summary

AgentLab is a visual experimentation environment for AI agents. It helps builders assemble an agent from interchangeable parts, run it in a controlled way, inspect what happened, and compare variations before shipping.

The core product promise is:

> Build agents like you would run a lab experiment: change one component, run the same task, inspect the trace, compare the result, and keep the winning configuration.

From a coding agent's perspective, AgentLab is not just a UI. It is a configuration system, execution runtime, trace recorder, and comparison layer. Every feature should make it easier to answer one question:

> Which agent configuration works best for this task, and why?

## 2. MVP definition

The MVP should prove that visual agent experimentation is valuable without implementing the full enterprise platform.

### Must build for MVP

1. **Project workspace**
   - A user can create or open a project.
   - A project contains agent graphs, runs, and comparisons.
   - For MVP, a single default user/workspace is acceptable if auth is not ready.

2. **Visual agent builder**
   - Canvas-based builder using nodes and edges.
   - Supported node types:
     - Input node
     - LLM node
     - Tool node
     - Memory node
     - Output node
   - User can add, remove, connect, and configure nodes.
   - The canvas serializes into an `AgentGraph` object.

3. **Agent graph validation**
   - The graph must be validated before execution.
   - Validation catches missing required fields, disconnected required nodes, unsupported edge patterns, invalid tool schemas, and missing model provider settings.
   - Validation results should be shown in the UI and returned by the API.

4. **Single-agent run execution**
   - A user can run one graph against one input prompt/task.
   - Runtime executes the graph in a deterministic order for MVP.
   - Runtime streams trace events while the run is active.
   - Runtime stores a snapshot of the graph used for that run.

5. **Trace viewer**
   - User can inspect observable execution steps:
     - run started
     - input received
     - model request created
     - model response received
     - tool call requested
     - tool result returned
     - memory read/write
     - output produced
     - evaluation completed
     - run failed or completed
   - The trace should not display private hidden chain-of-thought. It should display safe summaries, tool calls, messages, token usage, latency, and errors.

6. **Manual run comparison**
   - User can select two runs from the same project or agent and compare:
     - final output
     - model used
     - tools enabled
     - memory strategy
     - latency
     - token usage
     - estimated cost
     - basic eval score
     - trace timeline differences

7. **Basic evaluation framework**
   - Include at least one built-in eval: user rating or pass/fail.
   - Include optional LLM-as-judge only if provider setup is complete.
   - Store eval results with the run.

8. **Provider and tool registry**
   - Model provider registry supports at least:
     - one real LLM provider adapter
     - one mock adapter for tests and local demos
   - Tool registry supports at least:
     - calculator tool
     - mock search or HTTP request tool with allowlist controls
     - custom tool schema placeholder for future work

### Should build if time allows

1. Save graph versions.
2. Duplicate/fork an agent graph.
3. Export a graph config as JSON.
4. Basic result dashboard for recent runs.
5. Cost estimate by provider/model.

### Do not build yet

1. Full matrix experiment runner.
2. Multi-agent orchestration.
3. Team comments and permissions.
4. Marketplace.
5. GitHub integration.
6. CI/CD regression testing.
7. Production deployment of agent configs.
8. Enterprise audit/compliance workflows.

These can be represented as disabled navigation items or roadmap hints, but should not consume MVP engineering effort.

## 3. Primary personas

### AI engineer

Needs controlled experiments. Wants to isolate whether model, prompt, tool, or memory changed performance. Cares about trace accuracy, reproducibility, cost, latency, and config versioning.

### Product builder

Needs to prototype agent behavior without writing much infrastructure code. Wants visual configuration, easy run buttons, understandable traces, and simple comparison.

### Researcher

Needs repeatability. Wants to compare architecture variations, keep immutable run history, and export artifacts.

### Startup founder

Needs a fast way to find a cheaper configuration that still meets the quality bar. Wants cost/latency comparison and evidence before shipping.

## 4. Product mental model

AgentLab has five core concepts.

### 4.1 Project

A project groups related agent experiments. Example: "Customer Support Agent".

Implementation notes:

- A project owns agents, runs, evals, files, and settings.
- MVP can assume one workspace but should keep `workspaceId` nullable or defaulted so the schema can grow later.
- URLs should be project-scoped where possible: `/projects/:projectId/...`.

### 4.2 Agent graph

An agent graph is the serialized configuration created by the visual builder.

It contains:

- Nodes
- Edges
- Node-specific config
- Graph metadata
- Version metadata

The graph is not the runtime itself. The runtime reads the graph and executes it.

Implementation notes:

- Store graph JSON as validated schema, not arbitrary UI state.
- Keep React Flow layout data separate from runtime config when possible.
- Every run must store an immutable `graphSnapshot` so old runs remain reproducible after the graph changes.

### 4.3 Run

A run is one execution of one graph snapshot against one task input.

A run has:

- status: queued, running, completed, failed, canceled
- input payload
- graph snapshot
- trace events
- metrics
- final output
- eval results

Implementation notes:

- A run should never depend on the current graph after it starts.
- The frontend should stream updates through WebSocket or Server-Sent Events.
- Failures are first-class trace events, not just server logs.

### 4.4 Trace

A trace is an ordered event log that explains what the runtime observed.

Trace events should answer:

- What happened?
- When did it happen?
- Which node caused it?
- What input/output was involved?
- How long did it take?
- How many tokens or tool calls were used?
- Did it fail?

Implementation notes:

- Append-only trace events are easier to debug and compare than one mutable blob.
- Do not store hidden chain-of-thought. Store observable messages, safe reasoning summaries, tool arguments/results, and metrics.
- Redact secrets before trace persistence.

### 4.5 Comparison

A comparison is a view over two or more runs.

MVP only needs two-run manual comparison. Later versions can compare a matrix of variants.

Implementation notes:

- Comparison can be computed on read; it does not need a complex table for MVP.
- Persisting a `Comparison` record is useful if users can save/share reports.

## 5. Feature details

## 5.1 Visual Agent Builder

### User goal

Create an agent configuration by connecting building blocks instead of writing code.

### MVP behavior

The user sees a canvas with a default graph:

```text
Input -> LLM -> Output
```

The user can add optional Tool and Memory nodes:

```text
Input -> Memory -> LLM -> Tool -> LLM -> Output
```

For MVP, the runtime can simplify execution:

1. Read input.
2. Load memory context if connected.
3. Build LLM request.
4. Allow model to request registered tools.
5. Execute allowed tool calls.
6. Ask model for final output if tool calls occurred.
7. Format output.
8. Save trace and metrics.

### Node types

#### Input node

Purpose: defines what the run receives.

Fields:

- `label`
- `inputMode`: manual text, sample task, JSON payload
- `defaultPrompt`
- `variables` for templating, optional

Validation:

- Must exist exactly once in MVP.
- Must connect to an LLM node, directly or through a Memory node.

#### LLM node

Purpose: configures model behavior.

Fields:

- `provider`: openai, anthropic, mock, etc.
- `model`
- `systemPrompt`
- `temperature`
- `maxTokens`
- `toolChoice`: auto, none, required
- `timeoutMs`

Validation:

- Must exist exactly once in MVP.
- Provider and model are required.
- Temperature must be within provider limits.
- System prompt can be empty but should be explicitly stored.

#### Tool node

Purpose: makes one or more tools available to the LLM node.

Fields:

- `toolId`
- `toolName`
- `description`
- `jsonSchema`
- `enabled`
- `timeoutMs`
- `safetyPolicy`: allowlist, rate limits, secret redaction behavior

Validation:

- Tool schema must be valid JSON Schema.
- Tool must be registered in the backend registry.
- External network tools must respect allowlists.

#### Memory node

Purpose: controls what context the agent remembers.

MVP memory strategies:

1. `none`
2. `buffer_window`
3. `simple_vector` if pgvector or a vector DB is available

Fields:

- `strategy`
- `windowSize`
- `namespace`
- `topK`
- `similarityThreshold`
- `writePolicy`: never, final_output, all_messages

Validation:

- Optional.
- If vector strategy is selected, embedding provider settings must exist.

#### Output node

Purpose: defines final output format and eval trigger.

Fields:

- `format`: markdown, plain_text, json
- `jsonSchema`, optional
- `evalTemplateId`, optional
- `saveAsArtifact`, boolean

Validation:

- Must exist exactly once in MVP.
- Must be reachable from LLM node.
- If format is JSON, schema should be provided for structured validation.

### Acceptance criteria

- User can create a valid graph and save it.
- Invalid graphs show human-readable validation errors.
- Graph layout persists after refresh.
- The saved graph can be executed by the runtime without depending on frontend-only objects.
- Adding a node updates the serialized graph correctly.

## 5.2 Experiment Runner

### Product vision

The full product should run matrix experiments across model/tool/memory variants. This is one of AgentLab's major differentiators.

Example:

```text
Models: GPT-4o, Claude Sonnet, Gemini Flash
Tools: web_search on/off
Memory: none, buffer, vector
Tasks: 100 support tickets
```

The system should run combinations and rank results by quality, cost, and latency.

### MVP behavior

Do not build full matrix execution yet. Instead:

- Let the user duplicate a graph manually.
- Let the user change model/tool/memory config.
- Let the user run both configurations against the same input.
- Let the user compare the two runs.

This proves the core loop without a complex scheduler.

### Acceptance criteria

- User can run configuration A and configuration B.
- User can compare results side by side.
- The UI makes the variant differences visible.
- Runtime stores enough metadata to support future matrix experiments.

## 5.3 Run Traces and Observability

### User goal

Understand what the agent did and why the output changed.

### Trace event types

Minimum event taxonomy:

- `run.created`
- `run.started`
- `graph.validated`
- `node.started`
- `node.completed`
- `llm.requested`
- `llm.completed`
- `tool.requested`
- `tool.completed`
- `memory.read`
- `memory.write`
- `eval.started`
- `eval.completed`
- `run.completed`
- `run.failed`
- `run.canceled`

### Trace viewer behavior

- Timeline ordered by timestamp and sequence number.
- Filter by event type.
- Expand event for payload details.
- Show duration badges where possible.
- Show redacted payloads, not raw secrets.
- Link each event to the related graph node.

### Acceptance criteria

- Trace events stream while a run is active.
- Refreshing the page still shows past trace events.
- Failed runs show the exact node/event that failed.
- Sensitive keys are never stored in trace payloads.

## 5.4 Evaluation Framework

### User goal

Attach a score or judgment to a run so comparisons are not purely subjective.

### MVP evals

1. Manual rating:
   - pass/fail
   - 1 to 5 stars
   - comment

2. Basic deterministic checks:
   - output is non-empty
   - output matches JSON schema
   - output contains required terms
   - latency under threshold
   - cost under threshold

3. Optional LLM judge:
   - only if provider settings exist
   - judge prompt must be saved
   - judge result must include rationale summary, not hidden reasoning

### Acceptance criteria

- Each run can have zero or more eval results.
- Comparison view can sort or highlight by eval result.
- Eval definitions are versioned or snapshotted.

## 5.5 Team Collaboration

### Product vision

Long term, users should fork configs, comment on traces, share reports, and manage roles.

### MVP behavior

Do not implement full collaboration. Design schemas with future team support:

- `workspaceId`
- `createdByUserId`
- `updatedByUserId`
- optional `visibility`

A single local user is enough for MVP.

## 6. Main user flows

### Flow A: Build and run first agent

1. User opens a project.
2. User clicks "New Agent".
3. Default graph appears: Input -> LLM -> Output.
4. User selects provider/model.
5. User writes a system prompt.
6. User enters a task.
7. User clicks "Run".
8. Run drawer opens with live trace.
9. Final output appears.
10. User gives manual rating.

### Flow B: Test a variant

1. User duplicates an agent graph or edits config.
2. User changes model or memory strategy.
3. User runs the same input.
4. User opens comparison view.
5. User sees output, cost, latency, and trace differences.
6. User promotes the better graph version.

### Flow C: Debug a failed run

1. User runs an agent.
2. Runtime fails at tool execution.
3. Trace viewer highlights `tool.failed` or `run.failed`.
4. User expands event payload.
5. UI shows tool args, sanitized error, duration, and affected node.
6. User fixes tool config and reruns.

## 7. Core entities

### Project

Represents a product/work area.

Key fields:

- `id`
- `workspaceId`
- `name`
- `description`
- `createdAt`
- `updatedAt`

### Agent

Represents a named agent configuration family.

Key fields:

- `id`
- `projectId`
- `name`
- `description`
- `currentVersionId`
- `createdAt`
- `updatedAt`

### AgentVersion

Immutable or semi-immutable saved graph version.

Key fields:

- `id`
- `agentId`
- `versionNumber`
- `graph`
- `layout`
- `createdAt`
- `createdByUserId`

### Run

One execution.

Key fields:

- `id`
- `projectId`
- `agentId`
- `agentVersionId`
- `status`
- `input`
- `graphSnapshot`
- `startedAt`
- `completedAt`
- `finalOutput`
- `metrics`

### TraceEvent

Append-only event.

Key fields:

- `id`
- `runId`
- `sequence`
- `type`
- `nodeId`
- `timestamp`
- `payload`
- `durationMs`

### EvalResult

Evaluation attached to a run.

Key fields:

- `id`
- `runId`
- `evalType`
- `score`
- `label`
- `comment`
- `metadata`

## 8. MVP product quality bar

AgentLab feels useful when:

- A builder can create and run an agent in less than five minutes.
- The trace explains a failed run without checking server logs.
- Comparing two runs reveals clear differences in model, tools, memory, cost, latency, and output.
- The same graph and input can be rerun reproducibly.
- The UI feels like a lab bench: visual, precise, and data-rich.

## 9. Engineering risks

### Risk: overbuilding experiment automation

Mitigation: MVP implements manual comparison, not full matrix runner.

### Risk: graph editor becomes runtime logic

Mitigation: separate UI layout state from validated runtime graph schema.

### Risk: traces leak secrets or hidden reasoning

Mitigation: redact secrets and avoid storing private chain-of-thought. Store safe summaries and observable events.

### Risk: provider integrations block demo

Mitigation: implement a mock model provider first. Real provider can be added after runtime contracts are stable.

### Risk: memory features become complex

Mitigation: ship `none` and `buffer_window` first. Add vector memory only after run execution and trace storage are working.

## 10. Success metrics for MVP

Measure product and engineering success through:

- time to first successful run
- number of completed runs per project
- number of run comparisons created
- number of failed runs debugged through trace viewer
- average latency per run
- estimated cost per run
- percentage of runs with eval results
- user-rated usefulness of comparison view

## 11. Implementation notes for coding agents

When implementing any AgentLab feature:

1. Start from the domain schema.
2. Decide whether the feature changes graph config, runtime behavior, trace display, or comparison logic.
3. Add validation before UI polish.
4. Add trace events for every runtime side effect.
5. Add tests using the mock model provider.
6. Keep provider-specific logic behind adapter interfaces.
7. Store immutable snapshots for anything that affects reproducibility.
8. Use the [Implementation Playbook](./05_AGENT_IMPLEMENTATION_BRAINSTORMING_PLAYBOOK.md) before starting a new feature.

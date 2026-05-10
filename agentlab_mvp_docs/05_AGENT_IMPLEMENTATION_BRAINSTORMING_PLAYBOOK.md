# AgentLab New Feature Brainstorming and Implementation Playbook

**Related docs:** [Index](./00_INDEX.md), [Product Vision](./01_PRODUCT_VISION_AGENT_POV.md), [Architecture](./02_SYSTEM_DESIGN_ARCHITECTURE.md), [Repo Structure](./03_REPO_STRUCTURE.md), [Frontend Design](./04_FRONTEND_DESIGN_DOC.md)

## 1. Purpose

This playbook tells a coding agent how to think before implementing any new AgentLab feature. AgentLab has interconnected layers: visual graph editing, runtime execution, traces, persistence, comparison, and evals. A small feature in one layer often affects several others.

Use this playbook to avoid shallow implementation that only updates the UI or only updates the backend.

## 2. First principle

Every new feature should improve at least one part of the core experimentation loop:

```text
Build -> Run -> Observe -> Compare -> Decide
```

If a feature does not support this loop, it is probably not MVP-critical.

## 3. Required reading before implementation

Before starting a feature, identify which docs matter:

- Product behavior: [Product Vision](./01_PRODUCT_VISION_AGENT_POV.md)
- Runtime/API/storage impact: [Architecture](./02_SYSTEM_DESIGN_ARCHITECTURE.md)
- File placement: [Repo Structure](./03_REPO_STRUCTURE.md)
- UX behavior: [Frontend Design](./04_FRONTEND_DESIGN_DOC.md)

## 4. Feature classification

Classify the feature into one or more buckets.

| Bucket | Examples | Likely affected packages |
|---|---|---|
| Graph schema | new node type, new node field, edge rule | `packages/domain`, `apps/web`, `packages/runtime` |
| Runtime behavior | tool execution, model call, memory read | `packages/runtime`, `packages/tools`, `packages/providers`, `packages/memory` |
| Trace behavior | new event type, event details, filtering | `packages/domain`, `packages/runtime`, `apps/api`, `apps/web` |
| Persistence | new table, new run field, saved report | `packages/db`, `apps/api`, `packages/domain` |
| UI interaction | canvas action, config panel, drawer, comparison | `apps/web`, `packages/ui`, `packages/domain` |
| Evaluation | new eval template, judge scoring | `packages/evals`, `packages/runtime`, `apps/api`, `apps/web` |
| Comparison | new diff dimension, winner logic | `apps/api`, `packages/domain`, `apps/web` |
| Provider integration | OpenAI/Anthropic/local model support | `packages/providers`, `packages/runtime`, settings UI |
| Tool integration | calculator/search/custom API tool | `packages/tools`, `packages/runtime`, builder UI |
| Security/safety | secret redaction, tool allowlist, auth | `apps/api`, `packages/tools`, `packages/db`, `apps/web` |

## 5. Brainstorming checklist

For every feature, answer these questions before coding.

### 5.1 User value

- What user problem does this solve?
- Which persona benefits most?
- Does it help build, run, observe, compare, or decide?
- What is the smallest useful version?
- What can be deferred?

### 5.2 MVP scope

- Is this required for the MVP loop?
- Can it be represented as a placeholder or disabled future feature?
- Does it introduce a dependency that could delay the MVP?
- Can a mock version prove the concept?

### 5.3 Domain model impact

- Does the feature need a new entity?
- Does it change `AgentGraph`?
- Does it change node config?
- Does it need a new trace event type?
- Does it need immutable snapshot behavior?
- Does it affect graph validation?

### 5.4 Runtime impact

- Does execution behavior change?
- Which runtime stage is affected?
- Does it need provider/tool/memory/eval dependencies?
- What trace events should be emitted?
- What happens on failure?
- Is it deterministic enough to test with the mock provider?

### 5.5 API impact

- Is a new endpoint needed?
- Can an existing endpoint be extended safely?
- What request and response schemas are needed?
- What errors should be returned?
- Does it need streaming updates?

### 5.6 Database impact

- Is a migration needed?
- Can the data live in JSONB for MVP?
- Is the data part of a reproducibility snapshot?
- Does old run history need to remain readable?
- Are indexes needed?

### 5.7 Frontend impact

- Which screen changes?
- Is there a new component?
- Does the node config panel change?
- Does the trace viewer change?
- Does the comparison page change?
- What empty/loading/error states are needed?
- Does it work in the demo project?

### 5.8 Security and privacy impact

- Could secrets be exposed?
- Could model output be rendered unsafely?
- Could a tool access unapproved network or files?
- Should trace payloads be redacted?
- Should data be hidden from frontend?

### 5.9 Testing impact

- What unit tests are needed?
- What integration test proves the full flow?
- Does the mock provider need a new scenario?
- Does frontend need interaction tests?
- What failure case must be tested?

## 6. Implementation template

Use this template when planning a feature.

```md
# Feature: <name>

## Goal
<What user problem this solves.>

## MVP behavior
<Smallest useful behavior.>

## Non-goals
<What will not be built now.>

## User flow
1. ...
2. ...
3. ...

## Domain changes
- Schemas:
- New fields:
- Validation rules:
- Trace events:

## Runtime changes
- Affected stages:
- New dependencies:
- Failure handling:
- Metrics:

## API changes
- Endpoint:
- Request:
- Response:
- Errors:

## DB changes
- Tables/columns:
- Migration:
- Indexes:

## Frontend changes
- Screens:
- Components:
- States:
- Accessibility:

## Tests
- Unit:
- Integration:
- Frontend:
- Mock scenarios:

## Rollout
- Feature flag:
- Demo data:
- Docs update:
```

## 7. Example brainstorm: adding a new model provider

### Goal

Let users run the same graph using a new LLM provider.

### MVP behavior

- Provider appears in LLM node provider dropdown.
- User selects provider and model.
- Runtime calls provider through adapter.
- Trace shows provider/model and token usage.
- Comparison can show provider/model difference.

### Non-goals

- Fine-tuned models.
- Complex provider-specific settings.
- Streaming model tokens if trace streaming is not ready for token chunks.

### Domain changes

- Add provider enum or registry item.
- Add model descriptors.
- Ensure LLM node config supports provider-specific optional fields without breaking schema.

### Runtime changes

- Implement adapter in `packages/providers`.
- Register adapter.
- Normalize response to `ModelResponse`.
- Estimate cost if pricing known.
- Emit `llm.requested` and `llm.completed` with provider/model.

### API changes

- Update provider list endpoint.
- Add settings validation if provider requires API key.

### Frontend changes

- Provider dropdown shows new provider.
- Model dropdown loads provider models.
- Warning if provider key missing.

### Tests

- Adapter unit tests with mocked SDK response.
- Runtime integration test selecting provider.
- UI test provider appears.

## 8. Example brainstorm: adding vector memory

### Goal

Let users compare no memory vs retrieval memory on the same task.

### MVP behavior

- Memory node includes `simple_vector` strategy.
- User configures namespace and top K.
- Runtime retrieves relevant memory before LLM call.
- Trace shows memory read count and previews.
- Runtime can write final output summary to memory.

### Non-goals

- Complex graph memory.
- User-managed knowledge base UI.
- Multiple embedding providers.

### Domain changes

- Extend memory node config.
- Add validation requiring vector support to be enabled.

### Runtime changes

- Add memory strategy in `packages/memory`.
- Read before model request.
- Write after final output if configured.
- Emit `memory.read` and `memory.write`.

### DB changes

- Add `memory_items` table.
- Add vector column if using pgvector.
- Add indexes on project, agent, namespace.

### Frontend changes

- Add vector memory option.
- Show disabled state if backend does not support pgvector.
- Show retrieved memory in trace event.

### Tests

- Memory strategy unit test.
- Runtime integration test with fake memory store.
- Trace viewer renders memory event.

## 9. Example brainstorm: adding matrix experiment runner

### Goal

Automate running many graph variants across one or more tasks.

### MVP-friendly version

Do not build full matrix runner until manual comparison works. The first step can be a "Run same input again with variant" feature.

### Full behavior later

- User selects variables: models, tools, memory strategies.
- System creates run plan.
- Runs execute in queue.
- Results dashboard ranks variants.

### Domain changes

- `Experiment`
- `ExperimentVariant`
- `ExperimentTask`
- `ExperimentRun`

### Runtime changes

- No major runtime change if individual runs already work.
- Add scheduler/queue.

### API changes

- Experiment CRUD.
- Start experiment endpoint.
- Progress streaming.

### Frontend changes

- Matrix builder.
- Results table.
- Charts.

### Reason to defer

This feature depends on reliable run execution, traces, evals, and comparison. Building it too early risks overengineering.

## 10. Trace event brainstorming rules

Any runtime feature should ask:

1. What event marks the start?
2. What event marks success?
3. What event marks failure?
4. What payload helps debugging?
5. What payload must be redacted?
6. What node should the event link to?
7. What metric should be aggregated into the run?

Example for tool execution:

```text
tool.requested
  nodeId
  toolId
  argsPreview

tool.completed
  nodeId
  toolId
  resultPreview
  durationMs

tool.failed
  nodeId
  toolId
  errorCode
  message
  retryable
```

## 11. Graph node implementation path

When adding or changing a node type, update in this order:

1. `packages/domain`
   - node schema
   - default config
   - validation rules

2. `packages/test-utils`
   - graph factory updates

3. `packages/runtime`
   - execution plan support
   - runtime stage behavior
   - trace events

4. `apps/api`
   - validation endpoint if needed
   - save/load support if schema changed

5. `apps/web`
   - node renderer
   - config panel fields
   - palette item
   - validation messages

6. Tests
   - schema unit tests
   - runtime integration tests
   - frontend interaction tests

## 12. Provider implementation path

1. Add provider adapter type support if needed.
2. Implement adapter in `packages/providers/adapters`.
3. Add mock response fixtures.
4. Register provider.
5. Add model descriptors.
6. Add cost estimate if known.
7. Update provider endpoint.
8. Update LLM node dropdown.
9. Add tests.

## 13. Tool implementation path

1. Define tool name, description, and input schema.
2. Implement tool in `packages/tools/builtins`.
3. Add safety controls.
4. Register tool.
5. Add runtime tests with tool call scenario.
6. Update Tool node UI selector.
7. Update trace viewer rendering if special display is useful.

## 14. Eval implementation path

1. Define eval result schema.
2. Implement eval in `packages/evals`.
3. Add config fields if user-configurable.
4. Add runtime eval stage support.
5. Persist eval result.
6. Show eval in run detail and comparison.
7. Add tests.

## 15. Comparison implementation path

1. Decide what dimension is being compared.
2. Add data extraction function server-side.
3. Add response schema.
4. Add frontend panel/card.
5. Add neutral display for missing data.
6. Add tests with two run fixtures.

## 16. Error handling pattern

Every feature should produce useful errors.

Use this shape:

```ts
{
  errorCode: "TOOL_TIMEOUT",
  message: "Calculator tool exceeded timeout.",
  nodeId: "node_tool_1",
  debugHint: "Increase timeout or simplify tool input.",
  retryable: true
}
```

Rules:

- Prefer specific error codes.
- Include affected node ID when possible.
- Include user-actionable debug hint.
- Do not expose secrets.
- Convert runtime errors into trace events.

## 17. Documentation update rules

After implementing a feature, update:

- Product docs if user behavior changed.
- Architecture docs if API/runtime/data model changed.
- Repo docs if new package/folder introduced.
- Frontend docs if UI interaction changed.
- ADR if a major technical decision was made.

## 18. Definition of done

A feature is done when:

- user behavior is implemented end-to-end
- domain schema is updated and validated
- runtime emits useful trace events if execution is affected
- API has typed request/response validation
- database migration exists if needed
- frontend has loading, empty, success, and error states
- tests cover success and at least one failure path
- secrets and hidden reasoning are not exposed
- docs are updated where relevant

## 19. Anti-patterns to avoid

- Updating frontend forms without updating graph validation.
- Adding runtime behavior without trace events.
- Adding provider-specific fields directly into generic runtime stages.
- Storing mutable graph config on runs instead of snapshots.
- Treating eval failure as run failure by default.
- Building a feature only for happy path demos.
- Creating one-off test fixtures instead of shared factories.
- Letting tool outputs bypass schema validation.
- Rendering untrusted model output unsafely.

## 20. Final pre-code prompt for a coding agent

Before writing code, the coding agent should produce a short plan using this structure:

```md
I am implementing: <feature>

This affects:
- Domain:
- Runtime:
- API:
- DB:
- Frontend:
- Tests:

I will not build:
- <non-goals>

Main risks:
- <risk + mitigation>

Implementation order:
1. ...
2. ...
3. ...
```

Then implement the smallest vertical slice first and expand only after tests pass.

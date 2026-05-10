# AgentLab Frontend Design and Interaction Spec

**Related docs:** [Index](./00_INDEX.md), [Product Vision](./01_PRODUCT_VISION_AGENT_POV.md), [Architecture](./02_SYSTEM_DESIGN_ARCHITECTURE.md), [Repo Structure](./03_REPO_STRUCTURE.md), [Implementation Playbook](./05_AGENT_IMPLEMENTATION_BRAINSTORMING_PLAYBOOK.md)

## 1. Frontend product goal

The frontend should make agent experimentation feel visual, fast, and trustworthy. Users should feel like they are working inside a lab bench for agent behavior: components are visible, runs are observable, and comparisons are concrete.

The interface should be:

- **Interactive:** drag, drop, connect, run, inspect.
- **Data-rich:** metrics and traces are always nearby.
- **Calm:** even complex agent behavior should feel understandable.
- **Cool:** use polished motion, glowing run states, compact metric cards, and visual diffing.
- **Practical:** every visual element should help users build, debug, or compare.

## 2. Primary screens

## 2.1 Project dashboard

Purpose: show projects and recent activity.

Content:

- Project cards.
- Recent runs.
- Quick action: "New Agent".
- Quick action: "Open Builder".
- Empty state for first-time users.

MVP empty state copy:

> Create your first lab. Build an agent, run it, and inspect every step.

Primary interactions:

- Create project.
- Open project.
- Search/filter projects if there are many.

## 2.2 Agent builder

Purpose: main product surface.

Recommended layout:

```text
┌──────────────────────────────────────────────────────────────┐
│ Topbar: Project / Agent / Version / Save / Run / Compare     │
├───────────────┬───────────────────────────────┬──────────────┤
│ Node Palette  │ Canvas                        │ Config Panel │
│               │                               │              │
│ Input         │  Input -> Memory -> LLM       │ Selected     │
│ LLM           │             |                 │ node config  │
│ Tool          │          Tool(s)              │              │
│ Memory        │             |                 │ Validation   │
│ Output        │          Output               │ messages     │
├───────────────┴───────────────────────────────┴──────────────┤
│ Bottom run drawer: hidden by default, opens during execution  │
└──────────────────────────────────────────────────────────────┘
```

Key design requirement:

The user should not need to leave the builder to run and inspect a first result.

## 2.3 Run trace drawer

Purpose: show live execution without hiding the builder.

Behavior:

- Opens automatically when a run starts.
- Shows status, metrics, final output, and trace timeline.
- Can be expanded to full-page view.
- Highlights the node currently executing on the canvas.

Sections:

1. Run status header.
2. Metrics strip.
3. Final output preview.
4. Trace timeline.
5. Event details panel.

## 2.4 Run detail page

Purpose: permanent page for one run.

Content:

- Run metadata.
- Graph snapshot preview.
- Final output.
- Metrics.
- Eval results.
- Full trace timeline.
- Button: compare this run.

## 2.5 Compare runs page

Purpose: compare two runs side by side.

Recommended layout:

```text
┌──────────────────────────────────────────────────────────────┐
│ Compare: Run A vs Run B                                      │
├───────────────────────┬──────────────────────────────────────┤
│ Config differences    │ Metric deltas                         │
├───────────────────────┴──────────────────────────────────────┤
│ Output A                         │ Output B                   │
├──────────────────────────────────┼────────────────────────────┤
│ Trace summary A                  │ Trace summary B             │
└──────────────────────────────────┴────────────────────────────┘
```

Highlight:

- Better latency.
- Lower cost.
- Higher eval score.
- Failed steps.
- Changed model/tool/memory settings.

## 3. Visual style

## 3.1 Brand feel

AgentLab should feel like a futuristic developer lab, not a generic dashboard.

Suggested visual qualities:

- Dark-mode-first, with light mode possible later.
- Subtle grid canvas.
- Neon-like accent highlights for active runs.
- Glassy panels with clear borders.
- Compact metric chips.
- Smooth transitions for node selection and trace streaming.
- Monospace accents for IDs, event names, and JSON.

Avoid:

- Excessive gradients that reduce readability.
- Decorative animations that obscure state.
- Huge cards that waste canvas space.
- Making the interface look like a no-code toy. It should feel powerful and technical.

## 3.2 Information density

The audience includes engineers. The UI can be dense, but it must be organized.

Use progressive disclosure:

- Show key status and metrics first.
- Hide raw payloads behind expandable panels.
- Use tabs in the config panel.
- Use event filters in the trace viewer.

## 4. Navigation model

Left sidebar:

- Projects
- Agents
- Runs
- Comparisons
- Settings
- Roadmap items disabled or marked "Coming soon": Experiments, Team, Exports

Topbar inside project:

- Project name
- Agent name
- Version selector
- Save status
- Validate button
- Run button
- Compare button

## 5. Builder canvas behavior

Use React Flow for canvas interactions.

## 5.1 Default graph

New agent starts with:

```text
Input -> LLM -> Output
```

The graph should be immediately runnable after a model provider is configured.

## 5.2 Node palette

Node palette groups:

1. Core
   - Input
   - LLM
   - Output

2. Context
   - Memory

3. Capabilities
   - Tool

4. Future disabled group
   - Router
   - Evaluator
   - Multi-agent Supervisor
   - Parallel branch

Each palette item should show:

- icon
- name
- short description
- availability status

## 5.3 Node design

Each node card should show:

- node type icon
- custom label
- status badge
- config summary
- validation indicator
- run activity glow when active

Example LLM node content:

```text
┌────────────────────┐
│ LLM          Ready │
│ GPT-4o mini        │
│ temp 0.2 · tools 2 │
└────────────────────┘
```

Example Tool node:

```text
┌────────────────────┐
│ Tool       Enabled │
│ Calculator         │
│ timeout 10s        │
└────────────────────┘
```

## 5.4 Edge behavior

- Edges should be curved or stepped for readability.
- Invalid edges should show warning styling.
- Hovering an edge should show delete action.
- Edge labels can be hidden for MVP unless needed.

## 5.5 Selection behavior

Clicking a node opens the config panel.

Clicking empty canvas shows graph-level settings:

- graph name
- description
- validation summary
- default run input

## 5.6 Canvas run highlighting

During execution:

- Active node pulses or glows.
- Completed node receives check indicator.
- Failed node receives error indicator.
- Trace drawer event click focuses related node.

This creates the "aha" moment: users see the graph and trace connected.

## 6. Node configuration panel

The right panel should be structured by node type.

## 6.1 Input node config

Fields:

- Label
- Input mode
- Default prompt
- Variables
- Sample task selector, future

UX notes:

- Prompt editor should support multiline text.
- Show variable chips if variables are detected.

## 6.2 LLM node config

Fields:

- Provider
- Model
- System prompt
- Temperature slider
- Max tokens
- Timeout
- Tool choice

UX notes:

- Show estimated cost tier for selected model if known.
- Show provider not configured warning.
- Include "Use mock provider" for local demo.

## 6.3 Tool node config

Fields:

- Tool selector
- Enabled toggle
- Description
- JSON schema preview
- Timeout
- Safety policy

UX notes:

- For built-in tools, schema can be read-only.
- For custom tools, schema editor can be disabled in MVP or marked future.
- Show warning for network tools.

## 6.4 Memory node config

Fields:

- Strategy: none, buffer window, vector
- Window size
- Namespace
- Top K, if vector
- Write policy

UX notes:

- Explain memory strategies in plain language.
- Vector memory can be disabled if backend does not support it yet.

## 6.5 Output node config

Fields:

- Output format
- JSON schema, optional
- Eval template
- Save artifact toggle

UX notes:

- If JSON format selected, show schema editor.
- Show validation result after a run.

## 7. Validation UX

Validation should be visible before a run.

Validation states:

- Valid
- Warning
- Error
- Not checked

Common validation messages:

- "Add exactly one LLM node."
- "Input node must connect to an LLM node."
- "Model provider is missing."
- "Tool schema is invalid JSON Schema."
- "Output node is unreachable."

Validation panel should include:

- Error count.
- Warning count.
- Click-to-focus affected node.
- Fix suggestions.

## 8. Run interaction

## 8.1 Run button states

- Disabled: invalid graph.
- Ready: valid graph.
- Running: active run.
- Cancel: option while running.
- Rerun: after completion.

## 8.2 Run input modal

Before starting a run, show a compact modal or drawer:

- Task prompt
- Variables
- Use same input as previous run
- Run button

Do not force this modal if input node already has default prompt and user clicks quick run.

## 8.3 Live trace streaming

As events arrive:

- Append to timeline.
- Update metrics strip.
- Highlight related node.
- Scroll only if user is already near bottom.
- Show final output when complete.

## 8.4 Cancel behavior

Cancel should:

- Call cancel endpoint.
- Mark UI as canceling.
- Show `run.canceled` if successful.
- Avoid deleting trace history.

## 9. Trace viewer design

## 9.1 Timeline event card

Each card should show:

- event type
- timestamp or relative time
- node label
- duration
- summary
- status icon

Expanded details:

- payload JSON
- request/response preview
- error detail
- token usage
- tool args/result

## 9.2 Event categories

Use filters:

- All
- Model
- Tools
- Memory
- Eval
- Errors

## 9.3 Metrics strip

Show:

- Status
- Latency
- Input tokens
- Output tokens
- Tool calls
- Estimated cost
- Eval score

## 9.4 Failure view

When failed:

- Show failure banner.
- Explain what failed.
- Link to event.
- Focus failed node on canvas.
- Provide fix hint from error payload.

## 10. Comparison design

## 10.1 Comparison summary

At top:

```text
Run A: GPT-4o mini + buffer memory
Run B: Claude Haiku + no memory
Winner: Run B on cost, Run A on quality
```

Only show a winner if there is a clear eval signal. Otherwise show metric deltas neutrally.

## 10.2 Config diff panel

Show changed fields:

- Model provider/model
- Temperature
- System prompt changed yes/no with diff view
- Tools enabled/disabled
- Memory strategy
- Output format

## 10.3 Output diff panel

For text outputs:

- side-by-side markdown preview
- optional raw text tab

For JSON outputs:

- structured JSON diff

## 10.4 Trace diff panel

Show:

- event count by type
- tool calls used
- slowest step
- failed steps
- memory reads/writes

## 11. First-time user experience

Use a guided demo project.

Demo project:

- Name: Customer Support Agent Lab
- Default graph: Input -> LLM -> Output
- Mock provider enabled
- Sample ticket prompt
- One completed sample run
- One failed sample run for trace debugging demo

This lets users understand the product without provider keys.

## 12. Microinteractions

Polish ideas:

- Node snaps softly into grid.
- Active run creates animated path along edges.
- Trace events slide in with subtle motion.
- Metric deltas animate when comparison loads.
- Save status shows "Saved", "Unsaved", "Saving...".
- Validation warnings appear inline, not as blocking modals.

Keep animations under control and respect reduced-motion settings.

## 13. Accessibility

Required:

- Keyboard navigation for major actions.
- Visible focus states.
- Sufficient contrast.
- Reduced motion support.
- Labels for icon buttons.
- Trace events readable by screen readers.
- Forms have validation messages connected to inputs.

React Flow canvas interactions can be difficult for accessibility, so provide alternate controls:

- Add node through button menu.
- Configure selected node through form.
- Delete selected node through keyboard shortcut and menu.

## 14. Frontend state management

Recommended split:

### Server state

Use React Query or equivalent for:

- projects
- agents
- versions
- runs
- trace events
- comparison data

### Local builder state

Use Zustand or React state for:

- selected node
- unsaved graph draft
- panel open/close state
- viewport state
- validation preview

### Stream state

Use a dedicated hook:

```ts
useRunStream(runId)
```

Responsibilities:

- connect to SSE/WebSocket
- append events in order
- update status
- handle reconnect
- avoid duplicate event insertion

## 15. API client pattern

Create a typed API client in `apps/web/app/api-client.ts` or `apps/web/lib/api-client.ts`.

Rules:

- Do not scatter `fetch` calls across components.
- Validate API responses when possible.
- Centralize error handling.
- Include request IDs in errors if backend provides them.

## 16. Component breakdown

Builder components:

- `AgentCanvas`
- `NodePalette`
- `NodeConfigPanel`
- `RunToolbar`
- `ValidationPanel`
- `GraphMiniMap`

Trace components:

- `RunTraceDrawer`
- `TraceTimeline`
- `TraceEventCard`
- `TraceEventDetails`
- `MetricsStrip`

Comparison components:

- `RunComparePage`
- `MetricDeltaCard`
- `ConfigDiffPanel`
- `OutputDiffPanel`
- `TraceDiffPanel`

Shared components:

- `CodeBlock`
- `JsonViewer`
- `StatusBadge`
- `EmptyState`
- `ConfirmDialog`

## 17. Frontend testing

Test these flows:

1. New agent loads default graph.
2. User adds Memory node and connects it.
3. Invalid graph disables Run button.
4. Valid graph can be saved.
5. Run starts and trace drawer opens.
6. Incoming trace events render in order.
7. Failed trace event focuses failed node.
8. Compare page shows metric deltas.
9. Manual eval can be submitted.

## 18. Frontend MVP success criteria

The frontend is MVP-ready when:

- a new user can understand the default graph without reading docs
- graph validation prevents obvious broken runs
- running an agent feels immediate and observable
- trace events are readable and linked to canvas nodes
- comparison view makes differences obvious
- mock demo works without provider keys
- UI remains usable on laptop-sized screens

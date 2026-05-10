# AgentLab MVP Documentation Pack

AgentLab is a visual experimentation platform for AI agents. The MVP should let a builder assemble a simple agent graph, run it, inspect what happened, and compare runs before committing to a configuration.

This documentation pack is written for a coding agent or engineering team that needs to turn the product idea into an implementable MVP.

## Documents

1. [Product Vision from the Coding Agent POV](./01_PRODUCT_VISION_AGENT_POV.md)  
   Defines the product, MVP scope, feature behavior, core entities, acceptance criteria, and what not to build yet.

2. [System Design and Architecture](./02_SYSTEM_DESIGN_ARCHITECTURE.md)  
   Explains the runtime, API, persistence, trace model, security boundaries, data model, and Mermaid diagrams for implementation.

3. [Repository Structure](./03_REPO_STRUCTURE.md)  
   Gives a practical monorepo layout, package responsibilities, file naming conventions, and where each feature should live.

4. [Frontend Design and Interaction Spec](./04_FRONTEND_DESIGN_DOC.md)  
   Defines the visual style, screens, React Flow canvas behavior, trace viewer, comparison experience, empty states, and accessibility.

5. [New Feature Brainstorming and Implementation Playbook](./05_AGENT_IMPLEMENTATION_BRAINSTORMING_PLAYBOOK.md)  
   A reusable checklist/template for an agent to reason about any new feature before implementing it.

## How the docs are interlinked

```mermaid
flowchart TD
    I[00_INDEX.md] --> V[01 Product Vision]
    I --> A[02 System Design]
    I --> R[03 Repo Structure]
    I --> F[04 Frontend Design]
    I --> B[05 Brainstorming Playbook]

    V --> A
    V --> F
    A --> R
    A --> F
    R --> B
    F --> B
    B --> V
    B --> A
    B --> R
    B --> F
```

## Suggested implementation order

1. Read the product vision to understand what the MVP is and what is intentionally out of scope.
2. Read the architecture doc to understand the run lifecycle, trace events, storage model, and API contracts.
3. Use the repo structure doc to scaffold the monorepo and packages.
4. Build the frontend flows from the design doc after the core API and runtime contracts exist.
5. For every new feature, use the brainstorming playbook before coding.

## MVP target outcome

A user can:

1. Create or open a project.
2. Build a single-agent graph visually.
3. Configure input, model, tools, memory, and output behavior.
4. Run the graph with a task prompt.
5. Watch live trace events.
6. Inspect final output, token usage, latency, tool calls, memory events, and evaluation score.
7. Compare two runs side by side.
8. Save the better configuration as the current agent version.

## Shared implementation principles

- Make every run reproducible from a saved immutable config snapshot.
- Store trace events as append-only records.
- Keep the graph schema provider-agnostic.
- Avoid exposing private model chain-of-thought. Store observable steps, tool calls, messages, and concise reasoning summaries only when explicitly generated as safe summaries.
- Build small vertical slices before broad feature surfaces.
- Prefer typed schemas over implicit object shapes.
- Treat the visual builder as a configuration editor, not as the source of runtime truth. The serialized agent graph is the source of truth.

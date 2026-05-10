import {
  createMockEventSink,
  makeGraph,
  type MockEventSink,
} from '@agentlab/test-utils';
import { estimateCost, getProvider } from '@agentlab/providers';
import { getTool, listTools } from '@agentlab/tools';
import { createMemoryStrategy } from '@agentlab/memory';
import {
  makeRunId,
  type AgentGraph,
  type RunInput,
  type EvalKind,
} from '@agentlab/domain';
import type { RuntimeContext } from '../src/index.js';

export interface TestContextOptions {
  graph?: AgentGraph;
  input?: RunInput;
  evalKinds?: EvalKind[];
  signal?: AbortSignal;
}

export interface TestContext {
  ctx: RuntimeContext;
  sink: MockEventSink;
  graph: AgentGraph;
}

export function createTestContext(options: TestContextOptions = {}): TestContext {
  const sink = createMockEventSink();
  const graph = options.graph ?? makeGraph();
  const ctx: RuntimeContext = {
    runId: makeRunId(),
    graph,
    input: options.input ?? { prompt: 'Hello, agent.' },
    providers: { get: (id) => getProvider(id as 'mock') },
    tools: { get: getTool, list: listTools },
    memory: (config) => createMemoryStrategy(config),
    estimateCost: (providerId, modelId, usage) =>
      estimateCost({
        providerId,
        modelId,
        usage: {
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          totalTokens: usage.promptTokens + usage.completionTokens,
        },
      }),
    sink,
    evalKinds: options.evalKinds,
    signal: options.signal,
  };
  return { ctx, sink, graph };
}

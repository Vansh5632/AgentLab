import {
  makeRunId,
  makeProjectId,
  makeVersionId,
  type Run,
  type RunInput,
  type AgentGraph,
} from '@agentlab/domain';
import { makeGraph } from './graph.factory.js';

export interface RunFactoryOptions {
  graph?: AgentGraph;
  input?: RunInput;
  status?: Run['status'];
}

export function makeRun(options: RunFactoryOptions = {}): Run {
  const graph = options.graph ?? makeGraph();
  const now = new Date().toISOString();
  return {
    id: makeRunId(),
    agentVersionId: makeVersionId(),
    projectId: makeProjectId(),
    status: options.status ?? 'pending',
    input: options.input ?? { prompt: 'Hello, agent.' },
    graphSnapshot: graph,
    finalOutput: null,
    metrics: {
      latencyMs: 0,
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
      toolCallCount: 0,
      errorCount: 0,
    },
    startedAt: now,
    completedAt: null,
    failureReason: null,
  };
}

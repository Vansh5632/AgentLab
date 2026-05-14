import {
  type AgentGraph,
  type RunInput,
} from '@agentlab/domain';
import { executeAgentGraph } from '@agentlab/runtime';
import { estimateCost, getProvider } from '@agentlab/providers';
import { getTool, listTools } from '@agentlab/tools';
import { createMemoryStrategy } from '@agentlab/memory';
import {
  EvalRepository,
  RunRepository,
  TraceEventRepository,
} from '@agentlab/db';
import type { TraceEventSink } from '@agentlab/runtime';

export interface ExecuteRunArgs {
  runId: string;
  graph: AgentGraph;
  input: RunInput;
  sink: TraceEventSink;
  signal: AbortSignal;
  evalKinds?: Parameters<typeof executeAgentGraph>[0]['evalKinds'];
}

export interface RunRunnerDeps {
  runRepo: RunRepository;
  evalRepo: EvalRepository;
  traceRepo: TraceEventRepository;
}

export async function runWithPersistence(args: ExecuteRunArgs, deps: RunRunnerDeps): Promise<void> {
  await deps.runRepo.markStarted(args.runId, new Date().toISOString());
  const result = await executeAgentGraph({
    runId: args.runId,
    graph: args.graph,
    input: args.input,
    providers: { get: (id) => getProvider(id as Parameters<typeof getProvider>[0]) },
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
    sink: args.sink,
    signal: args.signal,
    evalKinds: args.evalKinds,
  });

  const completedAt = new Date().toISOString();
  if (result.status === 'completed') {
    await deps.runRepo.markCompleted({
      id: args.runId,
      finalOutput: result.finalOutput,
      metrics: result.metrics,
      completedAt,
    });
    for (const e of result.evals) {
      await deps.evalRepo.insert({
        runId: args.runId,
        kind: e.kind,
        passed: e.passed,
        score: e.score,
        comment: e.comment,
        details: null,
      });
    }
  } else if (result.status === 'failed') {
    await deps.runRepo.markFailed({
      id: args.runId,
      failureReason: result.failureReason ?? 'unknown',
      metrics: result.metrics,
      completedAt,
    });
  } else if (result.status === 'canceled') {
    await deps.runRepo.markCanceled({
      id: args.runId,
      metrics: result.metrics,
      completedAt,
    });
  }
}

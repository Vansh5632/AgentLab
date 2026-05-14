import type { RunMetrics } from '@agentlab/domain';
import type { Message } from '@agentlab/providers';
import { buildExecutionPlan } from './buildExecutionPlan.js';
import { validateExecutionPlan } from './validateExecutionPlan.js';
import { CostTracker } from './context/CostTracker.js';
import type { RuntimeContext } from './context/RuntimeContext.js';
import { CancellationError, RuntimeError } from './errors/runtime-errors.js';
import { readInput } from './stages/readInput.js';
import { readMemory } from './stages/readMemory.js';
import { buildModelRequest } from './stages/buildModelRequest.js';
import { callModel } from './stages/callModel.js';
import { executeToolCalls } from './stages/executeToolCalls.js';
import { formatOutput } from './stages/formatOutput.js';
import { runEvals, type RuntimeEvalResult } from './stages/runEvals.js';

export interface ExecuteAgentGraphResult {
  status: 'completed' | 'failed' | 'canceled';
  finalOutput: string | null;
  metrics: RunMetrics;
  evals: RuntimeEvalResult[];
  failureReason: string | null;
  failedNodeId: string | null;
}

const MAX_TOOL_CALL_LOOPS = 3;

export async function executeAgentGraph(ctx: RuntimeContext): Promise<ExecuteAgentGraphResult> {
  const costTracker = new CostTracker();
  const start = Date.now();
  ctx.sink.emit(ctx.runId, { type: 'run.created', nodeId: null, payload: null });

  try {
    validateExecutionPlan(ctx.graph);
    ctx.sink.emit(ctx.runId, { type: 'graph.validated', nodeId: null, payload: { ok: true } });
  } catch (err) {
    costTracker.setLatency(Date.now() - start);
    costTracker.addError();
    ctx.sink.emit(ctx.runId, {
      type: 'run.failed',
      nodeId: null,
      payload: { error: (err as Error).message },
    });
    return {
      status: 'failed',
      finalOutput: null,
      metrics: costTracker.snapshot(),
      evals: [],
      failureReason: (err as Error).message,
      failedNodeId: null,
    };
  }

  ctx.sink.emit(ctx.runId, { type: 'run.started', nodeId: null, payload: null });
  const plan = buildExecutionPlan(ctx.graph);

  try {
    if (ctx.signal?.aborted) throw new CancellationError();

    ctx.sink.emit(ctx.runId, { type: 'node.started', nodeId: plan.input.id, payload: null });
    const inputText = readInput(plan, ctx);
    ctx.sink.emit(ctx.runId, {
      type: 'node.completed',
      nodeId: plan.input.id,
      payload: { length: inputText.length },
    });

    if (plan.memory) {
      ctx.sink.emit(ctx.runId, {
        type: 'node.started',
        nodeId: plan.memory.id,
        payload: null,
      });
    }
    const memory = await readMemory(plan, ctx);
    if (plan.memory) {
      ctx.sink.emit(ctx.runId, {
        type: 'node.completed',
        nodeId: plan.memory.id,
        payload: { strategy: plan.memory.config.strategy },
      });
    }

    ctx.sink.emit(ctx.runId, { type: 'node.started', nodeId: plan.llm.id, payload: null });

    if (ctx.signal?.aborted) throw new CancellationError();

    let request = buildModelRequest({ plan, ctx, inputText, memory });
    let response = await callModel({ plan, ctx, request, costTracker });

    let history: Message[] = [
      ...request.messages,
      { role: 'assistant', content: response.content, toolCalls: response.toolCalls },
    ];
    let loops = 0;
    while (
      response.finishReason === 'tool_calls' &&
      response.toolCalls.length > 0 &&
      loops < MAX_TOOL_CALL_LOOPS
    ) {
      if (ctx.signal?.aborted) throw new CancellationError();
      const toolMessages = await executeToolCalls({ plan, ctx, response, costTracker });
      history = [...history, ...toolMessages];
      request = buildModelRequest({
        plan,
        ctx,
        inputText,
        memory,
        history: [...history],
      });
      response = await callModel({ plan, ctx, request, costTracker });
      history = [...history, { role: 'assistant', content: response.content, toolCalls: response.toolCalls }];
      loops += 1;
    }
    ctx.sink.emit(ctx.runId, {
      type: 'node.completed',
      nodeId: plan.llm.id,
      payload: { loops, finishReason: response.finishReason },
    });

    if (memory.strategy && plan.memory) {
      const now = new Date().toISOString();
      await memory.strategy.write(
        { role: 'user', content: inputText, createdAt: now },
        { namespace: memory.namespace },
      );
      if (response.content) {
        await memory.strategy.write(
          { role: 'assistant', content: response.content, createdAt: now },
          { namespace: memory.namespace },
        );
      }
      ctx.sink.emit(ctx.runId, {
        type: 'memory.write',
        nodeId: plan.memory.id,
        payload: { namespace: memory.namespace, written: 2 },
      });
    }

    if (ctx.signal?.aborted) throw new CancellationError();

    ctx.sink.emit(ctx.runId, { type: 'node.started', nodeId: plan.output.id, payload: null });
    const finalOutput = formatOutput(plan, response.content);
    ctx.sink.emit(ctx.runId, {
      type: 'node.completed',
      nodeId: plan.output.id,
      payload: { length: finalOutput.length },
    });

    costTracker.setLatency(Date.now() - start);
    const evals = runEvals({
      ctx,
      finalOutput,
      metrics: costTracker.snapshot(),
      kinds: ctx.evalKinds ?? [],
    });

    ctx.sink.emit(ctx.runId, {
      type: 'run.completed',
      nodeId: null,
      payload: { latencyMs: costTracker.snapshot().latencyMs },
    });

    return {
      status: 'completed',
      finalOutput,
      metrics: costTracker.snapshot(),
      evals,
      failureReason: null,
      failedNodeId: null,
    };
  } catch (err) {
    costTracker.setLatency(Date.now() - start);
    costTracker.addError();
    if (err instanceof CancellationError) {
      ctx.sink.emit(ctx.runId, {
        type: 'run.canceled',
        nodeId: null,
        payload: { reason: err.message },
      });
      return {
        status: 'canceled',
        finalOutput: null,
        metrics: costTracker.snapshot(),
        evals: [],
        failureReason: err.message,
        failedNodeId: null,
      };
    }
    const failedNodeId = err instanceof RuntimeError ? err.nodeId : plan.llm.id;
    const message = (err as Error).message;
    ctx.sink.emit(ctx.runId, {
      type: 'run.failed',
      nodeId: failedNodeId,
      payload: { error: message },
    });
    return {
      status: 'failed',
      finalOutput: null,
      metrics: costTracker.snapshot(),
      evals: [],
      failureReason: message,
      failedNodeId,
    };
  }
}

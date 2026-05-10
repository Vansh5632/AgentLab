import type { ModelRequest, ModelResponse } from '@agentlab/providers';
import type { ExecutionPlan } from '../buildExecutionPlan.js';
import type { RuntimeContext } from '../context/RuntimeContext.js';
import type { CostTracker } from '../context/CostTracker.js';

export interface CallModelArgs {
  plan: ExecutionPlan;
  ctx: RuntimeContext;
  request: ModelRequest;
  costTracker: CostTracker;
}

export async function callModel(args: CallModelArgs): Promise<ModelResponse> {
  const { plan, ctx, request, costTracker } = args;
  const start = Date.now();
  ctx.sink.emit(ctx.runId, {
    type: 'llm.requested',
    nodeId: plan.llm.id,
    payload: {
      providerId: request.providerId,
      modelId: request.modelId,
      messageCount: request.messages.length,
      toolCount: request.tools?.length ?? 0,
    },
  });
  const adapter = ctx.providers.get(request.providerId);
  const response = await adapter.invoke(request);
  const duration = Date.now() - start;
  const cost =
    ctx.estimateCost(request.providerId, request.modelId, {
      promptTokens: response.usage.promptTokens,
      completionTokens: response.usage.completionTokens,
    }) ?? 0;
  costTracker.addUsage(response.usage.promptTokens, response.usage.completionTokens, cost);
  ctx.sink.emit(ctx.runId, {
    type: 'llm.completed',
    nodeId: plan.llm.id,
    payload: {
      finishReason: response.finishReason,
      promptTokens: response.usage.promptTokens,
      completionTokens: response.usage.completionTokens,
      contentPreview: response.content.slice(0, 240),
      toolCalls: response.toolCalls.map((t) => ({ name: t.name })),
      estimatedCostUsd: cost,
    },
    durationMs: duration,
  });
  return response;
}

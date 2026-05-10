import type { ExecutionPlan } from '../buildExecutionPlan.js';
import type { RuntimeContext } from '../context/RuntimeContext.js';
import type { MemoryStrategy } from '@agentlab/memory';

export interface ReadMemoryResult {
  strategy: MemoryStrategy | null;
  namespace: string;
  prelude: { role: 'user' | 'assistant' | 'system'; content: string }[];
}

export async function readMemory(
  plan: ExecutionPlan,
  ctx: RuntimeContext,
): Promise<ReadMemoryResult> {
  if (!plan.memory) {
    return { strategy: null, namespace: 'default', prelude: [] };
  }
  const cfg = plan.memory.config;
  const strategy = ctx.memory({
    strategy: cfg.strategy,
    windowSize: cfg.windowSize,
    namespace: cfg.namespace,
  });
  const items = await strategy.read({ namespace: cfg.namespace });
  ctx.sink.emit(ctx.runId, {
    type: 'memory.read',
    nodeId: plan.memory.id,
    payload: {
      namespace: cfg.namespace,
      strategy: cfg.strategy,
      itemCount: items.length,
    },
  });
  return {
    strategy,
    namespace: cfg.namespace,
    prelude: items.map((i) => ({ role: i.role, content: i.content })),
  };
}

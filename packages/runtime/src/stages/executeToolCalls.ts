import type { ModelResponse, Message } from '@agentlab/providers';
import type { ExecutionPlan } from '../buildExecutionPlan.js';
import type { RuntimeContext } from '../context/RuntimeContext.js';
import type { CostTracker } from '../context/CostTracker.js';
import { withTimeout, validateToolInput } from '@agentlab/tools';
import { redactSecrets } from '@agentlab/tools';

export interface ExecuteToolCallsArgs {
  plan: ExecutionPlan;
  ctx: RuntimeContext;
  response: ModelResponse;
  costTracker: CostTracker;
  timeoutMs?: number;
}

export async function executeToolCalls(args: ExecuteToolCallsArgs): Promise<Message[]> {
  const { plan, ctx, response, costTracker, timeoutMs = 5000 } = args;
  const messages: Message[] = [];
  const allowed = new Set(plan.tools.map((t) => t.config.toolId));

  for (const call of response.toolCalls) {
    if (!allowed.has(call.name)) {
      ctx.sink.emit(ctx.runId, {
        type: 'tool.requested',
        nodeId: null,
        payload: { name: call.name, error: 'tool_not_in_graph' },
      });
      messages.push({
        role: 'tool',
        toolCallId: call.id,
        toolName: call.name,
        content: JSON.stringify({ error: 'tool_not_in_graph' }),
      });
      continue;
    }
    const node = plan.tools.find((t) => t.config.toolId === call.name)!;
    const tool = ctx.tools.get(call.name);
    const safeArgs = redactSecrets(call.arguments);
    ctx.sink.emit(ctx.runId, {
      type: 'tool.requested',
      nodeId: node.id,
      payload: { name: call.name, arguments: safeArgs as never },
    });
    const start = Date.now();
    try {
      const validated = validateToolInput(tool, call.arguments);
      const output = await withTimeout(call.name, tool.execute(validated), timeoutMs);
      costTracker.addToolCall();
      ctx.sink.emit(ctx.runId, {
        type: 'tool.completed',
        nodeId: node.id,
        payload: {
          name: call.name,
          outputPreview: JSON.stringify(output).slice(0, 240),
        },
        durationMs: Date.now() - start,
      });
      messages.push({
        role: 'tool',
        toolCallId: call.id,
        toolName: call.name,
        content: JSON.stringify(output),
      });
    } catch (err) {
      costTracker.addError();
      ctx.sink.emit(ctx.runId, {
        type: 'tool.completed',
        nodeId: node.id,
        payload: {
          name: call.name,
          error: (err as Error).message,
        },
        durationMs: Date.now() - start,
      });
      messages.push({
        role: 'tool',
        toolCallId: call.id,
        toolName: call.name,
        content: JSON.stringify({ error: (err as Error).message }),
      });
    }
  }
  return messages;
}

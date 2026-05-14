import type { ModelRequest, Message, ToolDescriptor } from '@agentlab/providers';
import type { ExecutionPlan } from '../buildExecutionPlan.js';
import type { ReadMemoryResult } from './readMemory.js';
import type { RuntimeContext } from '../context/RuntimeContext.js';
import type { ToolNode } from '@agentlab/domain';

export interface BuildModelRequestArgs {
  plan: ExecutionPlan;
  ctx: RuntimeContext;
  inputText: string;
  memory: ReadMemoryResult;
  history?: Message[];
}

function toolDescriptors(plan: ExecutionPlan, ctx: RuntimeContext): ToolDescriptor[] {
  return plan.tools.map((node: ToolNode) => {
    let inputSchema: unknown = node.config.inputSchema;
    if (inputSchema === undefined) {
      try {
        const tool = ctx.tools.get(node.config.toolId);
        inputSchema =
          tool.jsonSchema ?? {
            type: 'object',
            properties: {},
            additionalProperties: true,
          };
      } catch {
        inputSchema = undefined;
      }
    }
    let description = node.config.description;
    if (!description) {
      try {
        description = ctx.tools.get(node.config.toolId).description;
      } catch {
        description = undefined;
      }
    }
    return {
      name: node.config.toolId,
      description,
      inputSchema,
    };
  });
}

export function buildModelRequest(args: BuildModelRequestArgs): ModelRequest {
  const { plan, ctx, inputText, memory, history } = args;
  const messages: Message[] = [];
  if (history && history.length > 0) {
    for (const h of history) messages.push(h);
  } else {
    if (plan.llm.config.systemPrompt) {
      messages.push({ role: 'system', content: plan.llm.config.systemPrompt });
    }
    for (const m of memory.prelude) messages.push({ role: m.role, content: m.content });
    messages.push({ role: 'user', content: inputText });
  }
  return {
    providerId: plan.llm.config.providerId,
    modelId: plan.llm.config.modelId,
    messages,
    tools: plan.tools.length > 0 ? toolDescriptors(plan, ctx) : undefined,
    temperature: plan.llm.config.temperature,
    maxTokens: plan.llm.config.maxTokens,
    responseFormat: plan.llm.config.outputMode,
    scenario: ctx.input.scenario,
  };
}

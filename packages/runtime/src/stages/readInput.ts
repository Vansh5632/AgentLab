import type { ExecutionPlan } from '../buildExecutionPlan.js';
import type { RuntimeContext } from '../context/RuntimeContext.js';

export function readInput(plan: ExecutionPlan, ctx: RuntimeContext): string {
  const fromInput = ctx.input.prompt?.trim();
  if (fromInput) return fromInput;
  return plan.input.config.defaultValue ?? '';
}

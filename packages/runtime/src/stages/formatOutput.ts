import type { ExecutionPlan } from '../buildExecutionPlan.js';

export function formatOutput(plan: ExecutionPlan, content: string): string {
  if (plan.output.config.format === 'json') {
    try {
      const parsed = JSON.parse(content);
      return JSON.stringify(parsed);
    } catch {
      return content;
    }
  }
  return content;
}

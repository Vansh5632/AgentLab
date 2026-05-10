import { validateGraph, type AgentGraph } from '@agentlab/domain';
import { ExecutionPlanError } from './errors/runtime-errors.js';

export function validateExecutionPlan(graph: AgentGraph): void {
  const result = validateGraph(graph);
  if (!result.ok) {
    const message = result.errors.map((e) => `${e.code}: ${e.message}`).join('; ');
    throw new ExecutionPlanError(message);
  }
}

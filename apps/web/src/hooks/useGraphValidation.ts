import { useMemo } from 'react';
import { validateGraph, type AgentGraph, type ValidationResult } from '@agentlab/domain';

export function useGraphValidation(graph: AgentGraph): ValidationResult {
  return useMemo(() => validateGraph(graph), [graph]);
}

import type { EvalKind } from '@agentlab/domain';
import type { DeterministicEvalDefinition } from './types.js';
import { nonEmptyOutputEval } from './deterministic/non-empty-output.eval.js';
import { jsonSchemaEval } from './deterministic/json-schema.eval.js';
import { requiredTermsEval } from './deterministic/required-terms.eval.js';
import { latencyThresholdEval } from './deterministic/latency-threshold.eval.js';
import { costThresholdEval } from './deterministic/cost-threshold.eval.js';

const REGISTRY = new Map<EvalKind, DeterministicEvalDefinition<unknown>>();

REGISTRY.set('non_empty_output', nonEmptyOutputEval as unknown as DeterministicEvalDefinition<unknown>);
REGISTRY.set('json_schema_match', jsonSchemaEval as unknown as DeterministicEvalDefinition<unknown>);
REGISTRY.set('required_terms', requiredTermsEval as unknown as DeterministicEvalDefinition<unknown>);
REGISTRY.set('latency_threshold', latencyThresholdEval as unknown as DeterministicEvalDefinition<unknown>);
REGISTRY.set('cost_threshold', costThresholdEval as unknown as DeterministicEvalDefinition<unknown>);

export function getDeterministicEval(kind: EvalKind): DeterministicEvalDefinition<unknown> {
  const e = REGISTRY.get(kind);
  if (!e) throw new Error(`Eval "${kind}" is not a deterministic eval`);
  return e;
}

export function listDeterministicEvals(): DeterministicEvalDefinition<unknown>[] {
  return [...REGISTRY.values()];
}

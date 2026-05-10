import type { EvalKind, JsonValue, RunMetrics } from '@agentlab/domain';

export interface EvalOutcome {
  kind: EvalKind;
  passed: boolean | null;
  score: number | null;
  comment: string | null;
  details: JsonValue | null;
}

export interface DeterministicEvalContext {
  finalOutput: string | null;
  metrics: RunMetrics;
}

export interface DeterministicEvalDefinition<TConfig = unknown> {
  kind: EvalKind;
  defaultConfig: TConfig;
  run: (context: DeterministicEvalContext, config: TConfig) => EvalOutcome;
}

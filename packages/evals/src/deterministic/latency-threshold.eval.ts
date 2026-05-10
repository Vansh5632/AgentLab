import type { DeterministicEvalDefinition } from '../types.js';

export interface LatencyThresholdConfig {
  maxLatencyMs: number;
}

export const latencyThresholdEval: DeterministicEvalDefinition<LatencyThresholdConfig> = {
  kind: 'latency_threshold',
  defaultConfig: { maxLatencyMs: 5000 },
  run({ metrics }, config) {
    const passed = metrics.latencyMs <= config.maxLatencyMs;
    return {
      kind: 'latency_threshold',
      passed,
      score: passed ? 1 : 0,
      comment: `latencyMs=${metrics.latencyMs} max=${config.maxLatencyMs}`,
      details: { latencyMs: metrics.latencyMs, max: config.maxLatencyMs },
    };
  },
};

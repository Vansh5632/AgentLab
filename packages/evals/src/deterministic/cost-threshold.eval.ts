import type { DeterministicEvalDefinition } from '../types.js';

export interface CostThresholdConfig {
  maxCostUsd: number;
}

export const costThresholdEval: DeterministicEvalDefinition<CostThresholdConfig> = {
  kind: 'cost_threshold',
  defaultConfig: { maxCostUsd: 0.05 },
  run({ metrics }, config) {
    const passed = metrics.estimatedCostUsd <= config.maxCostUsd;
    return {
      kind: 'cost_threshold',
      passed,
      score: passed ? 1 : 0,
      comment: `cost=${metrics.estimatedCostUsd} max=${config.maxCostUsd}`,
      details: { estimatedCostUsd: metrics.estimatedCostUsd, max: config.maxCostUsd },
    };
  },
};

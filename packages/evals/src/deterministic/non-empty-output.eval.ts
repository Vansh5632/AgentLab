import type { DeterministicEvalDefinition } from '../types.js';

export const nonEmptyOutputEval: DeterministicEvalDefinition<undefined> = {
  kind: 'non_empty_output',
  defaultConfig: undefined,
  run({ finalOutput }) {
    const passed = !!finalOutput && finalOutput.trim().length > 0;
    return {
      kind: 'non_empty_output',
      passed,
      score: passed ? 1 : 0,
      comment: passed ? 'Output is non-empty' : 'Output is empty',
      details: { length: finalOutput?.length ?? 0 },
    };
  },
};

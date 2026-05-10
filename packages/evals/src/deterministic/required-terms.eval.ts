import type { DeterministicEvalDefinition } from '../types.js';

export interface RequiredTermsConfig {
  terms: string[];
  caseSensitive?: boolean;
}

export const requiredTermsEval: DeterministicEvalDefinition<RequiredTermsConfig> = {
  kind: 'required_terms',
  defaultConfig: { terms: [], caseSensitive: false },
  run({ finalOutput }, config) {
    if (!finalOutput) {
      return {
        kind: 'required_terms',
        passed: false,
        score: 0,
        comment: 'No output to inspect',
        details: { missing: config.terms },
      };
    }
    const haystack = config.caseSensitive ? finalOutput : finalOutput.toLowerCase();
    const missing: string[] = [];
    for (const term of config.terms) {
      const needle = config.caseSensitive ? term : term.toLowerCase();
      if (!haystack.includes(needle)) missing.push(term);
    }
    const passed = missing.length === 0;
    return {
      kind: 'required_terms',
      passed,
      score: passed ? 1 : 0,
      comment: passed ? 'All required terms present' : `Missing: ${missing.join(', ')}`,
      details: { missing },
    };
  },
};

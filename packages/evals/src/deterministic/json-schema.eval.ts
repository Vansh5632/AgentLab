import { z } from 'zod';
import type { DeterministicEvalDefinition } from '../types.js';

export interface JsonSchemaEvalConfig {
  schema: z.ZodTypeAny;
}

export const jsonSchemaEval: DeterministicEvalDefinition<JsonSchemaEvalConfig> = {
  kind: 'json_schema_match',
  defaultConfig: { schema: z.object({}).passthrough() },
  run({ finalOutput }, config) {
    if (!finalOutput) {
      return {
        kind: 'json_schema_match',
        passed: false,
        score: 0,
        comment: 'No output to validate',
        details: null,
      };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(finalOutput);
    } catch (err) {
      return {
        kind: 'json_schema_match',
        passed: false,
        score: 0,
        comment: 'Output is not valid JSON',
        details: { error: (err as Error).message },
      };
    }
    const result = config.schema.safeParse(parsed);
    return {
      kind: 'json_schema_match',
      passed: result.success,
      score: result.success ? 1 : 0,
      comment: result.success ? 'Output matches schema' : 'Output does not match schema',
      details: result.success
        ? null
        : ({ issues: JSON.parse(JSON.stringify(result.error.issues)) } as Record<string, unknown> as never),
    };
  },
};

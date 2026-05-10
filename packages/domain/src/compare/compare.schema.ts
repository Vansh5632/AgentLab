import { z } from 'zod';
import { runSchema } from '../runs/run.schema.js';
import { evalResultSchema } from '../evals/eval.schema.js';

export const metricDeltaSchema = z.object({
  key: z.string(),
  left: z.number(),
  right: z.number(),
  delta: z.number(),
});

export const compareResultSchema = z.object({
  left: runSchema,
  right: runSchema,
  metricDeltas: z.array(metricDeltaSchema),
  configDiffs: z.array(
    z.object({
      path: z.string(),
      left: z.unknown(),
      right: z.unknown(),
    }),
  ),
  evals: z.object({
    left: z.array(evalResultSchema),
    right: z.array(evalResultSchema),
  }),
  traceSummaries: z.object({
    left: z.record(z.number().int().nonnegative()),
    right: z.record(z.number().int().nonnegative()),
  }),
  winner: z.enum(['left', 'right', 'tie', 'unknown']).default('unknown'),
});

export type CompareResult = z.infer<typeof compareResultSchema>;
export type MetricDelta = z.infer<typeof metricDeltaSchema>;

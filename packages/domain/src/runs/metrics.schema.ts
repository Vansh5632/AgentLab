import { z } from 'zod';

export const runMetricsSchema = z.object({
  latencyMs: z.number().int().nonnegative().default(0),
  promptTokens: z.number().int().nonnegative().default(0),
  completionTokens: z.number().int().nonnegative().default(0),
  totalTokens: z.number().int().nonnegative().default(0),
  estimatedCostUsd: z.number().nonnegative().default(0),
  toolCallCount: z.number().int().nonnegative().default(0),
  errorCount: z.number().int().nonnegative().default(0),
});

export type RunMetrics = z.infer<typeof runMetricsSchema>;

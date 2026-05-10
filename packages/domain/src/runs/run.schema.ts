import { z } from 'zod';
import { agentGraphSchema } from '../graph/agent-graph.schema.js';
import { runMetricsSchema } from './metrics.schema.js';
import { RUN_STATUSES } from './run-status.js';

export const runStatusSchema = z.enum(RUN_STATUSES);

export const runInputSchema = z.object({
  prompt: z.string(),
  scenario: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type RunInput = z.infer<typeof runInputSchema>;

export const runSchema = z.object({
  id: z.string().min(1),
  agentVersionId: z.string().min(1),
  projectId: z.string().min(1),
  status: runStatusSchema,
  input: runInputSchema,
  graphSnapshot: agentGraphSchema,
  finalOutput: z.string().nullable(),
  metrics: runMetricsSchema,
  startedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  failureReason: z.string().nullable(),
});

export type Run = z.infer<typeof runSchema>;

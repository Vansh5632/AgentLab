import { z } from 'zod';
import { jsonValueSchema } from '../common/json.js';
import { TRACE_EVENT_TYPES } from './trace-event-types.js';

export const traceEventTypeSchema = z.enum(TRACE_EVENT_TYPES);

export const traceEventSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  sequence: z.number().int().nonnegative(),
  type: traceEventTypeSchema,
  nodeId: z.string().nullable(),
  payload: jsonValueSchema,
  durationMs: z.number().int().nonnegative().nullable(),
  timestamp: z.string(),
});

export type TraceEvent = z.infer<typeof traceEventSchema>;

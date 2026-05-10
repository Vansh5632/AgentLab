import { z } from 'zod';
import { jsonValueSchema } from '../common/json.js';

export const EVAL_KINDS = [
  'manual_pass_fail',
  'manual_rating',
  'manual_comment',
  'non_empty_output',
  'json_schema_match',
  'required_terms',
  'latency_threshold',
  'cost_threshold',
  'llm_judge',
] as const;

export const evalKindSchema = z.enum(EVAL_KINDS);
export type EvalKind = z.infer<typeof evalKindSchema>;

export const evalResultSchema = z.object({
  id: z.string().min(1),
  runId: z.string().min(1),
  kind: evalKindSchema,
  passed: z.boolean().nullable(),
  score: z.number().nullable(),
  comment: z.string().nullable(),
  details: jsonValueSchema.nullable(),
  createdAt: z.string(),
});

export type EvalResult = z.infer<typeof evalResultSchema>;

export const manualRatingSchema = z.object({
  passed: z.boolean().optional(),
  rating: z.number().int().min(1).max(5).optional(),
  comment: z.string().max(1000).optional(),
});

export type ManualRatingInput = z.infer<typeof manualRatingSchema>;

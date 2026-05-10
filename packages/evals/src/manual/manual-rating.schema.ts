import { z } from 'zod';

export const manualRatingPayloadSchema = z
  .object({
    passed: z.boolean().optional(),
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().max(1000).optional(),
  })
  .refine(
    (v) => v.passed !== undefined || v.rating !== undefined || v.comment !== undefined,
    'Provide at least one of passed, rating, or comment',
  );

export type ManualRatingPayload = z.infer<typeof manualRatingPayloadSchema>;

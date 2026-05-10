import { z } from 'zod';

export const providerIdSchema = z.enum(['mock', 'openai', 'anthropic']);
export type ProviderId = z.infer<typeof providerIdSchema>;

export const modelDescriptorSchema = z.object({
  providerId: providerIdSchema,
  modelId: z.string().min(1),
  displayName: z.string().optional(),
  contextWindow: z.number().int().positive().optional(),
  supportsTools: z.boolean().default(false),
});

export type ModelDescriptor = z.infer<typeof modelDescriptorSchema>;

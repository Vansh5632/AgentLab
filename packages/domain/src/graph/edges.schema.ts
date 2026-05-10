import { z } from 'zod';

export const agentEdgeSchema = z.object({
  id: z.string().min(1),
  source: z.string().min(1),
  target: z.string().min(1),
});

export type AgentEdge = z.infer<typeof agentEdgeSchema>;

import { z } from 'zod';
import { agentNodeSchema } from './nodes.schema.js';
import { agentEdgeSchema } from './edges.schema.js';

export const agentGraphSchema = z.object({
  schemaVersion: z.literal('1.0'),
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  nodes: z.array(agentNodeSchema),
  edges: z.array(agentEdgeSchema),
  metadata: z.object({
    createdAt: z.string(),
    updatedAt: z.string(),
  }),
});

export type AgentGraph = z.infer<typeof agentGraphSchema>;

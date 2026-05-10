import { z } from 'zod';
import { providerIdSchema } from '../providers/model.schema.js';

const positionSchema = z.object({
  x: z.number(),
  y: z.number(),
});

const baseNode = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  position: positionSchema.optional(),
});

export const inputNodeConfigSchema = z.object({
  defaultValue: z.string().default(''),
  description: z.string().optional(),
});

export const inputNodeSchema = baseNode.extend({
  type: z.literal('input'),
  config: inputNodeConfigSchema,
});

export const llmNodeConfigSchema = z.object({
  providerId: providerIdSchema,
  modelId: z.string().min(1),
  systemPrompt: z.string().default(''),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().positive().max(32768).default(1024),
  // Output mode: free-form text or strict JSON output. JSON requires schema.
  outputMode: z.enum(['text', 'json']).default('text'),
  outputJsonSchema: z.unknown().optional(),
});

export const llmNodeSchema = baseNode.extend({
  type: z.literal('llm'),
  config: llmNodeConfigSchema,
});

export const toolNodeConfigSchema = z.object({
  toolId: z.string().min(1),
  description: z.string().optional(),
  inputSchema: z.unknown().optional(),
});

export const toolNodeSchema = baseNode.extend({
  type: z.literal('tool'),
  config: toolNodeConfigSchema,
});

export const memoryStrategySchema = z.enum(['none', 'buffer_window', 'simple_vector']);

export const memoryNodeConfigSchema = z.object({
  strategy: memoryStrategySchema,
  windowSize: z.number().int().positive().max(50).default(5),
  namespace: z.string().min(1).default('default'),
});

export const memoryNodeSchema = baseNode.extend({
  type: z.literal('memory'),
  config: memoryNodeConfigSchema,
});

export const outputNodeConfigSchema = z.object({
  format: z.enum(['text', 'json']).default('text'),
  schema: z.unknown().optional(),
});

export const outputNodeSchema = baseNode.extend({
  type: z.literal('output'),
  config: outputNodeConfigSchema,
});

export const agentNodeSchema = z.discriminatedUnion('type', [
  inputNodeSchema,
  llmNodeSchema,
  toolNodeSchema,
  memoryNodeSchema,
  outputNodeSchema,
]);

export type AgentNodeType = 'input' | 'llm' | 'tool' | 'memory' | 'output';
export type AgentNode = z.infer<typeof agentNodeSchema>;
export type InputNode = z.infer<typeof inputNodeSchema>;
export type LlmNode = z.infer<typeof llmNodeSchema>;
export type ToolNode = z.infer<typeof toolNodeSchema>;
export type MemoryNode = z.infer<typeof memoryNodeSchema>;
export type OutputNode = z.infer<typeof outputNodeSchema>;

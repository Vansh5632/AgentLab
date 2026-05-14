import { z } from 'zod';
import type { ProviderId } from '@agentlab/domain';

export const messageRoleSchema = z.enum(['system', 'user', 'assistant', 'tool']);
export type MessageRole = z.infer<typeof messageRoleSchema>;

export const toolCallRequestSchema = z.object({
  id: z.string(),
  name: z.string(),
  arguments: z.record(z.unknown()),
});

export type ToolCallRequest = z.infer<typeof toolCallRequestSchema>;

export const messageSchema = z.object({
  role: messageRoleSchema,
  content: z.string(),
  toolCallId: z.string().optional(),
  toolName: z.string().optional(),
  toolCalls: z.array(toolCallRequestSchema).optional(),
});

export type Message = z.infer<typeof messageSchema>;

export const toolDescriptorSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  inputSchema: z.unknown().optional(),
});

export type ToolDescriptor = z.infer<typeof toolDescriptorSchema>;

export const modelRequestSchema = z.object({
  providerId: z.string(),
  modelId: z.string(),
  messages: z.array(messageSchema),
  tools: z.array(toolDescriptorSchema).optional(),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().positive().default(1024),
  // scenario is metadata used by the mock provider only.
  scenario: z.string().optional(),
  responseFormat: z.enum(['text', 'json']).default('text'),
});

export type ModelRequest = z.infer<typeof modelRequestSchema>;

export const tokenUsageSchema = z.object({
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  totalTokens: z.number().int().nonnegative(),
});

export type TokenUsage = z.infer<typeof tokenUsageSchema>;

export const modelResponseSchema = z.object({
  content: z.string(),
  toolCalls: z.array(toolCallRequestSchema).default([]),
  usage: tokenUsageSchema,
  finishReason: z.enum(['stop', 'tool_calls', 'length', 'timeout', 'error']),
});

export type ModelResponse = z.infer<typeof modelResponseSchema>;

export class ProviderTimeoutError extends Error {
  constructor(public readonly providerId: string, public readonly modelId: string) {
    super(`Provider ${providerId}/${modelId} timed out`);
    this.name = 'ProviderTimeoutError';
  }
}

export class ProviderInvocationError extends Error {
  constructor(message: string, public readonly providerId: string) {
    super(message);
    this.name = 'ProviderInvocationError';
  }
}

export interface ProviderAdapter {
  readonly providerId: ProviderId;
  invoke: (request: ModelRequest) => Promise<ModelResponse>;
}

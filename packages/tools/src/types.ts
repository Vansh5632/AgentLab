import { z } from 'zod';

// Tool outputs must be JSON-serializable. We cannot encode that at the type
// level because zod default-with-output interferes; the runtime will JSON.stringify
// to enforce serializability.
export interface ToolDefinition<TInput = unknown, TOutput = unknown> {
  id: string;
  description: string;
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  jsonSchema?: Record<string, unknown>;
  execute: (input: TInput) => Promise<TOutput> | TOutput;
}

export class ToolValidationError extends Error {
  constructor(message: string, public readonly toolId: string, public readonly issues: unknown) {
    super(message);
    this.name = 'ToolValidationError';
  }
}

export class ToolTimeoutError extends Error {
  constructor(public readonly toolId: string, public readonly timeoutMs: number) {
    super(`Tool ${toolId} timed out after ${timeoutMs}ms`);
    this.name = 'ToolTimeoutError';
  }
}

export class ToolNotAllowedError extends Error {
  constructor(public readonly toolId: string, message: string) {
    super(message);
    this.name = 'ToolNotAllowedError';
  }
}

import type { ToolDefinition } from './types.js';
import { ToolValidationError } from './types.js';

export function validateToolInput(tool: ToolDefinition, input: unknown): unknown {
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    throw new ToolValidationError(
      `Invalid input for tool "${tool.id}"`,
      tool.id,
      parsed.error.issues,
    );
  }
  return parsed.data;
}

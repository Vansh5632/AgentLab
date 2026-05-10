import type { ToolDefinition } from './types.js';
import { calculatorTool } from './builtins/calculator.tool.js';
import { mockSearchTool } from './builtins/mock-search.tool.js';

const REGISTRY = new Map<string, ToolDefinition>();

REGISTRY.set(calculatorTool.id, calculatorTool as unknown as ToolDefinition);
REGISTRY.set(mockSearchTool.id, mockSearchTool as unknown as ToolDefinition);

export function getTool(id: string): ToolDefinition {
  const tool = REGISTRY.get(id);
  if (!tool) throw new Error(`Tool "${id}" is not registered`);
  return tool;
}

export function listTools(): ToolDefinition[] {
  return [...REGISTRY.values()];
}

export function hasTool(id: string): boolean {
  return REGISTRY.has(id);
}

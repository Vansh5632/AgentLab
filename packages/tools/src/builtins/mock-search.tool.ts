import { z } from 'zod';
import type { ToolDefinition } from '../types.js';

const mockSearchInputSchema = z.object({
  query: z.string().min(1).max(200),
  limit: z.number().int().positive().max(10).default(3),
});

type MockSearchInput = z.infer<typeof mockSearchInputSchema>;

const FIXTURE_RESULTS: Record<string, string[]> = {
  agentlab: [
    'AgentLab is a visual experimentation platform for AI agents.',
    'AgentLab MVP focuses on a single-agent reproducible run loop.',
    'AgentLab traces are append-only event logs.',
  ],
  weather: [
    'Mock forecast: 21C and clear skies.',
    'Mock historical average: 18C in May.',
    'Mock advisory: dress in layers.',
  ],
};

export interface MockSearchOutput {
  query: string;
  results: string[];
  [key: string]: unknown;
}

export const mockSearchTool: ToolDefinition<MockSearchInput, MockSearchOutput> = {
  id: 'mock_search',
  description: 'Returns deterministic search snippets for known queries.',
  inputSchema: mockSearchInputSchema,
  jsonSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        minLength: 1,
        maxLength: 200,
        description: 'The search query to look up in the deterministic fixture index.',
      },
      limit: {
        type: 'integer',
        minimum: 1,
        maximum: 10,
        description: 'Maximum number of snippets to return.',
      },
    },
    required: ['query'],
    additionalProperties: false,
  },
  execute(input) {
    const key = input.query.toLowerCase().split(/\s+/)[0] ?? '';
    const all = FIXTURE_RESULTS[key] ?? [
      `Mock result 1 for "${input.query}"`,
      `Mock result 2 for "${input.query}"`,
      `Mock result 3 for "${input.query}"`,
    ];
    return { query: input.query, results: all.slice(0, input.limit) };
  },
};

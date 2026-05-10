import type {
  ModelRequest,
  ModelResponse,
  ProviderAdapter,
  ToolCallRequest,
} from '../types.js';
import { ProviderTimeoutError } from '../types.js';

export const MOCK_SCENARIOS = [
  'simple_completion',
  'tool_call_requested',
  'invalid_json',
  'provider_timeout',
  'high_token_usage',
  'empty_output',
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

function approximateTokens(text: string): number {
  if (text.length === 0) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

function pickScenario(req: ModelRequest): MockScenario {
  const candidate = (req.scenario ?? '').toLowerCase();
  if ((MOCK_SCENARIOS as readonly string[]).includes(candidate)) {
    return candidate as MockScenario;
  }
  // If the most recent user message asks for tool use, simulate it.
  const last = req.messages[req.messages.length - 1];
  if (last?.role === 'tool') return 'simple_completion';
  if (last && /calculate|search/i.test(last.content) && (req.tools?.length ?? 0) > 0) {
    return 'tool_call_requested';
  }
  return 'simple_completion';
}

function buildSimpleCompletion(req: ModelRequest): ModelResponse {
  const lastUser = [...req.messages].reverse().find((m) => m.role === 'user');
  const promptText = req.messages.map((m) => m.content).join(' ');
  const content = `Mock response to: ${lastUser?.content ?? '<no input>'}`;
  const promptTokens = approximateTokens(promptText);
  const completionTokens = approximateTokens(content);
  return {
    content,
    toolCalls: [],
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
    },
    finishReason: 'stop',
  };
}

function buildToolCallResponse(req: ModelRequest): ModelResponse {
  const toolName = req.tools?.[0]?.name ?? 'calculator';
  const toolCall: ToolCallRequest = {
    id: 'call_mock_1',
    name: toolName,
    arguments: toolName === 'calculator' ? { expression: '2 + 2' } : { query: 'agentlab' },
  };
  return {
    content: '',
    toolCalls: [toolCall],
    usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30 },
    finishReason: 'tool_calls',
  };
}

function buildInvalidJson(_req: ModelRequest): ModelResponse {
  return {
    content: '{"answer": "yes",,,,}',
    toolCalls: [],
    usage: { promptTokens: 8, completionTokens: 8, totalTokens: 16 },
    finishReason: 'stop',
  };
}

function buildHighTokenUsage(req: ModelRequest): ModelResponse {
  const promptTokens = 12000;
  const completionTokens = 8000;
  return {
    content: 'Long mock answer covering many tokens for budget testing.',
    toolCalls: [],
    usage: {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
    },
    finishReason: 'length',
  };
}

function buildEmptyOutput(_req: ModelRequest): ModelResponse {
  return {
    content: '',
    toolCalls: [],
    usage: { promptTokens: 5, completionTokens: 0, totalTokens: 5 },
    finishReason: 'stop',
  };
}

export const mockAdapter: ProviderAdapter = {
  providerId: 'mock',
  async invoke(req) {
    const scenario = pickScenario(req);
    switch (scenario) {
      case 'simple_completion':
        return buildSimpleCompletion(req);
      case 'tool_call_requested':
        return buildToolCallResponse(req);
      case 'invalid_json':
        return buildInvalidJson(req);
      case 'high_token_usage':
        return buildHighTokenUsage(req);
      case 'empty_output':
        return buildEmptyOutput(req);
      case 'provider_timeout':
        throw new ProviderTimeoutError('mock', req.modelId);
    }
  },
};

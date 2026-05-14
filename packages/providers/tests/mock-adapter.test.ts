import { describe, expect, it, vi } from 'vitest';
import {
  createOpenAIAdapter,
  estimateCost,
  getProvider,
  listProviders,
  mockAdapter,
  modelResponseSchema,
  ProviderTimeoutError,
  type ModelRequest,
} from '../src/index.js';

const baseRequest = (scenario?: string, withTools = false): ModelRequest => ({
  providerId: 'mock',
  modelId: 'mock-deterministic',
  messages: [
    { role: 'system', content: 'You are helpful.' },
    { role: 'user', content: scenario === 'tool_call_requested' ? 'calculate 2+2' : 'hi' },
  ],
  temperature: 0.7,
  maxTokens: 1024,
  responseFormat: 'text',
  ...(scenario ? { scenario } : {}),
  ...(withTools
    ? { tools: [{ name: 'calculator', description: 'arithmetic' }] }
    : {}),
});

describe('mock provider scenarios', () => {
  it('simple_completion returns a valid response', async () => {
    const res = await mockAdapter.invoke(baseRequest('simple_completion'));
    expect(modelResponseSchema.parse(res)).toEqual(res);
    expect(res.content).toContain('Mock response');
    expect(res.finishReason).toBe('stop');
  });

  it('tool_call_requested returns a tool_calls finish reason', async () => {
    const res = await mockAdapter.invoke(baseRequest('tool_call_requested', true));
    expect(res.finishReason).toBe('tool_calls');
    expect(res.toolCalls).toHaveLength(1);
    expect(res.toolCalls[0]?.name).toBe('calculator');
  });

  it('invalid_json returns malformed json content', async () => {
    const res = await mockAdapter.invoke(baseRequest('invalid_json'));
    expect(() => JSON.parse(res.content)).toThrow();
    expect(res.finishReason).toBe('stop');
  });

  it('provider_timeout throws ProviderTimeoutError', async () => {
    await expect(mockAdapter.invoke(baseRequest('provider_timeout'))).rejects.toBeInstanceOf(
      ProviderTimeoutError,
    );
  });

  it('high_token_usage exceeds 10k tokens', async () => {
    const res = await mockAdapter.invoke(baseRequest('high_token_usage'));
    expect(res.usage.totalTokens).toBeGreaterThan(10000);
    expect(res.finishReason).toBe('length');
  });

  it('empty_output returns content of length 0', async () => {
    const res = await mockAdapter.invoke(baseRequest('empty_output'));
    expect(res.content).toBe('');
    expect(modelResponseSchema.parse(res)).toEqual(res);
  });
});

describe('cost estimator', () => {
  it('returns 0 for the deterministic mock model', () => {
    expect(
      estimateCost({
        providerId: 'mock',
        modelId: 'mock-deterministic',
        usage: { promptTokens: 100, completionTokens: 100, totalTokens: 200 },
      }),
    ).toBe(0);
  });

  it('matches expected price for the expensive mock model', () => {
    const cost = estimateCost({
      providerId: 'mock',
      modelId: 'mock-expensive',
      usage: { promptTokens: 1000, completionTokens: 1000, totalTokens: 2000 },
    });
    expect(cost).toBeCloseTo(0.04, 6);
  });
});

describe('registry', () => {
  it('exposes mock provider', () => {
    expect(listProviders()).toContain('mock');
    expect(getProvider('mock')).toBe(mockAdapter);
  });

  it('exposes OpenAI provider', () => {
    expect(listProviders()).toContain('openai');
    expect(getProvider('openai').providerId).toBe('openai');
  });

  it('throws on unknown provider', () => {
    expect(() => getProvider('anthropic')).toThrow();
  });
});

describe('OpenAI adapter', () => {
  it('maps a text completion into the provider response shape', async () => {
    const create = vi.fn(async () => ({
      choices: [
        {
          message: { role: 'assistant', content: 'Real response' },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 11, completion_tokens: 7, total_tokens: 18 },
    }));
    const adapter = createOpenAIAdapter({
      client: { chat: { completions: { create } } },
    });

    const res = await adapter.invoke({
      providerId: 'openai',
      modelId: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'hello' }],
      temperature: 0.2,
      maxTokens: 128,
      responseFormat: 'text',
    });

    expect(res.content).toBe('Real response');
    expect(res.finishReason).toBe('stop');
    expect(res.usage.totalTokens).toBe(18);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'gpt-4o-mini',
        max_tokens: 128,
      }),
    );
  });

  it('maps OpenAI function calls into runtime tool calls', async () => {
    const create = vi.fn(async () => ({
      choices: [
        {
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_1',
                type: 'function',
                function: { name: 'calculator', arguments: '{"expression":"2 + 2"}' },
              },
            ],
          },
          finish_reason: 'tool_calls',
        },
      ],
      usage: { prompt_tokens: 20, completion_tokens: 5, total_tokens: 25 },
    }));
    const adapter = createOpenAIAdapter({
      client: { chat: { completions: { create } } },
    });

    const res = await adapter.invoke({
      providerId: 'openai',
      modelId: 'gpt-4o-mini',
      messages: [{ role: 'user', content: 'calculate 2+2' }],
      tools: [
        {
          name: 'calculator',
          description: 'arithmetic',
          inputSchema: {
            type: 'object',
            properties: { expression: { type: 'string' } },
            required: ['expression'],
          },
        },
      ],
      temperature: 0.2,
      maxTokens: 128,
      responseFormat: 'text',
    });

    expect(res.finishReason).toBe('tool_calls');
    expect(res.toolCalls).toEqual([
      { id: 'call_1', name: 'calculator', arguments: { expression: '2 + 2' } },
    ]);
  });

  it('fails clearly when no API key is configured', async () => {
    const adapter = createOpenAIAdapter({ apiKey: '' });
    await expect(
      adapter.invoke({
        providerId: 'openai',
        modelId: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'hello' }],
        temperature: 0.2,
        maxTokens: 128,
        responseFormat: 'text',
      }),
    ).rejects.toThrow('OPENAI_API_KEY is not configured');
  });

  it('wraps SDK errors without leaking credentials', async () => {
    const create = vi.fn(async () => {
      throw new Error('401 invalid api key');
    });
    const adapter = createOpenAIAdapter({
      client: { chat: { completions: { create } } },
    });

    await expect(
      adapter.invoke({
        providerId: 'openai',
        modelId: 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'hello' }],
        temperature: 0.2,
        maxTokens: 128,
        responseFormat: 'text',
      }),
    ).rejects.toThrow('OpenAI request failed');
  });
});

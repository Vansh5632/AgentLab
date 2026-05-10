import { describe, expect, it } from 'vitest';
import {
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

  it('throws on unknown provider', () => {
    expect(() => getProvider('openai')).toThrow();
  });
});

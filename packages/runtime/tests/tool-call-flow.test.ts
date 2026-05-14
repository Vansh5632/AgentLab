import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { makeGraph } from '@agentlab/test-utils';
import { createTestContext } from './helpers.js';
import type { ModelRequest, ProviderAdapter } from '@agentlab/providers';

describe('tool call flow', () => {
  it('emits tool.requested + tool.completed and loops back into LLM', async () => {
    const graph = makeGraph({ withTools: 1 });
    const { ctx, sink } = createTestContext({
      graph,
      input: { prompt: 'please calculate 2+2 for me', scenario: 'tool_call_requested' },
    });
    const result = await executeAgentGraph(ctx);
    const types = sink.events.map((e) => e.type);
    expect(types).toContain('tool.requested');
    expect(types).toContain('tool.completed');
    // After tool call, model is called again -> at least 2 llm.requested
    const llmRequested = types.filter((t) => t === 'llm.requested').length;
    expect(llmRequested).toBeGreaterThanOrEqual(2);
    expect(result.metrics.toolCallCount).toBeGreaterThan(0);
  });

  it('preserves assistant tool calls without duplicating system messages on loopback', async () => {
    const graph = makeGraph({ withTools: 1 });
    const requests: ModelRequest[] = [];
    let callCount = 0;
    const provider: ProviderAdapter = {
      providerId: 'mock',
      async invoke(request) {
        requests.push(request);
        callCount += 1;
        if (callCount === 1) {
          return {
            content: '',
            toolCalls: [
              {
                id: 'call_test_1',
                name: 'calculator',
                arguments: { expression: '2 + 2' },
              },
            ],
            usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
            finishReason: 'tool_calls',
          };
        }
        return {
          content: 'The answer is 4.',
          toolCalls: [],
          usage: { promptTokens: 18, completionTokens: 6, totalTokens: 24 },
          finishReason: 'stop',
        };
      },
    };
    const { ctx } = createTestContext({
      graph,
      input: { prompt: 'please calculate 2+2 for me' },
    });
    ctx.providers = { get: () => provider };

    await executeAgentGraph(ctx);

    expect(requests).toHaveLength(2);
    const secondMessages = requests[1]!.messages;
    expect(secondMessages.filter((message) => message.role === 'system')).toHaveLength(1);
    expect(secondMessages.filter((message) => message.role === 'user')).toHaveLength(1);
    expect(
      secondMessages.some(
        (message) => message.role === 'assistant' && message.toolCalls?.[0]?.id === 'call_test_1',
      ),
    ).toBe(true);
    expect(
      secondMessages.some(
        (message) => message.role === 'tool' && message.toolCallId === 'call_test_1',
      ),
    ).toBe(true);
  });
});

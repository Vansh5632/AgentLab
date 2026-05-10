import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { makeGraph } from '@agentlab/test-utils';
import { createTestContext } from './helpers.js';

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
});

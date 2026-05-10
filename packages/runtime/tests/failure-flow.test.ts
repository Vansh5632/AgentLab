import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { createTestContext } from './helpers.js';

describe('failure flow', () => {
  it('emits run.failed when provider times out', async () => {
    const { ctx, sink } = createTestContext({
      input: { prompt: 'go', scenario: 'provider_timeout' },
    });
    const result = await executeAgentGraph(ctx);
    expect(result.status).toBe('failed');
    expect(result.failureReason).toContain('timed out');
    expect(sink.events.some((e) => e.type === 'run.failed')).toBe(true);
    const failed = sink.events.find((e) => e.type === 'run.failed')!;
    expect(failed.nodeId).toBeTypeOf('string');
  });

  it('emits run.failed for invalid graph (missing LLM)', async () => {
    const { ctx, sink, graph } = createTestContext();
    graph.nodes = graph.nodes.filter((n) => n.type !== 'llm');
    graph.edges = [];
    const result = await executeAgentGraph(ctx);
    expect(result.status).toBe('failed');
    expect(sink.events.some((e) => e.type === 'run.failed')).toBe(true);
  });
});

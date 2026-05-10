import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { expectNoSecrets } from '@agentlab/test-utils';
import { createTestContext } from './helpers.js';

describe('executeAgentGraph happy path', () => {
  it('runs Input -> LLM -> Output and emits the expected trace sequence', async () => {
    const { ctx, sink } = createTestContext();
    const result = await executeAgentGraph(ctx);
    expect(result.status).toBe('completed');
    expect(result.finalOutput).toContain('Mock response');
    const types = sink.events.map((e) => e.type);
    expect(types[0]).toBe('run.created');
    expect(types).toContain('run.started');
    expect(types).toContain('graph.validated');
    expect(types).toContain('llm.requested');
    expect(types).toContain('llm.completed');
    expect(types).toContain('run.completed');
  });

  it('captures token usage and latency', async () => {
    const { ctx } = createTestContext();
    const result = await executeAgentGraph(ctx);
    expect(result.metrics.totalTokens).toBeGreaterThan(0);
    expect(result.metrics.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('does not leak api-key-like content into trace events under normal use', async () => {
    const { ctx, sink } = createTestContext({
      input: { prompt: 'Summarize the AgentLab MVP scope.' },
    });
    await executeAgentGraph(ctx);
    expectNoSecrets(sink.events);
  });
});

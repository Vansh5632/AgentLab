import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { createTestContext } from './helpers.js';

describe('eval flow', () => {
  it('runs deterministic evals and emits eval.completed', async () => {
    const { ctx, sink } = createTestContext({
      evalKinds: ['non_empty_output', 'latency_threshold'],
    });
    const result = await executeAgentGraph(ctx);
    expect(result.evals.length).toBe(2);
    const evalCompleted = sink.events.filter((e) => e.type === 'eval.completed');
    expect(evalCompleted.length).toBe(2);
  });
});

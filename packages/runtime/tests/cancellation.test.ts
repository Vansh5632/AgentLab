import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { createTestContext } from './helpers.js';

describe('cancellation', () => {
  it('halts mid-run and emits run.canceled', async () => {
    const controller = new AbortController();
    controller.abort();
    const { ctx, sink } = createTestContext({ signal: controller.signal });
    const result = await executeAgentGraph(ctx);
    expect(result.status).toBe('canceled');
    expect(sink.events.some((e) => e.type === 'run.canceled')).toBe(true);
  });
});

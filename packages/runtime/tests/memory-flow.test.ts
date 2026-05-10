import { describe, expect, it } from 'vitest';
import { executeAgentGraph } from '../src/index.js';
import { makeGraph } from '@agentlab/test-utils';
import { createTestContext } from './helpers.js';

describe('memory flow', () => {
  it('emits memory.read and memory.write when buffer_window memory is configured', async () => {
    const graph = makeGraph({ withMemory: true });
    const { ctx, sink } = createTestContext({ graph });
    await executeAgentGraph(ctx);
    const types = sink.events.map((e) => e.type);
    expect(types).toContain('memory.read');
    expect(types).toContain('memory.write');
  });
});

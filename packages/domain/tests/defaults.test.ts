import { describe, expect, it } from 'vitest';
import { defaultGraph, validateGraph, agentGraphSchema } from '../src/index.js';

describe('defaultGraph', () => {
  it('passes validation', () => {
    const graph = defaultGraph();
    const result = validateGraph(graph);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('round-trips through JSON', () => {
    const graph = defaultGraph({ name: 'Round Trip' });
    const cloned = agentGraphSchema.parse(JSON.parse(JSON.stringify(graph)));
    expect(cloned).toEqual(graph);
  });

  it('uses input -> llm -> output topology', () => {
    const graph = defaultGraph();
    const types = graph.nodes.map((n) => n.type).sort();
    expect(types).toEqual(['input', 'llm', 'output']);
    expect(graph.edges).toHaveLength(2);
  });
});

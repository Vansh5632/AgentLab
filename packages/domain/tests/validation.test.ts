import { describe, expect, it } from 'vitest';
import {
  defaultGraph,
  validateGraph,
  type AgentGraph,
  makeNodeId,
  makeEdgeId,
} from '../src/index.js';

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

describe('validateGraph rules', () => {
  it('rule 1+2: rejects missing required nodes', () => {
    const graph = clone(defaultGraph());
    graph.nodes = graph.nodes.filter((n) => n.type !== 'llm');
    graph.edges = [];
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'MISSING_REQUIRED_NODE')).toBe(true);
  });

  it('rule 2: rejects duplicate required nodes', () => {
    const graph = clone(defaultGraph());
    const llm = graph.nodes.find((n) => n.type === 'llm')!;
    graph.nodes.push({ ...llm, id: makeNodeId() });
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'DUPLICATE_REQUIRED_NODE')).toBe(true);
  });

  it('rule 3: rejects disconnected required nodes', () => {
    const graph = clone(defaultGraph());
    graph.edges = [];
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(
      result.errors.some(
        (e) => e.code === 'OUTPUT_UNREACHABLE_FROM_INPUT' || e.code === 'LLM_UNREACHABLE',
      ),
    ).toBe(true);
  });

  it('rule 4: rejects edges that reference unknown nodes (unsupported edge pattern)', () => {
    const graph = clone(defaultGraph());
    graph.edges.push({ id: makeEdgeId(), source: 'node_ghost', target: graph.nodes[0]!.id });
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'EDGE_REFERENCES_UNKNOWN_NODE')).toBe(true);
  });

  it('rule 5: rejects cycles', () => {
    const graph = clone(defaultGraph());
    const [a, b] = graph.nodes;
    graph.edges.push({ id: makeEdgeId(), source: b!.id, target: a!.id });
    graph.edges.push({ id: makeEdgeId(), source: a!.id, target: b!.id });
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'CYCLE_DETECTED')).toBe(true);
  });

  it('rule 6: rejects invalid provider/model settings', () => {
    const graph = clone(defaultGraph());
    const llm = graph.nodes.find((n) => n.type === 'llm');
    if (llm && llm.type === 'llm') {
      // bypass schema by forcing empty model id via untyped cast
      (llm.config as { modelId: string }).modelId = '';
    }
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
  });

  it('rule 7: rejects invalid tool schemas', () => {
    const graph: AgentGraph = clone(defaultGraph());
    graph.nodes.push({
      id: makeNodeId(),
      type: 'tool',
      label: 'Bad Tool',
      config: { toolId: 'calculator', inputSchema: 'not-an-object' as unknown as object },
    });
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_TOOL_SCHEMA')).toBe(true);
  });

  it('rule 8: requires output schema for json output', () => {
    const graph = clone(defaultGraph());
    const out = graph.nodes.find((n) => n.type === 'output')!;
    if (out.type === 'output') {
      out.config.format = 'json';
      out.config.schema = undefined;
    }
    const result = validateGraph(graph);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.code === 'OUTPUT_SCHEMA_REQUIRED')).toBe(true);
  });

  it('rule 9: warns on unsupported memory configuration', () => {
    const graph = clone(defaultGraph());
    graph.nodes.push({
      id: makeNodeId(),
      type: 'memory',
      label: 'Memory',
      config: { strategy: 'simple_vector', windowSize: 5, namespace: 'default' },
    });
    const llm = graph.nodes.find((n) => n.type === 'llm')!;
    graph.edges.unshift({ id: makeEdgeId(), source: graph.nodes[0]!.id, target: llm.id });
    const result = validateGraph(graph);
    expect(result.warnings.some((w) => w.code === 'MEMORY_VECTOR_NOT_SUPPORTED')).toBe(true);
  });

  it('positive: a default graph with optional buffer_window memory passes', () => {
    const graph = clone(defaultGraph());
    const memNodeId = makeNodeId();
    const inputId = graph.nodes.find((n) => n.type === 'input')!.id;
    const llmId = graph.nodes.find((n) => n.type === 'llm')!.id;
    graph.nodes.push({
      id: memNodeId,
      type: 'memory',
      label: 'Memory',
      config: { strategy: 'buffer_window', windowSize: 5, namespace: 'default' },
    });
    // Wire input -> memory -> llm in addition to the existing input -> llm edge.
    graph.edges.push({ id: makeEdgeId(), source: inputId, target: memNodeId });
    graph.edges.push({ id: makeEdgeId(), source: memNodeId, target: llmId });
    const result = validateGraph(graph);
    expect(result.ok).toBe(true);
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultGraph, validateGraph } from '@agentlab/domain';
import { createApp, type AppHandle } from '../src/index.js';

let handle: AppHandle;

beforeEach(async () => {
  handle = await createApp({ databaseUrl: ':memory:' });
});

afterEach(async () => {
  await handle.shutdown();
});

const inject = (method: 'GET' | 'POST', url: string, payload?: unknown) =>
  handle.app.inject({
    method,
    url,
    payload,
    headers: payload ? { 'content-type': 'application/json' } : undefined,
  });

async function bootstrap() {
  const project = (await inject('POST', '/api/projects', { name: 'Acceptance' })).json();
  const agent = (await inject('POST', `/api/projects/${project.id}/agents`, { name: 'A' })).json();
  // graph with calculator tool
  const graph = defaultGraph();
  const llm = graph.nodes.find((n) => n.type === 'llm')!;
  graph.nodes.push({
    id: 'node_calc',
    type: 'tool',
    label: 'Calculator',
    config: { toolId: 'calculator' },
  });
  graph.edges.push({ id: 'edge_calc', source: llm.id, target: 'node_calc' });
  const version = (
    await inject('POST', `/api/agents/${agent.id}/versions`, { graph })
  ).json();
  return { project, agent, version, graph };
}

async function waitFor(runId: string, timeoutMs = 3000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await inject('GET', `/api/runs/${runId}`);
    if (['completed', 'failed', 'canceled'].includes(res.json().status)) return res.json();
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`Run ${runId} never finished`);
}

describe('AgentLab MVP acceptance', () => {
  it('1. Build a graph (Input -> LLM -> Output) and 2. validate it', async () => {
    const graph = defaultGraph();
    expect(validateGraph(graph).ok).toBe(true);
    const validateRes = (await inject('POST', '/api/graphs/validate', { graph })).json();
    expect(validateRes.ok).toBe(true);
  });

  it('3. Run with the mock provider and 4. trace renders in expected order', async () => {
    const { version } = await bootstrap();
    const start = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'Summarise AgentLab' },
        evalKinds: ['non_empty_output', 'latency_threshold', 'cost_threshold'],
      })
    ).json();
    const run = await waitFor(start.runId);
    expect(run.status).toBe('completed');
    const events = (await inject('GET', `/api/runs/${start.runId}/events`)).json();
    const types = events.map((e: { type: string }) => e.type);
    expect(types[0]).toBe('run.created');
    expect(types).toContain('graph.validated');
    expect(types).toContain('llm.requested');
    expect(types).toContain('llm.completed');
    expect(types[types.length - 1]).toBe('run.completed');
  });

  it('5. Tool calls trigger paired tool.requested + tool.completed events', async () => {
    const { version } = await bootstrap();
    const start = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'calculate 2+2', scenario: 'tool_call_requested' },
      })
    ).json();
    await waitFor(start.runId);
    const events = (await inject('GET', `/api/runs/${start.runId}/events`)).json();
    const types = events.map((e: { type: string }) => e.type);
    expect(types).toContain('tool.requested');
    expect(types).toContain('tool.completed');
  });

  it('6. Memory writes round-trip via buffer_window', async () => {
    const { agent } = await bootstrap();
    const graph = defaultGraph();
    const inputId = graph.nodes.find((n) => n.type === 'input')!.id;
    const llmId = graph.nodes.find((n) => n.type === 'llm')!.id;
    graph.nodes.push({
      id: 'node_mem',
      type: 'memory',
      label: 'Memory',
      config: { strategy: 'buffer_window', windowSize: 3, namespace: 'default' },
    });
    graph.edges.push({ id: 'edge_im', source: inputId, target: 'node_mem' });
    graph.edges.push({ id: 'edge_ml', source: 'node_mem', target: llmId });
    const version = (
      await inject('POST', `/api/agents/${agent.id}/versions`, { graph })
    ).json();
    const start = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'remember me' },
      })
    ).json();
    await waitFor(start.runId);
    const events = (await inject('GET', `/api/runs/${start.runId}/events`)).json();
    const types = events.map((e: { type: string }) => e.type);
    expect(types).toContain('memory.read');
    expect(types).toContain('memory.write');
  });

  it('7. Deterministic evals run after final output', async () => {
    const { version } = await bootstrap();
    const start = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'hi' },
        evalKinds: ['non_empty_output'],
      })
    ).json();
    await waitFor(start.runId);
    const evals = (await inject('GET', `/api/runs/${start.runId}/evals`)).json();
    expect(evals.length).toBe(1);
    expect(evals[0]?.kind).toBe('non_empty_output');
    expect(evals[0]?.passed).toBe(true);
  });

  it('8. Manual rating persists and reads back', async () => {
    const { version } = await bootstrap();
    const start = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'hi' },
      })
    ).json();
    await waitFor(start.runId);
    await inject('POST', `/api/runs/${start.runId}/evals/manual`, {
      rating: 5,
      comment: 'looks good',
    });
    const evals = (await inject('GET', `/api/runs/${start.runId}/evals`)).json();
    expect(
      evals.some((e: { kind: string; score: number | null }) => e.kind === 'manual_rating' && e.score === 5),
    ).toBe(true);
  });

  it('9. Compare two runs and surface metric deltas', async () => {
    const { version } = await bootstrap();
    const a = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'simple', scenario: 'simple_completion' },
      })
    ).json();
    await waitFor(a.runId);
    const b = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'long', scenario: 'high_token_usage' },
      })
    ).json();
    await waitFor(b.runId);
    const cmp = (
      await inject('GET', `/api/compare/runs?leftRunId=${a.runId}&rightRunId=${b.runId}`)
    ).json();
    const tokenDelta = cmp.metricDeltas.find((d: { key: string }) => d.key === 'totalTokens');
    expect(tokenDelta.delta).toBeGreaterThan(0);
  });

  it('10. End-to-end loop completes without any provider key', async () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const { version } = await bootstrap();
    const start = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'final acceptance' },
      })
    ).json();
    const run = await waitFor(start.runId);
    expect(run.status).toBe('completed');
  });
});

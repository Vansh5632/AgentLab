import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp, type AppHandle } from '../src/index.js';
import { defaultGraph } from '@agentlab/domain';

let handle: AppHandle;
const originalOpenAIApiKey = process.env.OPENAI_API_KEY;
const originalOpenAIModel = process.env.OPENAI_MODEL;

beforeEach(async () => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
  handle = await createApp({ databaseUrl: ':memory:' });
});

afterEach(async () => {
  await handle.shutdown();
  restoreOpenAIEnv();
});

async function inject(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown) {
  return handle.app.inject({
    method,
    url,
    payload,
    headers: payload ? { 'content-type': 'application/json' } : undefined,
  });
}

async function bootstrapAgent() {
  const proj = await inject('POST', '/api/projects', { name: 'P' });
  const project = proj.json();
  const agentRes = await inject('POST', `/api/projects/${project.id}/agents`, { name: 'A' });
  const agent = agentRes.json();
  const versionRes = await inject('POST', `/api/agents/${agent.id}/versions`, {
    graph: defaultGraph(),
  });
  const version = versionRes.json();
  return { project, agent, version };
}

async function waitForCompletion(runId: string, timeoutMs = 2000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const res = await inject('GET', `/api/runs/${runId}`);
    if (['completed', 'failed', 'canceled'].includes(res.json().status)) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`Run ${runId} did not complete within ${timeoutMs}ms`);
}

describe('AgentLab API integration', () => {
  it('serves a useful root page for browser visits', async () => {
    const res = await inject('GET', '/');
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.body).toContain('AgentLab API is running');
    expect(res.body).toContain('/api/projects');
  });

  it('creates a project, an agent, and a version', async () => {
    const { project, agent, version } = await bootstrapAgent();
    expect(project.id.startsWith('project_')).toBe(true);
    expect(agent.id.startsWith('agent_')).toBe(true);
    expect(version.id.startsWith('version_')).toBe(true);
  });

  it('runs a graph end-to-end and persists trace events', async () => {
    const { version } = await bootstrapAgent();
    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'Hi mock' },
      evalKinds: ['non_empty_output', 'latency_threshold'],
    });
    expect(startRes.statusCode).toBe(201);
    const { runId } = startRes.json();
    await waitForCompletion(runId);
    const run = (await inject('GET', `/api/runs/${runId}`)).json();
    expect(run.status).toBe('completed');
    expect(run.finalOutput).toContain('Mock response');
    const events = (await inject('GET', `/api/runs/${runId}/events`)).json();
    const types = events.map((e: { type: string }) => e.type);
    expect(types).toContain('run.completed');
    expect(types).toContain('llm.completed');
    const evals = (await inject('GET', `/api/runs/${runId}/evals`)).json();
    expect(evals.length).toBe(2);
  });

  it('returns run.failed events when the provider times out', async () => {
    const { version } = await bootstrapAgent();
    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'go', scenario: 'provider_timeout' },
    });
    const { runId } = startRes.json();
    await waitForCompletion(runId);
    const run = (await inject('GET', `/api/runs/${runId}`)).json();
    expect(run.status).toBe('failed');
    const events = (await inject('GET', `/api/runs/${runId}/events`)).json();
    expect(events.some((e: { type: string }) => e.type === 'run.failed')).toBe(true);
  });

  it('emits tool.requested + tool.completed when scenario triggers tool calls', async () => {
    const proj = await inject('POST', '/api/projects', { name: 'P' });
    const project = proj.json();
    const agentRes = await inject('POST', `/api/projects/${project.id}/agents`, { name: 'A' });
    const agent = agentRes.json();
    // graph with a tool node
    const graph = defaultGraph();
    const llm = graph.nodes.find((n) => n.type === 'llm')!;
    graph.nodes.push({
      id: 'node_tool_1',
      type: 'tool',
      label: 'Calculator',
      config: { toolId: 'calculator' },
    });
    graph.edges.push({ id: 'edge_tool_1', source: llm.id, target: 'node_tool_1' });
    const versionRes = await inject('POST', `/api/agents/${agent.id}/versions`, { graph });
    const version = versionRes.json();
    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'please calculate 2+2', scenario: 'tool_call_requested' },
    });
    const { runId } = startRes.json();
    await waitForCompletion(runId, 5000);
    const events = (await inject('GET', `/api/runs/${runId}/events`)).json();
    const types = events.map((e: { type: string }) => e.type);
    expect(types).toContain('tool.requested');
    expect(types).toContain('tool.completed');
  });

  it('rejects invalid graphs at validation endpoint', async () => {
    const res = await inject('POST', '/api/graphs/validate', { graph: { nope: true } });
    const body = res.json();
    expect(body.ok).toBe(false);
  });

  it('persists manual evals and lists them', async () => {
    const { version } = await bootstrapAgent();
    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'hi' },
    });
    const { runId } = startRes.json();
    await waitForCompletion(runId);
    const submit = await inject('POST', `/api/runs/${runId}/evals/manual`, {
      rating: 4,
      comment: 'good',
    });
    expect(submit.statusCode).toBe(201);
    const list = (await inject('GET', `/api/runs/${runId}/evals`)).json();
    expect(list.some((e: { kind: string }) => e.kind === 'manual_rating')).toBe(true);
  });

  it('comparison endpoint returns metric deltas and config diffs', async () => {
    const { version } = await bootstrapAgent();
    const a = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'a' },
      })
    ).json();
    await waitForCompletion(a.runId);
    const b = (
      await inject('POST', '/api/runs', {
        agentVersionId: version.id,
        input: { prompt: 'b', scenario: 'high_token_usage' },
      })
    ).json();
    await waitForCompletion(b.runId);
    const cmp = (
      await inject('GET', `/api/compare/runs?leftRunId=${a.runId}&rightRunId=${b.runId}`)
    ).json();
    expect(cmp.metricDeltas.find((d: { key: string }) => d.key === 'totalTokens').delta).toBeGreaterThan(
      0,
    );
    expect(cmp.traceSummaries.left).toBeDefined();
    expect(cmp.traceSummaries.right).toBeDefined();
  });

  it('cancel endpoint produces a canceling response', async () => {
    const { version } = await bootstrapAgent();
    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'hi' },
    });
    const { runId } = startRes.json();
    const cancel = await inject('POST', `/api/runs/${runId}/cancel`);
    // Run finishes synchronously in mock so the controller may already be gone
    expect([202, 404]).toContain(cancel.statusCode);
  });

  it('SSE endpoint replays existing events for a completed run', async () => {
    const { version } = await bootstrapAgent();
    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'sse-test' },
    });
    const { runId } = startRes.json();
    await waitForCompletion(runId);
    const sse = await handle.app.inject({
      method: 'GET',
      url: `/api/runs/${runId}/events/stream`,
    });
    expect(sse.statusCode).toBe(200);
    expect(sse.body).toContain('event: run.completed');
  });

  it('lists only configured providers', async () => {
    const providers = (await inject('GET', '/api/providers')).json();
    expect(providers).toEqual([
      {
        id: 'mock',
        label: 'Mock (deterministic)',
        models: ['mock-deterministic', 'mock-expensive'],
        configured: true,
      },
    ]);
  });

  it('lists OpenAI provider metadata when an API key is configured', async () => {
    await handle.shutdown();
    process.env.OPENAI_API_KEY = 'test-key';
    process.env.OPENAI_MODEL = 'gpt-test-model';
    handle = await createApp({ databaseUrl: ':memory:' });

    const providers = (await inject('GET', '/api/providers')).json();
    expect(providers).toContainEqual({
      id: 'openai',
      label: 'OpenAI',
      models: ['gpt-test-model', 'gpt-4o-mini', 'gpt-4o'],
      configured: true,
    });
  });

  it('fails OpenAI runs clearly when the server has no API key', async () => {
    const proj = await inject('POST', '/api/projects', { name: 'P' });
    const project = proj.json();
    const agentRes = await inject('POST', `/api/projects/${project.id}/agents`, { name: 'A' });
    const agent = agentRes.json();
    const graph = defaultGraph({ providerId: 'openai', modelId: 'gpt-4o-mini' });
    const version = (await inject('POST', `/api/agents/${agent.id}/versions`, { graph })).json();

    const startRes = await inject('POST', '/api/runs', {
      agentVersionId: version.id,
      input: { prompt: 'real provider without key' },
    });
    expect(startRes.statusCode).toBe(201);
    const { runId } = startRes.json();
    await waitForCompletion(runId, 5000);
    const run = (await inject('GET', `/api/runs/${runId}`)).json();
    expect(run.status).toBe('failed');
    expect(run.failureReason).toContain('OPENAI_API_KEY is not configured');
    const events = (await inject('GET', `/api/runs/${runId}/events`)).json();
    expect(JSON.stringify(events)).not.toContain('test-key');
  });
});

function restoreOpenAIEnv(): void {
  if (originalOpenAIApiKey === undefined) {
    delete process.env.OPENAI_API_KEY;
  } else {
    process.env.OPENAI_API_KEY = originalOpenAIApiKey;
  }
  if (originalOpenAIModel === undefined) {
    delete process.env.OPENAI_MODEL;
  } else {
    process.env.OPENAI_MODEL = originalOpenAIModel;
  }
}

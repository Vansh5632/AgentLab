import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  AgentRepository,
  EvalRepository,
  MemoryRepository,
  ProjectRepository,
  RunRepository,
  TraceEventRepository,
  applySchema,
  createDbClient,
  createRunWithSnapshot,
  seedDemoProject,
} from '../src/index.js';
import { defaultGraph, makeEventId, makeRunId } from '@agentlab/domain';

let raw: ReturnType<typeof createDbClient>['raw'] | null = null;
let db: ReturnType<typeof createDbClient>['db'] | null = null;

beforeEach(async () => {
  const c = createDbClient({ url: ':memory:' });
  raw = c.raw;
  db = c.db;
  await applySchema(raw, c.schemaName);
});

afterEach(async () => {
  await raw?.end();
});

describe('schema migration', () => {
  it('migrates cleanly from empty', async () => {
    const result = await raw!.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
    );
    const names = result.rows.map((t) => t.table_name);
    for (const expected of [
      'workspaces',
      'projects',
      'agents',
      'agent_versions',
      'runs',
      'trace_events',
      'eval_results',
      'memory_items',
    ]) {
      expect(names).toContain(expected);
    }
  });
});

describe('project repository CRUD', () => {
  it('round-trips a project', async () => {
    const repo = new ProjectRepository(db!);
    const wsId = await repo.ensureDefaultWorkspace();
    const created = await repo.create({ workspaceId: wsId, name: 'Demo' });
    const found = await repo.findById(created.id);
    expect(found?.name).toBe('Demo');
    const updated = await repo.update(created.id, { name: 'Renamed' });
    expect(updated?.name).toBe('Renamed');
    await repo.delete(created.id);
    expect(await repo.findById(created.id)).toBeNull();
  });
});

describe('agent + version flow', () => {
  it('saves graph snapshots and bumps version numbers', async () => {
    const projects = new ProjectRepository(db!);
    const agents = new AgentRepository(db!);
    const wsId = await projects.ensureDefaultWorkspace();
    const project = await projects.create({ workspaceId: wsId, name: 'P' });
    const agent = await agents.create({ projectId: project.id, name: 'A' });
    const v1 = await agents.createVersion({
      agentId: agent.id,
      graph: defaultGraph(),
      createdBy: 'user_dev',
    });
    const v2 = await agents.createVersion({
      agentId: agent.id,
      graph: defaultGraph(),
      createdBy: 'user_dev',
    });
    expect(v1.versionNumber).toBe(1);
    expect(v2.versionNumber).toBe(2);
    const refreshed = await agents.findById(agent.id);
    expect(refreshed?.currentVersionId).toBe(v2.id);
  });
});

describe('createRunWithSnapshot', () => {
  it('persists run + immutable snapshot atomically', async () => {
    const projects = new ProjectRepository(db!);
    const agents = new AgentRepository(db!);
    const runs = new RunRepository(db!);
    const wsId = await projects.ensureDefaultWorkspace();
    const project = await projects.create({ workspaceId: wsId, name: 'P' });
    const agent = await agents.create({ projectId: project.id, name: 'A' });
    const v1 = await agents.createVersion({
      agentId: agent.id,
      graph: defaultGraph(),
      createdBy: 'user_dev',
    });
    const { runId } = await createRunWithSnapshot(db!, {
      agentVersionId: v1.id,
      projectId: project.id,
      graphSnapshot: v1.graph,
      runInput: { prompt: 'hi' },
    });
    const run = await runs.findById(runId);
    expect(run?.status).toBe('pending');
    expect(run?.graphSnapshot.id).toBe(v1.graph.id);
  });
});

describe('trace event repository', () => {
  it('enforces unique (runId, sequence)', async () => {
    const repo = new TraceEventRepository(db!);
    const runId = makeRunId();
    const ts = new Date().toISOString();
    await repo.append({
      id: makeEventId(),
      runId,
      sequence: 0,
      type: 'run.started',
      nodeId: null,
      payload: null,
      durationMs: null,
      timestamp: ts,
    });
    await expect(
      repo.append({
        id: makeEventId(),
        runId,
        sequence: 0,
        type: 'run.completed',
        nodeId: null,
        payload: null,
        durationMs: null,
        timestamp: ts,
      }),
    ).rejects.toThrow();
  });
});

describe('memory repository', () => {
  it('scopes by (projectId, agentId, namespace)', async () => {
    const repo = new MemoryRepository(db!);
    await repo.append({
      projectId: 'p1',
      agentId: 'a1',
      namespace: 'default',
      role: 'user',
      content: 'hi',
    });
    await repo.append({
      projectId: 'p1',
      agentId: 'a2',
      namespace: 'default',
      role: 'user',
      content: 'other agent',
    });
    const scoped = await repo.listScoped({ projectId: 'p1', agentId: 'a1', namespace: 'default' });
    expect(scoped).toHaveLength(1);
    expect(scoped[0]?.content).toBe('hi');
  });
});

describe('eval repository', () => {
  it('inserts and lists by run', async () => {
    const repo = new EvalRepository(db!);
    const runId = makeRunId();
    await repo.insert({
      runId,
      kind: 'manual_rating',
      passed: true,
      score: 4,
      comment: 'good',
      details: null,
    });
    const list = await repo.listByRun(runId);
    expect(list).toHaveLength(1);
    expect(list[0]?.score).toBe(4);
  });
});

describe('demo seed', () => {
  it('produces a default project + agent + version', async () => {
    const result = await seedDemoProject(db!);
    expect(result.projectId.startsWith('project_')).toBe(true);
    expect(result.agentId.startsWith('agent_')).toBe(true);
    expect(result.versionId.startsWith('version_')).toBe(true);
  });

  it('is idempotent for repeated dev-server starts', async () => {
    const first = await seedDemoProject(db!);
    const second = await seedDemoProject(db!);
    const projects = new ProjectRepository(db!);
    const agents = new AgentRepository(db!);

    expect(second).toEqual(first);
    expect(await projects.list(first.workspaceId)).toHaveLength(1);
    expect(await agents.listByProject(first.projectId)).toHaveLength(1);
    expect(await agents.listVersions(first.agentId)).toHaveLength(1);
  });
});

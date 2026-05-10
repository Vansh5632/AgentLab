import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  agentGraphSchema,
  runInputSchema,
  validateGraph,
  type EvalKind,
  type Run,
} from '@agentlab/domain';
import { manualRatingPayloadSchema } from '@agentlab/evals';
import {
  AgentRepository,
  EvalRepository,
  ProjectRepository,
  RunRepository,
  TraceEventRepository,
  applySchema,
  createDbClient,
  createRunWithSnapshot,
  seedDemoProject,
  type AgentLabDb,
} from '@agentlab/db';
import { createRunEventBus, type RunEventBus } from './services/run-event-bus.js';
import { createPersistentEventSink } from './services/persistent-event-sink.js';
import { runWithPersistence } from './services/run-runner.js';
import { buildCompareResult } from './services/compare.service.js';
import { loadEnv } from './env.js';

export interface AppOptions {
  databaseUrl?: string;
  seedDemo?: boolean;
}

export interface AppHandle {
  app: FastifyInstance;
  db: AgentLabDb;
  bus: RunEventBus;
  cancellations: Map<string, AbortController>;
  shutdown: () => Promise<void>;
}

export async function createApp(options: AppOptions = {}): Promise<AppHandle> {
  const env = loadEnv();
  const databaseUrl = options.databaseUrl ?? env.databaseUrl;
  const { db, raw } = createDbClient({ url: databaseUrl });
  applySchema(raw);

  const projectRepo = new ProjectRepository(db);
  const agentRepo = new AgentRepository(db);
  const runRepo = new RunRepository(db);
  const traceRepo = new TraceEventRepository(db);
  const evalRepo = new EvalRepository(db);
  const bus = createRunEventBus();
  const cancellations = new Map<string, AbortController>();

  await projectRepo.ensureDefaultWorkspace();
  if (options.seedDemo) await seedDemoProject(db);

  const app = Fastify({ logger: false });

  app.addHook('onRequest', async (req, reply) => {
    reply.header('x-request-id', req.id);
  });

  // ---- projects ----
  app.get('/api/projects', async () => projectRepo.list());
  app.post('/api/projects', async (req, reply) => {
    const body = z
      .object({ name: z.string().min(1), description: z.string().optional() })
      .parse(req.body);
    const wsId = await projectRepo.ensureDefaultWorkspace();
    const created = await projectRepo.create({
      workspaceId: wsId,
      name: body.name,
      description: body.description,
    });
    reply.code(201);
    return created;
  });
  app.get('/api/projects/:projectId', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const found = await projectRepo.findById(projectId);
    if (!found) {
      reply.code(404);
      return { error: 'not_found' };
    }
    return found;
  });
  app.patch('/api/projects/:projectId', async (req) => {
    const { projectId } = req.params as { projectId: string };
    const body = z
      .object({ name: z.string().optional(), description: z.string().nullable().optional() })
      .parse(req.body);
    return await projectRepo.update(projectId, body);
  });
  app.delete('/api/projects/:projectId', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    await projectRepo.delete(projectId);
    reply.code(204);
    return;
  });

  // ---- agents ----
  app.get('/api/projects/:projectId/agents', async (req) => {
    const { projectId } = req.params as { projectId: string };
    return await agentRepo.listByProject(projectId);
  });
  app.post('/api/projects/:projectId/agents', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const body = z.object({ name: z.string().min(1) }).parse(req.body);
    const created = await agentRepo.create({ projectId, name: body.name });
    reply.code(201);
    return created;
  });
  app.get('/api/agents/:agentId', async (req, reply) => {
    const { agentId } = req.params as { agentId: string };
    const found = await agentRepo.findById(agentId);
    if (!found) {
      reply.code(404);
      return { error: 'not_found' };
    }
    return found;
  });
  app.patch('/api/agents/:agentId', async (req) => {
    const { agentId } = req.params as { agentId: string };
    const body = z.object({ name: z.string().optional() }).parse(req.body);
    return await agentRepo.update(agentId, body);
  });
  app.post('/api/agents/:agentId/versions', async (req, reply) => {
    const { agentId } = req.params as { agentId: string };
    const body = z
      .object({ graph: agentGraphSchema, layout: z.unknown().optional() })
      .parse(req.body);
    const result = validateGraph(body.graph);
    if (!result.ok) {
      reply.code(400);
      return { error: 'invalid_graph', details: result };
    }
    const created = await agentRepo.createVersion({
      agentId,
      graph: body.graph,
      layout: body.layout,
      createdBy: env.defaultUserId,
    });
    reply.code(201);
    return created;
  });
  app.get('/api/agents/:agentId/versions', async (req) => {
    const { agentId } = req.params as { agentId: string };
    return await agentRepo.listVersions(agentId);
  });
  app.get('/api/agent-versions/:versionId', async (req, reply) => {
    const { versionId } = req.params as { versionId: string };
    const found = await agentRepo.findVersionById(versionId);
    if (!found) {
      reply.code(404);
      return { error: 'not_found' };
    }
    return found;
  });

  // ---- graph validation ----
  app.post('/api/graphs/validate', async (req) => {
    const body = z.object({ graph: z.unknown() }).parse(req.body);
    return validateGraph(body.graph);
  });

  // ---- runs ----
  const runStartSchema = z.object({
    agentVersionId: z.string().min(1),
    input: runInputSchema,
    evalKinds: z.array(z.string()).optional(),
  });
  app.post('/api/runs', async (req, reply) => {
    const body = runStartSchema.parse(req.body);
    const version = await agentRepo.findVersionById(body.agentVersionId);
    if (!version) {
      reply.code(404);
      return { error: 'agent_version_not_found' };
    }
    const agent = await agentRepo.findById(version.agentId);
    if (!agent) {
      reply.code(404);
      return { error: 'agent_not_found' };
    }
    const result = validateGraph(version.graph);
    if (!result.ok) {
      reply.code(400);
      return { error: 'invalid_graph', details: result };
    }
    const { runId } = await createRunWithSnapshot(db, {
      agentVersionId: version.id,
      projectId: agent.projectId,
      graphSnapshot: version.graph,
      runInput: body.input,
    });
    const controller = new AbortController();
    cancellations.set(runId, controller);
    const sink = createPersistentEventSink(traceRepo, bus);
    void runWithPersistence(
      {
        runId,
        graph: version.graph,
        input: body.input,
        sink,
        signal: controller.signal,
        evalKinds: body.evalKinds as EvalKind[] | undefined,
      },
      { runRepo, evalRepo, traceRepo },
    ).finally(() => cancellations.delete(runId));
    reply.code(201);
    return { runId };
  });

  app.get('/api/runs/:runId', async (req, reply) => {
    const { runId } = req.params as { runId: string };
    const run = await runRepo.findById(runId);
    if (!run) {
      reply.code(404);
      return { error: 'not_found' };
    }
    return run;
  });

  app.get('/api/runs/:runId/events', async (req) => {
    const { runId } = req.params as { runId: string };
    return await traceRepo.listByRun(runId);
  });

  app.get('/api/runs/:runId/events/stream', async (req, reply) => {
    const { runId } = req.params as { runId: string };
    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');
    reply.raw.flushHeaders();

    const existing = await traceRepo.listByRun(runId);
    for (const event of existing) {
      reply.raw.write(`event: ${event.type}\n`);
      reply.raw.write(`id: ${event.sequence}\n`);
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    }

    let lastSeq = existing[existing.length - 1]?.sequence ?? -1;
    const terminalTypes = new Set(['run.completed', 'run.failed', 'run.canceled']);
    if (existing.some((e) => terminalTypes.has(e.type))) {
      reply.raw.end();
      return reply;
    }

    const onEvent = (event: Parameters<RunEventBus['publish']>[0]): void => {
      if (event.sequence <= lastSeq) return;
      lastSeq = event.sequence;
      reply.raw.write(`event: ${event.type}\n`);
      reply.raw.write(`id: ${event.sequence}\n`);
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
      if (terminalTypes.has(event.type)) {
        unsubscribe();
        reply.raw.end();
      }
    };
    const unsubscribe = bus.subscribe(runId, onEvent);
    req.raw.on('close', () => unsubscribe());
    return reply;
  });

  app.post('/api/runs/:runId/cancel', async (req, reply) => {
    const { runId } = req.params as { runId: string };
    const ctrl = cancellations.get(runId);
    if (!ctrl) {
      reply.code(404);
      return { error: 'run_not_active' };
    }
    ctrl.abort();
    reply.code(202);
    return { runId, canceling: true };
  });

  // ---- evals ----
  app.post('/api/runs/:runId/evals/manual', async (req, reply) => {
    const { runId } = req.params as { runId: string };
    const body = manualRatingPayloadSchema.parse(req.body);
    const inserted = await evalRepo.insert({
      runId,
      kind:
        body.rating !== undefined
          ? 'manual_rating'
          : body.passed !== undefined
            ? 'manual_pass_fail'
            : 'manual_comment',
      passed: body.passed ?? null,
      score: body.rating ?? null,
      comment: body.comment ?? null,
      details: null,
    });
    reply.code(201);
    return inserted;
  });
  app.get('/api/runs/:runId/evals', async (req) => {
    const { runId } = req.params as { runId: string };
    return await evalRepo.listByRun(runId);
  });

  // ---- compare ----
  app.get('/api/compare/runs', async (req, reply) => {
    const query = z
      .object({ leftRunId: z.string(), rightRunId: z.string() })
      .parse(req.query);
    const [leftRun, rightRun] = await Promise.all([
      runRepo.findById(query.leftRunId),
      runRepo.findById(query.rightRunId),
    ]);
    if (!leftRun || !rightRun) {
      reply.code(404);
      return { error: 'run_not_found' };
    }
    const [leftEvents, rightEvents, leftEvals, rightEvals] = await Promise.all([
      traceRepo.listByRun(query.leftRunId),
      traceRepo.listByRun(query.rightRunId),
      evalRepo.listByRun(query.leftRunId),
      evalRepo.listByRun(query.rightRunId),
    ]);
    return buildCompareResult({
      left: leftRun as Run,
      right: rightRun as Run,
      leftEvents,
      rightEvents,
      leftEvals,
      rightEvals,
    });
  });

  // ---- providers metadata ----
  app.get('/api/providers', async () => [
    { id: 'mock', label: 'Mock (deterministic)', models: ['mock-deterministic', 'mock-expensive'] },
  ]);

  // ---- error handler ----
  app.setErrorHandler((err: unknown, _req, reply) => {
    if (err instanceof z.ZodError) {
      reply.code(400);
      return { error: 'validation_failed', issues: err.issues };
    }
    reply.code(500);
    return { error: 'internal_error', message: err instanceof Error ? err.message : String(err) };
  });

  return {
    app,
    db,
    bus,
    cancellations,
    shutdown: async () => {
      await app.close();
      raw.close();
    },
  };
}

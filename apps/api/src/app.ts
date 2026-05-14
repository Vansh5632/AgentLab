import Fastify, { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  agentGraphSchema,
  runInputSchema,
  validateGraph,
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
  schemaName?: string;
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
  const { db, raw, schemaName } = createDbClient({ url: databaseUrl, schemaName: options.schemaName });
  await applySchema(raw, schemaName);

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

  app.get('/', async (_req, reply) => {
    reply.type('text/html; charset=utf-8');
    return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>AgentLab API</title>
    <style>
      :root {
        color-scheme: light;
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        color: #17202a;
        background: #f7f8fb;
      }
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
      }
      main {
        width: min(920px, calc(100vw - 32px));
        padding: 32px 0;
      }
      h1 {
        margin: 0 0 8px;
        font-size: 32px;
        line-height: 1.15;
      }
      p {
        margin: 0;
        color: #4b5563;
        line-height: 1.55;
      }
      .panel {
        margin-top: 24px;
        border: 1px solid #d9dee8;
        border-radius: 8px;
        background: #ffffff;
        overflow: hidden;
      }
      .row {
        display: grid;
        grid-template-columns: 160px 1fr;
        gap: 16px;
        padding: 16px 18px;
        border-top: 1px solid #edf0f5;
      }
      .row:first-child {
        border-top: 0;
      }
      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        color: #0f766e;
      }
      a {
        color: #0b5cad;
        text-decoration: none;
      }
      a:hover {
        text-decoration: underline;
      }
      @media (max-width: 640px) {
        .row {
          grid-template-columns: 1fr;
          gap: 6px;
        }
      }
    </style>
  </head>
  <body>
    <main>
      <h1>AgentLab API is running</h1>
      <p>This local demo exposes the AgentLab build, run, trace, evaluate, and compare workflow through HTTP APIs.</p>
      <section class="panel" aria-label="Available endpoints">
        <div class="row">
          <strong>Status</strong>
          <span>Server is listening on <code>http://localhost:${env.port}</code>.</span>
        </div>
        <div class="row">
          <strong>Projects</strong>
          <span><a href="/api/projects">/api/projects</a></span>
        </div>
        <div class="row">
          <strong>Providers</strong>
          <span><a href="/api/providers">/api/providers</a></span>
        </div>
        <div class="row">
          <strong>Run API</strong>
          <span>POST <code>/api/runs</code> with an agent version id and prompt input.</span>
        </div>
        <div class="row">
          <strong>Trace Stream</strong>
          <span>GET <code>/api/runs/:runId/events/stream</code> for server-sent trace events.</span>
        </div>
      </section>
    </main>
  </body>
</html>`;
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
  const deterministicEvalKindSchema = z.enum([
    'non_empty_output',
    'json_schema_match',
    'required_terms',
    'latency_threshold',
    'cost_threshold',
  ]);
  const runStartSchema = z.object({
    agentVersionId: z.string().min(1),
    input: runInputSchema,
    evalKinds: z.array(deterministicEvalKindSchema).optional(),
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
        evalKinds: body.evalKinds,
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
  app.get('/api/providers', async () => {
    const providers = [
      {
        id: 'mock',
        label: 'Mock (deterministic)',
        models: ['mock-deterministic', 'mock-expensive'],
        configured: true,
      },
    ];
    if (env.openaiConfigured) {
      providers.push({
        id: 'openai',
        label: 'OpenAI',
        models: [...new Set([env.openaiModel, 'gpt-4o-mini', 'gpt-4o'])],
        configured: true,
      });
    }
    return providers;
  });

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
      await raw.end();
    },
  };
}

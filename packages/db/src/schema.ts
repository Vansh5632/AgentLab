import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const createdAt = () => text('created_at').notNull().default(sql`now()::text`);

export const workspaces = pgTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: createdAt(),
});

export const projects = pgTable('projects', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: createdAt(),
});

export const agents = pgTable('agents', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  name: text('name').notNull(),
  currentVersionId: text('current_version_id'),
  createdAt: createdAt(),
});

export const agentVersions = pgTable(
  'agent_versions',
  {
    id: text('id').primaryKey(),
    agentId: text('agent_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    graphJson: text('graph_json').notNull(),
    layoutJson: text('layout_json'),
    createdBy: text('created_by').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('agent_versions_agent_version_unique').on(t.agentId, t.versionNumber)],
);

export const runs = pgTable('runs', {
  id: text('id').primaryKey(),
  agentVersionId: text('agent_version_id').notNull(),
  projectId: text('project_id').notNull(),
  status: text('status').notNull(),
  inputJson: text('input_json').notNull(),
  graphSnapshotJson: text('graph_snapshot_json').notNull(),
  finalOutput: text('final_output'),
  metricsJson: text('metrics_json').notNull(),
  failureReason: text('failure_reason'),
  startedAt: text('started_at'),
  completedAt: text('completed_at'),
  createdAt: createdAt(),
});

export const traceEvents = pgTable(
  'trace_events',
  {
    id: text('id').notNull(),
    runId: text('run_id').notNull(),
    sequence: integer('sequence').notNull(),
    type: text('type').notNull(),
    nodeId: text('node_id'),
    payloadJson: text('payload_json'),
    durationMs: integer('duration_ms'),
    timestamp: text('timestamp').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.runId, t.sequence] }),
    index('trace_events_run_idx').on(t.runId),
    uniqueIndex('trace_events_id_unique').on(t.id),
  ],
);

export const evalResults = pgTable('eval_results', {
  id: text('id').primaryKey(),
  runId: text('run_id').notNull(),
  kind: text('kind').notNull(),
  passed: boolean('passed'),
  score: integer('score'),
  comment: text('comment'),
  detailsJson: text('details_json'),
  createdAt: createdAt(),
});

export const memoryItems = pgTable('memory_items', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  agentId: text('agent_id').notNull(),
  namespace: text('namespace').notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  createdAt: createdAt(),
});

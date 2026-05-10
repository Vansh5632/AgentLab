import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

export const workspaces = sqliteTable('workspaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const projects = sqliteTable('projects', {
  id: text('id').primaryKey(),
  workspaceId: text('workspace_id').notNull(),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const agents = sqliteTable('agents', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  name: text('name').notNull(),
  currentVersionId: text('current_version_id'),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const agentVersions = sqliteTable(
  'agent_versions',
  {
    id: text('id').primaryKey(),
    agentId: text('agent_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    graphJson: text('graph_json').notNull(),
    layoutJson: text('layout_json'),
    createdBy: text('created_by').notNull(),
    createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (t) => [uniqueIndex('agent_versions_agent_version_unique').on(t.agentId, t.versionNumber)],
);

export const runs = sqliteTable('runs', {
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
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const traceEvents = sqliteTable(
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

export const evalResults = sqliteTable('eval_results', {
  id: text('id').primaryKey(),
  runId: text('run_id').notNull(),
  kind: text('kind').notNull(),
  passed: integer('passed', { mode: 'boolean' }),
  score: integer('score'),
  comment: text('comment'),
  detailsJson: text('details_json'),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const memoryItems = sqliteTable('memory_items', {
  id: text('id').primaryKey(),
  projectId: text('project_id').notNull(),
  agentId: text('agent_id').notNull(),
  namespace: text('namespace').notNull(),
  role: text('role').notNull(),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`),
});

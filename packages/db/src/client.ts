import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { sql } from 'drizzle-orm';
import * as schema from './schema.js';

export type AgentLabDb = BetterSQLite3Database<typeof schema>;

export interface CreateClientOptions {
  url?: string;
}

export function createDbClient(options: CreateClientOptions = {}): {
  db: AgentLabDb;
  raw: Database.Database;
} {
  const url = options.url ?? process.env.DATABASE_URL ?? ':memory:';
  // For sqlite, accept either a sqlite path or sqlite://path
  const path = url.startsWith('sqlite://') ? url.slice('sqlite://'.length) : url;
  const raw = new Database(path);
  raw.pragma('journal_mode = WAL');
  const db = drizzle(raw, { schema });
  return { db, raw };
}

export function applySchema(raw: Database.Database): void {
  raw.exec(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      current_version_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS agent_versions (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      graph_json TEXT NOT NULL,
      layout_json TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE UNIQUE INDEX IF NOT EXISTS agent_versions_agent_version_unique
      ON agent_versions(agent_id, version_number);
    CREATE TABLE IF NOT EXISTS runs (
      id TEXT PRIMARY KEY,
      agent_version_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      status TEXT NOT NULL,
      input_json TEXT NOT NULL,
      graph_snapshot_json TEXT NOT NULL,
      final_output TEXT,
      metrics_json TEXT NOT NULL,
      failure_reason TEXT,
      started_at TEXT,
      completed_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS trace_events (
      id TEXT NOT NULL,
      run_id TEXT NOT NULL,
      sequence INTEGER NOT NULL,
      type TEXT NOT NULL,
      node_id TEXT,
      payload_json TEXT,
      duration_ms INTEGER,
      timestamp TEXT NOT NULL,
      PRIMARY KEY (run_id, sequence)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS trace_events_id_unique ON trace_events(id);
    CREATE INDEX IF NOT EXISTS trace_events_run_idx ON trace_events(run_id);
    CREATE TABLE IF NOT EXISTS eval_results (
      id TEXT PRIMARY KEY,
      run_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      passed INTEGER,
      score INTEGER,
      comment TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS memory_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  // touch sql so the tooling import is not flagged as unused at the call site.
  void sql;
}

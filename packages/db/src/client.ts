import { createRequire } from 'node:module';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.js';

export type AgentLabDb = NodePgDatabase<typeof schema>;

export interface CreateClientOptions {
  url?: string;
  schemaName?: string;
}

export interface DbClient {
  db: AgentLabDb;
  raw: Pool;
  schemaName: string;
}

const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/agentlab';
const require = createRequire(import.meta.url);
const memoryPools = new WeakSet<object>();

function validateSchemaName(schemaName: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schemaName)) {
    throw new Error(`Invalid Postgres schema name: ${schemaName}`);
  }
  return schemaName;
}

function quoteIdent(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}

export function createDbClient(options: CreateClientOptions = {}): DbClient {
  const url = options.url ?? process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  const schemaName = validateSchemaName(options.schemaName ?? 'public');
  const raw =
    url === ':memory:'
      ? createMemoryPool()
      : new Pool({
          connectionString: url,
          options: `-c search_path=${schemaName}`,
        });
  const db = drizzle(raw, { schema });
  return { db, raw, schemaName };
}

export async function applySchema(raw: Pool, schemaName = 'public'): Promise<void> {
  const schemaIdent = quoteIdent(validateSchemaName(schemaName));
  const createdAtDefault = memoryPools.has(raw) ? 'CURRENT_TIMESTAMP' : 'now()::text';
  await raw.query(`CREATE SCHEMA IF NOT EXISTS ${schemaIdent}`);
  await raw.query(`SET search_path TO ${schemaIdent}`);
  await raw.query(`
    CREATE TABLE IF NOT EXISTS workspaces (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
    );
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      workspace_id TEXT NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
    );
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      current_version_id TEXT,
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
    );
    CREATE TABLE IF NOT EXISTS agent_versions (
      id TEXT PRIMARY KEY,
      agent_id TEXT NOT NULL,
      version_number INTEGER NOT NULL,
      graph_json TEXT NOT NULL,
      layout_json TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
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
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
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
      passed BOOLEAN,
      score INTEGER,
      comment TEXT,
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
    );
    CREATE TABLE IF NOT EXISTS memory_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      agent_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT ${createdAtDefault}
    );
  `);
}

export async function dropSchema(raw: Pool, schemaName: string): Promise<void> {
  const schemaIdent = quoteIdent(validateSchemaName(schemaName));
  await raw.query(`DROP SCHEMA IF EXISTS ${schemaIdent} CASCADE`);
}

function createMemoryPool(): Pool {
  const { newDb } = require('pg-mem') as typeof import('pg-mem');
  const memoryDb = newDb();
  const { Pool: MemoryPool } = memoryDb.adapters.createPg();
  const pool = new MemoryPool() as Pool;
  const query = (pool.query as (...args: unknown[]) => unknown).bind(pool);
  pool.query = ((queryConfig: unknown, ...args: unknown[]) => {
    let wantsArrayRows = false;
    if (
      queryConfig &&
      typeof queryConfig === 'object' &&
      ('types' in queryConfig || 'rowMode' in queryConfig)
    ) {
      const {
        rowMode,
        types: _types,
        ...rest
      } = queryConfig as Record<string, unknown>;
      wantsArrayRows = rowMode === 'array';
      return normalizeMemoryQueryResult(query(rest, ...args), wantsArrayRows);
    }
    return normalizeMemoryQueryResult(query(queryConfig, ...args), wantsArrayRows);
  }) as Pool['query'];
  memoryPools.add(pool);
  return pool;
}

function normalizeMemoryQueryResult(result: unknown, wantsArrayRows: boolean): unknown {
  if (!wantsArrayRows) return result;
  if (result && typeof (result as Promise<unknown>).then === 'function') {
    return (result as Promise<unknown>).then((resolved) => rowsAsArrays(resolved));
  }
  return rowsAsArrays(result);
}

function rowsAsArrays(result: unknown): unknown {
  if (
    !result ||
    typeof result !== 'object' ||
    !Array.isArray((result as { rows?: unknown }).rows)
  ) {
    return result;
  }
  return {
    ...(result as Record<string, unknown>),
    rows: (result as { rows: unknown[] }).rows.map((row) =>
      Array.isArray(row) ? row : Object.values(row as Record<string, unknown>),
    ),
  };
}

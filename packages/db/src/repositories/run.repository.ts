import { desc, eq } from 'drizzle-orm';
import {
  type AgentGraph,
  type Run,
  type RunInput,
  type RunMetrics,
  type RunStatus,
} from '@agentlab/domain';
import { runs } from '../schema.js';
import type { AgentLabDb } from '../client.js';

const DEFAULT_METRICS: RunMetrics = {
  latencyMs: 0,
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  estimatedCostUsd: 0,
  toolCallCount: 0,
  errorCount: 0,
};

export interface RunRecord extends Run {}

export class RunRepository {
  constructor(private readonly db: AgentLabDb) {}

  async insert(input: {
    id: string;
    agentVersionId: string;
    projectId: string;
    status: RunStatus;
    runInput: RunInput;
    graphSnapshot: AgentGraph;
  }): Promise<RunRecord> {
    this.db
      .insert(runs)
      .values({
        id: input.id,
        agentVersionId: input.agentVersionId,
        projectId: input.projectId,
        status: input.status,
        inputJson: JSON.stringify(input.runInput),
        graphSnapshotJson: JSON.stringify(input.graphSnapshot),
        metricsJson: JSON.stringify(DEFAULT_METRICS),
      })
      .run();
    return (await this.findById(input.id))!;
  }

  async findById(id: string): Promise<RunRecord | null> {
    const rows = this.db.select().from(runs).where(eq(runs.id, id)).all();
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async listByProject(projectId: string, limit = 50): Promise<RunRecord[]> {
    return this.db
      .select()
      .from(runs)
      .where(eq(runs.projectId, projectId))
      .orderBy(desc(runs.createdAt))
      .limit(limit)
      .all()
      .map(this.toRecord);
  }

  async markStarted(id: string, startedAt: string): Promise<void> {
    this.db.update(runs).set({ status: 'running', startedAt }).where(eq(runs.id, id)).run();
  }

  async markCompleted(input: {
    id: string;
    finalOutput: string | null;
    metrics: RunMetrics;
    completedAt: string;
  }): Promise<void> {
    this.db
      .update(runs)
      .set({
        status: 'completed',
        finalOutput: input.finalOutput,
        metricsJson: JSON.stringify(input.metrics),
        completedAt: input.completedAt,
      })
      .where(eq(runs.id, input.id))
      .run();
  }

  async markFailed(input: {
    id: string;
    failureReason: string;
    metrics: RunMetrics;
    completedAt: string;
  }): Promise<void> {
    this.db
      .update(runs)
      .set({
        status: 'failed',
        failureReason: input.failureReason,
        metricsJson: JSON.stringify(input.metrics),
        completedAt: input.completedAt,
      })
      .where(eq(runs.id, input.id))
      .run();
  }

  async markCanceled(input: {
    id: string;
    metrics: RunMetrics;
    completedAt: string;
  }): Promise<void> {
    this.db
      .update(runs)
      .set({
        status: 'canceled',
        metricsJson: JSON.stringify(input.metrics),
        completedAt: input.completedAt,
      })
      .where(eq(runs.id, input.id))
      .run();
  }

  private toRecord = (row: typeof runs.$inferSelect): RunRecord => ({
    id: row.id,
    agentVersionId: row.agentVersionId,
    projectId: row.projectId,
    status: row.status as RunStatus,
    input: JSON.parse(row.inputJson) as RunInput,
    graphSnapshot: JSON.parse(row.graphSnapshotJson) as AgentGraph,
    finalOutput: row.finalOutput,
    metrics: JSON.parse(row.metricsJson) as RunMetrics,
    failureReason: row.failureReason,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
  });
}

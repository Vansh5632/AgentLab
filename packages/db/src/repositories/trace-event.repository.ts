import { and, asc, eq, gt } from 'drizzle-orm';
import { type JsonValue, type TraceEvent, type TraceEventType } from '@agentlab/domain';
import { traceEvents } from '../schema.js';
import type { AgentLabDb } from '../client.js';

export class TraceEventRepository {
  constructor(private readonly db: AgentLabDb) {}

  async append(event: TraceEvent): Promise<void> {
    this.db
      .insert(traceEvents)
      .values({
        id: event.id,
        runId: event.runId,
        sequence: event.sequence,
        type: event.type,
        nodeId: event.nodeId,
        payloadJson: event.payload === null ? null : JSON.stringify(event.payload),
        durationMs: event.durationMs,
        timestamp: event.timestamp,
      })
      .run();
  }

  async listByRun(runId: string, sinceSequence = -1): Promise<TraceEvent[]> {
    const rows = this.db
      .select()
      .from(traceEvents)
      .where(
        sinceSequence >= 0
          ? and(eq(traceEvents.runId, runId), gt(traceEvents.sequence, sinceSequence))
          : eq(traceEvents.runId, runId),
      )
      .orderBy(asc(traceEvents.sequence))
      .all();
    return rows.map(this.toEvent);
  }

  private toEvent = (row: typeof traceEvents.$inferSelect): TraceEvent => ({
    id: row.id,
    runId: row.runId,
    sequence: row.sequence,
    type: row.type as TraceEventType,
    nodeId: row.nodeId,
    payload: row.payloadJson ? (JSON.parse(row.payloadJson) as JsonValue) : null,
    durationMs: row.durationMs,
    timestamp: row.timestamp,
  });
}

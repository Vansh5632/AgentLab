import { eq } from 'drizzle-orm';
import {
  makeEvalId,
  type EvalKind,
  type EvalResult,
  type JsonValue,
} from '@agentlab/domain';
import { evalResults } from '../schema.js';
import type { AgentLabDb } from '../client.js';

export class EvalRepository {
  constructor(private readonly db: AgentLabDb) {}

  async insert(input: {
    runId: string;
    kind: EvalKind;
    passed: boolean | null;
    score: number | null;
    comment: string | null;
    details: JsonValue | null;
  }): Promise<EvalResult> {
    const id = makeEvalId();
    await this.db
      .insert(evalResults)
      .values({
        id,
        runId: input.runId,
        kind: input.kind,
        passed: input.passed,
        score: input.score,
        comment: input.comment,
        detailsJson: input.details === null ? null : JSON.stringify(input.details),
      });
    return (await this.findById(id))!;
  }

  async findById(id: string): Promise<EvalResult | null> {
    const rows = await this.db.select().from(evalResults).where(eq(evalResults.id, id));
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async listByRun(runId: string): Promise<EvalResult[]> {
    const rows = await this.db
      .select()
      .from(evalResults)
      .where(eq(evalResults.runId, runId));
    return rows.map(this.toRecord);
  }

  private toRecord = (row: typeof evalResults.$inferSelect): EvalResult => ({
    id: row.id,
    runId: row.runId,
    kind: row.kind as EvalKind,
    passed: row.passed,
    score: row.score,
    comment: row.comment,
    details: row.detailsJson ? (JSON.parse(row.detailsJson) as JsonValue) : null,
    createdAt: row.createdAt,
  });
}

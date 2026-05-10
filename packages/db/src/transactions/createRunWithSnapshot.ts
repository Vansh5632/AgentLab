import {
  type AgentGraph,
  type RunInput,
  makeRunId,
} from '@agentlab/domain';
import { runs } from '../schema.js';
import type { AgentLabDb } from '../client.js';
import { RunRepository } from '../repositories/run.repository.js';

export interface CreateRunWithSnapshotInput {
  agentVersionId: string;
  projectId: string;
  graphSnapshot: AgentGraph;
  runInput: RunInput;
}

export async function createRunWithSnapshot(
  db: AgentLabDb,
  input: CreateRunWithSnapshotInput,
): Promise<{ runId: string }> {
  const runId = makeRunId();
  // better-sqlite3 transaction is sync; the insert is atomic.
  db.transaction((tx) => {
    if (!input.graphSnapshot) {
      throw new Error('Missing graph snapshot');
    }
    tx.insert(runs)
      .values({
        id: runId,
        agentVersionId: input.agentVersionId,
        projectId: input.projectId,
        status: 'pending',
        inputJson: JSON.stringify(input.runInput),
        graphSnapshotJson: JSON.stringify(input.graphSnapshot),
        metricsJson: JSON.stringify({
          latencyMs: 0,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          estimatedCostUsd: 0,
          toolCallCount: 0,
          errorCount: 0,
        }),
      })
      .run();
  });
  return { runId };
}

export function createRunRepository(db: AgentLabDb): RunRepository {
  return new RunRepository(db);
}

import { and, eq } from 'drizzle-orm';
import { makeMemoryId } from '@agentlab/domain';
import { memoryItems } from '../schema.js';
import type { AgentLabDb } from '../client.js';

export interface MemoryItemRecord {
  id: string;
  projectId: string;
  agentId: string;
  namespace: string;
  role: string;
  content: string;
  createdAt: string;
}

export class MemoryRepository {
  constructor(private readonly db: AgentLabDb) {}

  async append(input: {
    projectId: string;
    agentId: string;
    namespace: string;
    role: string;
    content: string;
  }): Promise<MemoryItemRecord> {
    const id = makeMemoryId();
    await this.db.insert(memoryItems).values({ id, ...input });
    const rows = await this.db.select().from(memoryItems).where(eq(memoryItems.id, id));
    return rows[0]!;
  }

  async listScoped(input: { projectId: string; agentId: string; namespace: string }): Promise<MemoryItemRecord[]> {
    return await this.db
      .select()
      .from(memoryItems)
      .where(
        and(
          eq(memoryItems.projectId, input.projectId),
          eq(memoryItems.agentId, input.agentId),
          eq(memoryItems.namespace, input.namespace),
        ),
      );
  }
}

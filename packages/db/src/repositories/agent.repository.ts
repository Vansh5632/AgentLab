import { and, asc, desc, eq } from 'drizzle-orm';
import {
  makeAgentId,
  makeVersionId,
  type AgentGraph,
} from '@agentlab/domain';
import { agentVersions, agents } from '../schema.js';
import type { AgentLabDb } from '../client.js';

export interface AgentRecord {
  id: string;
  projectId: string;
  name: string;
  currentVersionId: string | null;
  createdAt: string;
}

export interface AgentVersionRecord {
  id: string;
  agentId: string;
  versionNumber: number;
  graph: AgentGraph;
  layout: unknown;
  createdBy: string;
  createdAt: string;
}

export class AgentRepository {
  constructor(private readonly db: AgentLabDb) {}

  async create(input: { projectId: string; name: string }): Promise<AgentRecord> {
    const id = makeAgentId();
    await this.db
      .insert(agents)
      .values({ id, projectId: input.projectId, name: input.name });
    return (await this.findById(id))!;
  }

  async findById(id: string): Promise<AgentRecord | null> {
    const rows = await this.db.select().from(agents).where(eq(agents.id, id));
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async listByProject(projectId: string): Promise<AgentRecord[]> {
    const rows = await this.db
      .select()
      .from(agents)
      .where(eq(agents.projectId, projectId));
    return rows.map(this.toRecord);
  }

  async update(id: string, input: { name?: string; currentVersionId?: string | null }): Promise<AgentRecord | null> {
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.currentVersionId !== undefined) patch.currentVersionId = input.currentVersionId;
    if (Object.keys(patch).length > 0) {
      await this.db.update(agents).set(patch).where(eq(agents.id, id));
    }
    return this.findById(id);
  }

  async createVersion(input: {
    agentId: string;
    graph: AgentGraph;
    createdBy: string;
    layout?: unknown;
  }): Promise<AgentVersionRecord> {
    const next = await this.nextVersionNumber(input.agentId);
    const id = makeVersionId();
    await this.db
      .insert(agentVersions)
      .values({
        id,
        agentId: input.agentId,
        versionNumber: next,
        graphJson: JSON.stringify(input.graph),
        layoutJson: input.layout ? JSON.stringify(input.layout) : null,
        createdBy: input.createdBy,
      });
    await this.db.update(agents).set({ currentVersionId: id }).where(eq(agents.id, input.agentId));
    return (await this.findVersionById(id))!;
  }

  async listVersions(agentId: string): Promise<AgentVersionRecord[]> {
    const rows = await this.db
      .select()
      .from(agentVersions)
      .where(eq(agentVersions.agentId, agentId))
      .orderBy(desc(agentVersions.versionNumber));
    return rows.map(this.toVersionRecord);
  }

  async findVersionById(id: string): Promise<AgentVersionRecord | null> {
    const rows = await this.db.select().from(agentVersions).where(eq(agentVersions.id, id));
    return rows[0] ? this.toVersionRecord(rows[0]) : null;
  }

  private async nextVersionNumber(agentId: string): Promise<number> {
    const rows = await this.db
      .select({ v: agentVersions.versionNumber })
      .from(agentVersions)
      .where(eq(agentVersions.agentId, agentId))
      .orderBy(asc(agentVersions.versionNumber));
    return rows.length > 0 ? rows[rows.length - 1]!.v + 1 : 1;
  }

  private toRecord = (row: typeof agents.$inferSelect): AgentRecord => ({
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    currentVersionId: row.currentVersionId,
    createdAt: row.createdAt,
  });

  private toVersionRecord = (row: typeof agentVersions.$inferSelect): AgentVersionRecord => ({
    id: row.id,
    agentId: row.agentId,
    versionNumber: row.versionNumber,
    graph: JSON.parse(row.graphJson) as AgentGraph,
    layout: row.layoutJson ? JSON.parse(row.layoutJson) : null,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
  });

  // Helper used by run-creation transaction.
  async findCurrentVersionForAgent(agentId: string): Promise<AgentVersionRecord | null> {
    const agent = await this.findById(agentId);
    if (!agent || !agent.currentVersionId) return null;
    return this.findVersionById(agent.currentVersionId);
  }

  // Compose a query with a different field ordering when needed.
  async findByProjectAndName(projectId: string, name: string): Promise<AgentRecord | null> {
    const rows = await this.db
      .select()
      .from(agents)
      .where(and(eq(agents.projectId, projectId), eq(agents.name, name)))
      .limit(1);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }
}

import { eq } from 'drizzle-orm';
import { projects, workspaces } from '../schema.js';
import type { AgentLabDb } from '../client.js';
import { makeProjectId, makeWorkspaceId } from '@agentlab/domain';

export interface ProjectRecord {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export class ProjectRepository {
  constructor(private readonly db: AgentLabDb) {}

  async ensureDefaultWorkspace(name = 'Default Workspace'): Promise<string> {
    const existing = this.db.select().from(workspaces).limit(1).all();
    if (existing.length > 0) return existing[0]!.id;
    const id = makeWorkspaceId();
    this.db
      .insert(workspaces)
      .values({ id, name })
      .run();
    return id;
  }

  async create(input: { workspaceId: string; name: string; description?: string }): Promise<ProjectRecord> {
    const id = makeProjectId();
    this.db
      .insert(projects)
      .values({
        id,
        workspaceId: input.workspaceId,
        name: input.name,
        description: input.description ?? null,
      })
      .run();
    return (await this.findById(id))!;
  }

  async list(workspaceId?: string): Promise<ProjectRecord[]> {
    const rows = workspaceId
      ? this.db.select().from(projects).where(eq(projects.workspaceId, workspaceId)).all()
      : this.db.select().from(projects).all();
    return rows.map(this.toRecord);
  }

  async findById(id: string): Promise<ProjectRecord | null> {
    const rows = this.db.select().from(projects).where(eq(projects.id, id)).all();
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async update(id: string, input: { name?: string; description?: string | null }): Promise<ProjectRecord | null> {
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = input.description;
    if (Object.keys(patch).length === 0) return this.findById(id);
    this.db.update(projects).set(patch).where(eq(projects.id, id)).run();
    return this.findById(id);
  }

  async delete(id: string): Promise<void> {
    this.db.delete(projects).where(eq(projects.id, id)).run();
  }

  private toRecord = (row: typeof projects.$inferSelect): ProjectRecord => ({
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    description: row.description,
    createdAt: row.createdAt,
  });
}

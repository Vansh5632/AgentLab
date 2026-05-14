import { defaultGraph } from '@agentlab/domain';
import type { AgentLabDb } from '../client.js';
import { ProjectRepository } from '../repositories/project.repository.js';
import { AgentRepository } from '../repositories/agent.repository.js';

export interface SeedDemoOutput {
  workspaceId: string;
  projectId: string;
  agentId: string;
  versionId: string;
}

export async function seedDemoProject(db: AgentLabDb): Promise<SeedDemoOutput> {
  const projects = new ProjectRepository(db);
  const agents = new AgentRepository(db);
  const workspaceId = await projects.ensureDefaultWorkspace();
  const project =
    (await projects.findByWorkspaceAndName(workspaceId, 'Demo Project')) ??
    (await projects.create({
      workspaceId,
      name: 'Demo Project',
      description: 'AgentLab MVP demo project',
    }));
  const agent =
    (await agents.findByProjectAndName(project.id, 'Demo Agent')) ??
    (await agents.create({ projectId: project.id, name: 'Demo Agent' }));
  const existingVersion = agent.currentVersionId
    ? await agents.findVersionById(agent.currentVersionId)
    : null;
  const version =
    existingVersion ??
    (await agents.createVersion({
      agentId: agent.id,
      graph: defaultGraph({ name: 'Demo Agent', providerId: 'mock', modelId: 'mock-deterministic' }),
      createdBy: process.env.DEFAULT_USER_ID ?? 'user_dev',
    }));
  return {
    workspaceId,
    projectId: project.id,
    agentId: agent.id,
    versionId: version.id,
  };
}

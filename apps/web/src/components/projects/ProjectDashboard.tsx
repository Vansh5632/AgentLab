import * as React from 'react';
import { Card } from '@agentlab/ui';
import { ProjectList } from './ProjectList.js';
import type { ProjectRecord } from '../../lib/api-client.js';

export interface ProjectDashboardProps {
  projects: ProjectRecord[];
  onOpenProject?: (id: string) => void;
  onCreateProject?: () => void;
}

export function ProjectDashboard({
  projects,
  onOpenProject,
  onCreateProject,
}: ProjectDashboardProps): JSX.Element {
  return (
    <Card title="Projects">
      <ProjectList projects={projects} onOpen={onOpenProject} onCreate={onCreateProject} />
    </Card>
  );
}

import * as React from 'react';
import { Button, Card, EmptyState } from '@agentlab/ui';
import type { ProjectRecord } from '../../lib/api-client.js';

export interface ProjectListProps {
  projects: ProjectRecord[];
  onOpen?: (id: string) => void;
  onCreate?: () => void;
}

export function ProjectList({ projects, onOpen, onCreate }: ProjectListProps): JSX.Element {
  if (projects.length === 0) {
    return (
      <EmptyState
        title="Create your first lab."
        description="Build an agent, run it, and inspect every step."
        action={<Button onClick={onCreate}>New Project</Button>}
      />
    );
  }
  return (
    <ul className="project-card-grid">
      {projects.map((p) => (
        <li key={p.id}>
          <Card
            className="lab-panel project-card"
            title={p.name}
            actions={
              <Button size="sm" variant="secondary" onClick={() => onOpen?.(p.id)}>
                Open
              </Button>
            }
          >
            <p className="muted">
              {p.description ?? 'No description'}
            </p>
          </Card>
        </li>
      ))}
    </ul>
  );
}

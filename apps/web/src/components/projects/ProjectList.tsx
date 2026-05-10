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
        title="No projects yet"
        description="Create a project to start running agents."
        action={<Button onClick={onCreate}>New Project</Button>}
      />
    );
  }
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
      {projects.map((p) => (
        <li key={p.id}>
          <Card
            title={p.name}
            actions={
              <Button size="sm" variant="secondary" onClick={() => onOpen?.(p.id)}>
                Open
              </Button>
            }
          >
            <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>
              {p.description ?? 'No description'}
            </p>
          </Card>
        </li>
      ))}
    </ul>
  );
}

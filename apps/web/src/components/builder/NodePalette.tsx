import * as React from 'react';
import {
  Bot,
  Boxes,
  Database,
  FileInput,
  FileOutput,
  GitBranch,
  Layers3,
  Route,
  Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge, Card } from '@agentlab/ui';
import type { AgentNodeType } from '@agentlab/domain';

export interface NodePaletteProps {
  onAddNode?: (type: AgentNodeType) => void;
  disabledTypes?: AgentNodeType[];
}

interface PaletteEntry {
  type: AgentNodeType | 'router' | 'evaluator' | 'supervisor' | 'parallel';
  label: string;
  description: string;
  group: 'Core' | 'Context' | 'Capabilities' | 'Future';
  icon: LucideIcon;
}

const PALETTE: PaletteEntry[] = [
  {
    type: 'input',
    label: 'Input',
    description: 'Task prompt and variables',
    group: 'Core',
    icon: FileInput,
  },
  {
    type: 'llm',
    label: 'LLM',
    description: 'Provider, prompt, tokens',
    group: 'Core',
    icon: Bot,
  },
  {
    type: 'output',
    label: 'Output',
    description: 'Text or JSON artifact',
    group: 'Core',
    icon: FileOutput,
  },
  {
    type: 'memory',
    label: 'Memory',
    description: 'Conversation context',
    group: 'Context',
    icon: Database,
  },
  {
    type: 'tool',
    label: 'Tool',
    description: 'Calculator or API tool',
    group: 'Capabilities',
    icon: Wrench,
  },
  {
    type: 'router',
    label: 'Router',
    description: 'Conditional pathing',
    group: 'Future',
    icon: Route,
  },
  {
    type: 'evaluator',
    label: 'Evaluator',
    description: 'Automated scoring',
    group: 'Future',
    icon: Layers3,
  },
  {
    type: 'supervisor',
    label: 'Supervisor',
    description: 'Coordinate agents',
    group: 'Future',
    icon: Boxes,
  },
  {
    type: 'parallel',
    label: 'Parallel',
    description: 'Branch execution',
    group: 'Future',
    icon: GitBranch,
  },
];

const GROUPS = ['Core', 'Context', 'Capabilities', 'Future'] as const;

export function NodePalette({ onAddNode, disabledTypes = [] }: NodePaletteProps): JSX.Element {
  return (
    <Card title="Node Palette" className="lab-panel palette-panel">
      {GROUPS.map((group) => (
        <section key={group} className="palette-group" aria-label={group}>
          <h4>{group}</h4>
          <ul>
            {PALETTE.filter((item) => item.group === group).map((entry) => {
              const disabled = group === 'Future' || disabledTypes.includes(entry.type as AgentNodeType);
              const Icon = entry.icon;
              return (
                <li key={entry.type}>
                  <button
                    type="button"
                    className="palette-item"
                    aria-disabled={disabled}
                    disabled={disabled}
                    onClick={() => !disabled && onAddNode?.(entry.type as AgentNodeType)}
                  >
                    <span className="palette-icon">
                      <Icon size={15} />
                    </span>
                    <span>
                      <strong>{entry.label}</strong>
                      <small>{entry.description}</small>
                    </span>
                    <Badge tone={disabled ? 'neutral' : 'accent'}>
                      {disabled ? 'soon' : 'ready'}
                    </Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Card>
  );
}

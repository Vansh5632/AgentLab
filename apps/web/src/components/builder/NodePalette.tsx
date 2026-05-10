import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { AgentNodeType } from '@agentlab/domain';

export interface NodePaletteProps {
  onAddNode?: (type: AgentNodeType) => void;
  disabledTypes?: AgentNodeType[];
}

interface PaletteEntry {
  type: AgentNodeType | 'router' | 'evaluator';
  label: string;
  group: 'Core' | 'Context' | 'Capabilities' | 'Future';
}

const PALETTE: PaletteEntry[] = [
  { type: 'input', label: 'Input', group: 'Core' },
  { type: 'llm', label: 'LLM', group: 'Core' },
  { type: 'output', label: 'Output', group: 'Core' },
  { type: 'memory', label: 'Memory', group: 'Context' },
  { type: 'tool', label: 'Tool', group: 'Capabilities' },
  { type: 'router', label: 'Router', group: 'Future' },
  { type: 'evaluator', label: 'Evaluator', group: 'Future' },
];

export function NodePalette({ onAddNode, disabledTypes = [] }: NodePaletteProps): JSX.Element {
  const groups = ['Core', 'Context', 'Capabilities', 'Future'] as const;
  return (
    <Card title="Node Palette">
      {groups.map((group) => (
        <section key={group} aria-label={group}>
          <h4 style={{ margin: '8px 0 4px', fontSize: 11, opacity: 0.7 }}>{group}</h4>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {PALETTE.filter((p) => p.group === group).map((entry) => {
              const disabled = group === 'Future' || disabledTypes.includes(entry.type as AgentNodeType);
              return (
                <li key={entry.type}>
                  <button
                    type="button"
                    aria-disabled={disabled}
                    disabled={disabled}
                    onClick={() => !disabled && onAddNode?.(entry.type as AgentNodeType)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 4,
                      border: 'none',
                      cursor: disabled ? 'not-allowed' : 'pointer',
                      opacity: disabled ? 0.5 : 1,
                      fontSize: 12,
                      background: '#1d1f27',
                      color: '#e8eaf2',
                    }}
                  >
                    <Badge tone={group === 'Future' ? 'neutral' : 'accent'}>{entry.type}</Badge>{' '}
                    {entry.label}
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

import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { AgentGraph, AgentNode, TraceEvent } from '@agentlab/domain';

const TYPE_LABEL: Record<AgentNode['type'], string> = {
  input: 'Input',
  llm: 'LLM',
  tool: 'Tool',
  memory: 'Memory',
  output: 'Output',
};

export interface AgentCanvasProps {
  graph: AgentGraph;
  selectedNodeId?: string | null;
  onSelectNode?: (id: string) => void;
  activeNodeId?: string | null;
  failedNodeId?: string | null;
  events?: TraceEvent[];
}

export function AgentCanvas({
  graph,
  selectedNodeId,
  onSelectNode,
  activeNodeId,
  failedNodeId,
  events = [],
}: AgentCanvasProps): JSX.Element {
  const completedNodeIds = new Set(
    events
      .filter((e) => e.type === 'node.completed' && e.nodeId)
      .map((e) => e.nodeId as string),
  );
  return (
    <div role="region" aria-label="Agent canvas" data-testid="agent-canvas">
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
        {graph.nodes.map((node) => {
          const isSelected = node.id === selectedNodeId;
          const isActive = node.id === activeNodeId;
          const isFailed = node.id === failedNodeId;
          const isCompleted = completedNodeIds.has(node.id) && !isFailed;
          return (
            <li key={node.id}>
              <button
                type="button"
                role="button"
                aria-pressed={isSelected}
                onClick={() => onSelectNode?.(node.id)}
                data-node-id={node.id}
                data-active={isActive || undefined}
                data-failed={isFailed || undefined}
                data-completed={isCompleted || undefined}
                style={{ width: '100%', textAlign: 'left', padding: 0, background: 'transparent', border: 'none' }}
              >
                <Card
                  title={
                    <span>
                      <Badge tone={badgeTone(node.type, { isFailed, isActive, isCompleted })}>
                        {TYPE_LABEL[node.type]}
                      </Badge>{' '}
                      {node.label}
                    </span>
                  }
                >
                  <div style={{ fontSize: 12, opacity: 0.8 }}>
                    <NodeSummary node={node} />
                  </div>
                </Card>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function badgeTone(
  type: AgentNode['type'],
  state: { isFailed?: boolean; isActive?: boolean; isCompleted?: boolean },
): 'neutral' | 'accent' | 'success' | 'warning' | 'danger' {
  if (state.isFailed) return 'danger';
  if (state.isActive) return 'warning';
  if (state.isCompleted) return 'success';
  if (type === 'llm') return 'accent';
  return 'neutral';
}

function NodeSummary({ node }: { node: AgentNode }): JSX.Element {
  switch (node.type) {
    case 'llm':
      return (
        <span>
          {node.config.providerId}/{node.config.modelId} · t={node.config.temperature}
        </span>
      );
    case 'memory':
      return <span>strategy: {node.config.strategy}, n={node.config.windowSize}</span>;
    case 'tool':
      return <span>tool: {node.config.toolId}</span>;
    case 'input':
      return <span>{node.config.description ?? 'user prompt'}</span>;
    case 'output':
      return <span>format: {node.config.format}</span>;
  }
}

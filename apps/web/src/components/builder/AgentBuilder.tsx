import * as React from 'react';
import {
  defaultGraph,
  makeEdgeId,
  makeNodeId,
  type AgentGraph,
  type AgentNode,
  type AgentNodeType,
  type Run,
  type TraceEvent,
} from '@agentlab/domain';
import type { ProviderMetadata } from './NodeConfigPanel.js';
import { useGraphValidation } from '../../hooks/useGraphValidation.js';
import { AgentCanvas } from './AgentCanvas.js';
import { NodePalette } from './NodePalette.js';
import { NodeConfigPanel } from './NodeConfigPanel.js';
import { RunToolbar } from './RunToolbar.js';
import { ValidationPanel } from './ValidationPanel.js';
import { RunTraceDrawer } from '../traces/RunTraceDrawer.js';

export interface AgentBuilderProps {
  initialGraph?: AgentGraph;
  onRun?: (graph: AgentGraph) => void;
  onSave?: (graph: AgentGraph) => void;
  isRunning?: boolean;
  run?: Run;
  events?: TraceEvent[];
  providers?: ProviderMetadata[];
  onCancelRun?: () => void;
  onCompareRuns?: () => void;
  canCompare?: boolean;
  versionLabel?: string;
}

export function AgentBuilder({
  initialGraph,
  onRun,
  onSave,
  isRunning,
  run,
  events = [],
  providers,
  onCancelRun,
  onCompareRuns,
  canCompare,
  versionLabel,
}: AgentBuilderProps): JSX.Element {
  const [graph, setGraph] = React.useState<AgentGraph>(() => initialGraph ?? defaultGraph());
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null);
  const validation = useGraphValidation(graph);

  const failedNodeId = events.find((e) => e.type === 'run.failed')?.nodeId ?? null;
  const activeNode = isRunning
    ? events
        .slice()
        .reverse()
        .find((e) => e.type === 'node.started')?.nodeId ?? null
    : null;

  const commitGraph = React.useCallback((next: AgentGraph) => {
    setGraph({ ...next, metadata: { ...next.metadata, updatedAt: new Date().toISOString() } });
  }, []);

  const addNode = (type: AgentNodeType): void => {
    setGraph((g) => {
      const id = makeNodeId();
      const node = createNode(id, type);
      node.position = {
        x: type === 'tool' ? 380 : 120 + g.nodes.length * 42,
        y: 120 + g.nodes.length * 72,
      };
      const next: AgentGraph = {
        ...g,
        nodes: [...g.nodes, node],
        metadata: { ...g.metadata, updatedAt: new Date().toISOString() },
      };
      // For memory nodes auto-wire input -> memory -> llm so the graph stays valid.
      if (type === 'memory') {
        const inputId = g.nodes.find((n) => n.type === 'input')?.id;
        const llmId = g.nodes.find((n) => n.type === 'llm')?.id;
        if (inputId && llmId) {
          next.edges = [
            ...g.edges,
            { id: makeEdgeId(), source: inputId, target: id },
            { id: makeEdgeId(), source: id, target: llmId },
          ];
        }
      }
      setSelectedNodeId(id);
      return next;
    });
  };

  const updateNode = (nextNode: AgentNode): void => {
    commitGraph({
      ...graph,
      nodes: graph.nodes.map((node) => (node.id === nextNode.id ? nextNode : node)),
    });
  };

  const selectedNode = graph.nodes.find((n) => n.id === selectedNodeId) ?? null;

  return (
    <div className="builder-layout">
      <NodePalette onAddNode={addNode} />
      <div className="builder-workbench">
        <RunToolbar
          validation={validation}
          isRunning={isRunning}
          onRun={() => onRun?.(graph)}
          onSave={() => onSave?.(graph)}
          onCancel={onCancelRun}
          onCompare={onCompareRuns}
          canCompare={canCompare}
          saveLabel={versionLabel ? `Save ${versionLabel}` : 'Save Version'}
        />
        <AgentCanvas
          graph={graph}
          selectedNodeId={selectedNodeId}
          onSelectNode={setSelectedNodeId}
          onGraphChange={commitGraph}
          activeNodeId={activeNode}
          failedNodeId={failedNodeId}
          validationNodeIds={validation.affectedNodeIds}
          events={events}
        />
        <RunTraceDrawer run={run} events={events} onSelectNode={setSelectedNodeId} />
      </div>
      <div className="builder-side-panel">
        <NodeConfigPanel node={selectedNode} providers={providers} onUpdateNode={updateNode} />
        <ValidationPanel result={validation} onSelectNode={setSelectedNodeId} />
      </div>
    </div>
  );
}

function createNode(id: string, type: AgentNodeType): AgentNode {
  switch (type) {
    case 'input':
      return { id, type: 'input', label: 'Input', config: { defaultValue: '' } };
    case 'llm':
      return {
        id,
        type: 'llm',
        label: 'LLM',
        config: {
          providerId: 'mock',
          modelId: 'mock-deterministic',
          systemPrompt: '',
          temperature: 0.7,
          maxTokens: 1024,
          outputMode: 'text',
        },
      };
    case 'tool':
      return { id, type: 'tool', label: 'Tool', config: { toolId: 'calculator' } };
    case 'memory':
      return {
        id,
        type: 'memory',
        label: 'Memory',
        config: { strategy: 'buffer_window', windowSize: 5, namespace: 'default' },
      };
    case 'output':
      return { id, type: 'output', label: 'Output', config: { format: 'text' } };
  }
}

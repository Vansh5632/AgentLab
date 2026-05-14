import * as React from 'react';
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react';
import {
  Bot,
  CheckCircle2,
  Database,
  FileInput,
  FileOutput,
  Radio,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { makeEdgeId, type AgentGraph, type AgentNode, type TraceEvent } from '@agentlab/domain';

const TYPE_LABEL: Record<AgentNode['type'], string> = {
  input: 'Input',
  llm: 'LLM',
  tool: 'Tool',
  memory: 'Memory',
  output: 'Output',
};

type NodeRunState = 'idle' | 'active' | 'completed' | 'failed';

interface AgentNodeData extends Record<string, unknown> {
  node: AgentNode;
  runState: NodeRunState;
  selected: boolean;
  hasValidationIssue: boolean;
}

type AgentFlowNode = Node<AgentNodeData, 'agentNode'>;
type AgentFlowEdge = Edge<Record<string, never>>;

export interface AgentCanvasProps {
  graph: AgentGraph;
  selectedNodeId?: string | null;
  onSelectNode?: (id: string | null) => void;
  onGraphChange?: (graph: AgentGraph) => void;
  activeNodeId?: string | null;
  failedNodeId?: string | null;
  validationNodeIds?: string[];
  events?: TraceEvent[];
}

const nodeTypes: NodeTypes = {
  agentNode: AgentFlowNodeCard,
};

export function AgentCanvas({
  graph,
  selectedNodeId,
  onSelectNode,
  onGraphChange,
  activeNodeId,
  failedNodeId,
  validationNodeIds = [],
  events = [],
}: AgentCanvasProps): JSX.Element {
  const completedNodeIds = React.useMemo(
    () =>
      new Set(
        events
          .filter((event) => event.type === 'node.completed' && event.nodeId)
          .map((event) => event.nodeId as string),
      ),
    [events],
  );
  const validationIds = React.useMemo(() => new Set(validationNodeIds), [validationNodeIds]);

  const nodes = React.useMemo<AgentFlowNode[]>(
    () =>
      graph.nodes.map((node, index) => {
        const isFailed = node.id === failedNodeId;
        const isActive = node.id === activeNodeId;
        const runState: NodeRunState = isFailed
          ? 'failed'
          : isActive
            ? 'active'
            : completedNodeIds.has(node.id)
              ? 'completed'
              : 'idle';
        return {
          id: node.id,
          type: 'agentNode',
          position: node.position ?? { x: index * 240, y: 0 },
          data: {
            node,
            runState,
            selected: node.id === selectedNodeId,
            hasValidationIssue: validationIds.has(node.id),
          },
          selected: node.id === selectedNodeId,
        };
      }),
    [activeNodeId, completedNodeIds, failedNodeId, graph.nodes, selectedNodeId, validationIds],
  );

  const edges = React.useMemo<AgentFlowEdge[]>(
    () =>
      graph.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        animated: edge.source === activeNodeId || edge.target === activeNodeId,
        markerEnd: { type: MarkerType.ArrowClosed, color: '#12d8ff' },
        style: {
          stroke: edge.source === activeNodeId || edge.target === activeNodeId ? '#12d8ff' : '#3a4a50',
          strokeWidth: edge.source === activeNodeId || edge.target === activeNodeId ? 2.4 : 1.5,
        },
      })),
    [activeNodeId, graph.edges],
  );

  const commitFlow = React.useCallback(
    (nextNodes: AgentFlowNode[], nextEdges: AgentFlowEdge[]) => {
      const positionById = new Map(nextNodes.map((node) => [node.id, node.position]));
      const keptNodeIds = new Set(nextNodes.map((node) => node.id));
      const nextGraph: AgentGraph = {
        ...graph,
        nodes: graph.nodes
          .filter((node) => keptNodeIds.has(node.id))
          .map((node) => ({
            ...node,
            position: positionById.get(node.id) ?? node.position,
          })),
        edges: nextEdges
          .filter((edge) => keptNodeIds.has(edge.source) && keptNodeIds.has(edge.target))
          .map((edge) => ({ id: edge.id, source: edge.source, target: edge.target })),
        metadata: { ...graph.metadata, updatedAt: new Date().toISOString() },
      };
      onGraphChange?.(nextGraph);
    },
    [graph, onGraphChange],
  );

  const onNodesChange = React.useCallback(
    (changes: NodeChange<AgentFlowNode>[]) => {
      const nextNodes = applyNodeChanges(changes, nodes);
      const selected = changes.find((change) => change.type === 'select' && change.selected);
      if (selected && 'id' in selected) onSelectNode?.(selected.id);
      commitFlow(nextNodes, edges);
    },
    [commitFlow, edges, nodes, onSelectNode],
  );

  const onEdgesChange = React.useCallback(
    (changes: EdgeChange<AgentFlowEdge>[]) => {
      commitFlow(nodes, applyEdgeChanges(changes, edges));
    },
    [commitFlow, edges, nodes],
  );

  const onConnect = React.useCallback(
    (connection: Connection) => {
      const nextEdges = addEdge(
        {
          ...connection,
          id: makeEdgeId(),
          type: 'smoothstep',
          markerEnd: { type: MarkerType.ArrowClosed },
        },
        edges,
      );
      commitFlow(nodes, nextEdges);
    },
    [commitFlow, edges, nodes],
  );

  return (
    <div className="agent-canvas" role="region" aria-label="Agent canvas" data-testid="agent-canvas">
      <ul className="canvas-node-index" aria-label="Canvas nodes">
        {graph.nodes.map((node) => (
          <li key={node.id}>
            <button type="button" data-node-id={node.id} onClick={() => onSelectNode?.(node.id)}>
              {TYPE_LABEL[node.type]} {node.label}
            </button>
          </li>
        ))}
      </ul>
      <ReactFlow<AgentFlowNode, AgentFlowEdge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={(_event, node) => onSelectNode?.(node.id)}
        onPaneClick={() => onSelectNode?.(null)}
        fitView
        fitViewOptions={{ padding: 0.28 }}
        deleteKeyCode={['Backspace', 'Delete']}
      >
        <Background color="#203037" gap={20} size={1} />
        <MiniMap pannable zoomable nodeColor={(node) => nodeColor(node as AgentFlowNode)} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

function AgentFlowNodeCard({ data }: NodeProps<AgentFlowNode>): JSX.Element {
  const { node, runState, selected, hasValidationIssue } = data;
  const Icon = iconForNode(node.type);
  const status = statusForNode(node, runState, hasValidationIssue);
  return (
    <div
      className={[
        'flow-node',
        `flow-node-${node.type}`,
        `flow-node-${runState}`,
        selected ? 'flow-node-selected' : '',
        hasValidationIssue ? 'flow-node-invalid' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      data-node-id={node.id}
      data-active={runState === 'active' || undefined}
      data-failed={runState === 'failed' || undefined}
      data-completed={runState === 'completed' || undefined}
    >
      {node.type !== 'input' && <Handle type="target" position={Position.Left} />}
      <div className="flow-node-header">
        <span className="flow-node-type">
          <Icon size={14} />
          {TYPE_LABEL[node.type]}
        </span>
        <span className={`flow-node-status flow-node-status-${status.tone}`}>
          {status.icon}
          {status.label}
        </span>
      </div>
      <strong>{node.label}</strong>
      <span className="flow-node-summary">{summaryForNode(node)}</span>
      {node.type !== 'output' && <Handle type="source" position={Position.Right} />}
    </div>
  );
}

function iconForNode(type: AgentNode['type']): LucideIcon {
  if (type === 'input') return FileInput;
  if (type === 'llm') return Bot;
  if (type === 'tool') return Wrench;
  if (type === 'memory') return Database;
  return FileOutput;
}

function summaryForNode(node: AgentNode): string {
  switch (node.type) {
    case 'llm':
      return `${node.config.modelId} · temp ${node.config.temperature}`;
    case 'memory':
      return `${node.config.strategy} · window ${node.config.windowSize}`;
    case 'tool':
      return `${node.config.toolId} · enabled`;
    case 'input':
      return node.config.defaultValue ? clip(node.config.defaultValue) : 'user prompt';
    case 'output':
      return `format ${node.config.format}`;
  }
}

function statusForNode(
  node: AgentNode,
  runState: NodeRunState,
  hasValidationIssue: boolean,
): { label: string; tone: 'idle' | 'success' | 'warning' | 'danger'; icon: React.ReactNode } {
  if (runState === 'failed') return { label: 'Failed', tone: 'danger', icon: <XCircle size={12} /> };
  if (runState === 'active') return { label: 'Running', tone: 'warning', icon: <Radio size={12} /> };
  if (runState === 'completed') return { label: 'Done', tone: 'success', icon: <CheckCircle2 size={12} /> };
  if (hasValidationIssue) return { label: 'Check', tone: 'danger', icon: <XCircle size={12} /> };
  if (node.type === 'tool') return { label: 'Enabled', tone: 'success', icon: null };
  return { label: 'Ready', tone: 'idle', icon: null };
}

function clip(value: string): string {
  return value.length > 36 ? `${value.slice(0, 33)}...` : value;
}

function nodeColor(node: AgentFlowNode): string {
  if (node.data.runState === 'failed') return '#ff8d8d';
  if (node.data.runState === 'active') return '#12d8ff';
  if (node.data.runState === 'completed') return '#5bf0a3';
  if (node.data.node.type === 'llm') return '#12d8ff';
  return '#4d6269';
}

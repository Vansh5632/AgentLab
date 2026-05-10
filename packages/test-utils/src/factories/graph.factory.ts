import {
  defaultGraph,
  makeAgentId,
  makeEdgeId,
  makeNodeId,
  type AgentGraph,
  type AgentNode,
} from '@agentlab/domain';

export interface GraphFactoryOptions {
  name?: string;
  withMemory?: boolean;
  withTools?: number;
  scenario?: string;
}

export function makeGraph(options: GraphFactoryOptions = {}): AgentGraph {
  const graph = defaultGraph({ name: options.name });
  graph.id = makeAgentId();

  const inputId = graph.nodes.find((n) => n.type === 'input')!.id;
  const llmId = graph.nodes.find((n) => n.type === 'llm')!.id;

  if (options.withMemory) {
    const memId = makeNodeId();
    const memoryNode: AgentNode = {
      id: memId,
      type: 'memory',
      label: 'Memory',
      config: { strategy: 'buffer_window', windowSize: 5, namespace: 'default' },
    };
    graph.nodes.push(memoryNode);
    graph.edges.push({ id: makeEdgeId(), source: inputId, target: memId });
    graph.edges.push({ id: makeEdgeId(), source: memId, target: llmId });
  }

  if (options.withTools && options.withTools > 0) {
    for (let i = 0; i < options.withTools; i++) {
      const toolId = makeNodeId();
      graph.nodes.push({
        id: toolId,
        type: 'tool',
        label: `Tool ${i + 1}`,
        config: { toolId: i === 0 ? 'calculator' : 'mock_search' },
      });
      graph.edges.push({ id: makeEdgeId(), source: llmId, target: toolId });
    }
  }

  return graph;
}

import type {
  AgentGraph,
  InputNode,
  LlmNode,
  MemoryNode,
  OutputNode,
  ToolNode,
} from '@agentlab/domain';
import { ExecutionPlanError } from './errors/runtime-errors.js';

export interface ExecutionPlan {
  input: InputNode;
  llm: LlmNode;
  output: OutputNode;
  memory: MemoryNode | null;
  tools: ToolNode[];
}

export function buildExecutionPlan(graph: AgentGraph): ExecutionPlan {
  const input = graph.nodes.find((n) => n.type === 'input');
  const llm = graph.nodes.find((n) => n.type === 'llm');
  const output = graph.nodes.find((n) => n.type === 'output');
  const memoryNodes = graph.nodes.filter((n) => n.type === 'memory');
  const toolNodes = graph.nodes.filter((n): n is ToolNode => n.type === 'tool');

  if (!input || input.type !== 'input') {
    throw new ExecutionPlanError('Graph missing input node');
  }
  if (!llm || llm.type !== 'llm') {
    throw new ExecutionPlanError('Graph missing llm node');
  }
  if (!output || output.type !== 'output') {
    throw new ExecutionPlanError('Graph missing output node');
  }
  if (memoryNodes.length > 1) {
    throw new ExecutionPlanError('Graph has more than one memory node');
  }
  const memoryNode = memoryNodes[0];

  return {
    input,
    llm,
    output,
    memory:
      memoryNode && memoryNode.type === 'memory' ? (memoryNode as MemoryNode) : null,
    tools: toolNodes,
  };
}

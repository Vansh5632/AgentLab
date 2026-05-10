import { agentGraphSchema, type AgentGraph } from './agent-graph.schema.js';
import type { AgentNode, AgentNodeType } from './nodes.schema.js';

export interface ValidationIssue {
  code: string;
  message: string;
  nodeIds: string[];
  suggestion?: string;
}

export interface ValidationResult {
  ok: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  affectedNodeIds: string[];
}

const REQUIRED_NODE_TYPES: AgentNodeType[] = ['input', 'llm', 'output'];

function nodesByType(graph: AgentGraph, type: AgentNodeType): AgentNode[] {
  return graph.nodes.filter((n) => n.type === type);
}

function reachableFromInput(graph: AgentGraph, startId: string): Set<string> {
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge.target);
    adjacency.set(edge.source, list);
  }
  const seen = new Set<string>([startId]);
  const queue = [startId];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const next of adjacency.get(cur) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

function detectCycle(graph: AgentGraph): string[] {
  const adjacency = new Map<string, string[]>();
  for (const edge of graph.edges) {
    const list = adjacency.get(edge.source) ?? [];
    list.push(edge.target);
    adjacency.set(edge.source, list);
  }
  const WHITE = 0;
  const GRAY = 1;
  const BLACK = 2;
  const color = new Map<string, number>();
  for (const node of graph.nodes) color.set(node.id, WHITE);
  const cycleNodes: string[] = [];

  const visit = (id: string, path: string[]): boolean => {
    color.set(id, GRAY);
    path.push(id);
    for (const next of adjacency.get(id) ?? []) {
      const c = color.get(next) ?? WHITE;
      if (c === GRAY) {
        const idx = path.indexOf(next);
        cycleNodes.push(...path.slice(idx >= 0 ? idx : 0));
        return true;
      }
      if (c === WHITE && visit(next, path)) return true;
    }
    color.set(id, BLACK);
    path.pop();
    return false;
  };

  for (const node of graph.nodes) {
    if ((color.get(node.id) ?? WHITE) === WHITE) {
      if (visit(node.id, [])) return cycleNodes;
    }
  }
  return [];
}

export function validateGraph(input: unknown): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const parsed = agentGraphSchema.safeParse(input);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push({
        code: 'SCHEMA_INVALID',
        message: `${issue.path.join('.') || '<root>'}: ${issue.message}`,
        nodeIds: [],
      });
    }
    return collect(errors, warnings);
  }
  const graph = parsed.data;

  // Rule 1 + 2: required node counts (exactly one of input, llm, output)
  for (const required of REQUIRED_NODE_TYPES) {
    const matches = nodesByType(graph, required);
    if (matches.length === 0) {
      errors.push({
        code: 'MISSING_REQUIRED_NODE',
        message: `Graph is missing required ${required} node`,
        nodeIds: [],
        suggestion: `Add a single ${required} node`,
      });
    } else if (matches.length > 1) {
      errors.push({
        code: 'DUPLICATE_REQUIRED_NODE',
        message: `Graph has more than one ${required} node`,
        nodeIds: matches.map((n) => n.id),
        suggestion: `Keep exactly one ${required} node`,
      });
    }
  }

  // Rule 4 (memory): zero or one memory node
  const memoryNodes = nodesByType(graph, 'memory');
  if (memoryNodes.length > 1) {
    errors.push({
      code: 'TOO_MANY_MEMORY_NODES',
      message: 'Graph has more than one memory node',
      nodeIds: memoryNodes.map((n) => n.id),
    });
  }

  // Rule 5 (tools): zero or more (no upper bound) — nothing to enforce here.

  // Rule 6: no cycles
  const cycle = detectCycle(graph);
  if (cycle.length > 0) {
    errors.push({
      code: 'CYCLE_DETECTED',
      message: 'Graph contains a cycle',
      nodeIds: cycle,
      suggestion: 'Remove cyclic edges',
    });
  }

  // Rule 3 + 7-8: connectivity
  const inputs = nodesByType(graph, 'input');
  const outputs = nodesByType(graph, 'output');
  if (inputs.length === 1 && outputs.length === 1) {
    const reachable = reachableFromInput(graph, inputs[0]!.id);
    if (!reachable.has(outputs[0]!.id)) {
      errors.push({
        code: 'OUTPUT_UNREACHABLE_FROM_INPUT',
        message: 'Output node is not reachable from input node',
        nodeIds: [inputs[0]!.id, outputs[0]!.id],
        suggestion: 'Connect Input through LLM to Output',
      });
    }
    // LLM must be on the path
    const llmNodes = nodesByType(graph, 'llm');
    if (llmNodes.length === 1 && !reachable.has(llmNodes[0]!.id)) {
      errors.push({
        code: 'LLM_UNREACHABLE',
        message: 'LLM node is disconnected from input',
        nodeIds: [llmNodes[0]!.id],
      });
    }
  }

  // Rule: edges reference known nodes (unsupported edge patterns)
  const knownNodeIds = new Set(graph.nodes.map((n) => n.id));
  for (const edge of graph.edges) {
    if (!knownNodeIds.has(edge.source) || !knownNodeIds.has(edge.target)) {
      errors.push({
        code: 'EDGE_REFERENCES_UNKNOWN_NODE',
        message: `Edge ${edge.id} references unknown node`,
        nodeIds: [edge.source, edge.target].filter((id) => !knownNodeIds.has(id)),
      });
    }
    if (edge.source === edge.target) {
      errors.push({
        code: 'SELF_LOOP_EDGE',
        message: `Edge ${edge.id} is a self-loop`,
        nodeIds: [edge.source],
      });
    }
  }

  // Rule: invalid provider/model settings (LLM model must be non-empty already enforced by schema)
  for (const llm of nodesByType(graph, 'llm')) {
    if (llm.type !== 'llm') continue;
    if (!llm.config.modelId) {
      errors.push({
        code: 'INVALID_MODEL',
        message: `LLM node ${llm.id} has empty model id`,
        nodeIds: [llm.id],
      });
    }
  }

  // Rule: invalid tool schemas — tools must declare a tool id (already enforced) and
  // optional inputSchema must be a JSON-serializable object when present.
  for (const tool of nodesByType(graph, 'tool')) {
    if (tool.type !== 'tool') continue;
    if (
      tool.config.inputSchema !== undefined &&
      (typeof tool.config.inputSchema !== 'object' || tool.config.inputSchema === null)
    ) {
      errors.push({
        code: 'INVALID_TOOL_SCHEMA',
        message: `Tool node ${tool.id} has a non-object inputSchema`,
        nodeIds: [tool.id],
      });
    }
  }

  // Rule: missing output schema for JSON output if required
  for (const out of nodesByType(graph, 'output')) {
    if (out.type !== 'output') continue;
    if (out.config.format === 'json' && out.config.schema === undefined) {
      errors.push({
        code: 'OUTPUT_SCHEMA_REQUIRED',
        message: `Output node ${out.id} declares format=json but is missing schema`,
        nodeIds: [out.id],
        suggestion: 'Provide a JSON schema for the output node',
      });
    }
  }

  // Rule: unsupported memory configuration. simple_vector is out of MVP scope.
  for (const mem of nodesByType(graph, 'memory')) {
    if (mem.type !== 'memory') continue;
    if (mem.config.strategy === 'simple_vector') {
      warnings.push({
        code: 'MEMORY_VECTOR_NOT_SUPPORTED',
        message: `Memory node ${mem.id} uses simple_vector which is not yet supported`,
        nodeIds: [mem.id],
        suggestion: 'Use buffer_window for MVP',
      });
    }
  }

  return collect(errors, warnings);
}

function collect(errors: ValidationIssue[], warnings: ValidationIssue[]): ValidationResult {
  const affected = new Set<string>();
  for (const issue of [...errors, ...warnings]) {
    for (const id of issue.nodeIds) affected.add(id);
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    affectedNodeIds: [...affected],
  };
}

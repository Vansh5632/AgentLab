import type { AgentGraph } from './agent-graph.schema.js';
import {
  makeAgentId,
  makeNodeId,
  makeEdgeId,
} from '../common/ids.js';

export interface DefaultGraphOptions {
  name?: string;
  providerId?: 'mock' | 'openai' | 'anthropic';
  modelId?: string;
}

export function defaultGraph(options: DefaultGraphOptions = {}): AgentGraph {
  const now = new Date().toISOString();
  const inputId = makeNodeId();
  const llmId = makeNodeId();
  const outputId = makeNodeId();

  return {
    schemaVersion: '1.0',
    id: makeAgentId(),
    name: options.name ?? 'New Agent',
    description: 'Default Input -> LLM -> Output graph.',
    nodes: [
      {
        id: inputId,
        type: 'input',
        label: 'Input',
        config: { defaultValue: '' },
        position: { x: 0, y: 0 },
      },
      {
        id: llmId,
        type: 'llm',
        label: 'LLM',
        config: {
          providerId: options.providerId ?? 'mock',
          modelId: options.modelId ?? 'mock-deterministic',
          systemPrompt: 'You are a helpful assistant.',
          temperature: 0.7,
          maxTokens: 1024,
          outputMode: 'text',
        },
        position: { x: 240, y: 0 },
      },
      {
        id: outputId,
        type: 'output',
        label: 'Output',
        config: { format: 'text' },
        position: { x: 480, y: 0 },
      },
    ],
    edges: [
      { id: makeEdgeId(), source: inputId, target: llmId },
      { id: makeEdgeId(), source: llmId, target: outputId },
    ],
    metadata: { createdAt: now, updatedAt: now },
  };
}

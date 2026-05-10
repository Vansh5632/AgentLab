import type {
  AgentGraph,
  EvalKind,
  RunInput,
} from '@agentlab/domain';
import type { ProviderAdapter } from '@agentlab/providers';
import type { ToolDefinition } from '@agentlab/tools';
import type { MemoryStrategy } from '@agentlab/memory';
import type { TraceEventSink } from './TraceEventSink.js';

export interface ProviderRegistry {
  get: (id: string) => ProviderAdapter;
}

export interface ToolRegistry {
  get: (id: string) => ToolDefinition;
  list: () => ToolDefinition[];
}

export interface MemoryFactoryConfig {
  strategy: 'none' | 'buffer_window' | 'simple_vector';
  windowSize?: number;
  namespace?: string;
}

export interface MemoryFactory {
  (config: MemoryFactoryConfig): MemoryStrategy;
}

export interface CostEstimator {
  (providerId: string, modelId: string, usage: { promptTokens: number; completionTokens: number }):
    | number
    | null;
}

export interface RuntimeContext {
  runId: string;
  graph: AgentGraph;
  input: RunInput;
  providers: ProviderRegistry;
  tools: ToolRegistry;
  memory: MemoryFactory;
  estimateCost: CostEstimator;
  sink: TraceEventSink;
  evalKinds?: EvalKind[];
  signal?: AbortSignal;
}

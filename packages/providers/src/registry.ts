import type { ProviderId } from '@agentlab/domain';
import { mockAdapter } from './adapters/mock.adapter.js';
import { openAIAdapter } from './adapters/openai.adapter.js';
import type { ProviderAdapter } from './types.js';

const REGISTRY: Partial<Record<ProviderId, ProviderAdapter>> = {
  mock: mockAdapter,
  openai: openAIAdapter,
  // TODO: real provider — see post-MVP wave (Anthropic adapter)
};

export function getProvider(id: ProviderId): ProviderAdapter {
  const adapter = REGISTRY[id];
  if (!adapter) {
    throw new Error(`Provider "${id}" is not available in the MVP registry`);
  }
  return adapter;
}

export function listProviders(): ProviderId[] {
  return Object.keys(REGISTRY) as ProviderId[];
}

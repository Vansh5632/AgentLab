export interface ModelPricing {
  // USD per 1K tokens
  promptPer1k: number;
  completionPer1k: number;
}

const PRICING_TABLE: Record<string, ModelPricing> = {
  'mock:mock-deterministic': { promptPer1k: 0, completionPer1k: 0 },
  'mock:mock-expensive': { promptPer1k: 0.01, completionPer1k: 0.03 },
  'openai:gpt-4o-mini': { promptPer1k: 0.00015, completionPer1k: 0.0006 },
  'openai:gpt-4o': { promptPer1k: 0.0025, completionPer1k: 0.01 },
};

export function getPricing(providerId: string, modelId: string): ModelPricing | null {
  const key = `${providerId}:${modelId}`;
  return PRICING_TABLE[key] ?? null;
}

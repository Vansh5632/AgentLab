import { getPricing } from './pricing-table.js';
import type { TokenUsage } from '../types.js';

export interface CostEstimateInput {
  providerId: string;
  modelId: string;
  usage: TokenUsage;
}

export function estimateCost(input: CostEstimateInput): number {
  const pricing = getPricing(input.providerId, input.modelId);
  if (!pricing) return 0;
  const promptCost = (input.usage.promptTokens / 1000) * pricing.promptPer1k;
  const completionCost = (input.usage.completionTokens / 1000) * pricing.completionPer1k;
  return Number((promptCost + completionCost).toFixed(6));
}

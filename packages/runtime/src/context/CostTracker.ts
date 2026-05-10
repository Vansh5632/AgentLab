import type { RunMetrics } from '@agentlab/domain';

export class CostTracker {
  private metrics: RunMetrics = {
    latencyMs: 0,
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    toolCallCount: 0,
    errorCount: 0,
  };

  addUsage(promptTokens: number, completionTokens: number, costUsd: number): void {
    this.metrics.promptTokens += promptTokens;
    this.metrics.completionTokens += completionTokens;
    this.metrics.totalTokens += promptTokens + completionTokens;
    this.metrics.estimatedCostUsd = Number(
      (this.metrics.estimatedCostUsd + costUsd).toFixed(6),
    );
  }

  addToolCall(): void {
    this.metrics.toolCallCount += 1;
  }

  addError(): void {
    this.metrics.errorCount += 1;
  }

  setLatency(ms: number): void {
    this.metrics.latencyMs = ms;
  }

  snapshot(): RunMetrics {
    return { ...this.metrics };
  }
}

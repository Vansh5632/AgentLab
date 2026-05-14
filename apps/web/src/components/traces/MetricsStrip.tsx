import * as React from 'react';
import { Badge } from '@agentlab/ui';
import type { RunMetrics } from '@agentlab/domain';
import { formatCostUsd, formatLatency, formatTokens } from '../../lib/formatters.js';

export interface MetricsStripProps {
  metrics: RunMetrics;
}

export function MetricsStrip({ metrics }: MetricsStripProps): JSX.Element {
  return (
    <div role="group" aria-label="Run metrics" className="metrics-strip">
      <Metric label="Latency" value={formatLatency(metrics.latencyMs)} />
      <Metric label="Input" value={`${formatTokens(metrics.promptTokens)} tok`} />
      <Metric label="Output" value={`${formatTokens(metrics.completionTokens)} tok`} />
      <Metric label="Tools" value={String(metrics.toolCallCount)} />
      <Metric label="Cost" value={formatCostUsd(metrics.estimatedCostUsd)} />
      {metrics.errorCount > 0 && (
        <Badge tone="danger" className="metric-error">
          {metrics.errorCount} errors
        </Badge>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <span className="metric-chip">
      <small>{label}</small>
      <strong>{value}</strong>
    </span>
  );
}

import * as React from 'react';
import { Badge } from '@agentlab/ui';
import type { RunMetrics } from '@agentlab/domain';
import { formatCostUsd, formatLatency, formatTokens } from '../../lib/formatters.js';

export interface MetricsStripProps {
  metrics: RunMetrics;
}

export function MetricsStrip({ metrics }: MetricsStripProps): JSX.Element {
  return (
    <div role="group" aria-label="Run metrics" style={{ display: 'flex', gap: 8 }}>
      <Badge>{formatLatency(metrics.latencyMs)}</Badge>
      <Badge>{formatTokens(metrics.totalTokens)} tokens</Badge>
      <Badge>{metrics.toolCallCount} tools</Badge>
      <Badge>{formatCostUsd(metrics.estimatedCostUsd)}</Badge>
      {metrics.errorCount > 0 && <Badge tone="danger">{metrics.errorCount} errors</Badge>}
    </div>
  );
}

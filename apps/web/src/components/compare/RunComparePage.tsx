import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { CompareResult } from '@agentlab/domain';
import { MetricDeltaCard } from './MetricDeltaCard.js';

export function RunComparePage({ result }: { result: CompareResult }): JSX.Element {
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <Card
        title={
          <span>
            Compare runs{' '}
            <Badge tone={result.winner === 'unknown' ? 'neutral' : 'accent'}>
              winner: {result.winner}
            </Badge>
          </span>
        }
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <section aria-label="left run">
            <h4>Left</h4>
            <pre style={{ fontSize: 12 }}>{result.left.finalOutput ?? '—'}</pre>
          </section>
          <section aria-label="right run">
            <h4>Right</h4>
            <pre style={{ fontSize: 12 }}>{result.right.finalOutput ?? '—'}</pre>
          </section>
        </div>
      </Card>
      <MetricDeltaCard deltas={result.metricDeltas} />
      {result.configDiffs.length > 0 && (
        <Card title="Config diffs">
          <ul style={{ paddingLeft: 16, fontSize: 12 }}>
            {result.configDiffs.map((d) => (
              <li key={d.path}>
                <strong>{d.path}</strong>: {JSON.stringify(d.left)} → {JSON.stringify(d.right)}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

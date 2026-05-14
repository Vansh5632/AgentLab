import * as React from 'react';
import { Card } from '@agentlab/ui';
import type { MetricDelta } from '@agentlab/domain';

export function MetricDeltaCard({ deltas }: { deltas: MetricDelta[] }): JSX.Element {
  return (
    <Card title="Metric deltas" className="lab-panel metric-delta-card">
      <table>
        <thead>
          <tr>
            <th align="left">Metric</th>
            <th align="right">Left</th>
            <th align="right">Right</th>
            <th align="right">Δ</th>
          </tr>
        </thead>
        <tbody>
          {deltas.map((d) => (
            <tr key={d.key}>
              <td>{d.key}</td>
              <td align="right">{d.left}</td>
              <td align="right">{d.right}</td>
              <td align="right" className={d.delta === 0 ? 'neutral' : d.delta < 0 ? 'positive' : 'negative'}>
                {d.delta}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

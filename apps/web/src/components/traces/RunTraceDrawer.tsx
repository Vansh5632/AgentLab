import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { Run, TraceEvent } from '@agentlab/domain';
import { TraceTimeline } from './TraceTimeline.js';
import { MetricsStrip } from './MetricsStrip.js';

export interface RunTraceDrawerProps {
  run?: Run;
  events: TraceEvent[];
  onSelectNode?: (nodeId: string) => void;
}

export function RunTraceDrawer({ run, events, onSelectNode }: RunTraceDrawerProps): JSX.Element {
  const status = run?.status ?? 'pending';
  const tone =
    status === 'completed'
      ? 'success'
      : status === 'failed' || status === 'canceled'
        ? 'danger'
        : 'accent';
  return (
    <Card
      title={
        <span>
          Run trace <Badge tone={tone}>{status}</Badge>
        </span>
      }
    >
      {run && <MetricsStrip metrics={run.metrics} />}
      {run?.finalOutput && (
        <pre
          style={{
            marginTop: 8,
            padding: 8,
            background: '#1d1f27',
            borderRadius: 4,
            fontSize: 12,
            whiteSpace: 'pre-wrap',
          }}
        >
          {run.finalOutput}
        </pre>
      )}
      <div style={{ marginTop: 12 }}>
        <TraceTimeline events={events} onSelectNode={onSelectNode} />
      </div>
    </Card>
  );
}

import * as React from 'react';
import { Badge } from '@agentlab/ui';
import type { TraceEvent } from '@agentlab/domain';

export interface TraceTimelineProps {
  events: TraceEvent[];
  onSelectNode?: (nodeId: string) => void;
}

export function TraceTimeline({ events, onSelectNode }: TraceTimelineProps): JSX.Element {
  return (
    <ol
      data-testid="trace-timeline"
      role="list"
      style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 4 }}
    >
      {events.map((event) => {
        const tone =
          event.type === 'run.failed' || event.type === 'run.canceled'
            ? 'danger'
            : event.type === 'run.completed'
              ? 'success'
              : event.type === 'tool.requested' || event.type === 'tool.completed'
                ? 'accent'
                : 'neutral';
        return (
          <li
            key={event.id}
            data-event-type={event.type}
            data-node-id={event.nodeId ?? undefined}
            style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}
          >
            <span style={{ width: 36, opacity: 0.5 }}>#{event.sequence}</span>
            <button
              type="button"
              onClick={() => event.nodeId && onSelectNode?.(event.nodeId)}
              style={{ background: 'transparent', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
            >
              <Badge tone={tone}>{event.type}</Badge>
            </button>
            {event.durationMs !== null && (
              <span style={{ opacity: 0.6 }}>{event.durationMs}ms</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

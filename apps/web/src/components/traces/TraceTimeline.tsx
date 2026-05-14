import * as React from 'react';
import { AlertTriangle, Bot, CheckCircle2, Clock3, Database, Radio, Wrench } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Badge } from '@agentlab/ui';
import type { TraceEvent } from '@agentlab/domain';

export type TraceFilter = 'all' | 'model' | 'tools' | 'memory' | 'eval' | 'errors';

export interface TraceTimelineProps {
  events: TraceEvent[];
  filter?: TraceFilter;
  selectedEventId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  onSelectEvent?: (event: TraceEvent) => void;
}

export const TRACE_FILTERS: { value: TraceFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'model', label: 'Model' },
  { value: 'tools', label: 'Tools' },
  { value: 'memory', label: 'Memory' },
  { value: 'eval', label: 'Eval' },
  { value: 'errors', label: 'Errors' },
];

export function TraceTimeline({
  events,
  filter = 'all',
  selectedEventId,
  onSelectNode,
  onSelectEvent,
}: TraceTimelineProps): JSX.Element {
  const filteredEvents = events.filter((event) => matchesFilter(event, filter));
  return (
    <ol data-testid="trace-timeline" role="list" className="trace-timeline">
      {filteredEvents.map((event) => {
        const tone = toneForEvent(event);
        const Icon = iconForEvent(event);
        return (
          <li
            key={event.id}
            data-event-type={event.type}
            data-node-id={event.nodeId ?? undefined}
            className={event.id === selectedEventId ? 'trace-event selected' : 'trace-event'}
          >
            <button
              type="button"
              onClick={() => {
                onSelectEvent?.(event);
                if (event.nodeId) onSelectNode?.(event.nodeId);
              }}
              aria-label={`${event.type} ${event.durationMs ?? ''}`.trim()}
            >
              <span className={`trace-event-rail trace-event-rail-${tone}`} />
              <span className="trace-event-icon">
                <Icon size={13} />
              </span>
              <span className="trace-event-main">
                <span className="trace-event-topline">
                  <Badge tone={tone}>{event.type}</Badge>
                  <small>#{event.sequence}</small>
                </span>
                <span className="trace-event-summary">{summaryForEvent(event)}</span>
                <span className="trace-event-meta">
                  {event.nodeId ?? 'run'}
                  {event.durationMs !== null && (
                    <>
                      <Clock3 size={11} />
                      {event.durationMs}ms
                    </>
                  )}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function matchesFilter(event: TraceEvent, filter: TraceFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'model') return event.type.startsWith('llm.') || event.type === 'node.started';
  if (filter === 'tools') return event.type.startsWith('tool.');
  if (filter === 'memory') return event.type.startsWith('memory.');
  if (filter === 'eval') return event.type.startsWith('eval.');
  return event.type === 'run.failed' || event.type === 'run.canceled';
}

function toneForEvent(event: TraceEvent): 'neutral' | 'accent' | 'success' | 'warning' | 'danger' {
  if (event.type === 'run.failed' || event.type === 'run.canceled') return 'danger';
  if (event.type === 'run.completed' || event.type === 'node.completed') return 'success';
  if (event.type.startsWith('tool.')) return 'accent';
  if (event.type.endsWith('.started') || event.type.endsWith('.requested')) return 'warning';
  return 'neutral';
}

function iconForEvent(event: TraceEvent): LucideIcon {
  if (event.type === 'run.failed' || event.type === 'run.canceled') return AlertTriangle;
  if (event.type === 'run.completed' || event.type === 'node.completed') return CheckCircle2;
  if (event.type.startsWith('llm.') || event.type === 'node.started') return Bot;
  if (event.type.startsWith('tool.')) return Wrench;
  if (event.type.startsWith('memory.')) return Database;
  return Radio;
}

function summaryForEvent(event: TraceEvent): string {
  if (typeof event.payload === 'object' && event.payload !== null && !Array.isArray(event.payload)) {
    const payload = event.payload as Record<string, unknown>;
    const summary = payload.summary ?? payload.message ?? payload.error ?? payload.tool_name ?? payload.node_label;
    if (typeof summary === 'string') return summary;
  }
  if (event.type === 'run.started') return 'Execution started.';
  if (event.type === 'run.completed') return 'Execution completed successfully.';
  if (event.type === 'run.failed') return 'Execution failed.';
  return 'Runtime event recorded.';
}

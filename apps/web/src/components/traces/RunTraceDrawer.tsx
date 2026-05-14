import * as React from 'react';
import { ArrowUpRight, FileJson, TerminalSquare } from 'lucide-react';
import { Badge, Button, Card } from '@agentlab/ui';
import type { Run, TraceEvent } from '@agentlab/domain';
import { TraceTimeline, TRACE_FILTERS, type TraceFilter } from './TraceTimeline.js';
import { MetricsStrip } from './MetricsStrip.js';

export interface RunTraceDrawerProps {
  run?: Run;
  events: TraceEvent[];
  onSelectNode?: (nodeId: string) => void;
  onExpand?: () => void;
  title?: string;
}

export function RunTraceDrawer({
  run,
  events,
  onSelectNode,
  onExpand,
  title = 'Run trace',
}: RunTraceDrawerProps): JSX.Element {
  const [filter, setFilter] = React.useState<TraceFilter>('all');
  const [selectedEventId, setSelectedEventId] = React.useState<string | null>(null);
  const selectedEvent =
    events.find((event) => event.id === selectedEventId) ?? events[events.length - 1] ?? null;
  const status = run?.status ?? (events.length > 0 ? 'running' : 'pending');
  const tone =
    status === 'completed'
      ? 'success'
      : status === 'failed' || status === 'canceled'
        ? 'danger'
        : status === 'running'
          ? 'warning'
          : 'neutral';

  React.useEffect(() => {
    if (!selectedEventId && events.length > 0) {
      setSelectedEventId(events[events.length - 1]?.id ?? null);
    }
  }, [events, selectedEventId]);

  return (
    <Card
      className="lab-panel trace-drawer"
      title={
        <span className="panel-title">
          <TerminalSquare size={15} />
          {title}
          <Badge tone={tone}>{status}</Badge>
        </span>
      }
      actions={
        onExpand && (
          <Button size="sm" variant="secondary" onClick={onExpand}>
            <ArrowUpRight size={14} /> Full View
          </Button>
        )
      }
    >
      {run?.failureReason && (
        <div className="failure-banner">
          <strong>Run failed</strong>
          <span>{run.failureReason}</span>
        </div>
      )}
      {run && <MetricsStrip metrics={run.metrics} />}
      <div className="trace-filters" role="tablist" aria-label="Trace filters">
        {TRACE_FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={filter === item.value}
            className={filter === item.value ? 'active' : undefined}
            onClick={() => setFilter(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="trace-workbench">
        <div className="trace-column" aria-label="Execution trace">
          {events.length === 0 ? (
            <p className="muted">Start a run to stream trace events here.</p>
          ) : (
            <TraceTimeline
              events={events}
              filter={filter}
              selectedEventId={selectedEvent?.id ?? null}
              onSelectNode={onSelectNode}
              onSelectEvent={(event) => setSelectedEventId(event.id)}
            />
          )}
        </div>
        <div className="event-details" aria-label="Event details">
          <header>
            <span className="panel-title">
              <FileJson size={15} />
              Payload: {selectedEvent?.type ?? 'none'}
            </span>
            {selectedEvent?.durationMs !== null && selectedEvent?.durationMs !== undefined && (
              <Badge>{selectedEvent.durationMs}ms</Badge>
            )}
          </header>
          <pre>{selectedEvent ? JSON.stringify(selectedEvent, null, 2) : 'No event selected.'}</pre>
        </div>
        <div className="final-output" aria-label="Final output">
          <header>
            <span className="panel-title">Final Output</span>
            {run?.id && <Badge>{run.id.slice(-8)}</Badge>}
          </header>
          <pre>{run?.finalOutput ?? run?.failureReason ?? 'Output appears after completion.'}</pre>
        </div>
      </div>
    </Card>
  );
}

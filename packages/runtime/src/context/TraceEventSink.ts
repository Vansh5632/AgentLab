import type { JsonValue, TraceEvent, TraceEventType } from '@agentlab/domain';

export interface RecordableTraceEvent {
  type: TraceEventType;
  nodeId?: string | null;
  payload?: JsonValue;
  durationMs?: number | null;
}

export interface TraceEventSink {
  emit: (runId: string, event: RecordableTraceEvent) => TraceEvent;
}

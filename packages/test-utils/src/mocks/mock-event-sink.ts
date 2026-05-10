import {
  makeEventId,
  type TraceEvent,
  type TraceEventType,
  type JsonValue,
} from '@agentlab/domain';

export interface RecordableEvent {
  type: TraceEventType;
  nodeId?: string | null;
  payload?: JsonValue;
  durationMs?: number | null;
}

export interface MockEventSink {
  emit: (runId: string, event: RecordableEvent) => TraceEvent;
  events: TraceEvent[];
  reset: () => void;
}

export function createMockEventSink(): MockEventSink {
  let counter = 0;
  const events: TraceEvent[] = [];
  return {
    events,
    emit(runId, e) {
      const event: TraceEvent = {
        id: makeEventId(),
        runId,
        sequence: counter++,
        type: e.type,
        nodeId: e.nodeId ?? null,
        payload: e.payload ?? null,
        durationMs: e.durationMs ?? null,
        timestamp: new Date().toISOString(),
      };
      events.push(event);
      return event;
    },
    reset() {
      counter = 0;
      events.length = 0;
    },
  };
}

import {
  makeEventId,
  type TraceEvent,
  type TraceEventType,
  type JsonValue,
} from '@agentlab/domain';

export interface TraceEventFactoryOptions {
  runId?: string;
  sequence?: number;
  type?: TraceEventType;
  nodeId?: string | null;
  payload?: JsonValue;
  durationMs?: number | null;
}

export function makeTraceEvent(options: TraceEventFactoryOptions = {}): TraceEvent {
  return {
    id: makeEventId(),
    runId: options.runId ?? 'run_test',
    sequence: options.sequence ?? 0,
    type: options.type ?? 'run.started',
    nodeId: options.nodeId ?? null,
    payload: options.payload ?? null,
    durationMs: options.durationMs ?? null,
    timestamp: new Date().toISOString(),
  };
}

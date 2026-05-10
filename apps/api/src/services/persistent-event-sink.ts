import {
  makeEventId,
  type JsonValue,
  type TraceEvent,
  type TraceEventType,
} from '@agentlab/domain';
import { TraceEventRepository } from '@agentlab/db';
import type { TraceEventSink } from '@agentlab/runtime';
import type { RunEventBus } from './run-event-bus.js';

export function createPersistentEventSink(
  repo: TraceEventRepository,
  bus: RunEventBus,
): TraceEventSink {
  const counters = new Map<string, number>();
  return {
    emit(runId, e) {
      const next = (counters.get(runId) ?? -1) + 1;
      counters.set(runId, next);
      const event: TraceEvent = {
        id: makeEventId(),
        runId,
        sequence: next,
        type: e.type as TraceEventType,
        nodeId: e.nodeId ?? null,
        payload: (e.payload ?? null) as JsonValue,
        durationMs: e.durationMs ?? null,
        timestamp: new Date().toISOString(),
      };
      // best-effort persist; do not block event emission on persistence errors.
      void repo.append(event).catch(() => {});
      bus.publish(event);
      return event;
    },
  };
}

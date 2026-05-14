import { useEffect, useState } from 'react';
import { TRACE_EVENT_TYPES, type TraceEvent } from '@agentlab/domain';

export interface UseRunStreamOptions {
  runId: string;
  baseUrl?: string;
  enabled?: boolean;
  EventSourceCtor?: typeof EventSource;
}

const TERMINAL = new Set(['run.completed', 'run.failed', 'run.canceled']);

export function useRunStream({
  runId,
  baseUrl = '/api',
  enabled = true,
  EventSourceCtor,
}: UseRunStreamOptions): {
  events: TraceEvent[];
  status: 'idle' | 'streaming' | 'closed' | 'error';
} {
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [status, setStatus] = useState<'idle' | 'streaming' | 'closed' | 'error'>('idle');

  useEffect(() => {
    if (!enabled || !runId) return;
    setEvents([]);
    const Ctor = EventSourceCtor ?? (globalThis as { EventSource?: typeof EventSource }).EventSource;
    if (!Ctor) {
      setStatus('error');
      return;
    }
    const es = new Ctor(`${baseUrl}/runs/${runId}/events/stream`);
    setStatus('streaming');
    const onMessage = (msg: MessageEvent): void => {
      try {
        const event = JSON.parse(msg.data) as TraceEvent;
        setEvents((prev) => [...prev, event]);
        if (TERMINAL.has(event.type)) {
          es.close();
          setStatus('closed');
        }
      } catch {
        setStatus('error');
      }
    };
    es.onmessage = onMessage;
    for (const type of TRACE_EVENT_TYPES) {
      es.addEventListener?.(type, onMessage as EventListener);
    }
    es.onerror = () => setStatus('error');
    return () => {
      es.close();
    };
  }, [runId, baseUrl, enabled, EventSourceCtor]);

  return { events, status };
}

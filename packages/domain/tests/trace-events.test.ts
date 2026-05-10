import { describe, expect, it } from 'vitest';
import { TRACE_EVENT_TYPES, traceEventSchema } from '../src/index.js';

const REQUIRED_TYPES = [
  'run.created',
  'run.started',
  'graph.validated',
  'node.started',
  'node.completed',
  'llm.requested',
  'llm.completed',
  'tool.requested',
  'tool.completed',
  'memory.read',
  'memory.write',
  'eval.started',
  'eval.completed',
  'run.completed',
  'run.failed',
  'run.canceled',
] as const;

describe('trace event taxonomy', () => {
  it('covers all 16 event types', () => {
    expect(new Set(TRACE_EVENT_TYPES)).toEqual(new Set(REQUIRED_TYPES));
    expect(TRACE_EVENT_TYPES.length).toBe(16);
  });

  it('validates a well-formed event', () => {
    const event = {
      id: 'event_1',
      runId: 'run_1',
      sequence: 0,
      type: 'run.started',
      nodeId: null,
      payload: { foo: 'bar' },
      durationMs: null,
      timestamp: new Date().toISOString(),
    };
    const parsed = traceEventSchema.safeParse(event);
    expect(parsed.success).toBe(true);
  });

  it('rejects unknown event types', () => {
    const bad = traceEventSchema.safeParse({
      id: 'event_2',
      runId: 'run_1',
      sequence: 0,
      type: 'something.unknown',
      nodeId: null,
      payload: null,
      durationMs: null,
      timestamp: new Date().toISOString(),
    });
    expect(bad.success).toBe(false);
  });
});

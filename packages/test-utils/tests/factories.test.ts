import { describe, expect, it } from 'vitest';
import {
  agentGraphSchema,
  runSchema,
  traceEventSchema,
  validateGraph,
} from '@agentlab/domain';
import {
  createMockEventSink,
  expectMonotonicSequence,
  expectTraceSequence,
  expectNoSecrets,
  makeGraph,
  makeRun,
  makeTraceEvent,
} from '../src/index.js';

describe('graph factory', () => {
  it('produces graphs that pass domain validation', () => {
    const graph = makeGraph();
    expect(agentGraphSchema.safeParse(graph).success).toBe(true);
    const result = validateGraph(graph);
    expect(result.ok).toBe(true);
  });

  it('supports memory + tools', () => {
    const graph = makeGraph({ withMemory: true, withTools: 2 });
    expect(graph.nodes.some((n) => n.type === 'memory')).toBe(true);
    expect(graph.nodes.filter((n) => n.type === 'tool')).toHaveLength(2);
  });
});

describe('run factory', () => {
  it('produces runs that pass domain validation', () => {
    const run = makeRun();
    expect(runSchema.safeParse(run).success).toBe(true);
  });
});

describe('trace event factory', () => {
  it('produces events that pass domain validation', () => {
    const event = makeTraceEvent({ type: 'llm.requested', sequence: 3 });
    expect(traceEventSchema.safeParse(event).success).toBe(true);
  });
});

describe('mockEventSink', () => {
  it('records events in insertion order with monotonic sequence', () => {
    const sink = createMockEventSink();
    sink.emit('run_1', { type: 'run.started' });
    sink.emit('run_1', { type: 'llm.requested' });
    sink.emit('run_1', { type: 'llm.completed' });
    sink.emit('run_1', { type: 'run.completed' });
    expectMonotonicSequence(sink.events);
    expect(sink.events.map((e) => e.type)).toEqual([
      'run.started',
      'llm.requested',
      'llm.completed',
      'run.completed',
    ]);
  });
});

describe('expectTraceSequence', () => {
  it('fails clearly when ordering is wrong', () => {
    const sink = createMockEventSink();
    sink.emit('run_1', { type: 'llm.completed' });
    sink.emit('run_1', { type: 'llm.requested' });
    expect(() =>
      expectTraceSequence(sink.events, ['llm.requested', 'llm.completed']),
    ).toThrowError(/Expected event\[0\] to be "llm.requested" but got "llm.completed"/);
  });
});

describe('expectNoSecrets', () => {
  it('flags api-key-like content', () => {
    const event = makeTraceEvent({
      type: 'llm.requested',
      payload: { headers: { authorization: 'Bearer sk-very-secret-token-1234567890' } },
    });
    expect(() => expectNoSecrets([event])).toThrowError(/secret pattern/);
  });

  it('passes on clean payloads', () => {
    const event = makeTraceEvent({
      type: 'llm.requested',
      payload: { prompt: 'hello world' },
    });
    expect(() => expectNoSecrets([event])).not.toThrow();
  });
});

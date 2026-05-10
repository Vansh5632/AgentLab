import { describe, expect, it } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useRunStream } from '../src/hooks/useRunStream.js';

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  url: string;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  closed = false;
  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }
  emit(data: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
  }
  close(): void {
    this.closed = true;
  }
}

describe('useRunStream', () => {
  it('appends events and closes on terminal type', () => {
    const { result } = renderHook(() =>
      useRunStream({
        runId: 'run_1',
        EventSourceCtor: FakeEventSource as unknown as typeof EventSource,
      }),
    );
    expect(result.current.status).toBe('streaming');
    const inst = FakeEventSource.instances[FakeEventSource.instances.length - 1]!;
    act(() => {
      inst.emit({
        id: 'event_1',
        runId: 'run_1',
        sequence: 0,
        type: 'run.started',
        nodeId: null,
        payload: null,
        durationMs: null,
        timestamp: new Date().toISOString(),
      });
    });
    expect(result.current.events).toHaveLength(1);
    act(() => {
      inst.emit({
        id: 'event_2',
        runId: 'run_1',
        sequence: 1,
        type: 'run.completed',
        nodeId: null,
        payload: null,
        durationMs: null,
        timestamp: new Date().toISOString(),
      });
    });
    expect(result.current.status).toBe('closed');
    expect(inst.closed).toBe(true);
  });
});

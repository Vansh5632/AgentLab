import { EventEmitter } from 'node:events';
import type { TraceEvent } from '@agentlab/domain';

export interface RunEventBus {
  publish: (event: TraceEvent) => void;
  subscribe: (runId: string, listener: (event: TraceEvent) => void) => () => void;
}

export function createRunEventBus(): RunEventBus {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(1000);
  return {
    publish(event) {
      emitter.emit(`run:${event.runId}`, event);
      emitter.emit('run:*', event);
    },
    subscribe(runId, listener) {
      const channel = `run:${runId}`;
      emitter.on(channel, listener);
      return () => emitter.off(channel, listener);
    },
  };
}

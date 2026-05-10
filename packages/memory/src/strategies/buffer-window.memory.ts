import type { MemoryItem, MemoryStrategy } from '../types.js';

export interface BufferWindowOptions {
  windowSize: number;
}

export function createBufferWindowMemory(options: BufferWindowOptions): MemoryStrategy {
  if (options.windowSize <= 0) {
    throw new Error('buffer_window memory requires a positive windowSize');
  }
  const buffers = new Map<string, MemoryItem[]>();

  return {
    id: 'buffer_window',
    read({ namespace, limit }) {
      const buf = buffers.get(namespace) ?? [];
      const max = limit ?? options.windowSize;
      return buf.slice(Math.max(0, buf.length - max));
    },
    write(item, { namespace }) {
      const buf = buffers.get(namespace) ?? [];
      buf.push(item);
      while (buf.length > options.windowSize) buf.shift();
      buffers.set(namespace, buf);
    },
    reset() {
      buffers.clear();
    },
  };
}

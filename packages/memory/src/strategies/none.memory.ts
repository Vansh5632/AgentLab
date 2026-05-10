import type { MemoryStrategy } from '../types.js';

export function createNoneMemory(): MemoryStrategy {
  return {
    id: 'none',
    read() {
      return [];
    },
    write() {
      // no-op
    },
    reset() {
      // no-op
    },
  };
}

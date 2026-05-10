import type { MemoryStrategy, MemoryStrategyConfig } from './types.js';
import { createNoneMemory } from './strategies/none.memory.js';
import { createBufferWindowMemory } from './strategies/buffer-window.memory.js';

export function createMemoryStrategy(config: MemoryStrategyConfig): MemoryStrategy {
  switch (config.strategy) {
    case 'none':
      return createNoneMemory();
    case 'buffer_window':
      return createBufferWindowMemory({ windowSize: config.windowSize ?? 5 });
    case 'simple_vector':
      throw new Error('simple_vector memory is out of MVP scope');
  }
}

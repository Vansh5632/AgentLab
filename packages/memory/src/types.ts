export interface MemoryItem {
  role: 'user' | 'assistant' | 'system';
  content: string;
  createdAt: string;
}

export interface MemoryReadOptions {
  namespace: string;
  limit?: number;
}

export interface MemoryWriteOptions {
  namespace: string;
}

export interface MemoryStrategy {
  readonly id: 'none' | 'buffer_window' | 'simple_vector';
  read: (options: MemoryReadOptions) => Promise<MemoryItem[]> | MemoryItem[];
  write: (item: MemoryItem, options: MemoryWriteOptions) => Promise<void> | void;
  reset?: () => void;
}

export interface MemoryStrategyConfig {
  strategy: 'none' | 'buffer_window' | 'simple_vector';
  windowSize?: number;
  namespace?: string;
}

import { describe, expect, it } from 'vitest';
import {
  createBufferWindowMemory,
  createMemoryStrategy,
  createNoneMemory,
  type MemoryItem,
} from '../src/index.js';

const item = (content: string): MemoryItem => ({
  role: 'user',
  content,
  createdAt: new Date().toISOString(),
});

describe('none memory', () => {
  it('returns empty context regardless of writes', async () => {
    const m = createNoneMemory();
    await m.write(item('hi'), { namespace: 'default' });
    expect(await m.read({ namespace: 'default' })).toEqual([]);
  });
});

describe('buffer_window memory', () => {
  it('returns last N items in order', async () => {
    const m = createBufferWindowMemory({ windowSize: 3 });
    for (const c of ['a', 'b', 'c', 'd']) {
      await m.write(item(c), { namespace: 'default' });
    }
    const result = await m.read({ namespace: 'default' });
    expect(result.map((r) => r.content)).toEqual(['b', 'c', 'd']);
  });

  it('respects per-namespace isolation', async () => {
    const m = createBufferWindowMemory({ windowSize: 5 });
    await m.write(item('alpha'), { namespace: 'a' });
    await m.write(item('beta'), { namespace: 'b' });
    expect((await m.read({ namespace: 'a' })).map((r) => r.content)).toEqual(['alpha']);
    expect((await m.read({ namespace: 'b' })).map((r) => r.content)).toEqual(['beta']);
  });

  it('supports an explicit read limit', async () => {
    const m = createBufferWindowMemory({ windowSize: 10 });
    for (let i = 0; i < 6; i++) await m.write(item(`m${i}`), { namespace: 'default' });
    const out = await m.read({ namespace: 'default', limit: 2 });
    expect(out.map((r) => r.content)).toEqual(['m4', 'm5']);
  });
});

describe('memory registry', () => {
  it('produces the right strategy', () => {
    expect(createMemoryStrategy({ strategy: 'none' }).id).toBe('none');
    expect(
      createMemoryStrategy({ strategy: 'buffer_window', windowSize: 4 }).id,
    ).toBe('buffer_window');
  });

  it('rejects unsupported strategies', () => {
    expect(() => createMemoryStrategy({ strategy: 'simple_vector' })).toThrowError(/out of MVP/);
  });
});

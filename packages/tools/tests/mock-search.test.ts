import { describe, expect, it } from 'vitest';
import { mockSearchTool } from '../src/index.js';

describe('mock search tool', () => {
  it('returns deterministic results for known queries', async () => {
    const out = await mockSearchTool.execute({ query: 'agentlab', limit: 3 });
    expect(out.results).toEqual([
      'AgentLab is a visual experimentation platform for AI agents.',
      'AgentLab MVP focuses on a single-agent reproducible run loop.',
      'AgentLab traces are append-only event logs.',
    ]);
  });

  it('returns generic fixture for unknown queries', async () => {
    const out = await mockSearchTool.execute({ query: 'unicorn', limit: 2 });
    expect(out.results).toHaveLength(2);
    expect(out.results[0]).toContain('unicorn');
  });
});

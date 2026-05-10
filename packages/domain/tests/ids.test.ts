import { describe, expect, it } from 'vitest';
import {
  ID_PREFIX_VALUES,
  idHasPrefix,
  makeAgentId,
  makeEdgeId,
  makeEvalId,
  makeEventId,
  makeMemoryId,
  makeNodeId,
  makeProjectId,
  makeRunId,
  makeUserId,
  makeVersionId,
  makeWorkspaceId,
} from '../src/common/ids.js';

describe('id helpers', () => {
  it('produces correct prefixes', () => {
    expect(idHasPrefix(makeWorkspaceId(), 'workspace')).toBe(true);
    expect(idHasPrefix(makeProjectId(), 'project')).toBe(true);
    expect(idHasPrefix(makeAgentId(), 'agent')).toBe(true);
    expect(idHasPrefix(makeVersionId(), 'version')).toBe(true);
    expect(idHasPrefix(makeRunId(), 'run')).toBe(true);
    expect(idHasPrefix(makeEventId(), 'event')).toBe(true);
    expect(idHasPrefix(makeEvalId(), 'evalResult')).toBe(true);
    expect(idHasPrefix(makeNodeId(), 'node')).toBe(true);
    expect(idHasPrefix(makeEdgeId(), 'edge')).toBe(true);
    expect(idHasPrefix(makeUserId(), 'user')).toBe(true);
    expect(idHasPrefix(makeMemoryId(), 'memory')).toBe(true);
  });

  it('exposes prefix values for reflection', () => {
    expect(ID_PREFIX_VALUES.run).toBe('run_');
    expect(ID_PREFIX_VALUES.event).toBe('event_');
  });

  it('produces unique ids on repeated calls', () => {
    const ids = new Set<string>();
    for (let i = 0; i < 100; i++) ids.add(makeRunId());
    expect(ids.size).toBe(100);
  });
});

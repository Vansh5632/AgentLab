import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { makeTraceEvent } from '@agentlab/test-utils';
import { TraceTimeline } from '../src/components/traces/TraceTimeline.js';
import { RunTraceDrawer } from '../src/components/traces/RunTraceDrawer.js';
import { defaultGraph } from '@agentlab/domain';

const sampleEvents = [
  makeTraceEvent({ runId: 'run_1', sequence: 0, type: 'run.started' }),
  makeTraceEvent({ runId: 'run_1', sequence: 1, type: 'llm.requested', nodeId: 'node_llm' }),
  makeTraceEvent({ runId: 'run_1', sequence: 2, type: 'llm.completed', nodeId: 'node_llm', durationMs: 80 }),
  makeTraceEvent({ runId: 'run_1', sequence: 3, type: 'run.completed' }),
];

describe('Trace UI', () => {
  it('6. Renders incoming trace events in order received', () => {
    render(<TraceTimeline events={sampleEvents} />);
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]?.dataset.eventType).toBe('run.started');
    expect(items[3]?.dataset.eventType).toBe('run.completed');
  });

  it('7. Failed trace event focuses failed node via callback', () => {
    const failed = makeTraceEvent({
      runId: 'run_1',
      sequence: 4,
      type: 'run.failed',
      nodeId: 'node_llm',
    });
    const onSelectNode = vi.fn();
    render(<TraceTimeline events={[failed]} onSelectNode={onSelectNode} />);
    const button = screen.getByRole('button', { name: /run.failed/ });
    fireEvent.click(button);
    expect(onSelectNode).toHaveBeenCalledWith('node_llm');
  });

  it('drawer shows the run status badge', () => {
    const run = {
      id: 'run_1',
      agentVersionId: 'version_1',
      projectId: 'project_1',
      status: 'completed' as const,
      input: { prompt: 'hi' },
      graphSnapshot: defaultGraph(),
      finalOutput: 'Mock answer',
      metrics: {
        latencyMs: 42,
        promptTokens: 10,
        completionTokens: 12,
        totalTokens: 22,
        estimatedCostUsd: 0,
        toolCallCount: 0,
        errorCount: 0,
      },
      startedAt: null,
      completedAt: null,
      failureReason: null,
    };
    render(<RunTraceDrawer run={run} events={sampleEvents} />);
    expect(within(screen.getByRole('region')).getByText('completed')).toBeInTheDocument();
    expect(screen.getByText('Mock answer')).toBeInTheDocument();
  });
});

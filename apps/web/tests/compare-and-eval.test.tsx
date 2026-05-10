import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultGraph } from '@agentlab/domain';
import { RunComparePage } from '../src/components/compare/RunComparePage.js';
import { ProjectList } from '../src/components/projects/ProjectList.js';

const baseRun = (id: string, latencyMs: number, totalTokens: number) => ({
  id,
  agentVersionId: 'version_1',
  projectId: 'project_1',
  status: 'completed' as const,
  input: { prompt: 'hi' },
  graphSnapshot: defaultGraph(),
  finalOutput: `Output ${id}`,
  metrics: {
    latencyMs,
    promptTokens: 10,
    completionTokens: 5,
    totalTokens,
    estimatedCostUsd: 0,
    toolCallCount: 0,
    errorCount: 0,
  },
  startedAt: null,
  completedAt: null,
  failureReason: null,
});

describe('Compare and projects', () => {
  it('8. Compare page shows metric deltas', () => {
    const result = {
      left: baseRun('run_1', 100, 20),
      right: baseRun('run_2', 200, 40),
      metricDeltas: [
        { key: 'latencyMs', left: 100, right: 200, delta: 100 },
        { key: 'totalTokens', left: 20, right: 40, delta: 20 },
      ],
      configDiffs: [],
      evals: { left: [], right: [] },
      traceSummaries: { left: {}, right: {} },
      winner: 'unknown' as const,
    };
    render(<RunComparePage result={result} />);
    expect(screen.getByText('latencyMs')).toBeInTheDocument();
    expect(screen.getByText('totalTokens')).toBeInTheDocument();
    expect(screen.getAllByText('100')).not.toHaveLength(0);
  });

  it('9. Project list empty state offers to create a project', () => {
    const onCreate = vi.fn();
    render(<ProjectList projects={[]} onCreate={onCreate} />);
    fireEvent.click(screen.getByRole('button', { name: /new project/i }));
    expect(onCreate).toHaveBeenCalled();
  });
});

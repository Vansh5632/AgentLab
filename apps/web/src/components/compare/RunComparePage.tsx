import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { CompareResult, Run } from '@agentlab/domain';
import { MetricDeltaCard } from './MetricDeltaCard.js';
import { MetricsStrip } from '../traces/MetricsStrip.js';

export function RunComparePage({ result }: { result: CompareResult }): JSX.Element {
  return (
    <div className="compare-page">
      <Card
        className="lab-panel compare-summary"
        title={
          <span className="panel-title">
            Compare: {labelRun(result.left)} vs {labelRun(result.right)}
          </span>
        }
        actions={
          <Badge tone={result.winner === 'unknown' ? 'neutral' : 'accent'}>
            winner: {result.winner}
          </Badge>
        }
      >
        <div className="compare-run-strip">
          <RunSummary label="Run A" run={result.left} />
          <RunSummary label="Run B" run={result.right} />
        </div>
      </Card>

      <div className="compare-top-grid">
        <ConfigDiffPanel result={result} />
        <MetricDeltaCard deltas={result.metricDeltas} />
      </div>

      <Card title="Output diff" className="lab-panel output-diff-panel">
        <div className="compare-output-grid">
          <OutputBlock label="Output A" run={result.left} />
          <OutputBlock label="Output B" run={result.right} />
        </div>
      </Card>

      <Card title="Trace summary" className="lab-panel trace-diff-panel">
        <div className="trace-summary-grid">
          <TraceSummary label="Trace A" summary={result.traceSummaries.left} />
          <TraceSummary label="Trace B" summary={result.traceSummaries.right} />
        </div>
      </Card>
    </div>
  );
}

function RunSummary({ label, run }: { label: string; run: Run }): JSX.Element {
  const llm = run.graphSnapshot.nodes.find((node) => node.type === 'llm');
  return (
    <div className="compare-run-summary">
      <span>{label}</span>
      <strong>{llm?.type === 'llm' ? llm.config.modelId : 'no model'}</strong>
      <small>{run.input.scenario ?? 'default'} · {run.status}</small>
      <MetricsStrip metrics={run.metrics} />
    </div>
  );
}

function ConfigDiffPanel({ result }: { result: CompareResult }): JSX.Element {
  return (
    <Card title="Config differences" className="lab-panel config-diff-panel">
      {result.configDiffs.length === 0 ? (
        <p className="muted">No config differences detected.</p>
      ) : (
        <ul className="diff-list">
          {result.configDiffs.map((diff) => (
            <li key={diff.path}>
              <Badge tone="accent">{diff.path}</Badge>
              <span>{JSON.stringify(diff.left)}</span>
              <strong>→</strong>
              <span>{JSON.stringify(diff.right)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function OutputBlock({ label, run }: { label: string; run: Run }): JSX.Element {
  return (
    <section>
      <header>
        <strong>{label}</strong>
        <Badge tone={run.status === 'completed' ? 'success' : run.status === 'failed' ? 'danger' : 'neutral'}>
          {run.status}
        </Badge>
      </header>
      <pre>{run.finalOutput ?? run.failureReason ?? 'No output recorded.'}</pre>
    </section>
  );
}

function TraceSummary({ label, summary }: { label: string; summary: Record<string, number> }): JSX.Element {
  const entries = Object.entries(summary);
  return (
    <section>
      <h4>{label}</h4>
      {entries.length === 0 ? (
        <p className="muted">No trace events.</p>
      ) : (
        <ul>
          {entries.map(([type, count]) => (
            <li key={type}>
              <span>{type}</span>
              <Badge>{count}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function labelRun(run: Run): string {
  return run.id.length > 10 ? run.id.slice(-8) : run.id;
}

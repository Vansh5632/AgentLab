import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { ValidationResult } from '@agentlab/domain';

export interface ValidationPanelProps {
  result: ValidationResult;
  onSelectNode?: (nodeId: string) => void;
}

export function ValidationPanel({ result, onSelectNode }: ValidationPanelProps): JSX.Element {
  return (
    <Card
      className="lab-panel validation-panel"
      title={
        <span className="panel-title">
          Validation{' '}
          <Badge tone={result.ok ? 'success' : 'danger'}>{result.ok ? 'ok' : 'errors'}</Badge>
          {result.warnings.length > 0 && <Badge tone="warning">{result.warnings.length} warnings</Badge>}
        </span>
      }
    >
      {result.errors.length === 0 && result.warnings.length === 0 && (
        <p className="muted">No issues detected.</p>
      )}
      {result.errors.length > 0 && (
        <ul className="issue-list" aria-label="errors">
          {result.errors.map((e, i) => (
            <li key={`err-${i}`}>
              <button
                type="button"
                disabled={e.nodeIds.length === 0}
                onClick={() => e.nodeIds[0] && onSelectNode?.(e.nodeIds[0])}
              >
                <Badge tone="danger">{e.code}</Badge>
                <span>{e.message}</span>
                {e.suggestion && <small>{e.suggestion}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {result.warnings.length > 0 && (
        <ul className="issue-list" aria-label="warnings">
          {result.warnings.map((w, i) => (
            <li key={`warn-${i}`}>
              <button
                type="button"
                disabled={w.nodeIds.length === 0}
                onClick={() => w.nodeIds[0] && onSelectNode?.(w.nodeIds[0])}
              >
                <Badge tone="warning">{w.code}</Badge>
                <span>{w.message}</span>
                {w.suggestion && <small>{w.suggestion}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

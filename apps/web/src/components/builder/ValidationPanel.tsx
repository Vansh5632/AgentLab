import * as React from 'react';
import { Badge, Card } from '@agentlab/ui';
import type { ValidationResult } from '@agentlab/domain';

export interface ValidationPanelProps {
  result: ValidationResult;
}

export function ValidationPanel({ result }: ValidationPanelProps): JSX.Element {
  return (
    <Card
      title={
        <span>
          Validation{' '}
          <Badge tone={result.ok ? 'success' : 'danger'}>{result.ok ? 'ok' : 'errors'}</Badge>
        </span>
      }
    >
      {result.errors.length === 0 && result.warnings.length === 0 && (
        <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>No issues detected.</p>
      )}
      {result.errors.length > 0 && (
        <ul style={{ paddingLeft: 16, margin: 0, fontSize: 12 }} aria-label="errors">
          {result.errors.map((e, i) => (
            <li key={`err-${i}`}>
              <Badge tone="danger">{e.code}</Badge> {e.message}
            </li>
          ))}
        </ul>
      )}
      {result.warnings.length > 0 && (
        <ul
          style={{ paddingLeft: 16, margin: '8px 0 0', fontSize: 12 }}
          aria-label="warnings"
        >
          {result.warnings.map((w, i) => (
            <li key={`warn-${i}`}>
              <Badge tone="warning">{w.code}</Badge> {w.message}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

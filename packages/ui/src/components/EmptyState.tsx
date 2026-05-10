import * as React from 'react';
import { tokens } from '../tokens/index.js';

export interface EmptyStateProps {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps): JSX.Element {
  return (
    <div
      role="status"
      style={{
        textAlign: 'center',
        padding: tokens.spacing.xl,
        color: tokens.color.textMuted,
        fontFamily: tokens.font.body,
      }}
    >
      <h3 style={{ margin: 0, fontSize: 14, color: tokens.color.text }}>{title}</h3>
      {description && (
        <p style={{ marginTop: tokens.spacing.sm, fontSize: 13 }}>{description}</p>
      )}
      {action && <div style={{ marginTop: tokens.spacing.md }}>{action}</div>}
    </div>
  );
}

import * as React from 'react';
import { tokens } from '../tokens/index.js';

export interface CardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: React.ReactNode;
  actions?: React.ReactNode;
}

export function Card({ title, actions, children, style, ...rest }: CardProps): JSX.Element {
  return (
    <div
      role="region"
      style={{
        background: tokens.color.surface,
        border: `1px solid ${tokens.color.border}`,
        borderRadius: tokens.radius.lg,
        padding: tokens.spacing.lg,
        color: tokens.color.text,
        fontFamily: tokens.font.body,
        boxShadow: '0 18px 42px rgba(0, 0, 0, 0.18)',
        ...style,
      }}
      {...rest}
    >
      {(title || actions) && (
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: tokens.spacing.md,
          }}
        >
          {title && <h3 style={{ margin: 0, fontSize: 14 }}>{title}</h3>}
          {actions && <div>{actions}</div>}
        </header>
      )}
      {children}
    </div>
  );
}

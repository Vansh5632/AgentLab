import * as React from 'react';
import { tokens } from '../tokens/index.js';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
}

export function Tooltip({ content, children }: TooltipProps): JSX.Element {
  const [visible, setVisible] = React.useState(false);
  return (
    <span
      style={{ position: 'relative', display: 'inline-flex' }}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 4px)',
            left: '50%',
            transform: 'translateX(-50%)',
            background: tokens.color.surfaceMuted,
            color: tokens.color.text,
            padding: '4px 6px',
            borderRadius: tokens.radius.sm,
            fontSize: 11,
            whiteSpace: 'nowrap',
            zIndex: 100,
          }}
        >
          {content}
        </span>
      )}
    </span>
  );
}

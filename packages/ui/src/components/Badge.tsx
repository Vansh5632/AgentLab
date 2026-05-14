import * as React from 'react';
import { tokens } from '../tokens/index.js';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const TONE_COLORS: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: tokens.color.surfaceMuted, fg: tokens.color.textMuted },
  success: { bg: 'rgba(61,220,151,0.15)', fg: tokens.color.success },
  warning: { bg: 'rgba(248,180,0,0.15)', fg: tokens.color.warning },
  danger: { bg: 'rgba(255,92,122,0.15)', fg: tokens.color.danger },
  accent: { bg: 'rgba(18,216,255,0.14)', fg: tokens.color.accent },
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ tone = 'neutral', children, style, ...rest }: BadgeProps): JSX.Element {
  const c = TONE_COLORS[tone];
  return (
    <span
      role="status"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: c.bg,
        color: c.fg,
        border: `1px solid ${c.fg}33`,
        padding: '2px 8px',
        borderRadius: tokens.radius.sm,
        fontFamily: tokens.font.mono,
        fontSize: 11,
        textTransform: 'uppercase',
        letterSpacing: 0,
        ...style,
      }}
      {...rest}
    >
      {children}
    </span>
  );
}

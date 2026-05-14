import * as React from 'react';
import { tokens } from '../tokens/index.js';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  loading?: boolean;
}

const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
  primary: {
    background: tokens.color.accent,
    color: '#062024',
    border: 'none',
    boxShadow: '0 0 18px rgba(18, 216, 255, 0.16)',
  },
  secondary: {
    background: tokens.color.surfaceMuted,
    color: tokens.color.text,
    border: `1px solid ${tokens.color.border}`,
  },
  ghost: { background: 'transparent', color: tokens.color.text, border: 'none' },
  danger: { background: tokens.color.danger, color: '#fff', border: 'none' },
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, disabled, children, style, ...rest },
  ref,
) {
  const baseStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.sm,
    padding: size === 'sm' ? '4px 8px' : '8px 14px',
    borderRadius: tokens.radius.md,
    fontFamily: tokens.font.body,
    fontSize: size === 'sm' ? 12 : 13,
    cursor: loading || disabled ? 'not-allowed' : 'pointer',
    opacity: loading || disabled ? 0.6 : 1,
    minHeight: size === 'sm' ? 28 : 34,
    fontWeight: 700,
    transition: 'background 120ms ease, border-color 120ms ease, box-shadow 120ms ease',
    ...variantStyles[variant],
    ...style,
  };
  return (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      style={baseStyle}
      {...rest}
    >
      {children}
    </button>
  );
});

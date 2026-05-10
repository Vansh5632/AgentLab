import * as React from 'react';
import { tokens } from '../tokens/index.js';

export interface DialogProps {
  open: boolean;
  onClose?: () => void;
  title?: React.ReactNode;
  children?: React.ReactNode;
}

export function Dialog({ open, onClose, title, children }: DialogProps): JSX.Element | null {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        style={{
          background: tokens.color.surface,
          color: tokens.color.text,
          padding: tokens.spacing.lg,
          borderRadius: tokens.radius.lg,
          border: `1px solid ${tokens.color.border}`,
          minWidth: 320,
          maxWidth: '90vw',
        }}
      >
        {title && <h2 style={{ marginTop: 0, fontSize: 16 }}>{title}</h2>}
        {children}
      </div>
    </div>
  );
}

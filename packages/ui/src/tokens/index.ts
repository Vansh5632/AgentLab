export const tokens = {
  color: {
    bg: '#080b0d',
    surface: '#111617',
    surfaceMuted: '#171d1f',
    border: '#263236',
    text: '#dceff2',
    textMuted: '#8ea2a8',
    accent: '#12d8ff',
    success: '#5bf0a3',
    warning: '#f2bd5b',
    danger: '#ff8d8d',
  },
  radius: {
    sm: '4px',
    md: '6px',
    lg: '8px',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
  },
  font: {
    body: '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif',
    mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  },
} as const;

export type DesignTokens = typeof tokens;

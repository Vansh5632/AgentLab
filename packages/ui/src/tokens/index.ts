export const tokens = {
  color: {
    bg: '#0a0a0c',
    surface: '#15161b',
    surfaceMuted: '#1d1f27',
    border: '#2a2c36',
    text: '#e8eaf2',
    textMuted: '#9ca0b3',
    accent: '#7c5cff',
    success: '#3ddc97',
    warning: '#f8b400',
    danger: '#ff5c7a',
  },
  radius: {
    sm: '4px',
    md: '8px',
    lg: '12px',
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

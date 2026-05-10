import * as React from 'react';
import { tokens } from '../tokens/index.js';

export interface CodeBlockProps {
  code: string;
  language?: string;
}

export function CodeBlock({ code, language }: CodeBlockProps): JSX.Element {
  return (
    <pre
      role="textbox"
      aria-readonly="true"
      data-language={language}
      style={{
        background: tokens.color.surfaceMuted,
        color: tokens.color.text,
        padding: tokens.spacing.md,
        borderRadius: tokens.radius.md,
        fontFamily: tokens.font.mono,
        fontSize: 12,
        overflow: 'auto',
        margin: 0,
      }}
    >
      <code>{code}</code>
    </pre>
  );
}

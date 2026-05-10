import * as React from 'react';
import { tokens } from '../tokens/index.js';

export interface Tab {
  id: string;
  label: string;
  content: React.ReactNode;
}

export interface TabsProps {
  tabs: Tab[];
  defaultTabId?: string;
  onTabChange?: (id: string) => void;
}

export function Tabs({ tabs, defaultTabId, onTabChange }: TabsProps): JSX.Element {
  const [activeId, setActiveId] = React.useState(defaultTabId ?? tabs[0]?.id);
  const onSelect = (id: string): void => {
    setActiveId(id);
    onTabChange?.(id);
  };
  const active = tabs.find((t) => t.id === activeId);
  return (
    <div role="tablist">
      <div
        style={{
          display: 'flex',
          gap: tokens.spacing.sm,
          borderBottom: `1px solid ${tokens.color.border}`,
          marginBottom: tokens.spacing.md,
        }}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isActive}
              onClick={() => onSelect(tab.id)}
              style={{
                padding: '6px 10px',
                background: 'transparent',
                color: isActive ? tokens.color.text : tokens.color.textMuted,
                border: 'none',
                borderBottom: `2px solid ${isActive ? tokens.color.accent : 'transparent'}`,
                cursor: 'pointer',
                fontFamily: tokens.font.body,
                fontSize: 13,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{active?.content}</div>
    </div>
  );
}

import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { defaultGraph } from '@agentlab/domain';
import { AgentBuilder } from '../src/components/builder/AgentBuilder.js';

describe('AgentBuilder', () => {
  it('1. New agent loads default graph (Input -> LLM -> Output)', () => {
    render(<AgentBuilder />);
    const canvas = screen.getByTestId('agent-canvas');
    const items = within(canvas).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    const types = items.map((li) =>
      li.querySelector('[data-node-id]')?.getAttribute('data-node-id'),
    );
    expect(types.every(Boolean)).toBe(true);
    expect(within(canvas).getAllByText('input', { exact: false }).length).toBeGreaterThan(0);
  });

  it('2. Adding a Memory node auto-wires it into the graph', () => {
    render(<AgentBuilder />);
    const memoryAddButton = screen
      .getAllByRole('button')
      .find((b) => /memory/i.test(b.textContent ?? '') && b.closest('[role="region"]')?.textContent?.includes('Node Palette'));
    expect(memoryAddButton).toBeTruthy();
    fireEvent.click(memoryAddButton!);
    const canvas = screen.getByTestId('agent-canvas');
    expect(within(canvas).getAllByRole('listitem')).toHaveLength(4);
  });

  it('3. Invalid graph disables the Run button', () => {
    const broken = defaultGraph();
    broken.edges = [];
    render(<AgentBuilder initialGraph={broken} />);
    expect(screen.getByRole('button', { name: /run/i })).toBeDisabled();
  });

  it('4. Valid default graph enables Save and Run', () => {
    render(<AgentBuilder />);
    expect(screen.getByRole('button', { name: /run/i })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: /save version/i })).not.toBeDisabled();
  });

  it('5. Run button calls onRun with the current graph', () => {
    const onRun = vi.fn();
    render(<AgentBuilder onRun={onRun} />);
    fireEvent.click(screen.getByRole('button', { name: /run/i }));
    expect(onRun).toHaveBeenCalledTimes(1);
    expect(onRun.mock.calls[0]?.[0]?.nodes.length).toBeGreaterThan(0);
  });

  it('6. Node config edits flow into the graph passed to Run', () => {
    const onRun = vi.fn();
    render(<AgentBuilder onRun={onRun} />);
    const canvas = screen.getByTestId('agent-canvas');
    fireEvent.click(within(canvas).getByRole('button', { name: /llm llm/i }));
    fireEvent.change(screen.getByLabelText(/system prompt/i), {
      target: { value: 'You are a careful lab assistant.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /run/i }));
    const graph = onRun.mock.calls[0]?.[0];
    const llm = graph?.nodes.find((node: { type: string }) => node.type === 'llm');
    expect(llm?.config.systemPrompt).toBe('You are a careful lab assistant.');
  });
});

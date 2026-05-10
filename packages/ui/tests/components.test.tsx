import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import * as React from 'react';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  Tabs,
  Tooltip,
} from '../src/index.js';

describe('Button', () => {
  it('renders text and responds to clicks', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Run</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Run' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables interactions while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Run
      </Button>,
    );
    const btn = screen.getByRole('button');
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Card', () => {
  it('renders title and children', () => {
    render(<Card title="Title">Body</Card>);
    expect(screen.getByText('Title')).toBeInTheDocument();
    expect(screen.getByText('Body')).toBeInTheDocument();
  });
});

describe('Badge', () => {
  it('renders content with the right role', () => {
    render(<Badge tone="success">OK</Badge>);
    expect(screen.getByRole('status')).toHaveTextContent('OK');
  });
});

describe('Dialog', () => {
  it('does not render when closed', () => {
    render(<Dialog open={false}>Hidden</Dialog>);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders content when open', () => {
    render(
      <Dialog open title="Confirm">
        <p>Body</p>
      </Dialog>,
    );
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Confirm')).toBeInTheDocument();
  });
});

describe('Tabs', () => {
  it('switches active panel on click', () => {
    render(
      <Tabs
        tabs={[
          { id: 'a', label: 'A', content: 'Panel A' },
          { id: 'b', label: 'B', content: 'Panel B' },
        ]}
      />,
    );
    expect(screen.getByText('Panel A')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'B' }));
    expect(screen.getByText('Panel B')).toBeInTheDocument();
  });
});

describe('Tooltip', () => {
  it('shows content on hover', () => {
    render(
      <Tooltip content="Help">
        <button type="button">Hover me</button>
      </Tooltip>,
    );
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Hover me' }).parentElement!);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Help');
  });
});

describe('EmptyState', () => {
  it('renders title and description', () => {
    render(<EmptyState title="Nothing here" description="Add a project to start" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByText('Add a project to start')).toBeInTheDocument();
  });
});

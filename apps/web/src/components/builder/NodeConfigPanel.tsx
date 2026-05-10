import * as React from 'react';
import { Card, CodeBlock } from '@agentlab/ui';
import type { AgentNode } from '@agentlab/domain';

export interface NodeConfigPanelProps {
  node?: AgentNode | null;
}

export function NodeConfigPanel({ node }: NodeConfigPanelProps): JSX.Element {
  if (!node) {
    return (
      <Card title="Configuration">
        <p style={{ margin: 0, fontSize: 12, opacity: 0.7 }}>
          Select a node to view its configuration.
        </p>
      </Card>
    );
  }
  return (
    <Card title={`Configure: ${node.label}`}>
      <CodeBlock code={JSON.stringify(node.config, null, 2)} language="json" />
    </Card>
  );
}

import * as React from 'react';
import { Bot, Database, FileInput, FileOutput, Settings2, Wrench } from 'lucide-react';
import { Badge, Button, Card } from '@agentlab/ui';
import type { AgentNode } from '@agentlab/domain';

export interface ProviderMetadata {
  id: 'mock' | 'openai' | 'anthropic';
  label: string;
  models: string[];
  configured?: boolean;
}

export interface NodeConfigPanelProps {
  node?: AgentNode | null;
  providers?: ProviderMetadata[];
  onUpdateNode?: (node: AgentNode) => void;
}

export function NodeConfigPanel({
  node,
  providers = [{ id: 'mock', label: 'Mock (deterministic)', models: ['mock-deterministic', 'mock-expensive'] }],
  onUpdateNode,
}: NodeConfigPanelProps): JSX.Element {
  if (!node) {
    return (
      <Card title="Graph Settings" className="lab-panel config-panel">
        <div className="empty-config">
          <Settings2 size={18} />
          <p>Click a node to edit its configuration. Click trace events to focus related nodes.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card
      title={
        <span className="panel-title">
          {iconForNode(node.type)}
          Configure: {node.label}
        </span>
      }
      actions={<Badge tone="accent">{node.type}</Badge>}
      className="lab-panel config-panel"
    >
      <div className="config-form">
        <label>
          Label
          <input
            value={node.label}
            onChange={(event) => onUpdateNode?.({ ...node, label: event.target.value || node.label } as AgentNode)}
          />
        </label>
        {node.type === 'input' && (
          <InputConfig node={node} onUpdateNode={onUpdateNode} />
        )}
        {node.type === 'llm' && (
          <LlmConfig node={node} providers={providers} onUpdateNode={onUpdateNode} />
        )}
        {node.type === 'tool' && <ToolConfig node={node} onUpdateNode={onUpdateNode} />}
        {node.type === 'memory' && <MemoryConfig node={node} onUpdateNode={onUpdateNode} />}
        {node.type === 'output' && <OutputConfig node={node} onUpdateNode={onUpdateNode} />}
      </div>
    </Card>
  );
}

function InputConfig({
  node,
  onUpdateNode,
}: {
  node: Extract<AgentNode, { type: 'input' }>;
  onUpdateNode?: (node: AgentNode) => void;
}): JSX.Element {
  const variables = [...node.config.defaultValue.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)].map(
    (match) => match[1],
  ).filter((variable): variable is string => Boolean(variable));
  return (
    <>
      <label>
        Input Mode
        <select disabled value="prompt" aria-label="Input mode">
          <option value="prompt">Prompt</option>
        </select>
      </label>
      <label>
        Default Prompt
        <textarea
          value={node.config.defaultValue}
          rows={5}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, defaultValue: event.target.value },
            })
          }
        />
      </label>
      <label>
        Description
        <input
          value={node.config.description ?? ''}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, description: event.target.value || undefined },
            })
          }
        />
      </label>
      <div className="variable-row" aria-label="Detected variables">
        {variables.length === 0 ? (
          <span className="muted">No variables detected.</span>
        ) : (
          variables.map((variable) => <Badge key={variable}>{variable}</Badge>)
        )}
      </div>
    </>
  );
}

function LlmConfig({
  node,
  providers,
  onUpdateNode,
}: {
  node: Extract<AgentNode, { type: 'llm' }>;
  providers: ProviderMetadata[];
  onUpdateNode?: (node: AgentNode) => void;
}): JSX.Element {
  const selectedProvider =
    providers.find((provider) => provider.id === node.config.providerId) ?? providers[0];
  const models = selectedProvider?.models.length ? selectedProvider.models : [node.config.modelId];
  return (
    <>
      <div className="config-two">
        <label>
          Provider
          <select
            value={node.config.providerId}
            onChange={(event) => {
              const provider = providers.find((item) => item.id === event.target.value) ?? providers[0];
              if (!provider) return;
              onUpdateNode?.({
                ...node,
                config: {
                  ...node.config,
                  providerId: provider.id,
                  modelId: provider.models[0] ?? node.config.modelId,
                },
              });
            }}
          >
            {providers.map((provider) => (
              <option key={provider.id} value={provider.id}>
                {provider.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Model
          <select
            value={node.config.modelId}
            onChange={(event) =>
              onUpdateNode?.({
                ...node,
                config: { ...node.config, modelId: event.target.value },
              })
            }
          >
            {models.map((model) => (
              <option key={model} value={model}>
                {model}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Button
        size="sm"
        variant="secondary"
        onClick={() =>
          onUpdateNode?.({
            ...node,
            config: { ...node.config, providerId: 'mock', modelId: 'mock-deterministic' },
          })
        }
      >
        Use mock provider
      </Button>
      <label>
        System Prompt
        <textarea
          value={node.config.systemPrompt}
          rows={5}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, systemPrompt: event.target.value },
            })
          }
        />
      </label>
      <label>
        Temperature <span className="field-value">{node.config.temperature.toFixed(1)}</span>
        <input
          type="range"
          min={0}
          max={2}
          step={0.1}
          value={node.config.temperature}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, temperature: Number(event.target.value) },
            })
          }
        />
      </label>
      <div className="config-two">
        <label>
          Max Tokens
          <input
            type="number"
            min={1}
            max={32768}
            value={node.config.maxTokens}
            onChange={(event) =>
              onUpdateNode?.({
                ...node,
                config: { ...node.config, maxTokens: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Output Mode
          <select
            value={node.config.outputMode}
            onChange={(event) =>
              onUpdateNode?.({
                ...node,
                config: { ...node.config, outputMode: event.target.value as 'text' | 'json' },
              })
            }
          >
            <option value="text">Text</option>
            <option value="json">JSON</option>
          </select>
        </label>
      </div>
      <div className="hint-strip">
        <Badge tone={node.config.providerId === 'mock' ? 'success' : 'accent'}>
          {node.config.providerId === 'mock' ? 'local demo' : 'real provider'}
        </Badge>
        <span>
          {node.config.providerId === 'mock'
            ? 'Mock provider runs without keys. Estimated cost is calculated after execution.'
            : 'OpenAI runs server-side from the configured environment key.'}
        </span>
      </div>
    </>
  );
}

function ToolConfig({
  node,
  onUpdateNode,
}: {
  node: Extract<AgentNode, { type: 'tool' }>;
  onUpdateNode?: (node: AgentNode) => void;
}): JSX.Element {
  return (
    <>
      <label>
        Tool Selector
        <select
          value={node.config.toolId}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, toolId: event.target.value },
            })
          }
        >
          <option value="calculator">Calculator</option>
          <option value="weather_api">Weather API</option>
          <option value="mock_search">Mock Search</option>
        </select>
      </label>
      <label className="toggle-row">
        <input type="checkbox" checked readOnly />
        Enabled
      </label>
      <label>
        Description
        <textarea
          value={node.config.description ?? ''}
          rows={3}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, description: event.target.value || undefined },
            })
          }
        />
      </label>
      <JsonTextArea
        label="JSON Schema Preview"
        value={node.config.inputSchema}
        onValidJson={(value) =>
          onUpdateNode?.({
            ...node,
            config: { ...node.config, inputSchema: value },
          })
        }
      />
      <div className="hint-strip warning">
        <Badge tone="warning">safety</Badge>
        <span>Network tools should stay allowlisted in MVP.</span>
      </div>
    </>
  );
}

function MemoryConfig({
  node,
  onUpdateNode,
}: {
  node: Extract<AgentNode, { type: 'memory' }>;
  onUpdateNode?: (node: AgentNode) => void;
}): JSX.Element {
  return (
    <>
      <label>
        Strategy
        <select
          value={node.config.strategy}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: {
                ...node.config,
                strategy: event.target.value as 'none' | 'buffer_window' | 'simple_vector',
              },
            })
          }
        >
          <option value="none">None</option>
          <option value="buffer_window">Buffer window</option>
          <option value="simple_vector">Vector (preview)</option>
        </select>
      </label>
      <div className="config-two">
        <label>
          Window Size
          <input
            type="number"
            min={1}
            max={50}
            value={node.config.windowSize}
            onChange={(event) =>
              onUpdateNode?.({
                ...node,
                config: { ...node.config, windowSize: Number(event.target.value) },
              })
            }
          />
        </label>
        <label>
          Namespace
          <input
            value={node.config.namespace}
            onChange={(event) =>
              onUpdateNode?.({
                ...node,
                config: { ...node.config, namespace: event.target.value || 'default' },
              })
            }
          />
        </label>
      </div>
      <div className="hint-strip">
        <Badge tone="accent">context</Badge>
        <span>Buffer memory keeps the latest turns available to the model.</span>
      </div>
    </>
  );
}

function OutputConfig({
  node,
  onUpdateNode,
}: {
  node: Extract<AgentNode, { type: 'output' }>;
  onUpdateNode?: (node: AgentNode) => void;
}): JSX.Element {
  return (
    <>
      <label>
        Output Format
        <select
          value={node.config.format}
          onChange={(event) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, format: event.target.value as 'text' | 'json' },
            })
          }
        >
          <option value="text">Text</option>
          <option value="json">JSON</option>
        </select>
      </label>
      {node.config.format === 'json' && (
        <JsonTextArea
          label="JSON Schema"
          value={node.config.schema}
          onValidJson={(value) =>
            onUpdateNode?.({
              ...node,
              config: { ...node.config, schema: value },
            })
          }
        />
      )}
      <label className="toggle-row">
        <input type="checkbox" checked readOnly />
        Save artifact
      </label>
      <div className="hint-strip">
        <Badge tone="success">eval-ready</Badge>
        <span>Validation results appear here after each run.</span>
      </div>
    </>
  );
}

function JsonTextArea({
  label,
  value,
  onValidJson,
}: {
  label: string;
  value: unknown;
  onValidJson: (value: unknown | undefined) => void;
}): JSX.Element {
  const [draft, setDraft] = React.useState(value === undefined ? '' : JSON.stringify(value, null, 2));
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDraft(value === undefined ? '' : JSON.stringify(value, null, 2));
    setError(null);
  }, [value]);

  return (
    <label>
      {label}
      <textarea
        className={error ? 'field-error' : undefined}
        value={draft}
        rows={6}
        placeholder='{"type":"object","properties":{}}'
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (!draft.trim()) {
            setError(null);
            onValidJson(undefined);
            return;
          }
          try {
            const parsed = JSON.parse(draft) as unknown;
            setError(null);
            onValidJson(parsed);
          } catch {
            setError('Invalid JSON. The previous valid value is still active.');
          }
        }}
      />
      {error && <span className="field-error-text">{error}</span>}
    </label>
  );
}

function iconForNode(type: AgentNode['type']): React.ReactNode {
  const props = { size: 15 };
  if (type === 'input') return <FileInput {...props} />;
  if (type === 'llm') return <Bot {...props} />;
  if (type === 'tool') return <Wrench {...props} />;
  if (type === 'memory') return <Database {...props} />;
  return <FileOutput {...props} />;
}

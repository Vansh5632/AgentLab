import * as React from 'react';
import { GitCompareArrows, OctagonX, Play, Save, ShieldCheck } from 'lucide-react';
import { Badge, Button } from '@agentlab/ui';
import type { ValidationResult } from '@agentlab/domain';

export interface RunToolbarProps {
  validation: ValidationResult;
  onRun?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
  onCompare?: () => void;
  isRunning?: boolean;
  canCompare?: boolean;
  saveLabel?: string;
}

export function RunToolbar({
  validation,
  onRun,
  onSave,
  onCancel,
  onCompare,
  isRunning,
  canCompare,
  saveLabel = 'Save Version',
}: RunToolbarProps): JSX.Element {
  return (
    <div role="toolbar" className="run-toolbar" aria-label="Builder actions">
      <div className="run-toolbar-status">
        <Badge tone={validation.ok ? 'success' : 'danger'}>
          <ShieldCheck size={12} /> {validation.ok ? 'valid' : `${validation.errors.length} errors`}
        </Badge>
        {validation.warnings.length > 0 && <Badge tone="warning">{validation.warnings.length} warnings</Badge>}
      </div>
      <div className="run-toolbar-actions">
        <Button variant="secondary" onClick={onSave} disabled={!validation.ok || isRunning}>
          <Save size={15} /> {saveLabel}
        </Button>
        {isRunning ? (
          <Button variant="danger" onClick={onCancel}>
            <OctagonX size={15} /> Cancel
          </Button>
        ) : (
          <Button onClick={onRun} disabled={!validation.ok}>
            <Play size={15} /> Run
          </Button>
        )}
        <Button variant="secondary" onClick={onCompare} disabled={!canCompare || isRunning}>
          <GitCompareArrows size={15} /> Compare
        </Button>
      </div>
    </div>
  );
}

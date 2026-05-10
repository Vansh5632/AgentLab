import * as React from 'react';
import { Button } from '@agentlab/ui';
import type { ValidationResult } from '@agentlab/domain';

export interface RunToolbarProps {
  validation: ValidationResult;
  onRun?: () => void;
  onSave?: () => void;
  isRunning?: boolean;
}

export function RunToolbar({ validation, onRun, onSave, isRunning }: RunToolbarProps): JSX.Element {
  return (
    <div role="toolbar" style={{ display: 'flex', gap: 8 }}>
      <Button variant="secondary" onClick={onSave} disabled={!validation.ok}>
        Save Version
      </Button>
      <Button onClick={onRun} disabled={!validation.ok || isRunning} loading={isRunning}>
        Run
      </Button>
    </div>
  );
}

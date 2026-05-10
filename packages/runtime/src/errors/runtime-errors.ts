export class RuntimeError extends Error {
  public readonly code: string;
  public readonly nodeId: string | null;
  public readonly runtimeCause: unknown;

  constructor(message: string, code: string, nodeId: string | null = null, cause?: unknown) {
    super(message);
    this.name = 'RuntimeError';
    this.code = code;
    this.nodeId = nodeId;
    this.runtimeCause = cause;
  }
}

export class CancellationError extends RuntimeError {
  constructor(message = 'Run canceled') {
    super(message, 'RUN_CANCELED');
    this.name = 'CancellationError';
  }
}

export class ExecutionPlanError extends RuntimeError {
  constructor(message: string, code = 'EXECUTION_PLAN_INVALID') {
    super(message, code);
    this.name = 'ExecutionPlanError';
  }
}

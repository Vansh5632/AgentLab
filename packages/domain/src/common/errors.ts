export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export class GraphValidationError extends DomainError {
  constructor(
    message: string,
    public readonly affectedNodeIds: string[],
    code = 'GRAPH_VALIDATION_FAILED',
  ) {
    super(message, code, { affectedNodeIds });
    this.name = 'GraphValidationError';
  }
}

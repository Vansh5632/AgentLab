export const TRACE_EVENT_TYPES = [
  'run.created',
  'run.started',
  'graph.validated',
  'node.started',
  'node.completed',
  'llm.requested',
  'llm.completed',
  'tool.requested',
  'tool.completed',
  'memory.read',
  'memory.write',
  'eval.started',
  'eval.completed',
  'run.completed',
  'run.failed',
  'run.canceled',
] as const;

export type TraceEventType = (typeof TRACE_EVENT_TYPES)[number];

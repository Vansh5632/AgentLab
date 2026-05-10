export const RUN_STATUSES = [
  'pending',
  'running',
  'completed',
  'failed',
  'canceled',
] as const;

export type RunStatus = (typeof RUN_STATUSES)[number];

const ID_PREFIXES = {
  workspace: 'workspace_',
  project: 'project_',
  agent: 'agent_',
  version: 'version_',
  run: 'run_',
  event: 'event_',
  evalResult: 'eval_',
  node: 'node_',
  edge: 'edge_',
  user: 'user_',
  memory: 'mem_',
} as const;

export type IdPrefix = keyof typeof ID_PREFIXES;

const randomUuid = (): string => {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
};

const slug = (): string => randomUuid().replace(/-/g, '').slice(0, 16);

const make = (kind: IdPrefix): string => `${ID_PREFIXES[kind]}${slug()}`;

export const makeWorkspaceId = (): string => make('workspace');
export const makeProjectId = (): string => make('project');
export const makeAgentId = (): string => make('agent');
export const makeVersionId = (): string => make('version');
export const makeRunId = (): string => make('run');
export const makeEventId = (): string => make('event');
export const makeEvalId = (): string => make('evalResult');
export const makeNodeId = (): string => make('node');
export const makeEdgeId = (): string => make('edge');
export const makeUserId = (): string => make('user');
export const makeMemoryId = (): string => make('memory');

export const idHasPrefix = (id: string, kind: IdPrefix): boolean =>
  id.startsWith(ID_PREFIXES[kind]);

export const ID_PREFIX_VALUES = ID_PREFIXES;

export interface ApiEnv {
  port: number;
  databaseUrl: string;
  defaultUserId: string;
  defaultWorkspaceId: string;
  runTimeoutMs: number;
}

export function loadEnv(): ApiEnv {
  return {
    port: Number(process.env.PORT ?? 4000),
    databaseUrl: process.env.DATABASE_URL ?? 'agentlab.db',
    defaultUserId: process.env.DEFAULT_USER_ID ?? 'user_dev',
    defaultWorkspaceId: process.env.DEFAULT_WORKSPACE_ID ?? 'workspace_dev',
    runTimeoutMs: Number(process.env.RUN_TIMEOUT_MS ?? 60000),
  };
}

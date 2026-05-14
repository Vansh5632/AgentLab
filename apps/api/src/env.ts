export interface ApiEnv {
  port: number;
  databaseUrl: string;
  defaultUserId: string;
  defaultWorkspaceId: string;
  runTimeoutMs: number;
  openaiConfigured: boolean;
  openaiModel: string;
}

export function loadEnv(): ApiEnv {
  return {
    port: Number(process.env.PORT ?? 4000),
    databaseUrl: process.env.DATABASE_URL ?? ':memory:',
    defaultUserId: process.env.DEFAULT_USER_ID ?? 'user_dev',
    defaultWorkspaceId: process.env.DEFAULT_WORKSPACE_ID ?? 'workspace_dev',
    runTimeoutMs: Number(process.env.RUN_TIMEOUT_MS ?? 60000),
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  };
}

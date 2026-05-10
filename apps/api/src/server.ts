import { createApp } from './app.js';
import { loadEnv } from './env.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const handle = await createApp({ seedDemo: true });
  await handle.app.listen({ host: '0.0.0.0', port: env.port });
  console.log(`AgentLab API listening on http://localhost:${env.port}`);

  const shutdown = async () => {
    await handle.shutdown();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

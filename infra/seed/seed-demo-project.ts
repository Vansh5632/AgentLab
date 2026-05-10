import { applySchema, createDbClient, seedDemoProject } from '@agentlab/db';

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL ?? 'agentlab.db';
  const { db, raw } = createDbClient({ url });
  applySchema(raw);
  const result = await seedDemoProject(db);
  console.log('Seeded demo project:', result);
  raw.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

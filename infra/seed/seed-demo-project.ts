import { applySchema, createDbClient, seedDemoProject } from '@agentlab/db';

async function main(): Promise<void> {
  const { db, raw, schemaName } = createDbClient({ url: process.env.DATABASE_URL });
  await applySchema(raw, schemaName);
  const result = await seedDemoProject(db);
  console.log('Seeded demo project:', result);
  await raw.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

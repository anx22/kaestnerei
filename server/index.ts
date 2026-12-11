import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { createDb, runMigrations } from './db/client.ts';
import { loadEnv } from './env.ts';
import { provisionModuleSchemas } from './modules.ts';
import { purge } from './routes/data.ts';
import { Storage } from './storage.ts';

const env = loadEnv();
const { db, sql } = createDb(env.DATABASE_URL);
const storage = new Storage(env.DATA_DIR);
await storage.init();
await runMigrations(db);
const deps = { db, sql, env, storage };
await provisionModuleSchemas(deps);
await purge(deps).catch((e) => console.error('Aufräumen fehlgeschlagen', e));
setInterval(() => { purge(deps).catch((e) => console.error('Aufräumen fehlgeschlagen', e)); }, 3600_000).unref();

const server = serve({ fetch: createApp(deps).fetch, port: env.PORT, hostname: '0.0.0.0' }, (i) => {
  console.log(`Kästnerei läuft auf Port ${i.port} · Hülle ${env.APP_ORIGIN} · Module ${env.MODULE_ORIGIN}`);
});

for (const sig of ['SIGTERM', 'SIGINT'] as const) {
  process.on(sig, () => {
    server.close();
    void sql.end({ timeout: 5 }).finally(() => process.exit(0));
  });
}

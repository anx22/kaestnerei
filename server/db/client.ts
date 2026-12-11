import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { join } from 'node:path';
import * as schema from './schema.ts';

export type Sql = postgres.Sql;
export type Db = ReturnType<typeof createDb>['db'];

export function createDb(url: string) {
  const sql = postgres(url, { max: 10, idle_timeout: 30, onnotice: () => {} });
  const db = drizzle(sql, { schema });
  return { sql, db };
}

export async function runMigrations(db: Db, folder?: string) {
  const migrationsFolder = folder ?? join(process.cwd(), 'drizzle');
  await migrate(db, { migrationsFolder });
}

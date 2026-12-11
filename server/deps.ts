import type { Db, Sql } from './db/client.ts';
import type { Env } from './env.ts';
import type { Storage } from './storage.ts';

export type AppDeps = { db: Db; sql: Sql; env: Env; storage: Storage };

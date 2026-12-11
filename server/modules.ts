import { createHmac, timingSafeEqual } from 'node:crypto';
import { bodyLimit } from 'hono/body-limit';
import { Hono } from 'hono';
import { z } from 'zod';
import { findModule, MODULE_ID, modules, type ModuleManifest } from '../modules.config.ts';
import type { AppDeps } from './deps.ts';

/**
 * Modulvertrag auf Serverseite.
 *
 * Die Hülle holt für ein geöffnetes Modul ein kurzlebiges Token und reicht es per
 * postMessage ins iframe. Das Modul ruft damit seine eigenen Routen unter
 * `MODULE_ORIGIN/api/<id>/…` auf. Das Token gilt nur für genau dieses Modul;
 * ein Modul kommt so weder an die Sitzung der Hülle noch an Daten anderer Module.
 */
const TOKEN_TTL_S = 15 * 60;

export function signModuleToken(secret: string, id: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + TOKEN_TTL_S;
  const payload = `${id}.${exp}`;
  return { token: `${payload}.${createHmac('sha256', secret).update(`module:${payload}`).digest('base64url')}`, exp };
}

export function verifyModuleToken(secret: string, token: string | undefined, id: string, now = Date.now()) {
  if (!token) return false;
  const [tid, exp, sig] = token.split('.');
  if (!tid || !exp || !sig || tid !== id || Number(exp) * 1000 < now) return false;
  const want = createHmac('sha256', secret).update(`module:${tid}.${exp}`).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Legt je Modul mit Recht `storage` das Schema `m_<id>` samt Schlüsselspeicher an. */
export async function provisionModuleSchemas({ sql }: AppDeps, list: ModuleManifest[] = modules) {
  for (const m of list) {
    if (!MODULE_ID.test(m.id)) throw new Error(`Ungültige Modul-ID: ${m.id}`);
    if (!m.permissions.includes('storage')) continue;
    const schema = `m_${m.id.replace(/-/g, '_')}`;
    await sql.unsafe(`create schema if not exists ${schema}`);
    await sql.unsafe(`create table if not exists ${schema}.kv (key text primary key, value jsonb not null, updated_at timestamptz not null default now())`);
  }
}

/** Auf dem Host der Hülle, hinter der Sitzung. */
export function moduleTokenRoutes({ env }: AppDeps) {
  const app = new Hono();
  app.post('/modules/:id/token', (c) => {
    const m = findModule(c.req.param('id'));
    if (!m) return c.json({ error: 'Unbekanntes Modul' }, 404);
    return c.json(signModuleToken(env.SESSION_SECRET, m.id));
  });
  return app;
}

/** Auf dem Modul-Host. Jede Anfrage trägt das Token des Moduls. */
export function moduleApiRoutes({ env, sql }: AppDeps) {
  const app = new Hono();
  const key = z.string().min(1).max(120).regex(/^[\w.:-]+$/);

  app.use('/:id/*', async (c, next) => {
    const m = findModule(c.req.param('id'));
    const token = c.req.header('authorization')?.replace(/^Bearer\s+/i, '');
    if (!m || !verifyModuleToken(env.SESSION_SECRET, token, m.id)) return c.json({ error: 'Nicht berechtigt' }, 401);
    await next();
  });

  const table = (id: string) => `m_${id.replace(/-/g, '_')}.kv`;
  const canStore = (id: string) => findModule(id)?.permissions.includes('storage') ?? false;

  app.get('/:id/kv/:key', async (c) => {
    const id = c.req.param('id'), k = key.safeParse(c.req.param('key'));
    if (!canStore(id) || !k.success) return c.json({ error: 'Nicht erlaubt' }, 403);
    const rows = await sql.unsafe(`select value from ${table(id)} where key = $1`, [k.data]);
    return c.json({ value: rows[0]?.value ?? null });
  });

  app.put('/:id/kv/:key', bodyLimit({ maxSize: 256_000, onError: (c) => c.json({ error: 'Zu groß' }, 413) }), async (c) => {
    const id = c.req.param('id'), k = key.safeParse(c.req.param('key'));
    if (!canStore(id) || !k.success) return c.json({ error: 'Nicht erlaubt' }, 403);
    const raw = await c.req.text();
    let value: unknown;
    try { value = JSON.parse(raw); } catch { return c.json({ error: 'Kein JSON' }, 400); }
    await sql.unsafe(`insert into ${table(id)} (key, value) values ($1, $2::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [k.data, JSON.stringify(value)]);
    return c.json({ ok: true });
  });

  app.delete('/:id/kv/:key', async (c) => {
    const id = c.req.param('id'), k = key.safeParse(c.req.param('key'));
    if (!canStore(id) || !k.success) return c.json({ error: 'Nicht erlaubt' }, 403);
    await sql.unsafe(`delete from ${table(id)} where key = $1`, [k.data]);
    return c.json({ ok: true });
  });

  return app;
}

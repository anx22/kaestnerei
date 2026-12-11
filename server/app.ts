import { join } from 'node:path';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { findModule } from '../modules.config.ts';
import { authRoutes, requireSession } from './auth.ts';
import type { AppDeps } from './deps.ts';
import { moduleApiRoutes, moduleTokenRoutes } from './modules.ts';
import { dataRoutes } from './routes/data.ts';
import { mediaRoutes } from './routes/media.ts';
import { modulsucheRoutes } from './routes/modulsuche.ts';
import { startRoutes } from './routes/start.ts';
import { serveFile } from './static.ts';
import { MAX_UPLOAD_BYTES } from './storage.ts';

/**
 * Ein Prozess, zwei Ursprünge. Der Host-Header entscheidet, ob eine Anfrage an die
 * Hülle oder an die Module geht. So bleibt es bei einem Container und einem
 * Deployment, und die Module laufen trotzdem auf eigenem Ursprung.
 */
/** `distDir` ist der Build-Ordner, standardmäßig `dist/` im Arbeitsverzeichnis. */
export function createApp(deps: AppDeps, distDir = join(process.cwd(), 'dist')) {
  const { env } = deps;
  const appHost = new URL(env.APP_ORIGIN).host;
  const moduleHost = new URL(env.MODULE_ORIGIN).host;
  const shellDir = `${distDir}/shell`;
  const modulesDir = `${distDir}/modules`;

  const shellCsp = [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self'", "connect-src 'self'", `frame-src ${new URL(env.MODULE_ORIGIN).origin}`,
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'",
  ].join('; ');
  const moduleCsp = [
    "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
    "font-src 'self'", "connect-src 'self'", `frame-ancestors ${new URL(env.APP_ORIGIN).origin}`, "base-uri 'none'", "form-action 'none'", "object-src 'none'",
  ].join('; ');
  const common = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin' };
  const hsts: Record<string, string> = env.APP_ORIGIN.startsWith('https:') ? { 'Strict-Transport-Security': 'max-age=31536000' } : {};

  const app = new Hono();
  app.get('/healthz', (c) => c.text('ok'));
  app.use('*', compress());

  // ---------- Module ----------
  const mod = new Hono();
  mod.route('/api', moduleApiRoutes(deps));
  mod.get('/:id/*', async (c) => {
    const m = findModule(c.req.param('id'));
    if (!m) return c.text('Unbekanntes Modul', 404);
    let rel = c.req.path.slice(1);
    if (rel.endsWith('/') || rel === m.id) rel = `${m.id}/index.html`;
    const res = await serveFile(c, modulesDir, rel, { ...common, ...hsts, 'Content-Security-Policy': moduleCsp });
    return res ?? c.text('Nicht gefunden', 404);
  });
  mod.get('/:id', (c) => c.redirect(`/${c.req.param('id')}/`));

  // ---------- Hülle ----------
  const shell = new Hono();
  shell.use('*', async (c, next) => {
    await next();
    c.header('X-Frame-Options', 'DENY');
    c.header('Content-Security-Policy', shellCsp);
    for (const [k, v] of Object.entries({ ...common, ...hsts })) c.header(k, v);
  });
  const api = new Hono();
  const appOrigin = new URL(env.APP_ORIGIN).origin;
  // Schreibende Anfragen nur von der Hülle selbst. Das Lax-Cookie reist auch von
  // Nachbar-Subdomains mit; Origin und Sec-Fetch-Site trennen das sauber.
  api.use('*', async (c, next) => {
    if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
    const site = c.req.header('sec-fetch-site');
    const from = c.req.header('origin');
    if ((site && site !== 'same-origin') || (!site && from !== appOrigin)) return c.json({ error: 'Anfrage von fremder Seite abgelehnt.' }, 403);
    return next();
  });
  const tooBig = (c: Context) => c.json({ error: 'Die Anfrage ist zu groß.' }, 413);
  const uploadLimit = bodyLimit({ maxSize: MAX_UPLOAD_BYTES + 64 * 1024, onError: tooBig });
  const jsonLimit = bodyLimit({ maxSize: 256 * 1024, onError: tooBig });
  api.use('*', (c, next) => (c.req.header('content-type')?.startsWith('multipart/') ? uploadLimit : jsonLimit)(c, next));
  api.route('/auth', authRoutes(deps));
  api.use('*', requireSession(deps));
  api.use('*', async (c, next) => { await next(); if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store'); });
  api.route('/', dataRoutes(deps));
  api.route('/', mediaRoutes(deps));
  api.route('/', startRoutes(deps));
  api.route('/', moduleTokenRoutes(deps));
  api.route('/', modulsucheRoutes(`${distDir}/modulsuche`));
  api.all('*', (c) => c.json({ error: 'Unbekannte Route' }, 404));
  shell.route('/api', api);
  shell.get('*', async (c) => {
    const path = c.req.path === '/' ? 'index.html' : c.req.path.slice(1);
    const file = await serveFile(c, shellDir, path);
    if (file) return file;
    if (path.startsWith('assets/')) return c.text('Nicht gefunden', 404);
    // Clientseitiges Routing: jede andere Adresse bekommt die Hülle.
    return (await serveFile(c, shellDir, 'index.html')) ?? c.text('Hülle nicht gebaut. Erst `pnpm build`.', 500);
  });

  app.all('*', async (c) => {
    const host = c.req.header('host') ?? '';
    if (host === moduleHost) return mod.fetch(c.req.raw);
    if (host === appHost) return shell.fetch(c.req.raw);
    return c.text('Unbekannter Host', 421);
  });

  return app;
}

import { readFile, stat, writeFile } from 'node:fs/promises';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { Hono } from 'hono';
import { mimeFor, type Variant } from '../storage.ts';
import type { AppDeps } from '../deps.ts';
import { withTimeout } from '../integrations/cache.ts';

const FAVICON_TTL_MS = 14 * 864e5;
const HOST = /^(?=.{4,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/;

export function mediaRoutes({ storage }: AppDeps) {
  const app = new Hono();

  // Medien ändern sich nie unter demselben Schlüssel: ein Jahr Cache, privat.
  app.get('/media/:key', async (c) => {
    const variant = (c.req.query('v') ?? 'thumb') as Variant;
    if (!['orig', 'view', 'thumb'].includes(variant)) return c.text('Unbekannte Variante', 400);
    try {
      const { data, size } = await storage.read(c.req.param('key'), variant);
      return c.body(new Uint8Array(data), 200, {
        'Content-Type': mimeFor(c.req.param('key'), variant), 'Content-Length': String(size),
        'Cache-Control': 'private, max-age=31536000, immutable',
        ...(variant === 'orig' ? { 'Content-Disposition': 'inline' } : {}),
      });
    } catch {
      return c.text('Nicht gefunden', 404);
    }
  });

  /**
   * Favicons holt der Server selbst und legt sie ab. So erfährt kein Dritter,
   * welche Dienste in den Zugängen stehen, und die Seite lädt nichts von außen.
   */
  app.get('/favicon/:host', async (c) => {
    const host = c.req.param('host').toLowerCase();
    if (!HOST.test(host)) return c.body(null, 404);
    const file = storage.faviconPath(host);
    const cacheHeaders = { 'Cache-Control': 'private, max-age=604800' };
    try {
      const s = await stat(file);
      if (Date.now() - s.mtimeMs < FAVICON_TTL_MS) {
        const buf = await readFile(file);
        if (buf.length === 0) return c.body(null, 404, cacheHeaders);
        return c.body(new Uint8Array(buf), 200, { ...cacheHeaders, 'Content-Type': sniff(buf) });
      }
    } catch { /* noch nicht geladen */ }
    const buf = await fetchFavicon(host);
    await writeFile(file, buf ?? Buffer.alloc(0));
    if (!buf) return c.body(null, 404, cacheHeaders);
    return c.body(new Uint8Array(buf), 200, { ...cacheHeaders, 'Content-Type': sniff(buf) });
  });

  return app;
}

function sniff(b: Buffer) {
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b.subarray(0, 4).toString() === 'RIFF') return 'image/webp';
  if (b.subarray(0, 5).toString().includes('<svg') || b.subarray(0, 100).toString().includes('<svg')) return 'image/svg+xml';
  if (b.subarray(0, 3).toString() === 'GIF') return 'image/gif';
  return 'image/x-icon';
}

async function get(url: string) {
  const r = await withTimeout(fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (Kaestnerei favicon fetcher)' } }), 5000);
  if (!r.ok) return undefined;
  return r;
}

/** Nur öffentliche Adressen abrufen, damit der Server nicht in sein eigenes Netz greift. */
async function isPublic(host: string) {
  try {
    const addrs = await lookup(host, { all: true });
    return addrs.length > 0 && addrs.every(({ address: a }) => !(
      isIP(a) === 4 ? /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a)
        : /^(::1?$|f[cd]|fe[89ab]|::ffff:)/i.test(a)
    ));
  } catch { return false; }
}

async function fetchFavicon(host: string): Promise<Buffer | undefined> {
  if (!(await isPublic(host))) return undefined;
  const isImage = (b: Buffer) => b.length > 64 && b.length < 512_000 && !b.subarray(0, 200).toString().toLowerCase().includes('<html');
  try {
    // 1. Größtes Icon aus dem HTML-Kopf, damit es auch auf Retina scharf ist.
    const page = await get(`https://${host}/`);
    if (page) {
      const html = (await page.text()).slice(0, 200_000);
      const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0])
        .filter((l) => /rel=["'][^"']*(icon|apple-touch-icon)[^"']*["']/i.test(l))
        .map((l) => ({ href: l.match(/href=["']([^"']+)["']/i)?.[1], size: Number(l.match(/sizes=["'](\d+)/i)?.[1] ?? (/apple-touch/i.test(l) ? 180 : 16)), svg: /\.svg|image\/svg/i.test(l) }))
        .filter((l): l is { href: string; size: number; svg: boolean } => Boolean(l.href))
        .sort((a, b) => (b.svg ? 0 : b.size) - (a.svg ? 0 : a.size));
      for (const l of links.slice(0, 3)) {
        try {
          const r = await get(new URL(l.href, page.url).href);
          if (r) { const b = Buffer.from(await r.arrayBuffer()); if (isImage(b)) return b; }
        } catch { /* nächstes */ }
      }
    }
    const r = await get(`https://${host}/favicon.ico`);
    if (r) { const b = Buffer.from(await r.arrayBuffer()); if (isImage(b)) return b; }
  } catch { /* kein Icon */ }
  return undefined;
}

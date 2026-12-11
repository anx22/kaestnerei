import { readFile, stat, writeFile } from 'node:fs/promises';
import { lookup as dnsLookup } from 'node:dns/promises';
import https from 'node:https';
import { isIP } from 'node:net';
import { Hono } from 'hono';
import { mimeFor, type Variant } from '../storage.ts';
import type { AppDeps } from '../deps.ts';
import sharp from 'sharp';

const FAVICON_TTL_MS = 14 * 864e5;
const MISS_TTL_MS = 864e5;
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
   * Favicons holt der Server selbst und legt sie verkleinert ab. So erfährt kein
   * Dritter, welche Dienste in den Zugängen stehen, und die Seite lädt nichts von außen.
   */
  const inflight = new Map<string, Promise<Buffer | undefined>>();
  app.get('/favicon/:host', async (c) => {
    const host = c.req.param('host').toLowerCase();
    const cacheHeaders = { 'Cache-Control': 'private, max-age=604800' };
    if (!HOST.test(host)) return c.body(null, 204, cacheHeaders);
    const file = storage.faviconPath(host);
    try {
      const s = await stat(file);
      // Ein fehlendes Icon wird einen Tag gemerkt, ein gefundenes zwei Wochen.
      if (Date.now() - s.mtimeMs < (s.size === 0 ? MISS_TTL_MS : FAVICON_TTL_MS)) {
        if (s.size === 0) return c.body(null, 204, cacheHeaders);
        const buf = await readFile(file);
        return c.body(new Uint8Array(buf), 200, { ...cacheHeaders, 'Content-Type': sniff(buf) });
      }
    } catch { /* noch nicht geladen */ }
    let job = inflight.get(host);
    if (!job) {
      job = fetchFavicon(host).finally(() => inflight.delete(host));
      inflight.set(host, job);
    }
    const buf = await job;
    await writeFile(file, buf ?? Buffer.alloc(0));
    if (!buf) return c.body(null, 204, cacheHeaders);
    return c.body(new Uint8Array(buf), 200, { ...cacheHeaders, 'Content-Type': sniff(buf) });
  });

  return app;
}

function sniff(b: Buffer) {
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png';
  if (b.subarray(0, 4).toString() === 'RIFF') return 'image/webp';
  return 'image/x-icon';
}

/** Private, reservierte und Übergangsbereiche. Was hier hineinfällt, wird nie abgerufen. */
export function isPrivateAddress(a: string): boolean {
  if (isIP(a) === 4) {
    const [x, y] = a.split('.').map(Number) as [number, number];
    return x === 0 || x === 10 || x === 127 || x >= 224 || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31)
      || (x === 192 && y === 168) || (x === 100 && y >= 64 && y <= 127) || (x === 198 && (y === 18 || y === 19)) || (x === 192 && y === 0);
  }
  const v6 = a.toLowerCase();
  if (v6.startsWith('::ffff:')) return isPrivateAddress(v6.slice(7)) || !isIP(v6.slice(7));
  return v6 === '::' || v6 === '::1' || /^(f[cd]|fe[89ab]|ff|64:ff9b:|2001:db8|2002:)/.test(v6);
}

/**
 * Lädt eine Adresse über https mit fester Obergrenze für Zeit und Größe. Der Name
 * wird genau einmal aufgelöst und geprüft, und mit dieser Adresse wird verbunden;
 * Weiterleitungen laufen einzeln durch dieselbe Prüfung.
 */
function safeGet(url: string, maxBytes: number, deadline: number, hops = 3): Promise<{ body: Buffer; url: string; type: string } | undefined> {
  let u: URL;
  try { u = new URL(url); } catch { return Promise.resolve(undefined); }
  if (u.protocol !== 'https:' || (u.port && u.port !== '443')) return Promise.resolve(undefined);
  const left = deadline - Date.now();
  if (left <= 0) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    const req = https.get(u, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Kaestnerei favicon fetcher)', Accept: '*/*' },
      // Node ruft lookup je nach Einstellung mit `all: true` auf; beide Formen bedienen.
      lookup: ((hostname: string, opts: { all?: boolean }, cb: (...a: unknown[]) => void) => {
        dnsLookup(hostname, { all: true }).then((addrs) => {
          if (!addrs.length || addrs.some((x) => isPrivateAddress(x.address))) return cb(new Error('Nicht öffentlich'));
          if (opts?.all) cb(null, addrs);
          else cb(null, addrs[0]!.address, addrs[0]!.family);
        }, (e: Error) => cb(e));
      }) as never,
      timeout: left,
    }, (res) => {
      const status = res.statusCode ?? 0;
      if (status >= 300 && status < 400 && res.headers.location && hops > 0) {
        res.resume();
        resolve(safeGet(new URL(res.headers.location, u).href, maxBytes, deadline, hops - 1));
        return;
      }
      if (status !== 200) { res.resume(); resolve(undefined); return; }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (d: Buffer) => {
        size += d.length;
        if (size > maxBytes) { req.destroy(); resolve(undefined); return; }
        chunks.push(d);
      });
      res.on('end', () => resolve({ body: Buffer.concat(chunks), url: u.href, type: String(res.headers['content-type'] ?? '') }));
      res.on('error', () => resolve(undefined));
    });
    req.on('timeout', () => { req.destroy(); resolve(undefined); });
    req.on('error', () => resolve(undefined));
  });
}

/** Verkleinert auf 64 px WebP. ICO-Dateien kann sharp nicht lesen; sie bleiben, wie sie sind. */
async function shrink(b: Buffer): Promise<Buffer | undefined> {
  try {
    return await sharp(b, { limitInputPixels: 4_000_000 }).resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 85 }).toBuffer();
  } catch {
    return b.length > 64 && b.length < 200_000 && b[0] === 0 && b[1] === 0 && b[2] === 1 ? b : undefined;
  }
}

async function fetchFavicon(host: string): Promise<Buffer | undefined> {
  const deadline = Date.now() + 6000;
  const page = await safeGet(`https://${host}/`, 512_000, deadline);
  if (page) {
    // Größtes Icon aus dem HTML-Kopf, damit es auch auf Retina scharf ist.
    const html = page.body.toString('utf8', 0, 200_000);
    const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0])
      .filter((l) => /rel=["'][^"']*(icon|apple-touch-icon)[^"']*["']/i.test(l))
      .map((l) => ({ href: l.match(/href=["']([^"']+)["']/i)?.[1], size: Number(l.match(/sizes=["'](\d+)/i)?.[1] ?? (/apple-touch/i.test(l) ? 180 : 16)), svg: /\.svg|image\/svg/i.test(l) }))
      .filter((l): l is { href: string; size: number; svg: boolean } => Boolean(l.href))
      .sort((a, b) => (b.svg ? 256 : b.size) - (a.svg ? 256 : a.size));
    for (const l of links.slice(0, 3)) {
      let target: string;
      try { target = new URL(l.href, page.url).href; } catch { continue; }
      const r = await safeGet(target, 512_000, deadline);
      const small = r && (await shrink(r.body));
      if (small) return small;
    }
  }
  const r = await safeGet(`https://${host}/favicon.ico`, 512_000, deadline);
  return r ? shrink(r.body) : undefined;
}

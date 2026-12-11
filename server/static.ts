import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import type { Context } from 'hono';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.webmanifest', '.txt']);

/**
 * Liefert Dateien aus einem Build-Ordner. Gehashte Dateien unter /assets/ werden
 * ein Jahr gecacht, HTML nie. Liegt eine vorkomprimierte .br- oder .gz-Fassung
 * daneben (scripts/build-server.ts erzeugt sie), geht diese raus.
 */
export async function serveFile(c: Context, root: string, rel: string, headers: Record<string, string> = {}) {
  const file = normalize(join(root, rel));
  if (!file.startsWith(normalize(root) + sep) && file !== normalize(root)) return undefined;
  let mtime: Date;
  try {
    const s = await stat(file);
    if (!s.isFile()) return undefined;
    mtime = s.mtime;
  } catch { return undefined; }
  const lastModified = new Date(Math.floor(mtime.getTime() / 1000) * 1000).toUTCString();
  const since = c.req.header('if-modified-since');
  if (since && Date.parse(since) >= Date.parse(lastModified)) return c.body(null, 304, { 'Last-Modified': lastModified, ...headers });
  const ext = extname(file);
  const accept = c.req.header('accept-encoding') ?? '';
  let body: Buffer | undefined;
  let encoding: string | undefined;
  if (COMPRESSIBLE.has(ext)) {
    for (const [enc, suffix] of [['br', '.br'], ['gzip', '.gz']] as const) {
      if (!accept.includes(enc)) continue;
      try { body = await readFile(file + suffix); encoding = enc; break; } catch { /* keine Vorkompression */ }
    }
  }
  body ??= await readFile(file);
  const immutable = /(^|[\\/])assets[\\/]/.test(rel);
  return c.body(new Uint8Array(body), 200, {
    'Content-Type': TYPES[ext] ?? 'application/octet-stream',
    'Last-Modified': lastModified,
    'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    ...(encoding ? { 'Content-Encoding': encoding, Vary: 'Accept-Encoding' } : {}),
    ...headers,
  });
}

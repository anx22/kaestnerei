import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';

/**
 * Medienablage auf dem Volume des Containers. Jedes Bild liegt dreifach vor:
 * Original, Ansicht (1600 px, WebP) und Vorschau (640 px, WebP). Das Raster lädt
 * nur Vorschauen, die Lightbox die Ansicht, das Original nur der Download.
 *
 * Die Schnittstelle ist bewusst schmal, damit sich später ein S3-Speicher (Garage)
 * dahinter setzen lässt, ohne dass sich Routen ändern.
 */
export type Variant = 'orig' | 'view' | 'thumb';
export const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;
const ACCEPTED = new Set(['jpeg', 'png', 'webp', 'gif', 'avif', 'heif', 'tiff']);

export type StoredImage = { key: string; width: number; height: number; tint: string };

export class Storage {
  constructor(private root: string) {}

  private dir(kind: 'media' | 'favicons') { return join(this.root, kind); }

  async init() {
    await mkdir(this.dir('media'), { recursive: true });
    await mkdir(this.dir('favicons'), { recursive: true });
  }

  path(key: string, variant: Variant) {
    if (!/^[0-9a-f-]{36}\.[a-z0-9]{2,5}$/.test(key)) throw new Error('Ungültiger Schlüssel');
    const base = key.replace(/\.[a-z0-9]+$/, '');
    return join(this.dir('media'), variant === 'orig' ? key : `${base}.${variant}.webp`);
  }

  async putImage(input: Buffer): Promise<StoredImage> {
    const img = sharp(input, { failOn: 'error', limitInputPixels: 120_000_000 });
    const meta = await img.metadata();
    if (!meta.format || !ACCEPTED.has(meta.format)) throw new Error('Dieses Format wird nicht unterstützt. Erlaubt sind JPEG, PNG, WebP, GIF, AVIF, HEIC und TIFF.');
    const ext = meta.format === 'jpeg' ? 'jpg' : meta.format === 'heif' ? 'heic' : meta.format;
    const key = `${randomUUID()}.${ext}`;
    const rotated = sharp(input).rotate();
    const [view, thumb, stats] = await Promise.all([
      rotated.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true }),
      rotated.clone().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 74 }).toBuffer(),
      rotated.clone().stats(),
    ]);
    await Promise.all([
      writeFile(this.path(key, 'orig'), input),
      writeFile(this.path(key, 'view'), view.data),
      writeFile(this.path(key, 'thumb'), thumb),
    ]);
    const { r, g, b } = stats.dominant;
    const tint = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    return { key, width: view.info.width, height: view.info.height, tint };
  }

  async read(key: string, variant: Variant) {
    const p = this.path(key, variant);
    const s = await stat(p);
    return { data: await readFile(p), size: s.size };
  }

  async remove(key: string) {
    await Promise.all((['orig', 'view', 'thumb'] as const).map((v) => rm(this.path(key, v), { force: true })));
  }

  faviconPath(host: string) { return join(this.dir('favicons'), `${host}.bin`); }
}

export function mimeFor(key: string, variant: Variant) {
  if (variant !== 'orig') return 'image/webp';
  const ext = key.split('.').pop();
  return ({ jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', heic: 'image/heic', tiff: 'image/tiff' } as Record<string, string>)[ext ?? ''] ?? 'application/octet-stream';
}

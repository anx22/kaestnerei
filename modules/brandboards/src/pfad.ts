import type { Zustand } from './board.ts';

/**
 * Adresse innerhalb des Moduls: `/<board>/<reiter>?format=RAL&wert=mittelblau&logo=din-a3`.
 * `format` ist das Kopierformat, `wert` das Sprungziel, alle weiteren Schlüssel sind
 * Umschalter des Reiters. Leerer Pfad oder `/` ist die Startansicht.
 */
export type Ort = { slug: string | null; zustand: Zustand; format?: string };

const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function lesePfad(pfad: string): Ort {
  const [weg = '', suche = ''] = pfad.split('?');
  const [slug, reiter] = weg.split('/').filter(Boolean);
  const p = new URLSearchParams(suche);
  const wahl: Record<string, string> = {};
  for (const [k, v] of p) if (k !== 'format' && k !== 'wert' && ID.test(k) && v.length <= 80) wahl[k] = v;
  return {
    slug: slug && ID.test(slug) ? slug : null,
    zustand: { reiter: reiter && ID.test(reiter) ? reiter : '', wert: p.get('wert') ?? undefined, wahl },
    format: p.get('format') ?? undefined,
  };
}

export function schreibePfad(slug: string | null, z?: Zustand, format?: string) {
  if (!slug) return '/';
  const p = new URLSearchParams();
  if (format) p.set('format', format);
  if (z?.wert) p.set('wert', z.wert);
  for (const [k, v] of Object.entries(z?.wahl ?? {})) p.set(k, v);
  const q = p.toString();
  return `/${slug}${z?.reiter ? `/${z.reiter}` : ''}${q ? `?${q}` : ''}`;
}

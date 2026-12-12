import type { Fund } from '../board.ts';

export const norm = (s: string) => s.toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Findet Einträge, die alle Wörter der Anfrage enthalten. Werte, die der Anfrage gleichen oder sie enthalten, stehen vorn. */
export function finde<T extends Fund>(funde: T[], q: string, max = 40): T[] {
  const t = norm(q);
  if (!t) return [];
  const w = t.split(' ');
  const rang = (f: T) => { const v = norm(f.wert ?? ''); return (f.wert ? 0 : 3) + (v === t || v.endsWith(` ${t}`) ? 0 : v.includes(t) ? 1 : 2); };
  return funde
    .map((f, i) => ({ f, i, n: norm(`${f.titel} ${f.wert ?? ''} ${f.text ?? ''} ${f.hinweis ?? ''}`) }))
    .filter((x) => w.every((y) => x.n.includes(y)))
    .map((x) => ({ ...x, r: rang(x.f) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, max)
    .map((x) => x.f);
}

/** Unterpfad zu einem Fund: `/<board>/<reiter>?format=…&wert=…`. */
export function fundPfad(slug: string, f: Fund) {
  const p = new URLSearchParams();
  if (f.format) p.set('format', f.format);
  if (f.ziel) p.set('wert', f.ziel);
  const q = p.toString();
  return `/${slug}/${f.reiter}${q ? `?${q}` : ''}`;
}

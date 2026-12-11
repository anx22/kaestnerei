import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Hono } from 'hono';
import { modules as alle, type ModuleManifest } from '../../modules.config.ts';
import type { ModulFund, ModulTreffer } from '../../shared/types.ts';

const MAX_JE_MODUL = 8;

export const normSuche = (s: string) => s.toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();

/** Treffer eines Index: alle Wörter der Anfrage müssen vorkommen; Werte, die der Anfrage gleichen oder sie enthalten, zuerst. */
export function sucheImIndex(index: Array<ModulFund & { n: string }>, q: string, max = MAX_JE_MODUL) {
  const t = normSuche(q);
  if (t.length < 2) return [];
  const w = t.split(' ');
  const rang = (f: ModulFund) => { const v = normSuche(f.wert ?? ''); return (f.wert ? 0 : 3) + (v === t || v.endsWith(` ${t}`) ? 0 : v.includes(t) ? 1 : 2); };
  return index.filter((f) => w.every((x) => f.n.includes(x))).map((f, i) => ({ f, i, r: rang(f) }))
    .sort((a, b) => a.r - b.r || a.i - b.i).slice(0, max).map((x) => x.f);
}

/**
 * Suche in den Indizes der Module (`search: true` im Steckbrief). Die Hülle darf den
 * Modul-Ursprung nicht abfragen, deshalb liest der Server die beim Bau erzeugten Dateien
 * unter `dist/modulsuche/<id>.json`. Sie liegen nicht unter `dist/modules`, das ohne Anmeldung ausliefert.
 * Ein fehlender oder kaputter Index ergibt keine Treffer statt eines Fehlers.
 */
export function modulsucheRoutes(indexDir: string, list: ModuleManifest[] = alle) {
  const cache = new Map<string, Promise<Array<ModulFund & { n: string }>>>();
  const lade = (m: ModuleManifest) => {
    let p = cache.get(m.id);
    if (!p) {
      p = readFile(join(indexDir, `${m.id}.json`), 'utf8')
        .then((s) => (JSON.parse(s) as ModulFund[]).filter((f) => typeof f?.titel === 'string' && typeof f.unter === 'string' && typeof f.pfad === 'string' && f.pfad.startsWith('/'))
          .map((f) => ({ ...f, n: normSuche(`${f.titel} ${f.unter} ${f.wert ?? ''} ${f.text ?? ''}`) })))
        .catch(() => []);
      cache.set(m.id, p);
    }
    return p;
  };
  const r = new Hono();
  r.get('/modulsuche', async (c) => {
    const q = (c.req.query('q') ?? '').slice(0, 100);
    const treffer: ModulTreffer[] = [];
    for (const m of list.filter((x) => x.search)) {
      for (const f of sucheImIndex(await lade(m), q)) {
        treffer.push({ modul: m.id, modulName: m.name, titel: f.titel, unter: f.unter, pfad: f.pfad, ...(f.wert ? { wert: f.wert } : {}), ...(f.farbe ? { farbe: f.farbe } : {}) });
      }
    }
    return c.json(treffer);
  });
  return r;
}

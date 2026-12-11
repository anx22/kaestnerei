import { createDAVClient } from 'tsdav';
import type { Env } from '../env.ts';
import { cached, withTimeout } from './cache.ts';
import { parseEvents, type Termin } from './ical.ts';

/**
 * Anbindungen für den Startbildschirm. Jede Quelle liefert entweder Daten oder
 * einen Grund, warum nicht. Ein Ausfall einer Quelle hält den Start nie auf.
 */
export type Source<T> = { ok: true; data: T } | { ok: false; reason: 'nicht-verbunden' | 'fehler'; message: string };

const fail = (reason: 'nicht-verbunden' | 'fehler', message: string) => ({ ok: false as const, reason, message });

export function calendarSource(env: Env) {
  let dav: { at: number; client: Awaited<ReturnType<typeof createDAVClient>>; cals: Awaited<ReturnType<Awaited<ReturnType<typeof createDAVClient>>['fetchCalendars']>> } | undefined;
  const load = cached(5 * 60_000, async (): Promise<Source<Termin[]>> => {
    if (!env.ICLOUD_CAL_USER || !env.ICLOUD_CAL_PASS) return fail('nicht-verbunden', 'iCloud-Kalender ist nicht verbunden.');
    try {
      // Kontoerkennung und Kalenderliste ändern sich selten: eine Stunde behalten.
      if (!dav || Date.now() - dav.at > 3600_000) {
        const client = await withTimeout(createDAVClient({
          serverUrl: 'https://caldav.icloud.com', authMethod: 'Basic', defaultAccountType: 'caldav',
          credentials: { username: env.ICLOUD_CAL_USER, password: env.ICLOUD_CAL_PASS },
        }), 8000);
        const cals = (await withTimeout(client.fetchCalendars(), 8000)).filter((c) => !c.components || c.components.includes('VEVENT'));
        dav = { at: Date.now(), client, cals };
      }
      const { client, cals } = dav;
      const from = new Date(); from.setHours(0, 0, 0, 0);
      const to = new Date(from); to.setDate(to.getDate() + 8);
      const lists = await Promise.all(cals.map(async (cal) => {
        const objs = await withTimeout(client.fetchCalendarObjects({
          calendar: cal, expand: true, timeRange: { start: from.toISOString(), end: to.toISOString() },
        }), 8000);
        const name = typeof cal.displayName === 'string' ? cal.displayName : 'iCloud';
        return objs.flatMap((o) => (o.data ? parseEvents(String(o.data), name) : []));
      }));
      // Auch laufende mehrtägige Termine (Urlaub, Messe) gehören dazu, nicht nur die, die heute beginnen.
      const all = lists.flat().filter((t) => (t.end ?? t.start) >= (t.allDay ? from.toISOString().slice(0, 10) : from.toISOString()))
        .sort((a, b) => a.start.localeCompare(b.start));
      return { ok: true, data: all };
    } catch (e) {
      dav = undefined;
      return fail('fehler', `iCloud antwortet nicht: ${(e as Error).message}`);
    }
  });
  return load;
}

export type Dienst = { name: string; status: string; healthy: boolean; url?: string };

export function coolifySource(env: Env) {
  return cached(60_000, async (): Promise<Source<Dienst[]>> => {
    if (!env.COOLIFY_URL || !env.COOLIFY_TOKEN) return fail('nicht-verbunden', 'Coolify ist nicht verbunden.');
    try {
      const headers = { Authorization: `Bearer ${env.COOLIFY_TOKEN}` };
      const get = async (p: string) => {
        const r = await withTimeout(fetch(new URL(`/api/v1/${p}`, env.COOLIFY_URL), { headers }), 6000);
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Array<{ name: string; status?: string; fqdn?: string | null }>>;
      };
      const [apps, dbs] = await Promise.all([get('applications'), get('databases')]);
      const data = [...apps, ...dbs].map((a) => {
        const status = a.status ?? 'unbekannt';
        return { name: a.name, status, healthy: status.startsWith('running') && !status.includes('unhealthy'), url: a.fqdn?.split(',')[0] || undefined };
      }).sort((a, b) => Number(a.healthy) - Number(b.healthy) || a.name.localeCompare(b.name));
      return { ok: true, data };
    } catch (e) {
      return fail('fehler', `Coolify antwortet nicht: ${(e as Error).message}`);
    }
  });
}

export type PullRequest = { title: string; repo: string; number: number; url: string; updatedAt: string };

export function githubSource(env: Env) {
  return cached(3 * 60_000, async (): Promise<Source<PullRequest[]>> => {
    if (!env.GITHUB_TOKEN) return fail('nicht-verbunden', 'GitHub ist nicht verbunden.');
    try {
      const q = encodeURIComponent(`is:pr is:open author:${env.GITHUB_USER} archived:false`);
      const r = await withTimeout(fetch(`https://api.github.com/search/issues?q=${q}&sort=updated&per_page=5`, {
        headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'User-Agent': 'kaestnerei' },
      }), 6000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json() as { items: Array<{ title: string; number: number; html_url: string; updated_at: string; repository_url: string }> };
      return { ok: true, data: j.items.map((i) => ({ title: i.title, number: i.number, url: i.html_url, updatedAt: i.updated_at, repo: i.repository_url.split('/').pop() ?? '' })) };
    } catch (e) {
      return fail('fehler', `GitHub antwortet nicht: ${(e as Error).message}`);
    }
  });
}

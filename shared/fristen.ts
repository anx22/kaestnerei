/**
 * Steuerfristen für einen monatlich voranmeldenden Freiberufler, ohne Schnittstelle.
 *
 * - USt-Voranmeldung: am 10. des Folgemonats (§ 18 Abs. 1 UStG)
 * - ESt-Vorauszahlung: 10. März, Juni, September, Dezember (§ 37 Abs. 1 EStG)
 * - KSK: Einkommensschätzung für das Folgejahr bis 1. Dezember (§ 12 KSVG)
 *
 * Fällt eine Frist auf Samstag, Sonntag oder einen bundesweiten Feiertag, endet sie
 * am nächsten Werktag (§ 108 Abs. 3 AO).
 */
export type Frist = { date: string; title: string; kind: 'ust' | 'est' | 'ksk' };

const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Datum als YYYY-MM-DD ohne Zeitzonenumrechnung. */
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Bundesweite Feiertage. Landesfeiertage in Baden-Württemberg kommen dazu, weil Mike dort arbeitet. */
export function feiertage(year: number): Set<string> {
  const e = easter(year);
  const off = (n: number) => { const d = new Date(e); d.setDate(d.getDate() + n); return iso(d); };
  return new Set([
    `${year}-01-01`, `${year}-01-06`, off(-2), off(1), `${year}-05-01`, off(39), off(50), off(60),
    `${year}-10-03`, `${year}-11-01`, `${year}-12-25`, `${year}-12-26`,
  ]);
}

export function naechsterWerktag(d: Date): Date {
  const x = new Date(d);
  for (;;) {
    const w = x.getDay();
    if (w !== 0 && w !== 6 && !feiertage(x.getFullYear()).has(iso(x))) return x;
    x.setDate(x.getDate() + 1);
  }
}

/** Fristen im Zeitraum [from, from + days). */
export function fristen(from: Date, days: number): Frist[] {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(start); end.setDate(end.getDate() + days);
  const out: Frist[] = [];
  for (let m = -1; m <= Math.ceil(days / 28) + 1; m++) {
    const base = new Date(start.getFullYear(), start.getMonth() + m, 10);
    const prev = new Date(base.getFullYear(), base.getMonth() - 1, 1);
    out.push({ date: iso(naechsterWerktag(base)), title: `USt-Voranmeldung ${MONATE[prev.getMonth()]}`, kind: 'ust' });
    if ([2, 5, 8, 11].includes(base.getMonth())) {
      out.push({ date: iso(naechsterWerktag(base)), title: `ESt-Vorauszahlung Q${(base.getMonth() + 1) / 3}`, kind: 'est' });
    }
    if (base.getMonth() === 11) {
      out.push({ date: iso(naechsterWerktag(new Date(base.getFullYear(), 11, 1))), title: `KSK-Einkommensschätzung ${base.getFullYear() + 1}`, kind: 'ksk' });
    }
  }
  const lo = iso(start), hi = iso(end);
  return out.filter((f) => f.date >= lo && f.date < hi).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** Minimaler VEVENT-Leser für CalDAV-Antworten mit serverseitig expandierten Terminen. */
export type Termin = { start: string; end?: string; allDay: boolean; title: string; calendar: string };

function unfold(ics: string) { return ics.replace(/\r?\n[ \t]/g, ''); }

/** Wandelt DTSTART-Werte in ISO-Zeitstempel. Ortszeiten gelten in ihrer TZID, ohne Angabe in Europe/Berlin. */
export function parseIcsDate(prop: string, value: string): { iso: string; allDay: boolean } | undefined {
  if (/VALUE=DATE(?!-)/.test(prop) || /^\d{8}$/.test(value)) {
    const m = value.match(/^(\d{4})(\d{2})(\d{2})/);
    return m ? { iso: `${m[1]}-${m[2]}-${m[3]}`, allDay: true } : undefined;
  }
  const m = value.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!m) return undefined;
  const [, y, mo, d, h, mi, s, z] = m;
  if (z) return { iso: new Date(Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!, +s!)).toISOString(), allDay: false };
  return { iso: zoneToUtc(zoneOf(prop), +y!, +mo!, +d!, +h!, +mi!, +s!).toISOString(), allDay: false };
}

function zoneOf(prop: string) {
  const tz = prop.match(/TZID=("?)([^;:"]+)\1/)?.[2];
  if (!tz) return 'Europe/Berlin';
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return tz; } catch { return 'Europe/Berlin'; }
}

function zoneToUtc(timeZone: string, y: number, mo: number, d: number, h: number, mi: number, s: number) {
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const parts = Object.fromEntries(fmt.formatToParts(guess).map((p) => [p.type, p.value]));
  const asBerlin = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour! % 24, +parts.minute!, +parts.second!);
  return new Date(guess.getTime() - (asBerlin - guess.getTime()));
}

export function parseEvents(ics: string, calendar: string): Termin[] {
  const out: Termin[] = [];
  for (const block of unfold(ics).split('BEGIN:VEVENT').slice(1)) {
    const body = block.split('END:VEVENT')[0] ?? '';
    const line = (name: string) => body.split(/\r?\n/).find((l) => l.startsWith(name + ':') || l.startsWith(name + ';'));
    const dt = line('DTSTART');
    if (!dt) continue;
    const idx = dt.indexOf(':');
    const start = parseIcsDate(dt.slice(0, idx), dt.slice(idx + 1).trim());
    if (!start) continue;
    const de = line('DTEND');
    const end = de ? parseIcsDate(de.slice(0, de.indexOf(':')), de.slice(de.indexOf(':') + 1).trim()) : undefined;
    const sum = line('SUMMARY');
    const title = sum ? sum.slice(sum.indexOf(':') + 1).replace(/\\([,;\\])/g, '$1').replace(/\\n/gi, ' ').trim() : '(ohne Titel)';
    if (/^STATUS:CANCELLED/m.test(body)) continue;
    out.push({ start: start.iso, end: end?.iso, allDay: start.allDay, title, calendar });
  }
  return out;
}

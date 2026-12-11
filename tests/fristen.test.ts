import { describe, expect, it } from 'vitest';
import { feiertage, fristen, naechsterWerktag, iso } from '../shared/fristen.ts';

describe('fristen', () => {
  it('liefert USt-VA und ESt-Vorauszahlung am 10.12.2026', () => {
    const f = fristen(new Date(2026, 11, 10), 7);
    expect(f.map((x) => `${x.date} ${x.title}`)).toEqual([
      '2026-12-10 ESt-Vorauszahlung Q4',
      '2026-12-10 USt-Voranmeldung November',
    ]);
  });
  it('verschiebt den Sonntag 10.01.2027 auf Montag 11.01.', () => {
    const f = fristen(new Date(2027, 0, 1), 15);
    expect(f[0]).toMatchObject({ date: '2027-01-11', title: 'USt-Voranmeldung Dezember' });
  });
  it('kennt die KSK-Schätzung zum 1. Dezember', () => {
    const f = fristen(new Date(2026, 10, 28), 5);
    expect(f.some((x) => x.kind === 'ksk' && x.date === '2026-12-01')).toBe(true);
  });
  it('überspringt Feiertage', () => {
    expect(feiertage(2026).has('2026-04-03')).toBe(true); // Karfreitag
    expect(iso(naechsterWerktag(new Date(2026, 3, 3)))).toBe('2026-04-07'); // Karfreitag → nach Ostermontag
  });
});

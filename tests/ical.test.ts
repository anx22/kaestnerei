import { describe, expect, it } from 'vitest';
import { parseEvents, parseIcsDate } from '../server/integrations/ical.ts';

describe('ical', () => {
  it('liest UTC, Ortszeit und ganztägige Termine', () => {
    expect(parseIcsDate('DTSTART', '20261211T090000Z')).toEqual({ iso: '2026-12-11T09:00:00.000Z', allDay: false });
    expect(parseIcsDate('DTSTART;TZID=Europe/Berlin', '20261211T100000')).toEqual({ iso: '2026-12-11T09:00:00.000Z', allDay: false });
    expect(parseIcsDate('DTSTART;TZID=Europe/Berlin', '20260711T100000')?.iso).toBe('2026-07-11T08:00:00.000Z');
    expect(parseIcsDate('DTSTART;VALUE=DATE', '20261224')).toEqual({ iso: '2026-12-24', allDay: true });
    expect(parseIcsDate('DTSTART;TZID=America/New_York', '20261211T090000')?.iso).toBe('2026-12-11T14:00:00.000Z');
    expect(parseIcsDate('DTSTART;TZID=Unbekannt/Zone', '20261211T100000')?.iso).toBe('2026-12-11T09:00:00.000Z');
  });
  it('liest Titel mit Faltung und Escapes, überspringt Abgesagtes', () => {
    const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:20261211T090000Z\r\nSUMMARY:Abstimmung\\, Imagef\r\n ilm\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20261211T100000Z\r\nSUMMARY:Weg\r\nSTATUS:CANCELLED\r\nEND:VEVENT\r\nEND:VCALENDAR';
    expect(parseEvents(ics, 'Arbeit')).toEqual([{ start: '2026-12-11T09:00:00.000Z', end: undefined, allDay: false, title: 'Abstimmung, Imagefilm', calendar: 'Arbeit' }]);
  });
});

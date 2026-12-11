export const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const ZAHL = ['Keine', 'Eine', 'Zwei', 'Drei', 'Vier', 'Fünf', 'Sechs', 'Sieben', 'Acht', 'Neun', 'Zehn'];

export const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const fromIso = (s: string) => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y!, m! - 1, d!); };
export const fmtDate = (d: Date) => d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
export const fmtTime = (s: string) => new Date(s).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });

export function fmtRel(iso: string) {
  const d = new Date(iso);
  const t = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const diff = Math.round((today().getTime() - day.getTime()) / 864e5);
  if (diff === 0) return `heute ${t}`;
  if (diff === 1) return 'gestern';
  return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + '.';
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

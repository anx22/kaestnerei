/** Kleine Helfer zum Erzeugen von HTML als Text. Alles, was aus Daten kommt, läuft durch `esc`. */
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Zahl deutsch formatiert, höchstens `d` Nachkommastellen. */
export const nf = (v: number, d = 1) => (Number.isFinite(v) ? v.toLocaleString('de-DE', { maximumFractionDigits: d }) : '–');

/** Erste Zahl aus einem Wert wie „50 mm“, „20 %“ oder „1,36“. */
export function zahl(s: string | null | undefined): number | null {
  const m = s?.replace(/\s/g, '').match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : null;
}

/** Fettschrift im Fließtext: `**so**`. Sonst nur Text. */
export const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

/** Relative Leuchtdichte nach WCAG für `#rrggbb`. */
export function luminanz(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const c = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

/** Kontrastverhältnis zweier Farben, null bei ungültigem Hex. */
export function kontrast(a: string, b: string) {
  const la = luminanz(a), lb = luminanz(b);
  if (la === null || lb === null) return null;
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Schriftfarbe auf einer Fläche: dunkel auf hellen Farben, sonst Weiß. */
export const schriftAuf = (hex: string, dunkel = '#161616') => ((luminanz(hex) ?? 0) > 0.179 ? dunkel : '#ffffff');

/** Dunkelt eine Farbe ab, bis sie auf Weiß mindestens `ziel` Kontrast hat. Für Text in der Akzentfarbe. */
export function textfarbe(hex: string, ziel = 4.5) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#161616';
  let rgb = [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16));
  for (let i = 0; i < 20; i++) {
    const h = '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    if ((kontrast(h, '#ffffff') ?? 0) >= ziel) return h;
    rgb = rgb.map((v) => v * 0.88);
  }
  return '#161616';
}

export const ICON_KOPIE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="9" width="12" height="12"/><path d="M5 15V3h12"/></svg>';
export const ICON_RICHTIG = '<svg class="mk y" role="img" viewBox="0 0 24 24" fill="none" stroke-width="2.6" aria-label="richtig"><path d="m4 12 5 5L20 6"/></svg>';
export const ICON_FALSCH = '<svg class="mk n" role="img" viewBox="0 0 24 24" fill="none" stroke-width="2.6" aria-label="falsch"><path d="M6 6l12 12M18 6 6 18"/></svg>';
export const ICON_WARN = '<span class="warnz" aria-hidden="true">⚠</span>';

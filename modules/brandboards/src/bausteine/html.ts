/** Kleine Helfer zum Erzeugen von HTML als Text. Alles, was aus Daten kommt, läuft durch `esc`. */
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Zahl deutsch formatiert, höchstens `d` Nachkommastellen. */
export const nf = (v: number, d = 1) => (Number.isFinite(v) ? v.toLocaleString('de-DE', { maximumFractionDigits: d }) : '–');

/** Erste Zahl aus einem Wert wie „50 mm“, „20 %“ oder „1,36“. */
export function zahl(s: string | null | undefined): number | null {
  const m = s?.replace(/\s/g, '').match(/-?\d+(?:[.,]\d+)?/);
  return m ? Number(m[0].replace(',', '.')) : null;
}

/** Fettschrift im Fließtext: `**so**`. Zahl und Einheit bleiben in einer Zeile. Sonst nur Text. */
export const inline = (s: string) => esc(s)
  .replace(/(\d) (?=(?:%|mm|cm|px|pt|s|K)(?![\wäöü]))/g, '$1\u00a0')
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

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

/**
 * Schriftfarbe auf einer Fläche: dunkel auf hellen Farben, sonst Weiß. Mittlere Töne, auf denen
 * beide unter 4,5:1 bleiben, bekommen die kontraststärkere aus Schwarz und Weiß.
 */
export function schriftAuf(hex: string, dunkel = '#161616') {
  const k = (c: string) => kontrast(hex, c) ?? 0;
  if (k(dunkel) >= 4.5) return dunkel;
  if (k('#ffffff') >= 4.5) return '#ffffff';
  return k('#000000') > k('#ffffff') ? '#000000' : '#ffffff';
}

/** Anteil der Bedienfarbe in den getönten Flächen kopierbarer Werte: in Ruhe und unter dem Zeiger. */
export const TOENUNG = { ruhe: 0.09, zeiger: 0.18 } as const;

const rgb = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim()); return m ? [0, 2, 4].map((i) => parseInt(m[1]!.slice(i, i + 2), 16)) : null; };
const hex6 = (v: number[]) => '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');

/** Farbe mit Weiß gemischt, wie `color-mix(in srgb, <hex> <anteil>, #fff)`. */
export function toenung(hex: string, anteil: number) {
  const v = rgb(hex);
  return v ? hex6(v.map((x) => x * anteil + 255 * (1 - anteil))) : '#ffffff';
}

/**
 * Bedienfarbe für Text und gefüllte Bedienelemente: dunkelt die Farbe in kleinen Schritten ab,
 * bis sie als Text auf ihrer dunkelsten getönten Fläche 4,5:1 hält. Dann hält sie es auch auf
 * Weiß und trägt weiße Schrift.
 */
export function textfarbe(hex: string) {
  let v = rgb(hex);
  if (!v) return '#161616';
  const grund = toenung(hex, TOENUNG.zeiger);
  for (let i = 0; i < 80; i++) {
    const h = hex6(v);
    if ((kontrast(h, grund) ?? 0) >= 4.5) return h;
    v = v.map((x) => x * 0.96);
  }
  return '#161616';
}

/**
 * Icons: eine Familie, Kontur 2 px, runde Enden. `ICON_KOPIE` trägt Kopiersymbol und Haken
 * in einem; der Zustand `.done` am Bedienelement blendet auf den Haken um.
 */
const svg = (inhalt: string, klasse = 'i') => `<svg class="${klasse}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inhalt}</svg>`;
export const ICON_KOPIE = svg('<g class="k"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></g><path class="h" pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"/>', 'i i-kopie');
export const ICON_SUCHE = svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>');
export const ICON_ZURUECK = svg('<path d="m14.5 6-6 6 6 6"/>');
export const ICON_WEITER = svg('<path d="m9.5 6 6 6-6 6"/>');
export const ICON_STERN = svg('<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.2-4.1 5.8-.8z"/>', 'i i-stern');
export const ICON_LADEN = svg('<path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14"/>');
export const ICON_HAKEN = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
export const ICON_RICHTIG = '<svg class="mk y" role="img" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-label="richtig"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
export const ICON_FALSCH = '<svg class="mk n" role="img" viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" aria-label="falsch"><path d="M7 7l10 10M17 7 7 17"/></svg>';
export const ICON_WARN = svg('<path d="M12 4.5 21 19.5H3z"/><path d="M12 10.5v4"/><path d="M12 17.2v.1"/>', 'i i-warn');
export const ICON_INFO = svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><path d="M12 7.8v.1"/>');

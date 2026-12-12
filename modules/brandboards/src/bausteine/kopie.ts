import { esc, ICON_KOPIE, ICON_WARN } from './html.ts';

/**
 * Kopierknopf. Varianten: `chip` (Standard, getönter Wert mit Kopiersymbol), `knopf`
 * (Schaltfläche mit eigener Beschriftung), `still` (nur Text, für Tabellen mit vielen Werten).
 * `id` macht den Wert über die Adresse (`?wert=`) und die Suche ansteuerbar.
 */
export type KopieOpt = { id?: string; anzeige?: string; variante?: 'chip' | 'knopf' | 'still'; hinweis?: string };

export function kopie(wert: string, label: string, o: KopieOpt = {}) {
  const v = o.variante ?? 'chip';
  const cls = v === 'knopf' ? 'btn' : v === 'still' ? 'cp still' : 'cp';
  const text = esc(o.anzeige ?? wert);
  const inhalt = v === 'knopf' ? ICON_KOPIE + text : v === 'still' ? text : text + ICON_KOPIE;
  return `<button type="button" class="${cls}" data-copy="${esc(wert)}" data-label="${esc(label)}"${o.id ? ` data-wert="${esc(o.id)}"` : ''}>${inhalt}</button>${o.hinweis ? hinweis(o.hinweis) : ''}`;
}

/** Kurzer Hinweis an einem Wert, etwa wenn eine andere Unterlage etwas anderes nennt. */
export const hinweis = (t: string) => `<span class="wh">${ICON_WARN}<span>${esc(t)}</span></span>`;

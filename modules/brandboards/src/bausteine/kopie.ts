import { esc, ICON_KOPIE } from './html.ts';

/**
 * Kopierknopf. Varianten: `chip` (Standard, umrandeter Wert), `knopf` (Schaltfläche mit
 * eigener Beschriftung), `still` (nur Text, für Tabellen mit vielen Werten).
 * `id` macht den Wert über die Adresse (`?wert=`) und die Suche ansteuerbar.
 */
export type KopieOpt = { id?: string; anzeige?: string; variante?: 'chip' | 'knopf' | 'still'; hinweis?: string };

export function kopie(wert: string, label: string, o: KopieOpt = {}) {
  const v = o.variante ?? 'chip';
  const cls = v === 'knopf' ? 'btn' : v === 'still' ? 'cp still' : 'cp';
  const ico = v === 'knopf' ? ICON_KOPIE : '';
  return `<button type="button" class="${cls}" data-copy="${esc(wert)}" data-label="${esc(label)}"${o.id ? ` data-wert="${esc(o.id)}"` : ''}>${ico}${esc(o.anzeige ?? wert)}</button>${o.hinweis ? hinweis(o.hinweis) : ''}`;
}

/** Kurzer Hinweis an einem Wert, etwa wenn eine andere Unterlage etwas anderes nennt. */
export const hinweis = (t: string) => `<span class="wh">⚠ ${esc(t)}</span>`;

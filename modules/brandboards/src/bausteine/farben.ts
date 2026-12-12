import type { Fund } from '../board.ts';
import { esc, ICON_KOPIE, ICON_WARN, schriftAuf } from './html.ts';
import { hinweis } from './kopie.ts';

/**
 * Farbfelder, Farbstreifen, Formatumschalter und Farbtabelle.
 *
 * Eine Farbe trägt ihre Werte je Format. Das Feld zeigt den Wert im gewählten Format,
 * ein Klick kopiert ihn und das Kopiersymbol wird zum Haken. Varianten: `gross`
 * (Primärfarben mit Verwendung), `mittel`, `klein` (viele Farben in einer Reihe).
 * Die Tabellenzeile liefert `farbtabelle`.
 */
export type Farbe = {
  id: string;
  name: string;
  werte: Record<string, string>;
  /** Hinweise je Format, etwa wenn eine Farbtafel etwas anderes nennt. */
  hinweise?: Record<string, string>;
  verwendung?: string;
  /** Darstellungsfarbe, wenn die Farbe keinen HEX-Wert hat (etwa reines Druckschwarz). */
  flaeche?: string;
  /** Einschränkung, etwa „nur 4C-Druck“. */
  nur?: string;
};

export type FarbVariante = 'gross' | 'mittel' | 'klein';

export const flaeche = (f: Farbe) => f.werte.HEX ?? f.flaeche ?? '#8d8d8d';

export function farbfeld(f: Farbe, format: string, variante: FarbVariante = 'mittel') {
  const bg = flaeche(f), col = schriftAuf(bg);
  const style = `background:${bg};color:${col}`;
  const v = f.werte[format];
  const us = f.verwendung ? `<span class="us">${esc(f.verwendung)}</span>` : '';
  if (!v) return `<div class="chip dis v-${variante}" style="${style}" data-wert="${esc(f.id)}"><span class="nm">${esc(f.name)}</span><span class="val leer">kein ${esc(format)}-Wert</span>${f.nur ? `<span class="us">${esc(f.nur)}</span>` : ''}</div>`;
  const h = f.hinweise?.[format];
  return `<button type="button" class="chip v-${variante}" style="${style}" data-copy="${esc(v)}" data-label="${esc(f.name)} ${esc(format)}" data-wert="${esc(f.id)}" aria-label="${esc(f.name)}: ${esc(format)} ${esc(v)} kopieren"${h ? ` aria-describedby="hinweis-${esc(f.id)}"` : ''}>`
    + `<span class="ico">${ICON_KOPIE}</span><span class="nm">${esc(f.name)}</span><span class="val">${esc(v)}</span>${variante === 'gross' ? us : ''}${h ? `<span class="wn" id="hinweis-${esc(f.id)}">${ICON_WARN}<span>${esc(h)}</span></span>` : ''}</button>`;
}

/** Farben nebeneinander über die volle Breite. `spalten` bestimmt die Reihe auf breiten Bildschirmen. */
export const farbstreifen = (farben: Farbe[], format: string, variante: FarbVariante = 'mittel', spalten = farben.length) =>
  `<div class="strip v-${variante}" style="--n:${spalten}">${farben.map((f) => farbfeld(f, format, variante)).join('')}</div>`;

export const formatumschalter = (formate: string[], aktiv: string) =>
  `<div class="fmtbar"><span class="l" id="fmtl">Kopierformat</span><div class="seg" role="group" aria-labelledby="fmtl">${formate.map((f) => `<button type="button" data-format="${esc(f)}" aria-pressed="${f === aktiv}">${esc(f)}</button>`).join('')}</div></div>`;

/** Alle Farben mit allen Formaten als Tabelle, jeder Wert kopierbar. */
export const farbtabelle = (farben: Farbe[], formate: string[]) =>
  `<div class="scroll"><table><thead><tr><th>Farbe</th>${formate.map((f) => `<th>${esc(f)}</th>`).join('')}</tr></thead><tbody>${farben.map((f) =>
    `<tr><th scope="row"><i class="dot" style="background:${flaeche(f)}"></i>${esc(f.name)}</th>${formate.map((k) => `<td>${f.werte[k] ? `<button type="button" class="cp still" data-copy="${esc(f.werte[k])}" data-label="${esc(f.name)} ${esc(k)}">${esc(f.werte[k])}</button>${f.hinweise?.[k] ? hinweis(f.hinweise[k]) : ''}` : '<span class="na">–</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

const schluessel = (n: string) => n.toLocaleLowerCase('de').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Exporte aus den Farben: CSS-Variablen, JSON mit allen Werten, Liste im gewählten Format. */
export function farbexport(art: 'css' | 'json' | 'liste', farben: Farbe[], formate: string[], format: string) {
  if (art === 'css') return `:root {\n${farben.filter((f) => f.werte.HEX).map((f) => `  --${schluessel(f.name)}: ${f.werte.HEX!.toLowerCase()};`).join('\n')}\n}`;
  if (art === 'json') return JSON.stringify(farben.map((f) => ({ name: f.name, ...Object.fromEntries(formate.map((k) => [k, f.werte[k] ?? null])) })), null, 2);
  return farben.filter((f) => f.werte[format]).map((f) => `${f.name}\t${f.werte[format]}`).join('\n');
}

/** Alle Farben auf einmal kopieren: als CSS-Variablen, als JSON mit allen Werten oder als Liste im gewählten Format. */
export const farbexportKnoepfe = () => `<div class="exp">${([['css', 'CSS-Variablen'], ['json', 'JSON mit allen Werten'], ['liste', 'Liste im gewählten Format']] as const).map(([art, t]) => `<button type="button" class="btn sm" data-fexport="${art}" data-label="${t}">${ICON_KOPIE}${t}</button>`).join('')}</div>`;

/** Suchindex für Farben: ein Fund je Farbe und Format, Sprung stellt das Format um. */
export const farbfunde = (farben: Farbe[], reiter: string): Fund[] => farben.flatMap((f) => Object.entries(f.werte).map(([fmt, v]) => ({
  titel: f.name, wert: v, text: `${fmt} ${f.verwendung ?? ''}`.trim(), hinweis: f.hinweise?.[fmt], reiter, ziel: f.id, format: fmt, farbe: flaeche(f),
})));

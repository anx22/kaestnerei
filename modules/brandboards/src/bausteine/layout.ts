import { esc, ICON_INFO, inline } from './html.ts';

/**
 * Raster und Rahmen. Ein Reiter ist ein `raster` aus `abschnitt`en; ein Abschnitt
 * nimmt die volle Breite, die Hälfte oder ein Drittel ein und steht auf schmalen
 * Bildschirmen allein.
 */
export type AbschnittOpt = { untertitel?: string; breite?: 'voll' | 'halb' | 'drittel' | 'zwei-drittel'; hinweis?: string;
  /** Sprungziel für Adresse und Suche (`?wert=`). */
  id?: string };

export const raster = (...teile: string[]) => `<div class="bgrid">${teile.join('')}</div>`;

export const abschnitt = (titel: string, inhalt: string, o: AbschnittOpt = {}) =>
  `<section class="blk w-${o.breite ?? 'voll'}"${o.id ? ` data-wert="${esc(o.id)}"` : ''}>${titel ? `<h3>${esc(titel)}${o.untertitel ? ` <span>${esc(o.untertitel)}</span>` : ''}</h3>` : ''}${inhalt}${o.hinweis ? `<p class="cap">${inline(o.hinweis)}</p>` : ''}</section>`;

/** Umschalter (Segmente). `name` ist der Schlüssel in der Adresse, etwa `?logo=din-a3`. */
export const umschalter = (name: string, aria: string, optionen: Array<[id: string, titel: string]>, aktiv: string) =>
  `<div class="seg" role="group" aria-label="${esc(aria)}">${optionen.map(([id, t]) => `<button type="button" data-wahl="${esc(name)}" data-wert-wahl="${esc(id)}" aria-pressed="${id === aktiv}">${esc(t)}</button>`).join('')}</div>`;

/** Schlüssel-Wert-Raster. Die Werte sind fertiges HTML, etwa Kopierknöpfe. */
export const kennwerte = (zeilen: Array<[string, string]>, klasse = '') =>
  `<div class="kv ${klasse}">${zeilen.map(([k, v]) => `<div><span>${esc(k)}</span><b>${v}</b></div>`).join('')}</div>`;

/** Rahmen für Rechner und Werkzeuge: Kopfzeile mit Titel und Bedienelementen, darunter der Inhalt. */
export const werkzeug = (kopf: string, inhalt: string) => `<div class="tool"><div class="toolhead">${kopf}</div>${inhalt}</div>`;

/** Zwei Spalten, auf schmalen Bildschirmen untereinander. `verhaeltnis` etwa „3fr 2fr“. */
export const spalten = (links: string, rechts: string, verhaeltnis = '1fr 1fr') => `<div class="grid2" style="--cols:${verhaeltnis}"><div>${links}</div><div>${rechts}</div></div>`;

/** Aufklappbarer Bereich für Selteneres. */
export const mehr = (titel: string, inhalt: string) => `<details class="mehr"><summary>${esc(titel)}</summary><div>${inhalt}</div></details>`;

export const absatz = (t: string, klasse = 'cap') => `<p class="${klasse}">${inline(t)}</p>`;

/** Merkkasten für eine Regel, die nicht untergehen darf, etwa eine nötige Freigabe. Sparsam einsetzen. */
export const merkkasten = (t: string) => `<div class="notiz">${ICON_INFO}<p>${inline(t)}</p></div>`;

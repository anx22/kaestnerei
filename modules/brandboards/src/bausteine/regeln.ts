import { esc, ICON_FALSCH, ICON_RICHTIG, inline } from './html.ts';

/**
 * Regeln: Faktenliste, Karten, Richtig/Falsch-Kacheln, Tabelle, Skizzenrahmen.
 */
export type Fakt = { titel?: string; text: string; marke?: string };

/** Faktenliste. Variante `nummern` setzt `marke` (Nummer oder Zeichen) als Kreis davor, passend zu einer Skizze. */
export function fakten(eintraege: Fakt[], variante: 'liste' | 'nummern' | 'karten' = 'liste') {
  if (variante === 'karten') return `<div class="karten" style="--n:${Math.min(4, eintraege.length)}">${eintraege.map((e) => `<div class="karte">${e.titel ? `<h4>${esc(e.titel)}</h4>` : ''}<p>${inline(e.text)}</p></div>`).join('')}</div>`;
  return `<ul class="facts">${eintraege.map((e) => `<li><span${variante === 'nummern' && e.marke ? ' class="num"' : ''}>${variante === 'nummern' ? esc(e.marke ?? '') : ''}</span><span>${e.titel ? `<b>${esc(e.titel)}</b> ` : ''}${inline(e.text)}</span></li>`).join('')}</ul>`;
}

/** Richtig/Falsch-Kachel. `bild` ist fertiges HTML, etwa ein Logo oder eine Skizze; `grund` eine CSS-Fläche. */
export type Kachel = { richtig: boolean; text: string; bild: string; grund?: string };
export const richtigFalsch = (k: Kachel[]) =>
  `<div class="dd">${k.map((e) => `<div class="tile ${e.richtig ? 'y' : 'n'}"><div class="pic"${e.grund ? ` style="background:${esc(e.grund)}"` : ''}>${e.bild}</div><p>${e.richtig ? ICON_RICHTIG : ICON_FALSCH}<span>${esc(e.text)}</span></p></div>`).join('')}</div>`;

/**
 * Tabelle. Zellen sind fertiges HTML (etwa Kopierknöpfe) oder Text; leere Zellen zeigen
 * einen Strich. Die erste Spalte ist Zeilenkopf. Variante `kompakt` bricht Text um.
 */
export function tabelle(spalten: string[] | null, zeilen: Array<[string, ...string[]]>, o: { html?: boolean; variante?: 'standard' | 'kompakt' } = {}) {
  const z = (c: string) => (c === '' ? '<span class="na">–</span>' : o.html ? c : esc(c));
  return `<div class="scroll"><table class="${o.variante ?? 'standard'}">${spalten ? `<thead><tr>${spalten.map((s) => `<th scope="col">${esc(s)}</th>`).join('')}</tr></thead>` : ''}<tbody>${zeilen.map(([k, ...r]) => `<tr><th scope="row">${esc(k)}</th>${r.map((c) => `<td>${z(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

/** Skizzenrahmen: SVG mit Rand, Beschriftung darunter. `maxBreite` in Pixeln. */
export const skizze = (svg: string, beschriftung = '', o: { maxBreite?: number; alt?: string } = {}) =>
  `<figure class="skz"${o.maxBreite ? ` style="max-width:${o.maxBreite}px"` : ''}><div class="fig"${o.alt ? ` role="img" aria-label="${esc(o.alt)}"` : ''}>${svg}</div>${beschriftung ? `<figcaption class="cap">${inline(beschriftung)}</figcaption>` : ''}</figure>`;

/** Mehrere Skizzen nebeneinander. */
export const skizzenreihe = (teile: string[], spalten = 3) => `<div class="skzr" style="--n:${spalten}">${teile.join('')}</div>`;

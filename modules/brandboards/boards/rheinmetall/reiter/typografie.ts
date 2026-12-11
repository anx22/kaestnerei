import { esc, nf } from '../../../src/bausteine/html.ts';
import { kopie } from '../../../src/bausteine/kopie.ts';
import { abschnitt, absatz, raster, spalten, umschalter, werkzeug } from '../../../src/bausteine/layout.ts';
import { fakten } from '../../../src/bausteine/regeln.ts';
import type { Reiter } from '../../../src/board.ts';
import { ELEMENTE, GROESSEN, SCHRIFTEN } from '../daten.ts';
import { headline } from '../rechner.ts';

const formatId = (k: string) => k.toLowerCase().replace(/\s+/g, '-');

const schriftkarten = () => `<div class="rm-fonts">${SCHRIFTEN.map((f) => `<div class="karte"><b>${esc(f.name)}</b>`
  + `<div class="s" style="font-family:${esc(f.familie)},var(--sans)">${f.gewichte.map((w) => `<span style="font-weight:${w}">Aa12</span>`).join(' ')}</div>`
  + `<div>${esc(f.rolle)}</div><div class="cap" style="margin:2px 0 0">${esc(f.schnitte)}</div>${f.probe ? `<span class="tag" data-probe="${esc(f.probe)}">wird geprüft …</span>` : ''}</div>`).join('')}</div>`;

function leiter(format: string) {
  const r = GROESSEN[format]!, mx = Math.max(...r.map((x) => x[0]));
  return `<div class="scroll"><table class="rm-ladder"><thead><tr><th>Element</th><th>Schrift</th><th>Größe / ZAB</th><th>Muster (relativ)</th></tr></thead><tbody>${ELEMENTE.map((e, i) => {
    const [pt, zab] = r[i]!, px = Math.max(12, (pt / mx) * 30), t = `${nf(pt)} / ${nf(zab)} pt`;
    const muster = e.headline ? '<b style="font-weight:900">Kommunikative</b> <span style="font-weight:300">Headline</span>' : 'Corporate Design';
    return `<tr><th scope="row">${esc(e.name)}</th><td>${esc(e.schrift)}</td><td>${kopie(t, e.name)}</td><td class="s"><div class="smp" aria-hidden="true" style="font-size:${px}px;font-weight:${e.gewicht};font-family:${e.headline ? 'var(--din)' : 'var(--meta)'};${e.versal ? 'text-transform:uppercase;' : ''}${e.headline ? 'color:#00406e' : ''}">${muster}</div></td></tr>`;
  }).join('')}</tbody></table></div>`;
}

const HL_START = 'Taking responsibility';

const headlineWerkzeug = () => werkzeug(
  `<h3 style="margin:0">Kommunikative Headline testen</h3><button type="button" class="btn" id="rm-hlcopy" data-copy="${esc(HL_START.toUpperCase())}" data-label="Headline">Headline kopieren</button>`,
  spalten(
    `<div class="f"><label class="l" for="rm-hlt">Text</label><input id="rm-hlt" type="text" value="${esc(HL_START)}"></div>`
      + '<div class="f"><span class="l" id="rm-hlsl">Black am</span><div class="seg" role="group" aria-labelledby="rm-hlsl"><button type="button" data-seite="anfang" aria-pressed="true">Anfang</button><button type="button" data-seite="ende" aria-pressed="false">Ende</button></div></div>'
      + '<div class="f"><label class="l" for="rm-hln">Wörter in Black: <span id="rm-hlnv">1</span> <span id="rm-hlnhint" style="font-weight:400;color:var(--ink2)"></span></label><input id="rm-hln" type="range" min="1" max="1" value="1"></div>'
      + fakten([
        { titel: 'Versal, FF DIN Pro:', text: 'erster oder letzter Teil Black, Rest Light' },
        { titel: 'Höchstens fünf Wörter:', text: 'Richtwert; ein Wort genügt auch' },
        { titel: 'Optional:', text: 'nur wenn Aufmerksamkeit gebraucht wird' },
      ]),
    `<div class="rm-hlprev"><div class="rm-hl" id="rm-hlA"></div></div>${absatz('Im Text: einzeilig, nie umbrochen, RM Dunkelblau. Wortmenge danach wählen.')}`
      + `<div class="rm-hlprev bild" style="margin-top:12px"><div class="rm-hl" id="rm-hlB"></div></div>${absatz('Im Bild: meist Weiß, frei platziert, umbrechen erlaubt.')}<div class="warn" id="rm-hlwarn" role="status"></div>`,
  ),
);

export const typografie: Reiter = {
  id: 'typografie',
  titel: 'Typografie',
  html: ({ wahl }) => {
    const id = wahl('groesse', 'din-a4');
    const format = Object.keys(GROESSEN).find((k) => formatId(k) === id) ?? 'DIN A4';
    return raster(
      abschnitt('', schriftkarten(), { id: 'schriften', hinweis: 'Immer Versalziffern (Lining figures), nie Mediävalziffern. FF Meta Pro und FF DIN Pro sind lizenzpflichtig und nur für Unternehmenspublikationen freigegeben.' }),
      abschnitt('', werkzeug(
        `<h3 style="margin:0">Schriftgrößen</h3>${umschalter('groesse', 'Format', Object.keys(GROESSEN).map((k) => [formatId(k), k.replace('DIN ', '')] as [string, string]), formatId(format))}`,
        leiter(format) + fakten([
          { titel: 'Titel / Headline', text: 'in Black 70 %, alle anderen Elemente Black 100 %.' },
          { titel: 'Auszeichnung', text: 'im Text: Meta Pro Bold Versal, auch in RM Mittelblau.' },
          { titel: 'A4-Details:', text: 'Einlesetext Bold 9,5 / 13 pt · Zitate Normal Italic 9,5 / 13 pt · Bildunterschrift Bold / Normal 7 / 9 pt · Fußnoten Normal Italic 7 / 9 pt · alternative Copytext-Größe 8 / 9 pt.' },
          { titel: 'Aufzählungspunkte', text: 'in RM Mittelblau.' },
        ]) + absatz('ZAB = Zeilenabstand. A4 gilt auch für US Letter. Sonderformate (A5, DIN lang, A6, A7) behalten bis auf den Titel die Größen von DIN A4.'),
      ), { id: 'groessen' }),
      abschnitt('', headlineWerkzeug(), { id: 'headline' }),
    );
  },
  mount(el) {
    // Hausschriften: prüfen, ob sie lokal installiert sind.
    for (const t of el.querySelectorAll<HTMLElement>('[data-probe]')) {
      const nein = () => { t.textContent = 'nicht installiert, Vorschau in Ersatzschrift'; };
      if (!document.fonts) { nein(); continue; }
      document.fonts.load(t.dataset.probe!).then((r) => { if (r.length) { t.className = 'tag ok'; t.textContent = 'lokal installiert'; } else nein(); }).catch(nein);
    }

    const txt = el.querySelector<HTMLInputElement>('#rm-hlt'), n = el.querySelector<HTMLInputElement>('#rm-hln');
    if (!txt || !n) return;
    const a = el.querySelector<HTMLElement>('#rm-hlA')!, b = el.querySelector<HTMLElement>('#rm-hlB')!;
    const knopf = el.querySelector<HTMLButtonElement>('#rm-hlcopy')!;
    let seite: 'anfang' | 'ende' = 'anfang';
    const zeige = () => {
      const h = headline(txt.value, seite, Number(n.value));
      n.max = String(h.maxBlack);
      if (Number(n.value) > h.maxBlack) n.value = String(h.maxBlack);
      n.disabled = !h.waehlbar;
      el.querySelector('#rm-hlnv')!.textContent = String(h.k);
      el.querySelector('#rm-hlnhint')!.textContent = h.waehlbar ? '' : 'Ab drei Wörtern wählbar.';
      const html = seite === 'anfang' ? `<b>${esc(h.black)}</b> <span>${esc(h.light)}</span>` : `<span>${esc(h.light)}</span> <b>${esc(h.black)}</b>`;
      a.innerHTML = html; b.innerHTML = html;
      knopf.disabled = !h.woerter;
      knopf.dataset.copy = txt.value.trim().toUpperCase();
      const m: string[] = [];
      if (!h.woerter) m.push('Text eingeben.');
      if (h.zuLang) m.push(`${h.woerter} Wörter, Richtwert sind höchstens fünf.`);
      if (a.scrollWidth > a.clientWidth + 1) m.push('Passt in dieser Breite nicht einzeilig.');
      el.querySelector('#rm-hlwarn')!.textContent = m.join(' ');
    };
    txt.addEventListener('input', zeige);
    n.addEventListener('input', zeige);
    for (const s of el.querySelectorAll<HTMLElement>('[data-seite]')) s.addEventListener('click', () => {
      seite = s.dataset.seite as 'anfang' | 'ende';
      for (const x of el.querySelectorAll('[data-seite]')) x.setAttribute('aria-pressed', String(x === s));
      zeige();
    });
    zeige();
  },
};

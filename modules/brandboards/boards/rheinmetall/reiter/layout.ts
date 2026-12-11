import { esc, nf } from '../../../src/bausteine/html.ts';
import { abschnitt, absatz, kennwerte, raster, spalten, werkzeug } from '../../../src/bausteine/layout.ts';
import { fakten, skizze, skizzenreihe } from '../../../src/bausteine/regeln.ts';
import type { Reiter } from '../../../src/board.ts';
import { BALKENVORLAGEN } from '../daten.ts';
import { balken } from '../rechner.ts';
import { skizzen } from '../skizzen.ts';

function balkenwerte(lang: number, breit: number, einheit: string) {
  const b = balken(lang, breit), u = ` ${einheit}`;
  return { b, zeilen: [['Höhe', esc(nf(b.hoehe, 2) + u)], ['Dunkelblau', esc(nf(b.dunkel, 1) + u)], ['Mittelblau', esc(nf(b.mittel, 1) + u)]] as Array<[string, string]> };
}

function balkenrechner() {
  const v = BALKENVORLAGEN[0]!, { zeilen } = balkenwerte(v.lang, v.breit, v.einheit);
  return werkzeug(
    `<h3 style="margin:0">Blau-Blauer Balken berechnen</h3><div class="seg" role="group" aria-label="Format">${BALKENVORLAGEN.map((p, i) => `<button type="button" data-balken="${i}" aria-pressed="${i === 0}">${esc(p.name)}</button>`).join('')}</div>`,
    spalten(
      `<div class="grid2" style="--cols:1fr 1fr;gap:16px"><div><label class="l" for="rm-bl">Längste Seite <span id="rm-bu" style="font-weight:400">(${v.einheit})</span></label><input id="rm-bl" type="number" min="1" value="${v.lang}"></div>`
        + `<div><label class="l" for="rm-bw">Balkenbreite</label><input id="rm-bw" type="number" min="1" value="${v.breit}"></div></div>`,
      `<div id="rm-bout">${kennwerte(zeilen)}</div><div class="rm-bpv" id="rm-bpv"><i style="background:#00406e"></i><i style="background:#007ec1"></i></div>`,
    ) + '<div class="warn" id="rm-bwarn" role="status"></div>'
      + absatz('Bei Bedarf, etwa auf Broschüren, Plakaten, Anzeigen und Präsentationen. Höhe 1 % der längsten Formatseite, Teilung im goldenen Schnitt, dunkler Teil links und größer. Bei reinen Textdokumenten am unteren Seitenrand.'),
  );
}

export const layout: Reiter = {
  id: 'layout',
  titel: 'Layout',
  html: ({ board }) => {
    const sk = skizzen(board.logo);
    return raster(
      abschnitt('Anzeige und Plakat', spalten(skizze(sk.anzeige, '', { maxBreite: 360, alt: 'Anzeige: Bild oben, Balken, Text, Markenbereich' }), fakten([
        { marke: '1', titel: 'Bild', text: 'hochwertig, mit Key Visual angereichert; bei Partnerlogos mit Fahne.' },
        { marke: 'B', titel: 'Blau-Blauer Balken', text: 'am unteren Bildrand.' },
        { marke: '2', titel: 'Headline und Text', text: 'linksbündig am Claim. Abstand nach oben = Abstand links.' },
        { marke: '3', titel: 'Markenbereich', text: 'mit Claim links und Logo unten rechts; er bildet den Schutzraum.' },
      ], 'nummern'), 'minmax(0,360px) minmax(0,1fr)'), { id: 'anzeige' }),
      abschnitt('', balkenrechner(), { id: 'balken' }),
      abschnitt('Bildflächen auf Titeln', skizzenreihe(([[1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔']] as const).map(([f, l]) => skizze(sk.bildflaeche(f), `**Bild ${l}**`, { alt: `Bildhöhe ${l}` }))), { breite: 'halb', id: 'bildflaechen' }),
      abschnitt('Fahne für Partnerlogos', spalten(skizze(sk.fahne, '', { alt: 'Fahne oben rechts über dem Bild, drei Logos einspaltig' }), fakten([
        { text: 'Weiß, 85 % Deckkraft, oben am Format' }, { text: 'Verlauf 85 → 0 % ab Oberkante des untersten Logos' }, { text: 'Breite wie die Wortbildmarke' },
        { text: 'Bis 3 Logos einspaltig, ab 4 zweispaltig' }, { text: 'Abstand zum Rand: Mindestschutzraum' },
      ]), 'minmax(0,200px) minmax(0,1fr)'), { breite: 'halb', id: 'fahne' }),
      abschnitt('Kommunikative Headline im Bild', spalten(skizze(sk.headlineImBild, '', { maxBreite: 420, alt: 'Headline mindestens halbe Bildbreite' }),
        absatz('Einzeilig mindestens die **halbe Bildbreite**. Danach darf sie umbrechen, links- oder rechtsbündig stehen. Meist Weiß, sonst RM Dunkelblau oder Schwarz.', 'txt'), 'minmax(0,420px) minmax(0,1fr)'), { id: 'headline-im-bild' }),
    );
  },
  mount(el) {
    const lang = el.querySelector<HTMLInputElement>('#rm-bl'), breit = el.querySelector<HTMLInputElement>('#rm-bw');
    if (!lang || !breit) return;
    let einheit: string = BALKENVORLAGEN[0]!.einheit;
    const knoepfe = [...el.querySelectorAll<HTMLElement>('[data-balken]')];
    const rechne = () => {
      const { b, zeilen } = balkenwerte(Math.max(0, Number(lang.value) || 0), Math.max(0, Number(breit.value) || 0), einheit);
      el.querySelector('#rm-bout')!.innerHTML = kennwerte(zeilen);
      el.querySelector<HTMLElement>('#rm-bpv')!.style.gridTemplateColumns = `${b.dunkel}fr ${b.mittel}fr`;
      el.querySelector('#rm-bu')!.textContent = `(${einheit})`;
      el.querySelector('#rm-bwarn')!.textContent = b.zuBreit ? 'Balkenbreite ist größer als die längste Seite.' : '';
    };
    for (const k of knoepfe) k.addEventListener('click', () => {
      const v = BALKENVORLAGEN[Number(k.dataset.balken)]!;
      einheit = v.einheit; lang.value = String(v.lang); breit.value = String(v.breit);
      for (const x of knoepfe) x.setAttribute('aria-pressed', String(x === k));
      rechne();
    });
    const frei = () => {
      const i = BALKENVORLAGEN.findIndex((v) => v.lang === Number(lang.value) && v.breit === Number(breit.value));
      for (const x of knoepfe) x.setAttribute('aria-pressed', String(Number(x.dataset.balken) === i));
      rechne();
    };
    lang.addEventListener('input', frei);
    breit.addEventListener('input', frei);
    rechne();
  },
};

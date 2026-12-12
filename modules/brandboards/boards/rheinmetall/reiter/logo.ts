import { esc, nf } from '../../../src/bausteine/html.ts';
import { kopie } from '../../../src/bausteine/kopie.ts';
import { abschnitt, absatz, kennwerte, mehr, merkkasten, raster, spalten, umschalter, werkzeug } from '../../../src/bausteine/layout.ts';
import { logo, schutzraumSkizze } from '../../../src/bausteine/logo.ts';
import { fakten, richtigFalsch, skizze, tabelle } from '../../../src/bausteine/regeln.ts';
import { EXPORT_BAU, type Logo, type Reiter } from '../../../src/board.ts';
import { LOGODATEIEN, LOGOFORMATE, LOGOORDNER, type Seitenformat } from '../daten.ts';
import { LOGO_SVG } from '../logo-svg.ts';
import { claimbreite, logoMasse, SCHUTZRAUM } from '../rechner.ts';
import { skizzen } from '../skizzen.ts';

const EIGEN = 'eigene-breite';
const mm = (v: number) => `${nf(v)} mm`;
const paar = (p: [number, number]) => `${nf(p[0])} / ${nf(p[1])} mm`;

/** Kennwerte für ein Format oder eine eigene Breite. */
export function logoZeilen(f: Seitenformat | null, breite: number): Array<[string, string]> {
  const m = logoMasse(f ? f.logo : breite);
  const z: Array<[string, string]> = [
    ['Logobreite', mm(m.breite)], ['Logohöhe', `≈ ${mm(m.hoehe)}`],
    ['Schutzraum seitlich', paar(m.seitlich)], ['über Grundlinie', paar(m.oben)], ['unter Grundlinie', paar(m.unten)],
  ];
  if (f) z.push(['Claimbreite', `${f.claim} mm${f.zweizeilig ? ', zweizeilig' : ''}`], ['Rand links / rechts', `${f.rand[0]} / ${f.rand[1]} mm`], ['Rand unten bis Grundlinie', `${f.rand[2]} mm`]);
  else z.push(['Claimbreite', `≈ ${mm(claimbreite(m.breite))}`]);
  return z.map(([k, v]) => [k, esc(v)]);
}

function notiz(f: Seitenformat | null) {
  if (!f) return 'Schutzraum jeweils optimal / minimal. Schutzraum und Claim skalieren mit dem Logo (Claim ≈ 1,36 × Logobreite). Ränder für eigene Formate nennt das Manual nicht.';
  if (f.name.startsWith('DIN lang')) return 'Bei DIN lang unterscheiden sich hoch und quer in Rändern und Claim. Die Skizze im Manual bemaßt quer mit 8 mm, der Text nennt 12 mm.';
  return `Schutzraum jeweils optimal / minimal. ${f.id === 'din-a4' ? 'A4-Werte gelten auch für A4 quer und US Letter. ' : ''}Der Abstand zwischen Logo und Claim ist flexibel. Ausnahme: Dokumente aus Word, etwa der Briefbogen.`;
}

const kacheln = (L: Logo) => richtigFalsch([
  { richtig: true, bild: logo(L), text: 'Farbig auf hellem Grund' },
  { richtig: true, bild: logo(L), text: 'Ausnahme: metallischer Grund', grund: 'linear-gradient(135deg,#c9cdd2,#f1f2f4 45%,#aeb3b9)' },
  { richtig: true, bild: logo(L), text: 'Bild- und Wortmarke immer zusammen' },
  { richtig: false, bild: `<div style="width:150px">${logo(L)}<div style="font:700 11px var(--sans);color:#3e3d40;margin:2px 0 0 26%;letter-spacing:.05em">MARKETING</div></div>`, text: 'Keine Zusätze, Zeilen, fremden Schriften' },
  { richtig: false, bild: logo(L, { verzerrt: true, stil: 'width:170px;height:34px' }), text: 'Nicht verzerren' },
  { richtig: false, bild: logo(L, { teil: 'bildmarke', stil: 'width:34px;height:48px' }), text: 'Bildmarke allein nur mit Freigabe' },
  { richtig: false, bild: logo(L), text: 'Farbig nicht auf bunten Grund', grund: '#f7a800' },
  { richtig: false, bild: logo(L), text: 'Farbig oder grau nie auf ein Bild; Lineart nur bei guter Erkennbarkeit', grund: 'linear-gradient(180deg,#7fa3c0,#c9d6df 55%,#6b6a5e 56%,#4b4a40)' },
]);

export const logoReiter: Reiter = {
  id: 'logo',
  titel: 'Logo',
  html: ({ board, wahl, export: exp }) => {
    const L = board.logo, sk = skizzen(L);
    const id = wahl('logo', 'din-a4');
    const f = LOGOFORMATE.find((x) => x.id === id) ?? null;
    const seite = f
      ? sk.seite(f.name, f.seite[0], f.seite[1], f.logo, f.claim, f.rand[0], f.rand[1], f.rand[2], f.zweizeilig)
      : '<svg viewBox="0 0 100 141" role="img" aria-label="Eigene Breite ohne Seitenformat"><rect x=".5" y=".5" width="99" height="140" fill="#fff" stroke="#c6c6c6" stroke-dasharray="3 3"/></svg>';
    const eingabe = f ? '' : '<div class="f" style="max-width:240px"><label class="l" for="rm-lw">Logobreite in mm</label><input id="rm-lw" type="number" min="5" max="5000" value="50" aria-describedby="rm-lwerr"><div class="warn" id="rm-lwerr" role="status"></div></div>';
    const tool = werkzeug(
      `<h3>Logo im Format</h3>${kopie(LOGO_SVG, 'SVG-Code', { variante: 'knopf', anzeige: 'SVG-Code kopieren', id: 'logo-svg' })}`,
      `<div class="rm-wahl">${umschalter('logo', 'Format', [...LOGOFORMATE.map((x) => [x.id, x.name] as [string, string]), [EIGEN, 'Eigene Breite']], f ? f.id : EIGEN)}</div>`
        + `${eingabe}<div class="rm-lout">${kennwerte(logoZeilen(f, 50), 'k4')}</div>`
        + `<div class="rm-logoskz"><div>${skizze(seite, 'Position: unten rechts als Abbinder, Claim links auf gleicher Grundlinie.', { maxBreite: 220 })}</div>`
        + `<div>${skizze(schutzraumSkizze(L, SCHUTZRAUM), '**– – –** optimal · **·····** minimal. Seitlich 20 / 10 % der Logobreite, Höhe ab der Grundlinie (rot): oben 40 / 30 %, unten 25 / 15 %.', { maxBreite: 400 })}`
        + `${absatz(notiz(f), 'txt sec')}</div></div>`,
    );
    return raster(
      abschnitt('', tool, { id: 'logo-format' }),
      abschnitt('Richtig und falsch', kacheln(L), { id: 'richtig-falsch' }),
      abschnitt('Varianten', fakten([
        { titel: 'Farbig', text: 'Standard, bevorzugt auf hellem Grund.' },
        { titel: 'Lineart', text: 'Wenn Farbe nicht geht, etwa auf Werbemitteln und Produkten. Negativ auf dunklen Blau- und Grautönen der Palette.' },
        { titel: 'Graustufen', text: 'Nur in Druckwerken ohne Farbdruck: 30, 70, 90 % Schwarz.' },
      ], 'karten') + merkkasten('**Freigabe durch das Corporate Design-Team** (Rheinmetall Corporate Communications) nötig für Joint-Venture-Logos, die Bildmarke allein und das Logo auf mehrfarbigen Gründen oder Bildern. Bei Lineart auf Bildern ist das Manual uneinheitlich, im Zweifel anfragen. Auf Beschilderung kein gestürztes oder vertikales Logo.'), { id: 'varianten' }),
      EXPORT_BAU || exp ? '' : abschnitt('', mehr('Logodateien im Markenordner', tabelle(null, LOGODATEIEN.map(([d, t]) => [t, kopie(LOGOORDNER + d.split(' / ')[0]!, 'Pfad', { anzeige: d })]), { html: true })), { id: 'logodateien' }),
    );
  },
  mount(el) {
    const input = el.querySelector<HTMLInputElement>('#rm-lw');
    if (!input) return;
    const out = el.querySelector<HTMLElement>('.rm-lout')!, err = el.querySelector<HTMLElement>('#rm-lwerr')!;
    input.addEventListener('input', () => {
      const roh = Number(input.value), falsch = !(roh >= 5 && roh <= 5000);
      input.setAttribute('aria-invalid', String(falsch));
      err.textContent = falsch ? 'Bitte eine Breite zwischen 5 und 5000 mm eingeben.' : '';
      out.innerHTML = kennwerte(logoZeilen(null, Math.min(5000, Math.max(5, roh || 50))), 'k4');
    });
  },
};

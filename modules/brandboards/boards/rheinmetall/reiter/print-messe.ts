import { kopie } from '../../../src/bausteine/kopie.ts';
import { abschnitt, raster } from '../../../src/bausteine/layout.ts';
import { skizze, tabelle } from '../../../src/bausteine/regeln.ts';
import type { Reiter } from '../../../src/board.ts';
import { BESCHILDERUNG, MATERIAL, PAPIER } from '../daten.ts';
import { skizzen } from '../skizzen.ts';

/** Kennung eines 3M-Werts in der Beschilderung, für Suche und Adresse. */
export const schildId = (zeile: number, spalte: number) => `schild-${zeile}-${spalte}`;

export const printMesse: Reiter = {
  id: 'print-messe',
  titel: 'Print und Messe',
  html: ({ board }) => {
    const sk = skizzen(board.logo);
    return raster(
      abschnitt('Papier', tabelle(null, PAPIER, { variante: 'kompakt' }), { breite: 'halb', id: 'papier', hinweis: 'Kein glänzend gestrichenes Papier. Ersatz nur mit ähnlicher Anmutung.' }),
      abschnitt('Messestand', skizze(sk.messe, '', { alt: 'Messestand: hohe weiße Wände, Logo oben, Banner am Rigg' }), {
        breite: 'halb', id: 'messestand',
        hinweis: 'Hell, offen, klar. Hohe Wände über 240–275 cm, Logo oben links oder rechts, Größe inklusive Schutzraum an die Fläche angepasst. Farbig grundsätzlich auf Weiß; nur in Ausnahmefällen auf Bild oder dunkler Wand als Outline in Schwarz oder Weiß. Weißflächen bei Bedarf mit der Key-Visual-Version mit schwarzem Netzwerk.',
      }),
      abschnitt('Beschilderung', tabelle(['Element', 'Pylon und Außenanlagen', 'Gebäude, unbeleuchtet'],
        BESCHILDERUNG.map(([k, ...w], i) => [k, ...w.map((v, j) => (v ? kopie(v, k, { id: schildId(i, j) }) : ''))] as [string, ...string[]]), { html: true }), {
        id: 'beschilderung',
        hinweis: 'Texte immer deutsch und englisch; unterschiedliche Textgrößen im Verhältnis 1:2. Verkehrszeichen Rot 3M 100-176, Schwarz 3M 100-12. Kein gestürztes oder vertikales Logo.',
      }),
      abschnitt('Licht', skizze(sk.licht, '', { alt: 'Farbtemperaturen: 3200 K warm, 4200 K Raum, 5500 bis 6000 K kühl' }), { breite: 'halb', id: 'licht', hinweis: 'Leuchten höchstens 30° neigen, Farbwiedergabe mindestens CRI 85, bevorzugt LED.' }),
      abschnitt('Materialien', tabelle(null, MATERIAL, { variante: 'kompakt' }), { breite: 'halb', id: 'materialien' }),
    );
  },
};

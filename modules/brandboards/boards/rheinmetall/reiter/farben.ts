import { farbexportKnoepfe, farbstreifen, farbtabelle, formatumschalter } from '../../../src/bausteine/farben.ts';
import { abschnitt, mehr, raster } from '../../../src/bausteine/layout.ts';
import type { Reiter } from '../../../src/board.ts';
import { ABTOENUNGEN, PRIMAER, SEKUNDAER } from '../daten.ts';

const anteil = '<div class="rm-ratio"><div style="flex:60;background:#fff;border-right:1px solid var(--line)">Weiß ca. 60 %</div><div style="flex:40;background:repeating-linear-gradient(135deg,#f4f6f8 0 8px,#fff 8px 16px);color:var(--ink2)">Rest offen</div></div>';

export const farben: Reiter = {
  id: 'farben',
  titel: 'Farben',
  html: ({ board, format, export: exp }) => formatumschalter(board.formate, format) + raster(
    abschnitt('Primärfarben und Wortmarke', farbstreifen(PRIMAER, format, 'gross', 4), { untertitel: 'Logofarben, nie verändern', id: 'primaer' }),
    abschnitt('Sekundärfarben', farbstreifen(SEKUNDAER, format, 'klein', 5), { untertitel: 'für Akzente, etwa in Tabellen oder Grafiken', id: 'sekundaer' }),
    abschnitt('Abtönungen', farbstreifen(ABTOENUNGEN, format, 'klein', 5), {
      breite: 'zwei-drittel', id: 'abtoenungen',
      hinweis: exp ? 'Das Graustufenlogo nutzt 30, 70 und 90 %.' : '10–70 %: Bildschirmwerte aus den Feldern der Farbtafel Farben_RH gemessen, nicht im Manual. 90 % wie RM Wortmarke. Das Graustufenlogo nutzt 30, 70 und 90 %.',
    }),
    abschnitt('Farbanteil am Messestand', anteil, {
      breite: 'drittel', id: 'messeanteil',
      hinweis: 'Regel für Messen und Events: Blau, Blau und Grau in der Regel nur als Logo oder Balken, also kleine Flächen. Das genaue Verhältnis ist noch nicht festgelegt. Standwände Verkehrsweiß RAL 9016.',
    }),
    abschnitt('Export', farbexportKnoepfe(), { id: 'export' }),
    abschnitt('', mehr('Alle Werte als Tabelle', farbtabelle([...PRIMAER, ...SEKUNDAER, ...ABTOENUNGEN], board.formate))),
  ),
};

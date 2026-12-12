import { abschnitt, kennwerte, raster } from '../../../src/bausteine/layout.ts';
import { fakten, skizze, skizzenreihe } from '../../../src/bausteine/regeln.ts';
import type { Reiter } from '../../../src/board.ts';
import { skizzen } from '../skizzen.ts';

const ablauf = '<div class="rm-tl"><div style="flex:1.2;background:#00406e;color:#fff"><b>Intro</b><span>mindestens ein Titel</span></div><div style="flex:1.2;background:#e6e6e6"><b>Tonhinweis</b><span>nur ohne Musik, ≥&nbsp;2&nbsp;s</span></div><div style="flex:3;background:#f2f2f2"><b>Inhalt</b><span>mit Hintergrundsound</span></div><div style="flex:1.4;background:#007ec1;color:#fff"><b>Outro</b><span>Logo und Claim</span></div></div>';

export const screen: Reiter = {
  id: 'screen',
  titel: 'Screen und Video',
  html: ({ board }) => raster(
    abschnitt('', kennwerte([['Format', '16:9'], ['Auflösung', '1080p oder 4K'], ['Schrift', 'DIN Pro Black / Light'], ['Ton', 'mindestens Hintergrund&shy;sound'], ['Untertitel', 'Englisch, wenn Original nicht englisch']], 'wort'), { id: 'video-format' }),
    abschnitt('', skizzenreihe(skizzen(board.logo).screen.map(([svg, text]) => skizze(svg, text, { alt: text }))), { id: 'video-regeln' }),
    abschnitt('Ablauf', ablauf, { id: 'ablauf' }),
    abschnitt('', fakten([
      { titel: 'Nur das Rheinmetall-Logo', text: 'als Firmenname, in der Grundform ohne Zusatzzeilen. Frühere Firmennamen, Segmente, Strukturen, Produktnamen und Marken werden nicht genannt. Abweichungen wie Joint-Venture- oder Produktlogos genehmigt das Corporate Design-Team.' },
      { titel: 'Social Media', text: 'darf Auflösung und Format anpassen.' },
      { titel: 'Video passt nicht zu den Regeln?', text: 'Unterstützung bei Bearbeitung oder Neudreh über das Multimedia-Team von Rheinmetall.' },
      { titel: 'Key Visual', text: 'ist auch in Animationen und interaktiven Exponaten mit allen Freiheiten nutzbar.' },
    ]), { id: 'video-hinweise' }),
  ),
};

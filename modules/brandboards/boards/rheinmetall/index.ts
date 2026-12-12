import { farbfunde } from '../../src/bausteine/farben.ts';
import type { Board, Fund } from '../../src/board.ts';
import { ABTOENUNGEN, BESCHILDERUNG, FONT_FACES, FORMATE, PRIMAER, SEKUNDAER } from './daten.ts';
import { BILDMARKE_SVG, LOGO_SVG } from './logo-svg.ts';
import { claim } from './reiter/claim.ts';
import { farben } from './reiter/farben.ts';
import { keyVisual } from './reiter/key-visual.ts';
import { layout } from './reiter/layout.ts';
import { logoReiter } from './reiter/logo.ts';
import { printMesse, schildId } from './reiter/print-messe.ts';
import { screen } from './reiter/screen.ts';
import { typografie } from './reiter/typografie.ts';

/** Regeln für die Suche: Reiter, Sprungziel, Titel, Suchtext. */
const REGELN: Array<[string, string, string, string]> = [
  ['farben', 'primaer', 'Primärfarben nie verändern', 'Logofarben, Werte dürfen auf keinen Fall verändert werden'],
  ['farben', 'sekundaer', 'Sekundärfarben', 'nur für Akzente, zum Beispiel in Tabellen oder Grafiken'],
  ['farben', 'tiefschwarz', 'Tiefschwarz', 'CMYK 60/40/40/100 nur im 4C-Druck für sehr dunkles Schwarz'],
  ['farben', 'messeanteil', 'Weiß am Messestand', 'ca. 60 %, Blau/Blau/Grau nur als Logo oder Balken, Standwände RAL 9016'],
  ['logo', 'logo-format', 'Schutzraum', 'seitlich optimal 20 %, minimal 10 % der Logobreite; Höhe ab Grundlinie oben 40 / 30 %, unten 25 / 15 %'],
  ['logo', 'logo-format', 'Logo im Format', 'A4 50 mm, A5 40 mm, A3 70 mm, A2 100 mm, DIN lang 40 mm'],
  ['logo', 'logo-format', 'Position Print', 'immer unten rechts als Abbinder, Ausnahme Word-Dokumente wie Briefbogen'],
  ['logo', 'varianten', 'Lineart', 'wenn farbig nicht geht, auf Bildern, Werbemitteln, Produkten; negativ auf dunklem Blau oder Grau'],
  ['logo', 'varianten', 'Graustufen', 'nur Druck ohne Farbe, 30 70 90 % Schwarz'],
  ['logo', 'richtig-falsch', 'Keine Zusätze', 'keine Endorsements, Zeilen oder fremden Schriften am Logo, Ausnahme Joint Ventures'],
  ['logo', 'richtig-falsch', 'Nicht verzerren', 'Logo nie strecken oder stauchen'],
  ['logo', 'richtig-falsch', 'Bildmarke allein', 'nur mit Freigabe des Corporate Design-Teams'],
  ['logo', 'richtig-falsch', 'Nicht auf Bild', 'farbiges oder Graustufenlogo nie auf ein Bild, nicht auf bunten Grund'],
  ['logo', 'richtig-falsch', 'Metallischer Grund', 'farbiges Logo in Ausnahmefällen erlaubt'],
  ['logo', 'logodateien', 'Logodateien', 'SVG EPS 4c positiv Lineart negativ Markenordner'],
  ['typografie', 'schriften', 'Versalziffern', 'immer Lining figures, keine Mediävalziffern'],
  ['typografie', 'schriften', 'Hausschrift FF Meta Pro', 'Text, Normal Italic Bold'],
  ['typografie', 'schriften', 'FF DIN Pro', 'kommunikative Headline Black und Light, Video'],
  ['typografie', 'schriften', 'Noto Sans', 'Onlineschrift und Ersatz für Arabisch, Chinesisch'],
  ['typografie', 'schriften', 'Calibri', 'Office-Anwendungen'],
  ['typografie', 'headline', 'Kommunikative Headline', 'Versal, erster oder letzter Teil Black, Richtwert höchstens fünf Wörter, im Text einzeilig RM Dunkelblau'],
  ['typografie', 'groessen', 'Schriftgrößen', 'Titel Subhead Copytext je Format A4 A3 A2 A1 A0'],
  ['claim', 'claim', 'Claim', 'Taking responsibility in a changing world, links neben dem Logo, Versalhöhe halb, zweizeilig, entfällt'],
  ['layout', 'balken', 'Blau-Blauer Balken', '1 % der längsten Seite, goldener Schnitt, unten am Bild'],
  ['layout', 'anzeige', 'Anzeige Plakat', 'Bild, Headline linksbündig am Claim, Markenbereich'],
  ['layout', 'bildflaechen', 'Bildflächen', 'ein Drittel, Hälfte, zwei Drittel'],
  ['layout', 'fahne', 'Fahne Partnerlogos', 'weiß 85 %, Verlauf, zweispaltig ab 4 Logos'],
  ['layout', 'headline-im-bild', 'Headline im Bild', 'mindestens halbe Bildbreite'],
  ['screen', 'video-format', 'Video Format', '16:9, Full HD 1080p oder 4K'],
  ['screen', 'ablauf', 'Ton', 'mindestens Hintergrundsoundtrack, sonst direkt nach dem Intro Hinweis Dieses Video hat keinen Ton, mindestens 2 Sekunden'],
  ['screen', 'video-regeln', 'Ecklogo', 'oben rechts, farbig auf weißem Verlauf 80 % oder Lineart negativ auf schwarzem Verlauf 80 %'],
  ['screen', 'video-regeln', 'Untertitel', 'englisch, Leiste unten'],
  ['screen', 'video-regeln', 'Namenseinblendung', 'zwei Zeilen, links'],
  ['screen', 'ablauf', 'Intro Outro', 'Intro mit Titel, Outro mit Logo und Claim'],
  ['screen', 'video-regeln', 'Infotext', 'zentrierte Box, reduzierte Deckkraft, mindestens 10 px Abstand'],
  ['key-visual', 'ebenen', 'Key Visual Ebenen', 'Basisebene, Tech Layer, Data Crystal'],
  ['key-visual', 'crystal-regeln', 'Key Visual nicht drehen', 'nicht rotieren, spiegeln, strecken, stauchen'],
  ['key-visual', 'ebenen', 'Data Crystal', 'mindestens einer pro Medium, keine Zuordnung zu Organisationen'],
  ['print-messe', 'papier', 'Papier', 'Inapa Infinity Silk, Zeta Diamant, Grammaturen'],
  ['print-messe', 'beschilderung', 'Beschilderung', '3M-Folien für Pylon und Gebäude, zweisprachig, Textgrößen 1:2'],
  ['print-messe', 'licht', 'Licht', '4200 K Raum, 3200 K warm, 5500–6000 K kühl, CRI 85, 30°'],
  ['print-messe', 'materialien', 'Messe Materialien', 'RAL 7016 Nischen, RAL 9006 Sockel, Dibond'],
  ['print-messe', 'messestand', 'Messelogo', '3D PE-Schaum Acryl oder 2D Folie, oben links oder rechts'],
];

const SPALTEN = ['Pylon und Außenanlagen', 'Gebäude, unbeleuchtet'];

const suche: Fund[] = [
  ...farbfunde([...PRIMAER, ...SEKUNDAER, ...ABTOENUNGEN], 'farben'),
  // Die Logodateien liegen im Markenordner; den Abschnitt lässt der Export weg.
  ...REGELN.map(([reiter, ziel, titel, text]) => ({ reiter, ziel, titel, text, intern: ziel === 'logodateien' })),
  ...BESCHILDERUNG.flatMap(([k, ...w], i) => w.flatMap((v, j) => (v ? [{ reiter: 'print-messe', ziel: schildId(i, j), titel: `Beschilderung ${k} · ${SPALTEN[j]}`, wert: v }] : []))),
];

/** Gestaltung, die nur dieses Board braucht: Hausschriften und die Sonderteile der Reiter. */
const STIL = `${FONT_FACES}
.bb{--din:"RM DIN","Noto Sans",system-ui,sans-serif;--meta:"RM Meta","Noto Sans",system-ui,sans-serif}
.rm-ratio{display:flex;height:56px;border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.rm-ratio div{display:flex;align-items:center;padding:0 14px;white-space:nowrap;overflow:hidden}
.rm-fonts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.rm-fonts .s{font-size:32px;line-height:1.1;margin:10px 0 8px;white-space:nowrap;overflow:hidden}
.rm-fonts .cap{margin:0}
.rm-fonts .probe{color:var(--ink2);margin-top:10px;line-height:1.35}
.rm-fonts .probe:empty{display:none}
.rm-wahl{margin-bottom:16px}
.rm-logoskz{display:grid;grid-template-columns:minmax(0,220px) minmax(0,400px);gap:32px;align-items:start;margin-top:24px}
.rm-logoskz .txt{margin-top:16px}
.rm-ladder td.s{min-width:200px;white-space:normal}
.rm-ladder td:nth-child(3){white-space:normal;min-width:180px}
.rm-ladder .smp{line-height:1.05;color:var(--ink)}
.rm-hlprev{padding:24px;border-radius:14px;overflow:hidden;background:#fff}
.rm-hlprev.bild{background:#00406e;margin-top:16px}
.rm-hl{font-family:var(--din);text-transform:uppercase;font-size:clamp(22px,2.6vw,34px);line-height:1.08;color:#00406e;white-space:nowrap;overflow:hidden}
.rm-hlprev.bild .rm-hl{color:#fff;white-space:normal}
.rm-hl b{font-weight:900}.rm-hl span{font-weight:300}
.rm-knoepfe{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.rm-claimbox{border:1px solid var(--line);border-radius:16px;padding:clamp(16px,4vw,40px);display:flex;align-items:flex-end;overflow:hidden}
.rm-claimtxt{font-family:var(--meta);text-transform:uppercase;letter-spacing:.02em;line-height:1;white-space:nowrap}
.rm-claimtxt b{color:#007ec1;font-weight:700}.rm-claimtxt span{color:#3e3d40;font-weight:400}
.rm-claimlogo{flex:none;margin-left:auto}
.rm-bpv{margin-top:12px;display:grid;height:14px;border-radius:4px;overflow:hidden;grid-template-columns:61.8fr 38.2fr}
.rm-tl{display:flex;flex-wrap:wrap;gap:6px}.rm-tl div{padding:12px 16px;min-width:140px;border-radius:12px}.rm-tl b{display:block}.rm-tl span{opacity:.86}
@media(max-width:1000px){.rm-fonts{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:700px){.rm-logoskz{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){.rm-fonts{grid-template-columns:minmax(0,1fr)}}`;

const board: Board = {
  slug: 'rheinmetall',
  name: 'Rheinmetall',
  akzent: '#007EC1',
  kopffarbe: '#00406E',
  band: [['#00406E', 61.8], ['#007EC1', 38.2]],
  formate: FORMATE,
  logo: { svg: LOGO_SVG, zuschnitt: '14.1 14.1 184.4 50.8', bildmarke: { svg: BILDMARKE_SVG, zuschnitt: '14.1 14.1 35.6 50.8' }, grundlinie: 41.4 },
  stil: STIL,
  farben: [...PRIMAER, ...SEKUNDAER],
  hauptfarben: ['#00406E', '#007EC1', '#3E3D40'],
  reiter: [farben, logoReiter, typografie, claim, layout, screen, keyVisual, printMesse],
  suche,
};

export default board;

import type { Farbe } from '../../src/bausteine/farben.ts';

/**
 * Werte aus dem Rheinmetall Corporate Design Manual 06/2024. Wo die Farbtafeln
 * `Farben.JPG` und `Farben_RH.JPG` etwas anderes nennen, gilt das Manual; die
 * andere Angabe steht als Hinweis am Wert.
 */
export const FORMATE = ['HEX', 'RGB', 'CMYK', 'Pantone', 'RAL', 'Garn', 'Folie 3M'];

export const PRIMAER: Farbe[] = [
  { id: 'mittelblau', name: 'RM Mittelblau', werte: { HEX: '#007EC1', RGB: '0, 126, 193', CMYK: '91 / 38 / 0 / 0', Pantone: 'Pantone 2383 C', RAL: 'RAL 5015', Garn: 'Polyneon 1733', 'Folie 3M': '3M 3630-127' },
    hinweise: { HEX: 'Farbtafeln: #007EC0', Pantone: 'Farbtafel RH: 2143 C/U', RAL: 'Farbtafel RH: RAL 250 50 40' }, verwendung: 'Bildmarke, heller Balkenteil, Claim fett' },
  { id: 'dunkelblau', name: 'RM Dunkelblau', werte: { HEX: '#00406E', RGB: '0, 64, 110', CMYK: '93 / 61 / 9 / 42', Pantone: 'Pantone 2140 C', RAL: 'RAL 5003', Garn: 'Polyneon 1764', 'Folie 3M': '3M 3630-137' },
    hinweise: { RAL: 'Farbtafel RH: RAL 5000' }, verwendung: 'Bildmarke, dunkler Balkenteil, Headline im Text' },
  { id: 'schattenblau', name: 'RM Schattenblau', werte: { HEX: '#000824', RGB: '0, 8, 36', CMYK: '93 / 61 / 9 / 71', Pantone: 'Pantone 539 C', RAL: 'RAL 5011', Garn: 'Polyneon 1844', 'Folie 3M': '3M 100-27' },
    hinweise: { CMYK: 'Farbtafeln: 93 / 61 / 9 / 82' }, verwendung: 'Logofarbe' },
  { id: 'wortmarke', name: 'RM Wortmarke', werte: { HEX: '#3E3D40', RGB: '62, 61, 64', CMYK: '0 / 0 / 0 / 90', Pantone: 'Pantone Cool Grey 11', RAL: 'RAL 7016', Garn: 'Polyneon 1614' },
    verwendung: 'Schrift im Logo, Claim normal' },
];

export const SEKUNDAER: Farbe[] = [
  { id: 'gelb', name: 'R 03 Gelb', werte: { HEX: '#FFCC00', RGB: '255, 204, 0', CMYK: '0 / 20 / 100 / 0', Pantone: 'Pantone 129', RAL: 'RAL 1018' } },
  { id: 'orange', name: 'R 04 Orange', werte: { HEX: '#F7A800', RGB: '247, 166, 0', CMYK: '0 / 40 / 100 / 0', Pantone: 'Pantone 130', RAL: 'RAL 2008' },
    hinweise: { RGB: 'RGB und HEX passen im Manual nicht zueinander; Farbtafel RH: 246, 168, 0', HEX: 'Farbtafel RH: #F6A800' } },
  { id: 'rot', name: 'R 05 Rot', werte: { HEX: '#D10019', RGB: '209, 0, 25', CMYK: '0 / 100 / 100 / 0', Pantone: 'Pantone 7620', RAL: 'RAL 3000' },
    hinweise: { CMYK: 'Farbtafel RH: 0 / 100 / 100 / 10' } },
  { id: 'lila', name: 'R 06 Lila', werte: { HEX: '#6D2466', RGB: '109, 36, 102', CMYK: '70 / 0 / 30 / 0', Pantone: 'Pantone 520', RAL: 'RAL 4008' },
    hinweise: { CMYK: 'Manualwert ergibt Türkis; Farbtafel RH: 70 / 100 / 30 / 0' } },
  { id: 'hellblau', name: 'R 07 Hellblau', werte: { HEX: '#43B0E0', RGB: '67, 176, 224', CMYK: '63 / 11 / 0 / 0', Pantone: 'Pantone 2190', RAL: 'RAL 5012' },
    hinweise: { CMYK: 'Farbtafel RH: 68 / 11 / 0 / 0', HEX: 'Farbtafel RH: #40B0E0' } },
  { id: 'hellgruen', name: 'R 08 Hellgrün', werte: { HEX: '#B1C800', RGB: '177, 200, 0', CMYK: '40 / 0 / 100 / 0', Pantone: 'Pantone 2301', RAL: 'RAL 6018' } },
  { id: 'gruen', name: 'R 09 Grün', werte: { HEX: '#44A12B', RGB: '68, 161, 43', CMYK: '75 / 5 / 100 / 0', Pantone: 'Pantone 7738', RAL: 'RAL 6029' },
    hinweise: { CMYK: 'Farbtafel RH: 75 / 0 / 100 / 0' } },
  { id: 'braun', name: 'R 10 Braun', werte: { HEX: '#6E483D', RGB: '110, 72, 61', CMYK: '45 / 65 / 65 / 40', Pantone: 'Pantone 7532', RAL: 'RAL 8017' } },
  { id: 'hellgrau-warm', name: 'R 11 Hellgrau warm', werte: { HEX: '#B4A59C', RGB: '180, 165, 156', CMYK: '35 / 35 / 35 / 0', Pantone: 'Pantone 2331', RAL: 'RAL 7036' },
    hinweise: { RAL: 'Farbtafel RH: RAL 1736' } },
  { id: 'tiefschwarz', name: 'R 12 Tiefschwarz', werte: { CMYK: '60 / 40 / 40 / 100' }, flaeche: '#0a0a0a', nur: 'nur 4C-Druck' },
];

/** 10–70 %: Bildschirmwerte aus der Farbtafel Farben_RH gemessen. 90 % wie RM Wortmarke. */
export const ABTOENUNGEN: Farbe[] = ([[10, '#ECECEC', '236, 236, 236'], [30, '#C6C6C6', '198, 198, 198'], [50, '#9D9D9D', '157, 157, 157'], [70, '#6F6F6F', '111, 111, 111'], [90, '#3E3D40', '62, 61, 64']] as const)
  .map(([k, hex, rgb]) => ({ id: `schwarz-${k}`, name: `${k} % Schwarz`, werte: { HEX: hex, RGB: rgb, CMYK: `0 / 0 / 0 / ${k}` } }));

/** Logo im Format: Seitenmaße, Logobreite, Claimbreite, Ränder links, rechts, unten bis Grundlinie, alles in mm. */
export type Seitenformat = { id: string; name: string; seite: [number, number]; logo: number; claim: number; rand: [number, number, number]; zweizeilig?: boolean };
export const LOGOFORMATE: Seitenformat[] = [
  { id: 'din-a4', name: 'DIN A4', seite: [210, 297], logo: 50, claim: 68, rand: [18, 18, 14] },
  { id: 'din-a5', name: 'DIN A5', seite: [148, 210], logo: 40, claim: 54, rand: [12, 12, 10] },
  { id: 'din-lang-hoch', name: 'DIN lang hoch', seite: [99, 210], logo: 40, claim: 28, rand: [8, 8, 10], zweizeilig: true },
  { id: 'din-lang-quer', name: 'DIN lang quer', seite: [210, 99], logo: 40, claim: 54, rand: [12, 12, 10] },
  { id: 'din-a3', name: 'DIN A3', seite: [297, 420], logo: 70, claim: 95, rand: [25, 25, 18] },
  { id: 'din-a2', name: 'DIN A2', seite: [420, 594], logo: 100, claim: 136, rand: [34, 34, 25] },
];

/** Schriftgrößen je Format in pt (Größe, Zeilenabstand); Reihenfolge wie `ELEMENTE`. */
export const GROESSEN: Record<string, Array<[number, number]>> = {
  'DIN A4': [[22, 26], [13, 16], [9.5, 13], [8, 9], [7, 9], [37, 40]],
  'DIN A3': [[31, 36], [18, 23], [13, 18], [11, 13], [10, 13], [52, 56]],
  'DIN A2': [[44, 52], [26, 32], [19, 26], [16, 19], [14.5, 19], [74, 80]],
  'DIN A1': [[62, 73], [36.8, 46], [26, 36], [24, 27], [20, 27], [104, 112]],
  'DIN A0': [[88, 104], [52, 65], [38, 52], [33, 39], [29, 39], [148, 160]],
  Sonderformate: [[16, 19], [13, 16], [9.5, 13], [8, 9], [7, 9], [27, 29]],
};
export const ELEMENTE: Array<{ name: string; schrift: string; gewicht: number; versal: boolean; headline?: boolean }> = [
  { name: 'Titel / Headline', schrift: 'Meta Pro Normal oder Bold, Versal', gewicht: 400, versal: true },
  { name: 'Subhead', schrift: 'Meta Pro Bold, Versal', gewicht: 700, versal: true },
  { name: 'Copytext', schrift: 'Meta Pro Normal / Bold, Auszeichnung Bold Versal', gewicht: 400, versal: false },
  { name: 'Grafik, Tabellen', schrift: 'Meta Pro Normal / Bold', gewicht: 400, versal: false },
  { name: 'Bildunterschrift', schrift: 'Meta Pro Normal / Bold', gewicht: 400, versal: false },
  { name: 'Kommunikative Headline', schrift: 'DIN Pro Light / Black, Versal', gewicht: 900, versal: true, headline: true },
];

export const SCHRIFTEN = [
  { id: 'meta', name: 'FF Meta Pro', familie: '"RM Meta"', rolle: 'Hausschrift für Text', schnitte: 'Normal, Normal Italic, Bold', probe: '400 16px "RM Meta"', gewichte: [400, 700] },
  { id: 'din', name: 'FF DIN Pro', familie: '"RM DIN"', rolle: 'Headline, Video', schnitte: 'Light, Black', probe: '900 16px "RM DIN"', gewichte: [300, 900] },
  { id: 'noto', name: 'Noto Sans', familie: '"Noto Sans"', rolle: 'Online, alle Sprachen', schnitte: 'Regular, Italic, Bold; CJK SC', gewichte: [400, 700] },
  { id: 'calibri', name: 'Calibri', familie: 'Calibri', rolle: 'Office', schnitte: 'Regular, Bold', gewichte: [400, 700] },
];

/** Lokale Schriftnamen, damit installierte Hausschriften in der Vorschau greifen. Ohne sie gilt Noto Sans oder die Systemschrift. */
export const FONT_FACES = '@font-face{font-family:"RM DIN";font-weight:900;src:local("DINPro-Black"),local("DIN Pro Black"),local("DINPro Black"),local("FF DIN Pro Black")}'
  + '@font-face{font-family:"RM DIN";font-weight:300;src:local("DINPro-Light"),local("DIN Pro Light"),local("DINPro Light"),local("FF DIN Pro Light")}'
  + '@font-face{font-family:"RM Meta";font-weight:400;src:local("MetaPro-Normal"),local("FF Meta Pro"),local("Meta Pro Normal"),local("MetaPro")}'
  + '@font-face{font-family:"RM Meta";font-weight:700;src:local("MetaPro-Bold"),local("FF Meta Pro Bold"),local("Meta Pro Bold")}';

export const PAPIER: Array<[string, string]> = [
  ['Printmedien', 'Inapa Infinity Silk, seidenmatt, FSC'], ['Broschüre A4 unter 16 S.', '250 / 150 g/m²'], ['Broschüre A4 über 16 S.', '250 / 115–150 g/m²'],
  ['Flyer DIN lang, A5', '170 g/m²'], ['Plakate', '150–200 g/m²'], ['Datenblätter', '135–200 g/m²'], ['Geschäftsausstattung', 'Zeta Diamant Extra glatt'],
  ['Brief / Premium-Brief', '80 / 100 g/m²'], ['Grußkarte / Visitenkarte', '250 / 300 g/m²'], ['Umschlag DL, C5 / C4', '90 / 120 g/m²'],
];

export const MATERIAL: Array<[string, string]> = [
  ['Wände', 'Weiß beschichtet, Verkehrsweiß RAL 9016'], ['Präsentationsnischen', 'RAL 7016'], ['Stelensockel', 'RAL 9006 Weißaluminium'], ['Vitrinen', 'Weiß oder Anthrazit'],
  ['Stelen, Tafeln', 'Dibond Weiß, Glas, Acryl, Metall'], ['3D-Logo', 'PE-Schaum, Acryl 2 mm glänzend, Füllung Anthrazit, 20 mm'], ['2D-Logo', 'Folie in Rheinmetall-Farben (3M, siehe Farben) oder Digitaldruck'],
  ['Böden', 'Teppich Rips oder Hochflor, Muschelkalk, Vinyl (Platten oder Holzimitation)'], ['Rigg', '30-cm-4-Punkt-Traverse, Banner im Alu-Flachkeder'], ['Infostele', 'Glas, ca. 1800 × 500 mm (H × B)'],
  ['Infotafel', 'DIN A4 oder ca. 700 × 450 mm (H × B)'], ['QR-Feld', '50 × 50 mm mit QR ca. 30 × 30 mm oder 100 × 100 mm mit QR ca. 60 × 60 mm'], ['Counter', '„Willkommen“ in der Landessprache der Gäste, weiß oder anthrazit'],
];

export const LOGODATEIEN: Array<[string, string]> = [
  ['00 Rheinmetall 4c_pos.svg / .eps', 'Farbig positiv'], ['00 Rheinmetall sw_pos.eps', 'Schwarz-Weiß positiv'], ['00_Rheinmetall_lineart_pos.eps', 'Lineart positiv'], ['00_Rheinmetall Lineart_neg.eps', 'Lineart negativ'],
];
export const LOGOORDNER = 'X:\\_Rheinmetall\\_Brand_Rheinmetall\\Logo_vector\\';

export const BESCHILDERUNG: Array<[string, string, string]> = [
  ['Logo Mittel- / Hellblau', '3M 3630-127', '3M 3100-415'], ['Logo Dunkelblau', '3M 3630-137', '3M 100-003'], ['Logo Schattenblau', '3M 100-27', '3M 100-27'],
  ['Text Schwarz', '3M 100-12', '3M 100-12'], ['Pfeile Blau', '3M 100-415', '3M 100-415'], ['Felder Reflex Weiß', '3M 680-10', ''], ['Blende und Sockel', 'Alesta AP AE70107900620, RAL 9006', ''],
];

/** Vorlagen des Balkenrechners: längste Seite, Balkenbreite, Einheit. */
export const BALKENVORLAGEN: Array<{ id: string; name: string; lang: number; breit: number; einheit: 'mm' | 'px' }> = [
  { id: 'a4-hoch', name: 'A4 hoch', lang: 297, breit: 210, einheit: 'mm' }, { id: 'a4-quer', name: 'A4 quer', lang: 297, breit: 297, einheit: 'mm' },
  { id: 'a3-hoch', name: 'A3 hoch', lang: 420, breit: 297, einheit: 'mm' }, { id: 'full-hd', name: 'Full HD', lang: 1920, breit: 1920, einheit: 'px' }, { id: '4k', name: '4K', lang: 3840, breit: 3840, einheit: 'px' },
];

export const CLAIM = 'Taking responsibility in a changing world';

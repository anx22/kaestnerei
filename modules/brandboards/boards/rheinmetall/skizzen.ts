import { logoIn } from '../../src/bausteine/logo.ts';
import type { Logo } from '../../src/board.ts';

/**
 * Skizzen des Rheinmetall-Boards als SVG-Text. Farben aus dem Manual: #00406E
 * Dunkelblau, #007EC1 Mittelblau, #3E3D40 Wortmarke; Grau- und Bildtöne sind reine
 * Darstellung.
 */
const DB = '#00406e', MB = '#007ec1';
const AR = 50.8 / 184.4;

export function skizzen(L: Logo) {
  const LG = (x: number, y: number, w: number) => logoIn(L, x, y, w);
  const NUM = (x: number, y: number, t: string) => `<circle cx="${x}" cy="${y}" r="10" fill="${DB}"/><text x="${x}" y="${y + 4.5}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">${t}</text>`;
  const IMG = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#6f8aa3"/><path d="M${x} ${y + h * 0.72}Q${x + w * 0.35} ${y + h * 0.5} ${x + w * 0.6} ${y + h * 0.68}T${x + w} ${y + h * 0.6}V${y + h}H${x}Z" fill="#4e6880"/>`;
  const BAL = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w * 0.618}" height="${h}" fill="${DB}"/><rect x="${x + w * 0.618}" y="${y}" width="${w * 0.382}" height="${h}" fill="${MB}"/>`;
  const LINES = (x: number, y: number, w: number, n: number, g = 9) => Array.from({ length: n }, (_, i) => `<rect x="${x}" y="${y + i * g}" width="${i === n - 1 ? w * 0.6 : w}" height="3" fill="#c3c9d1"/>`).join('');

  const anzeige = `<svg viewBox="0 0 240 340"><rect x=".5" y=".5" width="239" height="339" fill="#fff" stroke="#9aa3ae"/>${IMG(0, 0, 240, 180)}${BAL(0, 180, 240, 4)}<rect x="22" y="204" width="120" height="12" fill="${DB}"/>${LINES(22, 226, 190, 4)}<rect x="22" y="309" width="84" height="4" fill="${MB}"/>${LG(160, 296, 62)}${NUM(222, 20, '1')}${NUM(222, 200, '2')}${NUM(14, 190, 'B')}${NUM(222, 276, '3')}<path d="M12 313.5H228" stroke="#9aa3ae" stroke-dasharray="3 3"/></svg>`;

  const bildflaeche = (f: number) => `<svg viewBox="0 0 100 141"><rect x=".5" y=".5" width="99" height="140" fill="#fff" stroke="#9aa3ae"/>${IMG(0, 0, 100, 141 * f)}${BAL(0, 141 * f, 100, 1.6)}${LINES(9, 141 * f + 10, 80, Math.max(1, Math.floor((141 * (1 - f) - 30) / 7)), 7)}${LG(64, 128, 28)}</svg>`;

  const fahne = `<svg viewBox="0 0 160 226"><defs><linearGradient id="rm-fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect x=".5" y=".5" width="159" height="225" fill="#fff" stroke="#9aa3ae"/>${IMG(0, 0, 160, 130)}${BAL(0, 130, 160, 2)}<rect x="104" y="0" width="44" height="42" fill="#fff" fill-opacity=".85"/><rect x="104" y="42" width="44" height="26" fill="url(#rm-fg)"/>${[10, 26, 42].map((y) => `<rect x="110" y="${y}" width="32" height="9" fill="#5d6875"/>`).join('')}${LG(104, 206, 44)}<path d="M104 92V200M148 92V200" stroke="${MB}" stroke-dasharray="2 2"/></svg>`;

  const headlineImBild = `<svg viewBox="0 0 320 180">${IMG(0, 0, 320, 180)}<text x="24" y="70" font-size="25" fill="#fff" style="font-family:var(--din);text-transform:uppercase"><tspan font-weight="900">LOREM</tspan> <tspan font-weight="300">IPSUM DOLOR</tspan></text><path d="M24 86H184M24 80v12M184 80v12" stroke="#ffcc00" stroke-width="2"/><text x="24" y="110" font-size="13" fill="#fff">mindestens ½ Bildbreite</text></svg>`;

  const FR = (inner: string) => `<svg viewBox="0 0 320 180"><rect width="320" height="180" fill="#26323f"/><path d="M0 130Q90 100 170 125T320 118V180H0Z" fill="#1b252f"/>${inner}</svg>`;
  const screen: Array<[string, string]> = [
    [FR(`<text x="160" y="86" font-size="20" font-weight="900" fill="#fff" text-anchor="middle" style="font-family:var(--din)">TITLE HEADLINE</text><text x="160" y="106" font-size="12" font-weight="300" fill="#fff" text-anchor="middle" style="font-family:var(--din)">DESCRIPTION SUBLINE</text>`), 'Überschriften und Einleitungstexte immer mittig: Black, Unterzeile Light'],
    [FR(`<defs><radialGradient id="rm-wg" cx="1" cy="0" r="1"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="320" height="180" fill="url(#rm-wg)"/>${LG(268, 12, 40)}`), 'Ecklogo oben rechts, Größe wie in den Beispielen des Manuals (etwa ⅛ der Bildbreite): farbig auf weißem Verlauf 80 % oder Lineart negativ auf schwarzem Verlauf 80 %'],
    [FR(`<rect x="18" y="126" width="140" height="36" fill="#fff" fill-opacity=".9"/><rect x="18" y="126" width="3" height="36" fill="${MB}"/><text x="28" y="141" font-size="10" font-weight="900" fill="${DB}" style="font-family:var(--din)">VORNAME NACHNAME</text><text x="28" y="154" font-size="9" fill="#3e3d40" style="font-family:var(--din)">Funktion, Firma</text>`), 'Namenseinblendung links: Name und Titel in zwei Zeilen auf Höhe des Balkens; Vorlagen vom Multimedia-Team'],
    [FR(`<rect x="0" y="150" width="320" height="30" fill="#000" fill-opacity=".6"/><text x="16" y="169" font-size="11" fill="#fff">English subtitles</text>`), 'Englische Untertitel in Leiste unten, wenn das Original nicht englisch ist'],
    [FR(`<rect x="24" y="96" width="140" height="64" fill="#000" fill-opacity=".45"/><rect x="34" y="106" width="120" height="44" fill="none" stroke="#ffcc00" stroke-dasharray="3 3"/><text x="94" y="132" font-size="12" fill="#fff" text-anchor="middle">Infotext</text>`), 'Infotext nie freistehend: Text mittig in einer Box mit reduzierter Deckkraft, mindestens 10 px Innenabstand'],
    [FR(`<rect x="50" y="72" width="220" height="36" fill="#000"/><text x="160" y="95" font-size="12" fill="#fff" text-anchor="middle" font-weight="700">DIESES VIDEO HAT KEINEN TON</text>`), 'Ohne Musik: Hinweis direkt nach dem Intro, mindestens 2 s'],
  ];

  const ebenen = `<svg viewBox="0 0 460 230">${[0, 1, 2].map((i) => {
    const x = 10 + i * 28, y = 150 - i * 62;
    return `<path d="M${x} ${y + 24}L${x + 140} ${y}L${x + 250} ${y + 30}L${x + 110} ${y + 56}Z" fill="${i === 0 ? '#6f8aa3' : 'rgba(255,255,255,.6)'}" stroke="${DB}" stroke-width="1.2"/>`
      + (i === 1 ? `<path d="M${x + 40} ${y + 26}L${x + 120} ${y + 14}L${x + 190} ${y + 32}M${x + 120} ${y + 14}L${x + 100} ${y + 44}M${x + 70} ${y + 38}L${x + 190} ${y + 32}" stroke="${DB}" stroke-width=".9" fill="none"/>` : '')
      + (i === 2 ? `<path d="M${x + 110} ${y + 14}l28 9-13 20-26-7z" fill="${MB}" stroke="${DB}"/>` : '')
      + `<circle cx="${x + 272}" cy="${y + 30}" r="11" fill="${DB}"/><text x="${x + 272}" y="${y + 35}" font-size="13" font-weight="700" fill="#fff" text-anchor="middle">${i + 1}</text><text x="${x + 290}" y="${y + 35}" font-size="15" fill="#000824" font-weight="700">${['Basisebene', 'Tech Layer', 'Data Crystal'][i]}</text>`;
  }).join('')}</svg>`;

  const crystal = (tr: string, fill = MB) => `<svg viewBox="0 0 80 80" style="width:80px;height:80px" aria-hidden="true"><g transform="${tr}"><path d="M28 20l30 12-16 28-28-10z" fill="${fill}" stroke="${DB}" stroke-width="1.5"/></g></svg>`;

  const messe = `<svg viewBox="0 0 320 170"><rect width="320" height="170" fill="#f4f6f8"/><rect x="30" y="6" width="260" height="22" fill="#fff" stroke="#9aa3ae"/>${LG(38, 10, 60)}<path d="M40 28V40M280 28V40" stroke="#9aa3ae"/><rect x="20" y="44" width="160" height="110" fill="#fff" stroke="#9aa3ae"/><rect x="180" y="62" width="120" height="92" fill="#fff" stroke="#9aa3ae"/>${LG(30, 54, 64)}<rect x="192" y="74" width="96" height="64" fill="#3e3d40"/><text x="240" y="110" font-size="10" fill="#fff" text-anchor="middle">Nische RAL 7016</text><rect x="0" y="154" width="320" height="16" fill="#dde1e6"/><text x="100" y="140" font-size="12" fill="#4a4a4d" text-anchor="middle">Wand RAL 9016</text></svg>`;

  const licht = `<svg viewBox="-40 0 420 90"><defs><linearGradient id="rm-kg"><stop offset="0" stop-color="#ffb46b"/><stop offset=".5" stop-color="#fff4e5"/><stop offset="1" stop-color="#cfe2ff"/></linearGradient></defs><rect x="10" y="10" width="320" height="22" fill="url(#rm-kg)" stroke="#dde1e6"/>${([[3200, 'Detail warm'], [4200, 'Raum'], [5750, 'Detail kühl']] as const).map(([k, t]) => {
    const x = 10 + ((k - 3000) / 3500) * 320;
    return `<path d="M${x} 8V36" stroke="#000824" stroke-width="2"/><text x="${x}" y="54" font-size="13" text-anchor="middle" font-weight="700" fill="#000824">${k === 5750 ? '5500–6000' : k} K</text><text x="${x}" y="72" font-size="12" text-anchor="middle" fill="#4a4a4d">${t}</text>`;
  }).join('')}</svg>`;

  /** Seite eines Formats mit Logo unten rechts, Claim links auf der Grundlinie, Rändern und Schutzraumfläche. */
  const seite = (n: string, PW: number, PH: number, LW: number, CW: number, ML: number, MR: number, MB_: number, zwei?: boolean) => {
    const LH = LW * AR, lx = PW - MR - LW, base = PH - MB_, ly = base - LH * (41.4 / 50.8), cap = (LH * 16.5) / 50.8, ch = cap / 2;
    const bar = (y: number, w1: number, w2: number) => `<rect x="${ML}" y="${y - ch}" width="${w1}" height="${ch}" fill="${MB}"/><rect x="${ML + w1 + CW * 0.02}" y="${y - ch}" width="${w2}" height="${ch}" fill="#3e3d40"/>`;
    return `<svg viewBox="0 0 ${PW} ${PH}" role="img" aria-label="${n}: Logo ${LW} mm unten rechts, Claim ${CW} mm links"><rect x=".5" y=".5" width="${PW - 1}" height="${PH - 1}" fill="#fff" stroke="#9aa3ae"/><rect x="${lx - LW * 0.2}" y="${base - LW * 0.4}" width="${LW * 1.4}" height="${LW * 0.65}" fill="#eef5fb"/>${LG(lx, ly, LW)}`
      + (zwei ? bar(base - cap * (1 / 2 + 1 / 3), CW * 0.98, 0) + bar(base, 0, CW) : bar(base, CW * 0.42, CW * 0.56))
      + `<g stroke="${MB}" stroke-width="${PW / 200}"><path d="M0 ${base - ch * 2.5}H${ML}M${lx + LW} ${base + MB_ * 0.3}H${PW}M${PW - MR / 2} ${base}V${PH}"/></g></svg>`;
  };

  return { anzeige, bildflaeche, fahne, headlineImBild, screen, ebenen, crystal, messe, licht, seite };
}

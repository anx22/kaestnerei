import { kopie } from '../../../src/bausteine/kopie.ts';
import { abschnitt, raster } from '../../../src/bausteine/layout.ts';
import { logo } from '../../../src/bausteine/logo.ts';
import { fakten } from '../../../src/bausteine/regeln.ts';
import type { Reiter } from '../../../src/board.ts';
import { CLAIM } from '../daten.ts';
import { CLAIM_FAKTOR, LOGO_AR, SCHUTZRAUM } from '../rechner.ts';

/** Abstand von der Grundlinie bis zur Unterkante des Logo-Umrisses, Anteil der Logohöhe. */
const UNTER_GRUNDLINIE = (64.9 - 55.5) / 50.8;

export const claim: Reiter = {
  id: 'claim',
  titel: 'Claim',
  html: ({ board }) => raster(
    abschnitt('', `<div class="rm-knoepfe">${kopie(CLAIM.toUpperCase(), 'Claim', { variante: 'knopf', anzeige: 'Claim kopieren (Versal)', id: 'claim-versal' })}${kopie(CLAIM, 'Claim', { variante: 'knopf', anzeige: 'Claim kopieren (normal)', id: 'claim-normal' })}</div>`
      + `<div class="rm-claimbox"><div class="rm-claimtxt"><b>Taking responsibility</b> <span>in a changing world</span></div><div class="rm-claimlogo">${logo(board.logo)}</div></div>`, {
      id: 'claim',
      hinweis: 'Claimbreite wie in den Formatvorgaben 1,36 × Logobreite, gemeinsame Grundlinie. Mit FF Meta Pro ergibt das Versalhöhe Claim = ½ Versalhöhe Wortmarke; ohne installierte Meta Pro ist die Vorschau nur in der Breite maßhaltig. Abstand zum Logo flexibel, höchstens bis an den optimalen Schutzraum.',
    }),
    abschnitt('', fakten([
      { titel: 'Einzeilig', text: '**TAKING RESPONSIBILITY** FF Meta Pro Bold, RM Mittelblau. **IN A CHANGING WORLD** FF Meta Pro Normal, RM Wortmarke.' },
      { titel: 'Zweizeilig', text: 'Nur wenn einzeilig nicht passt. Zeilenabstand ⅓ der Versalhöhe Wortmarke, zweite Zeile auf der Grundlinie der Wortmarke.' },
      { titel: 'Entfällt', text: 'Wenn auch zweizeilig kein Platz ist. Im Video-Outro stehen Logo und Claim immer.' },
    ], 'karten'), { id: 'claim-varianten' }),
  ),
  mount(el) {
    const box = el.querySelector<HTMLElement>('.rm-claimbox');
    if (!box) return;
    const txt = box.querySelector<HTMLElement>('.rm-claimtxt')!, lg = box.querySelector<HTMLElement>('.rm-claimlogo')!;
    // Claim auf 1,36 × Logobreite einpassen, Grundlinie mit der Wortmarke teilen.
    const passe = () => {
      const pad = parseFloat(getComputedStyle(box).paddingLeft) || 0;
      const lw = Math.min(260, (box.clientWidth - 2 * pad) / 2.6);
      if (lw <= 0) return;
      lg.style.width = `${lw}px`;
      txt.style.fontSize = '20px';
      txt.style.fontSize = `${(20 * lw * CLAIM_FAKTOR) / txt.scrollWidth}px`;
      txt.style.marginBottom = `${lw * LOGO_AR * UNTER_GRUNDLINIE}px`;
      txt.style.marginRight = `${lw * SCHUTZRAUM.seitlich[0]}px`;
    };
    const ro = new ResizeObserver(() => (box.isConnected ? passe() : ro.disconnect()));
    ro.observe(box);
    void document.fonts?.ready.then(passe);
    passe();
  },
};

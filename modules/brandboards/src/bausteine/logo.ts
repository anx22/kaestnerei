import type { Logo } from '../board.ts';
import { esc } from './html.ts';

/**
 * Logo des Boards. `logoSprite` legt die Wortbildmarke (`#bb-logo`) und die Bildmarke
 * (`#bb-bildmarke`) einmal als Symbol ab; `logo()` und Skizzen verweisen darauf.
 */
export const masse = (vb: string) => { const [x, y, w, h] = vb.split(/\s+/).map(Number) as [number, number, number, number]; return { x, y, w, h }; };
const inhalt = (svg: string) => svg.replace(/^\s*<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');

export function logoSprite(l: Logo) {
  const sym = (id: string, vb: string, svg: string) => `<symbol id="${id}" viewBox="${esc(vb)}">${inhalt(svg)}</symbol>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${sym('bb-logo', l.zuschnitt, l.svg)}${l.bildmarke ? sym('bb-bildmarke', l.bildmarke.zuschnitt, l.bildmarke.svg) : ''}</defs></svg>`;
}

/** Logo als Inline-SVG. Varianten: Wortbildmarke, Bildmarke allein, verzerrt (für Falsch-Beispiele). */
export function logo(l: Logo, o: { teil?: 'wortbildmarke' | 'bildmarke'; klasse?: string; verzerrt?: boolean; stil?: string } = {}) {
  const bm = o.teil === 'bildmarke' && l.bildmarke;
  const m = masse(bm ? l.bildmarke!.zuschnitt : l.zuschnitt);
  return `<svg class="${esc(o.klasse ?? 'logo')}" viewBox="0 0 ${m.w} ${m.h}"${o.verzerrt ? ' preserveAspectRatio="none"' : ''}${o.stil ? ` style="${esc(o.stil)}"` : ''} aria-hidden="true"><use href="#${bm ? 'bb-bildmarke' : 'bb-logo'}" width="${m.w}" height="${m.h}"/></svg>`;
}

/** Logo als eingebettetes SVG in einer Skizze, Breite `w` in Einheiten der Skizze. */
export function logoIn(l: Logo, x: number, y: number, w: number) {
  const m = masse(l.zuschnitt);
  return `<svg x="${x}" y="${y}" width="${w}" height="${(w * m.h) / m.w}" viewBox="0 0 ${m.w} ${m.h}"><use href="#bb-logo" width="${m.w}" height="${m.h}"/></svg>`;
}

/** Schutzraum als Anteile der Logobreite, jeweils [optimal, minimal]. */
export type Schutzraum = { seitlich: [number, number]; oben: [number, number]; unten: [number, number] };

/**
 * Maßstäbliche Schutzraumskizze: gestrichelt optimal, gepunktet minimal, rot die
 * Grundlinie. Oben und unten messen ab der Grundlinie.
 */
export function schutzraumSkizze(l: Logo, s: Schutzraum) {
  const m = masse(l.zuschnitt), W = m.w, BL = l.grundlinie;
  const O = W * s.seitlich[0], M = W * s.seitlich[1];
  const top = Math.max(0, W * s.oben[0] - BL), bot = Math.max(0, BL + W * s.unten[0] - m.h);
  const mt = Math.max(0, W * s.oben[1] - BL), mb = Math.max(0, BL + W * s.unten[1] - m.h);
  const VW = W + 2 * O, VH = m.h + top + bot;
  return `<svg viewBox="0 0 ${VW} ${VH}" role="img" aria-label="Logo mit optimalem und minimalem Schutzraum, maßstäblich"><rect x=".6" y=".6" width="${VW - 1.2}" height="${VH - 1.2}" fill="var(--act-l)" stroke="var(--kopf)" stroke-width="1.2" stroke-dasharray="5 3"/>`
    + `<rect x="${O - M}" y="${top - mt}" width="${W + 2 * M}" height="${m.h + mt + mb}" fill="#fff" stroke="var(--kopf)" stroke-width="1" stroke-dasharray="1.5 2.5"/>`
    + `<path d="M0 ${top + BL}H${VW}" stroke="#c8001a" stroke-width=".8"/><svg x="${O}" y="${top}" width="${W}" height="${m.h}" viewBox="0 0 ${W} ${m.h}"><use href="#bb-logo" width="${W}" height="${m.h}"/></svg></svg>`;
}

/** Logo als eigenständiges SVG ohne Symbol, etwa für Kacheln mehrerer Boards auf einer Seite. */
export function logoFrei(l: Logo, klasse = 'logo') {
  const m = masse(l.zuschnitt);
  return `<svg class="${esc(klasse)}" viewBox="${esc(l.zuschnitt)}" width="${m.w}" height="${m.h}" aria-hidden="true">${inhalt(l.svg)}</svg>`;
}

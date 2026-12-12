import type { Board, Fund } from './board.ts';
import { spiele } from './bausteine/bewegung.ts';
import { esc, ICON_STERN, ICON_SUCHE } from './bausteine/html.ts';
import { logoFrei } from './bausteine/logo.ts';
import { finde, fundPfad, norm } from './bausteine/suche.ts';

/**
 * Startansicht: Suche über alle Boards und die Boards als Karten. Eine Karte zeigt das Logo
 * des Kunden auf einer ruhigen Fläche, darunter den Namen. Gestaltung der Kästnerei;
 * Kundenfarben nur im Logo und im Farbband der Karte.
 */
export type StartOpt = {
  boards: Board[];
  /** Getter, damit jede Darstellung den aktuellen Stand der Einstellungen zeigt. */
  favoriten(): string[];
  zuletzt(): string[];
  oeffne(pfad: string): void;
  favorit(slug: string): void;
};

type BoardFund = Fund & { board: Board };

/** Ab so vielen Boards stehen Favoriten und zuletzt geöffnete Boards als eigene Reihen über der Liste. */
const KURZWAHL_AB = 7;

export function zeigeStart(root: HTMLElement, o: StartOpt) {
  const funde: BoardFund[] = o.boards.flatMap((b) => [{ titel: b.name, reiter: b.reiter[0]!.id, board: b, text: 'Board' }, ...b.suche.map((f) => ({ ...f, board: b }))]);
  const nachSlug = (s: string[]) => s.map((x) => o.boards.find((b) => b.slug === x)).filter((b): b is Board => !!b);

  const karte = (b: Board, i: number) => {
    const an = o.favoriten().includes(b.slug);
    return `<li class="bkarte" style="--i:${Math.min(i, 8)}"><button type="button" class="bk" data-pfad="/${esc(b.slug)}">`
      + `<span class="bstage">${logoFrei(b.logo)}<span class="bfarben" aria-hidden="true">${b.hauptfarben.map((f) => `<i style="background:${esc(f)}"></i>`).join('')}</span></span>`
      + `<span class="bname">${esc(b.name)}</span></button>`
      + `<button type="button" class="stern" data-favorit="${esc(b.slug)}" aria-pressed="${an}" aria-label="${esc(b.name)} als Favorit">${ICON_STERN}</button></li>`;
  };
  const reihe = (id: string, titel: string, boards: Board[], zahl = false) =>
    `<section aria-labelledby="${id}"><h2 id="${id}">${titel}${zahl ? ` <span>${boards.length}</span>` : ''}</h2><ul class="bkarten">${boards.map(karte).join('')}</ul></section>`;

  const liste = () => {
    if (!o.boards.length) return '<p class="leer">Noch kein Board angelegt.</p>';
    const fav = nachSlug(o.favoriten());
    // Wenige Boards: eine Reihe, Favoriten vorn. Viele: Kurzwahl darüber.
    if (o.boards.length < KURZWAHL_AB) return `<section aria-label="Alle Boards"><ul class="bkarten">${[...fav, ...o.boards.filter((b) => !fav.includes(b))].map(karte).join('')}</ul></section>`;
    const zul = nachSlug(o.zuletzt()).filter((b) => !fav.includes(b)).slice(0, 4);
    return (fav.length ? reihe('st-fav', 'Favoriten', fav) : '') + (zul.length ? reihe('st-zul', 'Zuletzt geöffnet', zul) : '') + reihe('st-alle', 'Alle Boards', o.boards, true);
  };

  root.innerHTML = `<div class="start erst"><label class="ssuche">${ICON_SUCHE}<span class="sr">Alle Boards durchsuchen</span>`
    + '<input type="search" placeholder="Kunde, Farbe oder Wert suchen" autocomplete="off" spellcheck="false"><kbd aria-hidden="true">/</kbd></label><div class="sinhalt"></div></div>';
  const input = root.querySelector<HTMLInputElement>('input')!, inhalt = root.querySelector<HTMLElement>('.sinhalt')!;
  setTimeout(() => root.querySelector('.start')?.classList.remove('erst'), 900);
  let treffer: BoardFund[] = [];
  let suchtAktiv = false;

  const zeige = () => {
    const q = input.value.trim();
    if (suchtAktiv !== !!q) { suchtAktiv = !!q; spiele(inhalt, 'ein', 300); }
    if (!q) { inhalt.innerHTML = liste(); return; }
    treffer = finde(funde, q, 30);
    const t = norm(q).split(' ')[0] ?? '';
    const mark = (s: string) => { const i = t ? norm(s).indexOf(t) : -1; return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + t.length))}</mark>${esc(s.slice(i + t.length))}`; };
    inhalt.innerHTML = `<section aria-label="Treffer"><h2>Treffer <span>${treffer.length || 'keine'}</span></h2>`
      + (treffer.length ? `<ul class="treffer">${treffer.map((f, i) => {
        const reiter = f.board.reiter.find((r) => r.id === f.reiter)?.titel ?? '';
        return `<li><button type="button" data-treffer="${i}">${f.farbe ? `<i class="dot" style="background:${esc(f.farbe)}"></i>` : '<i class="dot leer"></i>'}<span><b>${mark(f.titel)}</b>${f.wert ? ` <span class="wert">${mark(f.wert)}</span>` : ''}</span><span class="sec">${esc(f.board.name)}${reiter ? ` · ${esc(reiter)}` : ''}</span></button></li>`;
      }).join('')}</ul>` : '<p class="leer">Kein Treffer. Versuche einen Kunden, einen Farbnamen oder einen Wert wie RAL 5015.</p>')
      + '</section>';
  };

  root.onclick = (e) => {
    const t = e.target as HTMLElement;
    const f = t.closest<HTMLElement>('[data-favorit]');
    if (f) {
      // Derselbe Stern steht bei vielen Boards in mehreren Reihen: Fokus bleibt in der Reihe, in der er gedrückt wurde.
      const reihe = f.closest('section')?.getAttribute('aria-labelledby'), stern = `[data-favorit="${CSS.escape(f.dataset.favorit!)}"]`;
      o.favorit(f.dataset.favorit!); zeige();
      ((reihe && root.querySelector<HTMLElement>(`[aria-labelledby="${reihe}"] ${stern}`)) || root.querySelector<HTMLElement>(stern))?.focus();
      return;
    }
    const p = t.closest<HTMLElement>('[data-pfad]');
    if (p) { o.oeffne(p.dataset.pfad!); return; }
    const h = t.closest<HTMLElement>('[data-treffer]');
    if (h) { const x = treffer[Number(h.dataset.treffer)]!; o.oeffne(fundPfad(x.board.slug, x)); }
  };
  input.addEventListener('input', zeige);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { input.value = ''; zeige(); }
    if (e.key === 'Enter' && treffer[0] && input.value.trim()) o.oeffne(fundPfad(treffer[0].board.slug, treffer[0]));
  });
  const onKey = (e: KeyboardEvent) => {
    const el = document.activeElement;
    if (e.key === '/' && !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) { e.preventDefault(); input.focus(); }
  };
  document.addEventListener('keydown', onKey);
  zeige();
  return { ende: () => { document.removeEventListener('keydown', onKey); root.onclick = null; } };
}

import type { Board, Fund } from './board.ts';
import { esc } from './bausteine/html.ts';
import { logoFrei } from './bausteine/logo.ts';
import { finde, fundPfad, norm } from './bausteine/suche.ts';

/**
 * Startansicht: Suche über alle Boards, Favoriten, zuletzt geöffnete Boards und die
 * Liste aller Boards. Gestaltung der Kästnerei, keine Kundenfarben außer im Logo.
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

const STERN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';

const kachel = (b: Board) => `<button type="button" class="kachel" data-pfad="/${esc(b.slug)}"><span class="klogo">${logoFrei(b.logo)}</span><span class="kname">${esc(b.name)}</span>`
  + `<span class="kfarben" aria-hidden="true">${b.hauptfarben.map((f) => `<i style="background:${esc(f)}"></i>`).join('')}</span></button>`;

export function zeigeStart(root: HTMLElement, o: StartOpt) {
  const funde: BoardFund[] = o.boards.flatMap((b) => [{ titel: b.name, reiter: b.reiter[0]!.id, board: b, text: 'Board' }, ...b.suche.map((f) => ({ ...f, board: b }))]);
  const nachSlug = (s: string[]) => s.map((x) => o.boards.find((b) => b.slug === x)).filter((b): b is Board => !!b);

  const liste = () => {
    const fav = nachSlug(o.favoriten()), zul = nachSlug(o.zuletzt()).slice(0, 4);
    return (fav.length ? `<section aria-labelledby="st-fav"><h2 id="st-fav">Favoriten</h2><div class="kacheln">${fav.map(kachel).join('')}</div></section>` : '')
      + (zul.length ? `<section aria-labelledby="st-zul"><h2 id="st-zul">Zuletzt geöffnet</h2><div class="kacheln">${zul.map(kachel).join('')}</div></section>` : '')
      + `<section aria-labelledby="st-alle"><h2 id="st-alle">Alle Boards <span>${o.boards.length}</span></h2>`
      + (o.boards.length ? `<ul class="alle">${o.boards.map((b) => {
        const an = o.favoriten().includes(b.slug);
        return `<li><button type="button" class="zeile" data-pfad="/${esc(b.slug)}"><span class="klogo">${logoFrei(b.logo)}</span><span>${esc(b.name)}</span><span class="sec">${b.reiter.length} Reiter</span></button>`
          + `<button type="button" class="stern" data-favorit="${esc(b.slug)}" aria-pressed="${an}" aria-label="${esc(b.name)} ${an ? 'aus den Favoriten nehmen' : 'als Favorit merken'}">${STERN}</button></li>`;
      }).join('')}</ul>` : '<p class="leer">Noch kein Board angelegt.</p>')
      + '</section>';
  };

  root.innerHTML = '<div class="start"><label class="ssuche"><svg viewBox="0 0 24 24" fill="none" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><span class="sr">Alle Boards durchsuchen</span>'
    + '<input type="search" placeholder="Alle Boards durchsuchen: Kunde, Farbe, Wert …" autocomplete="off" spellcheck="false"></label><div class="sinhalt"></div></div>';
  const input = root.querySelector<HTMLInputElement>('input')!, inhalt = root.querySelector<HTMLElement>('.sinhalt')!;
  let treffer: BoardFund[] = [];

  const zeige = () => {
    const q = input.value.trim();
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
    if (f) { o.favorit(f.dataset.favorit!); zeige(); root.querySelector<HTMLElement>(`[data-favorit="${CSS.escape(f.dataset.favorit!)}"]`)?.focus(); return; }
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

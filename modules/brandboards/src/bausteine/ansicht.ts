import type { Board, Ctx, Zustand } from '../board.ts';
import { gleite, spiele } from './bewegung.ts';
import { farbexport } from './farben.ts';
import { esc, ICON_HAKEN, ICON_SUCHE, ICON_WARN, ICON_WEITER, textfarbe, TOENUNG, toenung } from './html.ts';
import { logo, logoSprite } from './logo.ts';
import { finde, norm } from './suche.ts';

/**
 * Board-Ansicht: Kopf mit Logo, Suche und Reitern, darunter der aktive Reiter.
 * Läuft im Modul und im HTML-Export. Was nur im Modul geht (Speichern, Adresse der
 * Hülle, Export-Knopf), kommt über die Optionen herein.
 */
export type AnsichtOpt = {
  export: boolean;
  zustand: Zustand;
  format: string;
  onZustand(z: Zustand, format: string): void;
  onFormat?(f: string): void;
  /** Knöpfe im Kopf als HTML mit `data-aktion`: links vor dem Logo, rechts nach der Suche. */
  kopfLinks?: string;
  aktionen?: string;
  onAktion?(name: string, el: HTMLElement): void;
  /** Nimmt Meldungen entgegen, etwa die Hülle. Ohne sie zeigt die Ansicht die Meldung selbst. */
  onMeldung?(text: string): void;
};

/**
 * CSS-Variablen eines Boards: `--act` ist die Bedienfarbe des Kunden (für Skizzen), `--act-t`
 * ihre Fassung für Text und gefüllte Bedienelemente, `--act-l` und `--act-h` die getönten
 * Flächen kopierbarer Werte in Ruhe und unter dem Zeiger, `--kopf` die Farbe für Marken in Listen und Skizzen.
 */
export const farbvariablen = (b: Board) =>
  `--act:${b.akzent};--act-t:${textfarbe(b.akzent)};--act-l:${toenung(b.akzent, TOENUNG.ruhe)};--act-h:${toenung(b.akzent, TOENUNG.zeiger)};--kopf:${b.kopffarbe ?? '#161616'}`;

export function mountAnsicht(root: HTMLElement, board: Board, opts: AnsichtOpt) {
  let z: Zustand = { ...opts.zustand, wahl: { ...opts.zustand.wahl } };
  let format = board.formate.includes(opts.format) ? opts.format : board.formate[0]!;
  let q = '';
  const reiterVon = (id: string) => board.reiter.find((r) => r.id === id) ?? board.reiter[0]!;

  const ctx = (): Ctx => ({ board, format, export: opts.export, wahl: (n, std) => z.wahl[n] ?? std });

  root.innerHTML = `${logoSprite(board.logo)}${board.stil ? `<style>${board.stil}</style>` : ''}<div class="bb${opts.export ? ' export' : ''}" style="${farbvariablen(board)}">`
    + `<header class="bb-top"><div class="row1">${opts.kopfLinks ?? ''}<div class="brand">${logo(board.logo, { klasse: 'blogo' })}<h1 class="sr">Brandboard ${esc(board.name)}</h1></div>`
    + `<label class="bsearch">${ICON_SUCHE}<span class="sr">Board durchsuchen</span><input type="search" class="bq" placeholder="Farbe, Wert, Regel" autocomplete="off" spellcheck="false"><kbd aria-hidden="true">/</kbd></label>`
    + `${opts.aktionen ?? ''}</div>`
    + `<nav class="tabs" aria-label="Reiter">${board.reiter.map((r) => `<button type="button" data-reiter="${esc(r.id)}">${esc(r.titel)}</button>`).join('')}</nav>`
    + (board.band?.length ? `<div class="band" aria-hidden="true">${board.band.map(([c, a]) => `<i style="flex:${a};background:${esc(c)}"></i>`).join('')}</div>` : '')
    + `</header><main class="bb-main" tabindex="-1"></main><div class="toast" role="status" aria-live="polite"></div></div>`;
  const main = root.querySelector<HTMLElement>('.bb-main')!;
  const input = root.querySelector<HTMLInputElement>('.bq')!;
  const toast = root.querySelector<HTMLElement>('.toast')!;

  let tt: ReturnType<typeof setTimeout> | undefined;
  /** Meldung nach einer Aktion. In der Hülle zeigt sie die Hülle, sonst die Ansicht selbst. */
  const melden = (m: string, fehler = false) => {
    if (opts.onMeldung) { opts.onMeldung(m); return; }
    toast.innerHTML = `${fehler ? ICON_WARN : ICON_HAKEN}<span>${esc(m)}</span>`;
    toast.classList.add('show');
    clearTimeout(tt);
    tt = setTimeout(() => toast.classList.remove('show'), fehler ? 5000 : 2600);
  };

  /** Was gerade im Hauptbereich steht: Kennung des Reiters oder die Suche. */
  let gezeigt: string | null = null;
  function blende(neu: string) {
    if (gezeigt !== null && gezeigt !== neu) spiele(main, 'ein', 300);
    else if (gezeigt === neu) spiele(main, 'wechsel', 260);
    gezeigt = neu;
  }

  function zeige() {
    const r = reiterVon(z.reiter);
    const alt = root.querySelector<HTMLElement>('[data-reiter][aria-current=page]');
    const von = alt?.getBoundingClientRect();
    for (const t of root.querySelectorAll<HTMLElement>('[data-reiter]')) t.setAttribute('aria-current', t.dataset.reiter === r.id ? 'page' : 'false');
    const neu = root.querySelector<HTMLElement>('[data-reiter][aria-current=page]');
    if (von && neu && neu !== alt) gleite(von, neu);
    main.innerHTML = `<h2 class="sr">${esc(r.titel)}</h2>${r.html(ctx())}`;
    // Im Export stehen interne Hinweise gar nicht erst im Dokument.
    if (opts.export) for (const x of main.querySelectorAll('.wn, .wh, .intern')) x.remove();
    r.mount?.(main, ctx());
    blende(r.id);
  }

  function springe() {
    if (!z.wert) return;
    const ziel = main.querySelector<HTMLElement>(`[data-wert="${CSS.escape(z.wert)}"]`);
    if (!ziel) return;
    const zentriere = () => ziel.scrollIntoView({ block: 'center' });
    zentriere();
    // Eingebettet zieht die Hülle die Höhe des Rahmens erst nach dem Zeichnen nach: so lange neu ausrichten.
    addEventListener('resize', zentriere);
    setTimeout(() => removeEventListener('resize', zentriere), 700);
    ziel.classList.add('ziel');
    setTimeout(() => ziel.classList.remove('ziel'), 2400);
    // Sprung erledigt: Ziel aus der Adresse nehmen, damit derselbe Treffer erneut springt.
    z = { ...z, wert: undefined };
    opts.onZustand(z, format);
  }

  /** Neuer Zustand von außen, etwa aus der Adresse. `fmt` stellt das Kopierformat um. */
  function setze(neu: Zustand, fmt?: string) {
    z = { ...neu, wahl: { ...neu.wahl } };
    if (fmt && board.formate.includes(fmt) && fmt !== format) { format = fmt; opts.onFormat?.(format); }
    q = ''; input.value = '';
    zeige();
    requestAnimationFrame(springe);
  }

  // ---------- Suche im Board ----------
  const markiere = (s: string, t: string) => {
    const w = t.split(' ')[0] ?? '';
    const i = w ? norm(s).indexOf(w) : -1;
    return i < 0 ? esc(s) : `${esc(s.slice(0, i))}<mark>${esc(s.slice(i, i + w.length))}</mark>${esc(s.slice(i + w.length))}`;
  };
  const SUCHE = '?suche';
  /** Der Export kennt weder interne Hinweise noch Funde in Abschnitten, die er weglässt. */
  const funde = opts.export ? board.suche.filter((f) => !f.intern).map((f) => ({ ...f, hinweis: undefined })) : board.suche;
  function zeigeSuche() {
    const t = norm(q);
    for (const x of root.querySelectorAll('[data-reiter]')) x.setAttribute('aria-current', 'false');
    const hits = finde(funde, q);
    const titel = (id: string) => board.reiter.find((r) => r.id === id)?.titel ?? id;
    main.innerHTML = `<section class="results${hits.some((f) => f.farbe) ? '' : ' ohne-farbe'}" aria-label="Suchergebnisse"><h2 class="rh">Treffer für „${esc(q.trim())}“ <span class="sec">${hits.length || 'keine'}</span></h2>`
      + (hits.length ? hits.map((f, i) => `<div class="hit">${f.farbe ? `<i class="dot" style="background:${esc(f.farbe)}"></i>` : '<i class="dot leer"></i>'}<div><b>${markiere(f.titel, t)}</b>${f.wert ? `<button type="button" class="cp" data-copy="${esc(f.wert)}" data-label="${esc(f.titel)}">${markiere(f.wert, t)}</button>` : ''}${!f.wert && f.text ? `<br><span class="sec">${markiere(f.text, t)}</span>` : ''}</div><button type="button" class="link" data-fund="${i}" aria-label="${esc(f.titel)}${f.wert ? ` ${esc(f.wert)}` : ''}: im Reiter ${esc(titel(f.reiter))} zeigen">${esc(titel(f.reiter))}${ICON_WEITER}</button></div>`).join('')
        : '<p class="empty">Kein Treffer. Versuche einen Farbnamen, eine RAL- oder Pantone-Nummer oder Begriffe wie Schutzraum.</p>')
      + '</section>';
    if (gezeigt !== SUCHE) spiele(main, 'ein', 300);
    gezeigt = SUCHE;
    main.onclick = (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-fund]');
      if (!b) return;
      const f = hits[Number(b.dataset.fund)]!;
      main.onclick = null;
      setze({ reiter: f.reiter, wert: f.ziel, wahl: z.wahl }, f.format);
      opts.onZustand(z, format);
    };
  }
  let st: ReturnType<typeof setTimeout> | undefined;
  input.addEventListener('input', () => {
    q = input.value;
    clearTimeout(st);
    st = setTimeout(() => { if (q.trim()) zeigeSuche(); else { main.onclick = null; zeige(); } }, 80);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; q = ''; main.onclick = null; zeige(); } });

  // ---------- Kopieren und Bedienung ----------
  async function kopiere(text: string, label: string, el: HTMLElement) {
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch { /* blockiert */ }
      ta.remove(); el.focus({ preventScroll: true });
    }
    if (ok) {
      melden(`${label} kopiert: ${text.length > 44 ? `${text.slice(0, 44)} …` : text}`);
      el.classList.add('done'); setTimeout(() => el.classList.remove('done'), 1100);
    } else melden('Kopieren blockiert. Wert markieren und mit Strg+C kopieren.', true);
  }

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const c = t.closest<HTMLElement>('[data-copy]');
    if (c) { void kopiere(c.dataset.copy!, c.dataset.label ?? 'Wert', c); return; }
    const r = t.closest<HTMLElement>('[data-reiter]');
    if (r) { main.onclick = null; setze({ reiter: r.dataset.reiter!, wahl: z.wahl }); opts.onZustand(z, format); return; }
    const f = t.closest<HTMLElement>('[data-format]');
    if (f) { format = f.dataset.format!; opts.onFormat?.(format); zeige(); opts.onZustand(z, format); root.querySelector<HTMLElement>(`[data-format="${CSS.escape(format)}"]`)?.focus(); return; }
    const w = t.closest<HTMLElement>('[data-wahl]');
    if (w) { z = { ...z, wahl: { ...z.wahl, [w.dataset.wahl!]: w.dataset.wertWahl! }, wert: undefined }; zeige(); opts.onZustand(z, format); root.querySelector<HTMLElement>(`[data-wahl="${CSS.escape(w.dataset.wahl!)}"][data-wert-wahl="${CSS.escape(w.dataset.wertWahl!)}"]`)?.focus(); return; }
    const x = t.closest<HTMLElement>('[data-fexport]');
    if (x) { void kopiere(farbexport(x.dataset.fexport as 'css', board.farben ?? [], board.formate, format), x.dataset.label ?? 'Farben', x); return; }
    const a = t.closest<HTMLElement>('[data-aktion]');
    if (a) opts.onAktion?.(a.dataset.aktion!, a);
  });

  // Schieber der Umschalter: vor dem Wechsel die alte Stelle merken, danach dorthin zurück und gleiten.
  root.addEventListener('click', (e) => {
    const seg = (e.target as HTMLElement).closest('.seg button')?.closest('.seg');
    const von = seg?.querySelector('[aria-pressed=true]')?.getBoundingClientRect();
    if (!seg || !von) return;
    const nr = [...root.querySelectorAll('.seg')].indexOf(seg);
    requestAnimationFrame(() => {
      const neu = root.querySelectorAll('.seg')[nr]?.querySelector<HTMLElement>('[aria-pressed=true]');
      if (neu) gleite(von, neu);
    });
  }, true);

  const onKey = (e: KeyboardEvent) => {
    const el = document.activeElement;
    if (e.key === '/' && !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) { e.preventDefault(); input.focus(); }
  };
  document.addEventListener('keydown', onKey);

  setze(z);
  return { setze, melden, format: () => format, ende: () => document.removeEventListener('keydown', onKey) };
}

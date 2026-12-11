import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { modules } from '../../modules.config.ts';
import { hostOf, type ModulTreffer } from '../../shared/types.ts';
import { api } from '../api.ts';
import { useStore } from '../store.tsx';
import { Icon } from './Icon.tsx';

type Hit = { key: string; icon: string; title: string; kind: string; swatch?: string; zweizeilig?: boolean; go(): void };

const norm = (s: string) => s.toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '');

function Highlight({ text, q }: { text: string; q: string }) {
  const i = norm(text).indexOf(norm(q));
  if (!q || i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

/**
 * Ein Suchfeld für alles: Werkzeuge, Sammlungen, Zugänge sofort aus dem Speicher,
 * Einträge in Sammlungen kurz danach vom Server. Pfeiltasten wählen, Enter öffnet.
 */
export function Search() {
  const { zugaenge, sammlungen, touch } = useStore();
  const [, navigate] = useLocation();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [remote, setRemote] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  // Enter vor dem Servertreffer: merken und den ersten Treffer öffnen, sobald er da ist.
  const [wantFirst, setWantFirst] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  const close = (clear: boolean) => { setOpen(false); if (clear) setQ(''); };

  const local = useMemo<Hit[]>(() => {
    const t = norm(q.trim());
    if (!t) return [];
    const m = (...s: string[]) => s.some((x) => norm(x).includes(t));
    return [
      ...modules.filter((x) => m(x.name, x.description, ...(x.keywords ?? []))).map((x) => ({
        key: `t:${x.id}`, icon: x.icon, title: x.name, kind: 'Werkzeug', go: () => navigate(`/werkzeug/${x.id}`),
      })),
      ...sammlungen.filter((x) => m(x.name)).map((x) => ({
        key: `c:${x.id}`, icon: x.icon, title: x.name, kind: 'Sammlung', go: () => navigate(`/sammlung/${x.id}`),
      })),
      ...zugaenge.filter((x) => m(x.name, hostOf(x.url), x.tag)).map((x) => ({
        key: `z:${x.id}`, icon: 'bookmark', title: x.name, kind: `Zugang · ${hostOf(x.url)}`,
        go: () => { touch('zugang', x.id); window.open(x.url, '_blank', 'noopener'); },
      })),
    ].slice(0, 12);
  }, [q, modules, sammlungen, zugaenge, navigate, touch]);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setRemote([]); setSearching(false); return; }
    const ctl = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      // Einträge in Sammlungen und Treffer aus den Suchindizes der Module; fällt eine Quelle aus, bleibt die andere.
      const [items, mods] = await Promise.allSettled([
        api<Array<{ id: string; title: string; kind: string; sammlungId: string; sammlung: string }>>(`/search?q=${encodeURIComponent(t)}`, { signal: ctl.signal }),
        api<ModulTreffer[]>(`/modulsuche?q=${encodeURIComponent(t)}`, { signal: ctl.signal }),
      ]);
      if (ctl.signal.aborted) return;
      const rows = items.status === 'fulfilled' ? items.value : [];
      const mt = mods.status === 'fulfilled' ? mods.value : [];
      setRemote([
        ...mt.map((r, i) => ({
          key: `m:${r.modul}:${i}:${r.pfad}`, icon: modules.find((x) => x.id === r.modul)?.icon ?? 'box', swatch: r.farbe, zweizeilig: true,
          title: r.wert ? `${r.wert} · ${r.titel}` : r.titel, kind: `in ${r.modulName} · ${r.unter}`,
          go: () => navigate(`/werkzeug/${r.modul}${r.pfad}`),
        })),
        ...rows.map((r) => ({
          key: `i:${r.id}`, icon: r.kind === 'image' ? 'image' : r.kind === 'link' ? 'link' : 'sticky-note', title: r.title || '(ohne Titel)',
          kind: `in ${r.sammlung}`, go: () => navigate(`/sammlung/${r.sammlungId}?item=${r.id}`),
        })),
      ]);
      setSearching(false);
      if (items.status === 'rejected' && mods.status === 'rejected') setWantFirst(false); /* Suche bleibt lokal */
    }, 160);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [q, navigate]);

  const hits = [...local, ...remote];
  useEffect(() => { setActive(0); setWantFirst(false); }, [q]);
  useEffect(() => {
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el as HTMLElement | null)?.isContentEditable;
      if (e.key === '/' && !typing && !document.querySelector('dialog[open]')) { e.preventDefault(); input.current?.focus(); }
    };
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); };
  }, []);

  const pick = (h: Hit | undefined) => { if (!h) return; h.go(); close(true); setWantFirst(false); input.current?.blur(); };
  useEffect(() => {
    if (wantFirst && !searching) { if (remote[0]) pick(remote[0]); else setWantFirst(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantFirst, searching, remote]);
  const show = open && q.trim().length > 0;

  return (
    <div className="search" ref={box}>
      <label className="find">
        <Icon name="search" size={18} />
        <span className="sr">Suchen</span>
        <input
          ref={input} type="search" placeholder="Suchen" autoComplete="off" spellCheck={false} value={q}
          role="combobox" aria-expanded={show} aria-controls={listId} aria-autocomplete="list"
          aria-activedescendant={show && hits[active] ? `${listId}-${active}` : undefined}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
            else if (e.key === 'Enter') { e.preventDefault(); if (hits[active]) pick(hits[active]); else if (searching) setWantFirst(true); }
            else if (e.key === 'Escape') { if (q) setQ(''); else input.current?.blur(); close(false); }
          }}
        />
        {q ? (
          <button type="button" className="clr" aria-label="Suche leeren" onClick={() => { setQ(''); input.current?.focus(); }}>
            <Icon name="x" size={16} />
          </button>
        ) : <kbd aria-hidden="true">/</kbd>}
      </label>
      {show ? (
        <div className="res" id={listId} role="listbox" aria-label="Suchergebnisse">
          {hits.length === 0 ? <p className="empty-res" role="status">{searching ? 'Suche …' : `Nichts gefunden für „${q.trim()}“.`}</p> : hits.map((h, i) => (
            <div
              key={h.key} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={h.zweizeilig ? 'opt zwei' : 'opt'}
              onPointerEnter={() => setActive(i)} onClick={() => pick(h)}
            >
              {h.swatch ? <i className="swatch" style={{ background: h.swatch }} aria-hidden="true" /> : <Icon name={h.icon} />}
              <span className="t"><Highlight text={h.title} q={q.trim()} /></span>
              <span className="k">{h.kind}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

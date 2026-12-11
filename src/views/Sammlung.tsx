import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useSearch } from 'wouter';
import { hostOf, normUrl, type Item, type SammlungKurz } from '../../shared/types.ts';
import { api, mediaUrl } from '../api.ts';
import { Dialog } from '../components/Dialog.tsx';
import { Icon } from '../components/Icon.tsx';
import { SammlungDialog } from '../components/SammlungDialog.tsx';
import { plural } from '../format.ts';
import { useStore } from '../store.tsx';
import { NotFound } from './NotFound.tsx';

const cache = new Map<string, Item[]>();
const MAX_MB = 40;

export function Sammlung({ id }: { id: string }) {
  const { sammlungen, ready } = useStore();
  const s = sammlungen.find((x) => x.id === id);
  if (!s) return ready ? <NotFound text="Diese Sammlung gibt es nicht oder nicht mehr." /> : null;
  return <SammlungView key={s.id} s={s} />;
}

function SammlungView({ s }: { s: SammlungKurz }) {
  const { touch, toast, bumpCount, removeSammlung, once } = useStore();
  const [, navigate] = useLocation();
  const search = useSearch();
  const [list, setList] = useState<Item[] | null>(cache.get(s.id) ?? null);
  const [fresh, setFresh] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | { kind: 'note' | 'link'; item?: Item } | 'edit' | 'delete'>(null);
  const [lb, setLb] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [upload, setUpload] = useState<{ done: number; total: number } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const update = useCallback((fn: (l: Item[]) => Item[]) => {
    setList((l) => { const next = fn(l ?? []); cache.set(s.id, next); return next; });
  }, [s.id]);

  useEffect(() => {
    touch('coll', s.id);
    let alive = true;
    api<Item[]>(`/sammlungen/${s.id}/items`).then((rows) => { if (!alive) return; cache.set(s.id, rows); setList(rows); setFresh(true); })
      .catch((e) => alive && setLoadErr((e as Error).message));
    return () => { alive = false; };
  }, [s.id, touch]);

  // Direktlink aus der Suche: ?item=<id> öffnet den Eintrag. Gewartet wird auf den
  // frischen Stand, damit auch gerade erst angelegte Einträge gefunden werden.
  useEffect(() => {
    const want = new URLSearchParams(search).get('item');
    if (!want || !list) return;
    if (!fresh && !list.some((x) => x.id === want)) return;
    const it = list.find((x) => x.id === want);
    if (it?.kind === 'link' && it.url) { setLb(null); document.getElementById(`it-${it.id}`)?.focus(); }
    else if (it) setLb(it.id);
    navigate(`/sammlung/${s.id}`, { replace: true });
  }, [search, list, fresh, navigate, s.id]);

  const addFiles = useCallback(async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/') || /\.avif$/i.test(f.name));
    const skipped = files.length - imgs.length;
    const tooBig = imgs.filter((f) => f.size > MAX_MB * 1024 * 1024);
    const ok = imgs.filter((f) => f.size <= MAX_MB * 1024 * 1024);
    if (skipped) toast(`${plural(skipped, 'Datei ist kein Bild', 'Dateien sind keine Bilder')} und wurde${skipped === 1 ? '' : 'n'} übersprungen.`);
    if (tooBig.length) toast(`${plural(tooBig.length, 'Bild ist', 'Bilder sind')} größer als ${MAX_MB} MB.`);
    if (!ok.length) return;
    setUpload({ done: 0, total: ok.length });
    let failed = 0;
    const queue = [...ok];
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const form = new FormData(); form.append('file', f);
        try {
          const item = await api<Item>(`/sammlungen/${s.id}/upload`, { method: 'POST', body: form });
          update((l) => [item, ...l]);
          bumpCount(s.id, 1);
        } catch (e) { failed++; if (failed === 1) toast(`${f.name}: ${(e as Error).message}`); }
        setUpload((u) => (u ? { ...u, done: u.done + 1 } : u));
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    setUpload(null);
    const n = ok.length - failed;
    if (n) toast(`${plural(n, 'Bild', 'Bilder')} hinzugefügt.`);
  }, [s.id, toast, update, bumpCount]);

  // Ziehen und Einfügen auf der ganzen Seite
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; setDrag(true); };
    const over = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const leave = (e: DragEvent) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) setDrag(false); };
    const drop = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; setDrag(false); void addFiles(Array.from(e.dataTransfer?.files ?? [])); };
    const paste = (e: ClipboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) { e.preventDefault(); void addFiles(files); }
    };
    window.addEventListener('dragenter', enter); window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave); window.addEventListener('drop', drop); window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); window.removeEventListener('paste', paste);
    };
  }, [addFiles]);

  const removeItem = useCallback((it: Item) => once(it.id, async () => {
    try {
      await api(`/items/${it.id}`, { method: 'DELETE' });
      let index = 0;
      update((l) => { index = l.findIndex((x) => x.id === it.id); return l.filter((x) => x.id !== it.id); });
      bumpCount(s.id, -1);
      toast(`${it.kind === 'image' ? 'Bild' : it.kind === 'note' ? 'Notiz' : 'Link'} gelöscht.`, async () => {
        await api(`/items/${it.id}/restore`, { method: 'POST' });
        update((l) => { const n = l.filter((x) => x.id !== it.id); n.splice(Math.max(0, index), 0, it); return n; });
        bumpCount(s.id, 1);
      });
    } catch (e) { toast((e as Error).message); }
  }), [s.id, update, bumpCount, toast, once]);

  const viewable = useMemo(() => (list ?? []).filter((x) => x.kind !== 'link'), [list]);
  const n = list?.length ?? s.count;

  return (
    <div className="view">
      <div className="titlerow">
        <h1 className="mega disp">{s.name}</h1>
        <span className="c num">{plural(n, 'Eintrag', 'Einträge')}</span>
        <div className="acts">
          <button className="btn p" type="button" onClick={() => fileInput.current?.click()}><Icon name="upload" size={18} />Bilder</button>
          <button className="btn s" type="button" onClick={() => setDialog({ kind: 'note' })}><Icon name="sticky-note" size={18} />Notiz</button>
          <button className="btn s" type="button" onClick={() => setDialog({ kind: 'link' })}><Icon name="link" size={18} />Link</button>
          <button className="ib" type="button" aria-label="Sammlung bearbeiten" title="Bearbeiten" onClick={() => setDialog('edit')}><Icon name="pencil" size={18} /></button>
          <button className="ib" type="button" aria-label="Sammlung löschen" title="Sammlung löschen" onClick={() => setDialog('delete')}><Icon name="trash-2" size={18} /></button>
        </div>
      </div>
      <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/tiff" multiple hidden onChange={(e) => { void addFiles(Array.from(e.target.files ?? [])); e.target.value = ''; }} />
      {upload ? (
        <div role="status" aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="sec">Lade {upload.done + 1 > upload.total ? upload.total : upload.done + 1} von {upload.total} hoch …</span>
          <div className="progress"><span style={{ width: `${(upload.done / upload.total) * 100}%` }} /></div>
        </div>
      ) : null}
      {loadErr ? <div className="empty"><h2>Nicht geladen</h2><p className="sec">{loadErr}</p></div>
        : !list ? <Masonry items={[4, 3, 5, 3, 4, 5, 3, 4]} height={(h) => h / 4} render={(h, i) => <div key={i} className="item" style={{ aspectRatio: `4 / ${h}`, background: '#fff' }} />} />
        : list.length === 0 ? (
          <div className="empty">
            <h2>Noch leer</h2>
            <p className="sec">Bilder auf diese Seite ziehen, mit Strg+V einfügen oder über die Knöpfe oben hinzufügen.</p>
          </div>
        ) : (
          <Masonry items={list} height={estimate} render={(it, i) => (
              <div className="item-wrap" key={it.id}>
                <ItemCard it={it} i={i} onOpen={() => setLb(it.id)} />
                <div className="tools">
                  {it.kind !== 'image' ? <button type="button" aria-label={`${it.title || 'Eintrag'} bearbeiten`} title="Bearbeiten" onClick={() => setDialog({ kind: it.kind as 'note' | 'link', item: it })}><Icon name="pencil" size={18} /></button> : null}
                  <button type="button" aria-label={`${it.title || 'Eintrag'} löschen`} title="Löschen" onClick={() => void removeItem(it)}><Icon name="trash-2" size={18} /></button>
                </div>
              </div>
            )} />
        )}
      {drag ? <div className="drop"><div>Loslassen, um die Bilder zu „{s.name}“ hinzuzufügen</div></div> : null}

      <Dialog open={typeof dialog === 'object' && dialog !== null} onClose={() => setDialog(null)} label={typeof dialog === 'object' && dialog?.kind === 'link' ? 'Link' : 'Notiz'}>
        {typeof dialog === 'object' && dialog ? (
          <ItemForm sid={s.id} kind={dialog.kind} item={dialog.item} onClose={() => setDialog(null)} onSaved={(it, isNew) => {
            update((l) => (isNew ? [it, ...l] : l.map((x) => (x.id === it.id ? it : x))));
            if (isNew) bumpCount(s.id, 1);
          }} />
        ) : null}
      </Dialog>
      <SammlungDialog open={dialog === 'edit'} onClose={() => setDialog(null)} initial={s} />
      <Dialog open={dialog === 'delete'} onClose={() => setDialog(null)} label="Sammlung löschen">
        <div className="dlg">
          <h2>„{s.name}“ löschen?</h2>
          <p className="sec">{n ? `Die Sammlung und ${plural(n, 'Eintrag', 'Einträge')} verschwinden. Du kannst das direkt danach noch rückgängig machen.` : 'Die leere Sammlung verschwindet.'}</p>
          <div className="foot2">
            <button type="button" className="btn g" autoFocus onClick={() => setDialog(null)}>Abbrechen</button>
            <button type="button" className="btn p" style={{ background: 'var(--err)' }} onClick={async () => {
              try { setDialog(null); await removeSammlung(s); navigate('/'); } catch (e) { toast((e as Error).message); }
            }}>Löschen</button>
          </div>
        </div>
      </Dialog>
      <Lightbox items={viewable} openId={lb} onClose={() => setLb(null)} onNavigate={setLb} onDelete={(it) => { setLb(null); void removeItem(it); }} />
    </div>
  );
}

/** Geschätzte Höhe je Spaltenbreite, damit die Verteilung ohne Messen auskommt. */
const estimate = (it: Item) => it.kind === 'image' ? (it.height ?? 3) / (it.width ?? 4) + (it.title ? 0.18 : 0) : it.kind === 'note' ? 0.75 : 0.45;

/**
 * Mauerwerk mit Lesereihenfolge in Zeilen: Jeder Eintrag kommt in die gerade
 * kürzeste Spalte. Neue Einträge erscheinen dadurch oben links, und „weiter“ in
 * der Ansicht geht nach rechts statt nach unten.
 */
function Masonry<T>({ items, height, render }: { items: T[]; height(it: T): number; render(it: T, i: number): ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(4);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = (w: number) => setCols(w < 600 ? 2 : Math.max(2, Math.min(5, Math.floor((w + 12) / 232))));
    fit(el.clientWidth);
    const ro = new ResizeObserver(([e]) => e && fit(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const columns = useMemo(() => {
    const c = Array.from({ length: cols }, () => ({ h: 0, nodes: [] as ReactNode[] }));
    items.forEach((it, i) => {
      const target = c.reduce((a, b) => (b.h < a.h - 0.01 ? b : a));
      target.nodes.push(render(it, i));
      target.h += height(it);
    });
    return c;
  }, [items, cols, height, render]);
  return (
    <div ref={ref} className="masonry" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {columns.map((c, i) => <div key={i} className="mcol">{c.nodes}</div>)}
    </div>
  );
}

function ItemCard({ it, i, onOpen }: { it: Item; i: number; onOpen(): void }) {
  const [loaded, setLoaded] = useState(false);
  const style = { animationDelay: `${Math.min(i * 22, 260)}ms` };
  if (it.kind === 'image' && it.mediaKey) {
    return (
      <button id={`it-${it.id}`} className="item" type="button" style={style} onClick={onOpen} aria-label={`${it.title || 'Bild'} groß ansehen`}>
        <span className="ph" style={{ aspectRatio: `${it.width ?? 4} / ${it.height ?? 3}`, background: it.tint ?? undefined }}>
          <img src={mediaUrl(it.mediaKey, 'thumb')} alt={it.title} loading={i < 8 ? 'eager' : 'lazy'} decoding="async" className={loaded ? 'on' : undefined} onLoad={() => setLoaded(true)} />
        </span>
        {it.title ? <span className="cap"><span>{it.title}</span></span> : null}
      </button>
    );
  }
  if (it.kind === 'note') {
    return (
      <button id={`it-${it.id}`} className="item note" type="button" style={style} onClick={onOpen} aria-label={`Notiz ${it.title} öffnen`}>
        {it.title ? <b>{it.title}</b> : null}<p>{it.text}</p>
      </button>
    );
  }
  return (
    <a id={`it-${it.id}`} className="item link" href={it.url ?? '#'} target="_blank" rel="noopener noreferrer" style={style}>
      <Icon name="link" size={18} /><b style={{ fontWeight: 600 }}>{it.title}</b><span className="sec">{hostOf(it.url ?? '')}</span>
    </a>
  );
}

function ItemForm({ sid, kind, item, onClose, onSaved }: { sid: string; kind: 'note' | 'link'; item?: Item; onClose(): void; onSaved(it: Item, isNew: boolean): void }) {
  const { toast } = useStore();
  const [title, setTitle] = useState(item?.title ?? '');
  const [text, setText] = useState(item?.text ?? '');
  const [url, setUrl] = useState(item?.url ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="dlg" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (kind === 'link' && !normUrl(url)) { setErr('Bitte eine Webadresse eintragen.'); return; }
      if (kind === 'note' && !text.trim() && !title.trim()) { setErr('Die Notiz ist leer.'); return; }
      setBusy(true);
      try {
        const body = kind === 'note' ? { title: title.trim(), text } : { title: title.trim(), url };
        const saved = item
          ? await api<Item>(`/items/${item.id}`, { method: 'PATCH', json: body })
          : await api<Item>(`/sammlungen/${sid}/items`, { method: 'POST', json: { kind, ...body } });
        onSaved(saved, !item);
        toast(item ? 'Gespeichert.' : kind === 'note' ? 'Notiz hinzugefügt.' : 'Link hinzugefügt.');
        onClose();
      } catch (e2) { setErr((e2 as Error).message); setBusy(false); }
    }}
      onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (e.currentTarget as HTMLFormElement).requestSubmit(); }}>
      <h2>{item ? (kind === 'note' ? 'Notiz bearbeiten' : 'Link bearbeiten') : kind === 'note' ? 'Neue Notiz' : 'Neuer Link'}</h2>
      {kind === 'link' ? (
        <div className="fld">
          <label htmlFor="it-url">Adresse</label>
          <input id="it-url" autoFocus inputMode="url" spellCheck={false} value={url} aria-invalid={Boolean(err)} onChange={(e) => { setUrl(e.target.value); setErr(null); }} />
        </div>
      ) : null}
      <div className="fld">
        <label htmlFor="it-title">Titel{kind === 'link' ? ' (optional)' : ''}</label>
        <input id="it-title" autoFocus={kind === 'note'} value={title} maxLength={120} onChange={(e) => { setTitle(e.target.value); setErr(null); }} />
      </div>
      {kind === 'note' ? (
        <div className="fld">
          <label htmlFor="it-text">Text</label>
          <textarea id="it-text" value={text} onChange={(e) => { setText(e.target.value); setErr(null); }} />
          <span className="help">Strg+Enter speichert.</span>
        </div>
      ) : null}
      {err ? <p className="formerr" role="alert">{err}</p> : null}
      <div className="foot2">
        <button type="button" className="btn g" onClick={onClose}>Abbrechen</button>
        <button type="submit" className="btn p" disabled={busy}>{item ? 'Speichern' : 'Hinzufügen'}</button>
      </div>
    </form>
  );
}

function Lightbox({ items, openId, onClose, onNavigate, onDelete }: {
  items: Item[]; openId: string | null; onClose(): void; onNavigate(id: string): void; onDelete(it: Item): void;
}) {
  const { toast } = useStore();
  const pos = items.findIndex((x) => x.id === openId);
  const it = pos >= 0 ? items[pos] : undefined;
  const step = useCallback((d: number) => {
    if (!items.length || pos < 0) return;
    onNavigate(items[(pos + d + items.length) % items.length]!.id);
  }, [items, pos, onNavigate]);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (!it) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); };
    window.addEventListener('keydown', k);
    // Nachbarn vorladen, damit das Blättern ohne Wartezeit läuft
    for (const d of [1, -1]) { const nb = items[(pos + d + items.length) % items.length]; if (nb?.mediaKey) new Image().src = mediaUrl(nb.mediaKey, 'view'); }
    return () => window.removeEventListener('keydown', k);
  }, [it, step, items, pos]);

  return (
    <Dialog open={Boolean(it)} onClose={onClose} className="lb" label="Ansicht">
      {it ? (
        <>
          <div className="bar">
            <span className="t">{it.title || (it.kind === 'image' ? 'Bild' : 'Notiz')}</span>
            <span className="c num">{pos + 1} / {items.length}</span>
            {it.kind === 'note' ? (
              <button type="button" className="ib" aria-label="Text kopieren" title="Text kopieren" onClick={async () => {
                try { await navigator.clipboard.writeText(it.text ?? ''); toast('Text kopiert.'); } catch { toast('Kopieren nicht möglich.'); }
              }}><Icon name="copy" size={18} /></button>
            ) : it.mediaKey ? (
              <a className="ib" href={mediaUrl(it.mediaKey, 'orig')} download aria-label="Original laden" title="Original laden"><Icon name="download" size={18} /></a>
            ) : null}
            <button type="button" className="btn d" onClick={() => onDelete(it)}><Icon name="trash-2" size={18} />Löschen</button>
            <button type="button" className="ib" aria-label="Schließen" onClick={onClose} autoFocus><Icon name="x" size={18} /></button>
          </div>
          <div className="stage"
            onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
            onTouchEnd={(e) => {
              const x0 = touchX.current; const x1 = e.changedTouches[0]?.clientX;
              if (x0 != null && x1 != null && Math.abs(x1 - x0) > 50) step(x1 < x0 ? 1 : -1);
              touchX.current = null;
            }}>
            {it.kind === 'image' && it.mediaKey
              ? <img key={it.id} src={mediaUrl(it.mediaKey, 'view')} alt={it.title} style={{ aspectRatio: `${it.width} / ${it.height}`, background: it.tint ?? undefined }} />
              : <div className="note">{it.title ? <b style={{ display: 'block', marginBottom: 12, fontSize: 20 }}>{it.title}</b> : null}{it.text}</div>}
            {items.length > 1 ? <>
              <button type="button" className="nav l" aria-label="Vorheriger Eintrag" onClick={() => step(-1)}><Icon name="chevron-left" /></button>
              <button type="button" className="nav r" aria-label="Nächster Eintrag" onClick={() => step(1)}><Icon name="chevron-right" /></button>
            </> : null}
          </div>
        </>
      ) : null}
    </Dialog>
  );
}

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { modules } from '../../modules.config.ts';
import { api } from '../api.ts';
import { useStore } from '../store.tsx';
import { Icon } from './Icon.tsx';
import { Search } from './Search.tsx';
import { SammlungDialog } from './SammlungDialog.tsx';

const datum = () => new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

function NavLink({ href, icon, label, count }: { href: string; icon: string; label: string; count?: number }) {
  const [loc] = useLocation();
  const current = href === '/' ? loc === '/' : loc === href || loc.startsWith(`${href}/`);
  return (
    <Link href={href} className="nv" title={label.length > 22 ? label : undefined} aria-current={current ? 'page' : undefined}>
      <Icon name={icon} />
      <span className="t">{label}</span>
      {count !== undefined ? <span className="n num">{count}</span> : null}
    </Link>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { sammlungen, zugaenge } = useStore();
  const [loc, navigate] = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [newColl, setNewColl] = useState(false);
  const main = useRef<HTMLElement>(null);
  const rail = useRef<HTMLElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);

  // Offene Schublade: Escape schließt, Fokus springt hinein, der Rest ist inert.
  useEffect(() => {
    if (!drawer) return;
    rail.current?.querySelector<HTMLElement>('a,button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDrawer(false); menuBtn.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawer]);
  const first = useRef(true);

  // Nach jedem Seitenwechsel: Schublade zu, nach oben, Fokus auf den Inhalt für Screenreader.
  useEffect(() => {
    setDrawer(false);
    if (first.current) { first.current = false; return; }
    window.scrollTo({ top: 0 });
    main.current?.focus({ preventScroll: true });
  }, [loc]);

  return (
    <div className="app">
      <a className="skip" href="#inhalt">Zum Inhalt</a>
      <header className="hd">
        <button ref={menuBtn} type="button" className="ib menu-btn" aria-label="Navigation öffnen" aria-expanded={drawer} onClick={() => setDrawer((d) => !d)}>
          <Icon name={drawer ? 'x' : 'menu'} />
        </button>
        <Link href="/" className="wm">Kästnerei</Link>
        <span className="sec today">{datum()}</span>
        <Search />
      </header>
      {drawer ? <div className="scrim" onClick={() => setDrawer(false)} /> : null}
      <nav ref={rail} className={drawer ? 'rail open' : 'rail'} aria-label="Navigation">
        <NavLink href="/" icon="house" label="Start" />
        <NavLink href="/zugaenge" icon="bookmark" label="Zugänge" count={zugaenge.length} />
        <p className="grp"><span>Werkzeuge</span></p>
        {modules.map((m) => <NavLink key={m.id} href={`/werkzeug/${m.id}`} icon={m.icon} label={m.name} />)}
        <p className="grp">
          <span>Sammlungen</span>
          <button type="button" aria-label="Neue Sammlung anlegen" title="Neue Sammlung" onClick={() => setNewColl(true)}><Icon name="plus" size={18} /></button>
        </p>
        {/* Nur die Sammlungen scrollen; Start, Zugänge und Abmelden bleiben immer sichtbar. */}
        <div className="colls">
          {sammlungen.map((s) => <NavLink key={s.id} href={`/sammlung/${s.id}`} icon={s.icon} label={s.name} count={s.count} />)}
          {sammlungen.length === 0 ? <button type="button" className="nv" style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--sec)' }} onClick={() => setNewColl(true)}><Icon name="plus" /><span className="t">Erste Sammlung anlegen</span></button> : null}
        </div>
        <div className="foot">
          <span>Gebaut und gepflegt mit Claude</span>
          <button type="button" className="linkbtn" onClick={async () => {
            await api('/auth/logout', { method: 'POST' }).catch(() => {});
            window.location.href = '/';
          }}><Icon name="log-out" size={16} />Abmelden</button>
        </div>
      </nav>
      <main className="main" id="inhalt" ref={main} tabIndex={-1} inert={drawer || undefined}>{children}</main>
      <SammlungDialog open={newColl} onClose={() => setNewColl(false)} onSaved={(s) => navigate(`/sammlung/${s.id}`)} />
    </div>
  );
}

import { useMemo, useState } from 'react';
import { hostOf, normUrl, type Zugang } from '../../shared/types.ts';
import { Dialog } from '../components/Dialog.tsx';
import { Favicon } from '../components/Favicon.tsx';
import { Icon } from '../components/Icon.tsx';
import { useStore } from '../store.tsx';

const ALLE = 'Alle';

export function Zugaenge() {
  const { zugaenge, tags, togglePin, touch, ready } = useStore();
  // Der Filter steht in der Adresse, damit er Neuladen und „Zurück“ übersteht.
  const [tag, setTagState] = useState(() => new URLSearchParams(location.search).get('gruppe') ?? ALLE);
  const setTag = (t: string) => {
    setTagState(t);
    const u = new URL(location.href);
    if (t === ALLE) u.searchParams.delete('gruppe'); else u.searchParams.set('gruppe', t);
    history.replaceState(history.state, '', u);
  };
  const [edit, setEdit] = useState<Zugang | 'neu' | null>(null);
  const [bumped, setBumped] = useState<string | null>(null);
  const current = ready && tag !== ALLE && !tags.includes(tag) ? ALLE : tag;

  const groups = useMemo(() => (current === ALLE ? tags : [current]).map((t) => ({ t, list: zugaenge.filter((z) => z.tag === t) })), [tags, zugaenge, current]);

  const card = (z: Zugang, i: number) => (
    <div className="card-wrap" key={z.id}>
      <a className="fav" href={z.url} target="_blank" rel="noopener noreferrer" style={{ animationDelay: `${Math.min(i * 18, 220)}ms` }}
        onClick={() => touch('zugang', z.id)} aria-label={`${z.name} öffnen, ${hostOf(z.url)}`}>
        <Favicon name={z.name} url={z.url} /><b>{z.name}</b><span className="d">{hostOf(z.url)}</span>
        <Icon name="arrow-up-right" size={18} className="go" />
      </a>
      {z.pinned ? <span className="pinmark" aria-hidden="true"><Icon name="pin" size={16} /></span> : null}
      <div className="tools">
        <button type="button" className={bumped === z.id ? 'bump' : undefined} aria-pressed={z.pinned}
          aria-label={`${z.name} ${z.pinned ? 'vom Start lösen' : 'auf Start anheften'}`} title={z.pinned ? 'Vom Start lösen' : 'Auf Start anheften'}
          onClick={() => { setBumped(z.id); void togglePin(z); setTimeout(() => setBumped(null), 320); }}>
          <Icon name={z.pinned ? 'pin-off' : 'pin'} size={18} />
        </button>
        <button type="button" aria-label={`${z.name} bearbeiten`} title="Bearbeiten" onClick={() => setEdit(z)}><Icon name="pencil" size={18} /></button>
      </div>
    </div>
  );

  return (
    <div className="view">
      <div className="titlerow">
        <h1 className="mega disp">Zugänge</h1>
        <span className="c num">{ready ? `${zugaenge.length} ${zugaenge.length === 1 ? 'Link' : 'Links'} · ` : ''}Anmeldung über 1Password</span>
        <div className="acts"><button className="btn p" type="button" onClick={() => setEdit('neu')}><Icon name="plus" size={18} />Zugang hinzufügen</button></div>
      </div>
      {zugaenge.length ? (
        <div className="chips" role="group" aria-label="Nach Gruppe filtern">
          {[ALLE, ...tags].map((t) => (
            <button key={t} type="button" className="chip" aria-pressed={current === t} onClick={() => setTag(t)}>
              {t}<span className="n num">{t === ALLE ? zugaenge.length : zugaenge.filter((z) => z.tag === t).length}</span>
            </button>
          ))}
        </div>
      ) : null}
      {!ready ? (
        <div className="zgrid" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skel fav-skel" />)}</div>
      ) : !zugaenge.length ? (
        <div className="empty">
          <h2>Noch keine Zugänge</h2>
          <p className="sec">Lege den ersten Link an. Die Anmeldung übernimmt 1Password.</p>
          <button className="btn p" type="button" onClick={() => setEdit('neu')}><Icon name="plus" size={18} />Zugang hinzufügen</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {groups.map(({ t, list }, gi) => current === ALLE ? (
            <section className="zsec" key={t} aria-labelledby={`zs-${gi}`}>
              <h2 id={`zs-${gi}`}>{t}</h2>
              <div className="zgrid">{list.map(card)}</div>
            </section>
          ) : <div className="zgrid" key={t}>{list.map(card)}</div>)}
        </div>
      )}
      <Dialog open={edit !== null} onClose={() => setEdit(null)} label={edit === 'neu' ? 'Zugang hinzufügen' : 'Zugang bearbeiten'}>
        {edit ? <ZugangForm initial={edit === 'neu' ? undefined : edit} presetTag={current === ALLE ? undefined : current} onClose={() => setEdit(null)} /> : null}
      </Dialog>
    </div>
  );
}

function ZugangForm({ initial, presetTag, onClose }: { initial?: Zugang; presetTag?: string; onClose(): void }) {
  const { zugaenge, tags, saveZugang, removeZugang, toast } = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [url, setUrl] = useState(initial?.url ?? '');
  const [tag, setTag] = useState(initial?.tag ?? presetTag ?? tags[0] ?? '');
  const [pinned, setPinned] = useState(initial?.pinned ?? false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const nameTouched = useState(Boolean(initial))[0];

  const dupe = useMemo(() => {
    const n = normUrl(url);
    if (!n) return null;
    const h = hostOf(n);
    return zugaenge.find((z) => z.id !== initial?.id && hostOf(z.url) === h) ?? null;
  }, [url, zugaenge, initial]);

  const suggestName = (u: string) => {
    if (nameTouched || name) return;
    const n = normUrl(u);
    if (!n) return;
    const h = hostOf(n).split('.');
    const base = h.length > 2 ? h[h.length - 2] : h[0];
    if (base) setName(base.charAt(0).toUpperCase() + base.slice(1));
  };

  return (
    <form className="dlg" noValidate onSubmit={async (e) => {
      e.preventDefault();
      const next: Record<string, string> = {};
      if (!name.trim()) next.name = 'Bitte einen Namen eintragen.';
      if (!normUrl(url)) next.url = 'Bitte eine Webadresse eintragen, etwa elster.de.';
      if (!tag.trim()) next.tag = 'Bitte eine Gruppe wählen oder neu eintragen.';
      setErrs(next);
      if (Object.keys(next).length) { document.getElementById(`z-${Object.keys(next)[0]}`)?.focus(); return; }
      setBusy(true);
      try {
        await saveZugang({ id: initial?.id, name: name.trim(), url, tag: tag.trim(), pinned });
        toast(initial ? 'Gespeichert.' : `„${name.trim()}“ hinzugefügt.`);
        onClose();
      } catch (e2) { setErrs({ form: (e2 as Error).message }); setBusy(false); }
    }}>
      <h2>{initial ? 'Zugang bearbeiten' : 'Zugang hinzufügen'}</h2>
      <div className="fld">
        <label htmlFor="z-url">Adresse</label>
        <input id="z-url" autoFocus={!initial} inputMode="url" autoComplete="off" spellCheck={false} placeholder="elster.de" value={url}
          aria-invalid={Boolean(errs.url)} aria-describedby="z-url-help"
          onChange={(e) => { setUrl(e.target.value); setErrs((x) => ({ ...x, url: '' })); }} onBlur={(e) => suggestName(e.target.value)} />
        {errs.url ? <span className="err" id="z-url-help">{errs.url}</span>
          : dupe ? <span className="help" id="z-url-help">„{dupe.name}“ zeigt schon auf {hostOf(dupe.url)}.</span> : null}
      </div>
      <div className="fld">
        <label htmlFor="z-name">Name</label>
        <input id="z-name" autoFocus={Boolean(initial)} value={name} maxLength={80} aria-invalid={Boolean(errs.name)} aria-describedby={errs.name ? 'z-name-err' : undefined}
          onChange={(e) => { setName(e.target.value); setErrs((x) => ({ ...x, name: '' })); }} />
        {errs.name ? <span className="err" id="z-name-err">{errs.name}</span> : null}
      </div>
      <div className="fld">
        <label htmlFor="z-tag">Gruppe</label>
        <input id="z-tag" list="z-tags" value={tag} maxLength={40} aria-invalid={Boolean(errs.tag)} aria-describedby={errs.tag ? 'z-tag-err' : undefined}
          onChange={(e) => { setTag(e.target.value); setErrs((x) => ({ ...x, tag: '' })); }} />
        <datalist id="z-tags">{tags.map((t) => <option key={t} value={t} />)}</datalist>
        {tags.length ? (
          <div className="suggest" aria-label="Vorhandene Gruppen">
            {tags.map((t) => <button key={t} type="button" aria-pressed={t === tag} onClick={() => setTag(t)} style={t === tag ? { background: 'var(--blue)', color: '#fff' } : undefined}>{t}</button>)}
          </div>
        ) : null}
        {errs.tag ? <span className="err" id="z-tag-err">{errs.tag}</span> : null}
      </div>
      <label className="chk"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />Auf Start anheften</label>
      {errs.form ? <p className="formerr" role="alert">{errs.form}</p> : null}
      <div className="foot2">
        {initial ? <button type="button" className="btn d" onClick={async () => {
          try { await removeZugang(initial); onClose(); } catch (e2) { setErrs({ form: (e2 as Error).message }); }
        }}><Icon name="trash-2" size={18} />Löschen</button> : null}
        <button type="button" className="btn g" onClick={onClose}>Abbrechen</button>
        <button type="submit" className="btn p" disabled={busy}>{initial ? 'Speichern' : 'Hinzufügen'}</button>
      </div>
    </form>
  );
}

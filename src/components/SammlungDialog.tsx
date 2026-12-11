import { useState } from 'react';
import { COLL_ICONS, type SammlungKurz } from '../../shared/types.ts';
import { useStore } from '../store.tsx';
import { Dialog } from './Dialog.tsx';
import { Icon } from './Icon.tsx';

export function SammlungDialog({ open, onClose, initial, onSaved }: {
  open: boolean; onClose(): void; initial?: SammlungKurz; onSaved?(s: SammlungKurz): void;
}) {
  return (
    <Dialog open={open} onClose={onClose} label={initial ? 'Sammlung bearbeiten' : 'Neue Sammlung'}>
      <Form initial={initial} onClose={onClose} onSaved={onSaved} />
    </Dialog>
  );
}

function Form({ initial, onClose, onSaved }: { initial?: SammlungKurz; onClose(): void; onSaved?(s: SammlungKurz): void }) {
  const { saveSammlung, toast } = useStore();
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? 'images');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form className="dlg" noValidate onSubmit={async (e) => {
      e.preventDefault();
      if (!name.trim()) { setErr('Bitte einen Namen eintragen.'); return; }
      setBusy(true);
      try {
        const s = await saveSammlung({ id: initial?.id, name: name.trim(), icon });
        toast(initial ? 'Gespeichert.' : `Sammlung „${s.name}“ angelegt.`);
        onClose();
        onSaved?.(s);
      } catch (e2) { setErr((e2 as Error).message); setBusy(false); }
    }}>
      <h2>{initial ? 'Sammlung bearbeiten' : 'Neue Sammlung'}</h2>
      <div className="fld">
        <label htmlFor="coll-name">Name</label>
        <input id="coll-name" autoFocus value={name} maxLength={60} aria-invalid={Boolean(err)} aria-describedby={err ? 'coll-err' : undefined}
          onChange={(e) => { setName(e.target.value); setErr(null); }} />
        {err ? <span className="err" id="coll-err">{err}</span> : null}
      </div>
      <fieldset className="fld" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ fontWeight: 500, marginBottom: 6 }}>Symbol</legend>
        <div className="icons">
          {COLL_ICONS.map((n) => (
            <span key={n}>
              <input type="radio" name="coll-icon" id={`ci-${n}`} value={n} checked={icon === n} onChange={() => setIcon(n)} />
              <label htmlFor={`ci-${n}`} title={n}><Icon name={n} /><span className="sr">{n}</span></label>
            </span>
          ))}
        </div>
      </fieldset>
      <div className="foot2">
        <button type="button" className="btn g" onClick={onClose}>Abbrechen</button>
        <button type="submit" className="btn p" disabled={busy}>{initial ? 'Speichern' : 'Anlegen'}</button>
      </div>
    </form>
  );
}

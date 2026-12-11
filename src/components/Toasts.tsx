import { useStore } from '../store.tsx';
import { Icon } from './Icon.tsx';

export function Toasts() {
  const { toasts, dismiss, toast } = useStore();
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={t.out ? 'toast out' : 'toast'}>
          <span>{t.text}</span>
          {t.undo ? (
            <button type="button" onClick={async () => {
              dismiss(t.id);
              try { await t.undo!(); toast('Wiederhergestellt.'); } catch (e) { toast((e as Error).message); }
            }}>Rückgängig</button>
          ) : null}
          <button type="button" className="x" aria-label="Meldung schließen" onClick={() => dismiss(t.id)}><Icon name="x" size={16} /></button>
        </div>
      ))}
    </div>
  );
}

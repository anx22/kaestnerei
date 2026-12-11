import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Nativer <dialog>: Fokusfalle, Escape und Hintergrund liefert der Browser.
 * Beim Schließen kehrt der Fokus zum auslösenden Element zurück.
 */
export function Dialog({ open, onClose, children, className, label }: {
  open: boolean; onClose(): void; children: ReactNode; className?: string; label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => () => {
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
  }, []);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={label}
      onClose={() => {
        onClose();
        const o = opener.current;
        if (o instanceof HTMLElement && o.isConnected) requestAnimationFrame(() => o.focus());
      }}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      {open ? children : null}
    </dialog>
  );
}

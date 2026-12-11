import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Bootstrap, Recent, SammlungKurz, Zugang } from '../shared/types.ts';
import { api } from './api.ts';

type Toast = { id: number; text: string; undo?: () => void | Promise<void>; out?: boolean };

type Store = Bootstrap & {
  ready: boolean;
  error: string | null;
  reload(): Promise<void>;
  toast(text: string, undo?: () => void | Promise<void>): void;
  toasts: Toast[];
  dismiss(id: number): void;
  touch(kind: Recent['kind'], refId: string): void;
  saveZugang(input: Omit<Zugang, 'id'> & { id?: string }): Promise<Zugang>;
  removeZugang(z: Zugang): Promise<void>;
  togglePin(z: Zugang): Promise<void>;
  saveSammlung(input: { id?: string; name: string; icon: string }): Promise<SammlungKurz>;
  removeSammlung(s: SammlungKurz): Promise<void>;
  bumpCount(id: string, delta: number): void;
  /** Führt `fn` je ID nur einmal gleichzeitig aus. */
  once(id: string, fn: () => Promise<void>): Promise<void>;
};

const Ctx = createContext<Store | null>(null);
const EMPTY: Bootstrap = { zugaenge: [], tags: [], sammlungen: [], recent: [], moduleOrigin: '' };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Bootstrap>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seq = useRef(0);

  const reload = useCallback(async () => {
    try {
      setData(await api<Bootstrap>('/bootstrap'));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  const dismiss = useCallback((id: number) => {
    setToasts((t) => t.map((x) => (x.id === id ? { ...x, out: true } : x)));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 180);
  }, []);

  const toast = useCallback((text: string, undo?: Toast['undo']) => {
    const id = ++seq.current;
    // Höchstens drei Meldungen; eine mit „Rückgängig“ wird nicht von späteren verdrängt.
    setToasts((t) => {
      const next = [...t, { id, text, undo }];
      while (next.length > 3) {
        const i = next.findIndex((x) => !x.undo);
        next.splice(i === -1 ? 0 : i, 1);
      }
      return next;
    });
    setTimeout(() => dismiss(id), undo ? 7000 : 3500);
  }, [dismiss]);

  const touch = useCallback((kind: Recent['kind'], refId: string) => {
    const at = new Date().toISOString();
    setData((d) => ({ ...d, recent: [{ kind, refId, at }, ...d.recent.filter((r) => !(r.kind === kind && r.refId === refId))].slice(0, 12) }));
    void api('/recent', { method: 'POST', json: { kind, refId } }).catch(() => {});
  }, []);

  const withTags = (zugaenge: Zugang[], tags: string[]) => {
    const all = [...tags];
    for (const z of zugaenge) if (!all.includes(z.tag)) all.push(z.tag);
    return all.filter((t) => zugaenge.some((z) => z.tag === t));
  };

  const saveZugang = useCallback(async (input: Omit<Zugang, 'id'> & { id?: string }) => {
    const { id, ...body } = input;
    const saved = id
      ? await api<Zugang>(`/zugaenge/${id}`, { method: 'PATCH', json: body })
      : await api<Zugang>('/zugaenge', { method: 'POST', json: body });
    setData((d) => {
      const zugaenge = [...d.zugaenge.filter((z) => z.id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name, 'de'));
      return { ...d, zugaenge, tags: withTags(zugaenge, d.tags) };
    });
    return saved;
  }, []);

  // Laufende Löschungen je ID: ein Doppelklick löst nur eine aus.
  const busy = useRef(new Set<string>());
  const once = useCallback(async (id: string, fn: () => Promise<void>) => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    try { await fn(); } finally { busy.current.delete(id); }
  }, []);

  const removeZugang = useCallback((z: Zugang) => once(z.id, async () => {
    await api(`/zugaenge/${z.id}`, { method: 'DELETE' });
    setData((d) => { const zugaenge = d.zugaenge.filter((x) => x.id !== z.id); return { ...d, zugaenge, tags: withTags(zugaenge, d.tags) }; });
    toast(`„${z.name}“ gelöscht.`, async () => {
      await api(`/zugaenge/${z.id}/restore`, { method: 'POST' });
      setData((d) => { const zugaenge = [...d.zugaenge.filter((x) => x.id !== z.id), z].sort((a, b) => a.name.localeCompare(b.name, 'de')); return { ...d, zugaenge, tags: withTags(zugaenge, d.tags) }; });
    });
  }), [toast, once]);

  const togglePin = useCallback(async (z: Zugang) => {
    const pinned = !z.pinned;
    setData((d) => ({ ...d, zugaenge: d.zugaenge.map((x) => (x.id === z.id ? { ...x, pinned } : x)) }));
    try {
      await api(`/zugaenge/${z.id}`, { method: 'PATCH', json: { pinned } });
    } catch (e) {
      setData((d) => ({ ...d, zugaenge: d.zugaenge.map((x) => (x.id === z.id ? { ...x, pinned: !pinned } : x)) }));
      toast((e as Error).message);
    }
  }, [toast]);

  const saveSammlung = useCallback(async ({ id, ...body }: { id?: string; name: string; icon: string }) => {
    const saved = id
      ? await api<Omit<SammlungKurz, 'count'>>(`/sammlungen/${id}`, { method: 'PATCH', json: body })
      : await api<SammlungKurz>('/sammlungen', { method: 'POST', json: body });
    let result!: SammlungKurz;
    setData((d) => {
      const prev = d.sammlungen.find((s) => s.id === saved.id);
      result = { count: prev?.count ?? 0, ...saved };
      return { ...d, sammlungen: prev ? d.sammlungen.map((s) => (s.id === saved.id ? result : s)) : [...d.sammlungen, result] };
    });
    return result ?? { count: 0, ...saved };
  }, []);

  const removeSammlung = useCallback((s: SammlungKurz) => once(s.id, async () => {
    await api(`/sammlungen/${s.id}`, { method: 'DELETE' });
    let index = 0;
    setData((d) => { index = d.sammlungen.findIndex((x) => x.id === s.id); return { ...d, sammlungen: d.sammlungen.filter((x) => x.id !== s.id) }; });
    toast(`Sammlung „${s.name}“ gelöscht.`, async () => {
      await api(`/sammlungen/${s.id}/restore`, { method: 'POST' });
      setData((d) => { const list = d.sammlungen.filter((x) => x.id !== s.id); list.splice(Math.max(0, index), 0, s); return { ...d, sammlungen: list }; });
    });
  }), [toast, once]);

  const bumpCount = useCallback((id: string, delta: number) => {
    setData((d) => ({ ...d, sammlungen: d.sammlungen.map((s) => (s.id === id ? { ...s, count: Math.max(0, s.count + delta) } : s)) }));
  }, []);

  const value = useMemo<Store>(() => ({
    ...data, ready, error, reload, toast, toasts, dismiss, touch, saveZugang, removeZugang, togglePin, saveSammlung, removeSammlung, bumpCount, once,
  }), [data, ready, error, reload, toast, toasts, dismiss, touch, saveZugang, removeZugang, togglePin, saveSammlung, removeSammlung, bumpCount, once]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider fehlt');
  return s;
}

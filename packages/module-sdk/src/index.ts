import { FROM_MODULE, isShellMessage, type ModuleMessage } from './protocol.ts';

/**
 * Bridge für Module. Ein Modul ruft `connect()` einmal auf und bekommt Höhenanpassung,
 * Meldungen in der Hülle und einen eigenen Schlüsselspeicher.
 *
 *   const k = await connect();
 *   k.notify('Kopiert');
 *   await k.storage.set('einstellungen', { … });
 *
 * Läuft das Modul ohne Hülle (direkt geöffnet), fällt der Speicher auf localStorage zurück.
 */
export type Kaestnerei = {
  embedded: boolean;
  notify(text: string): void;
  navigate(to: string): void;
  storage: { get<T>(key: string): Promise<T | null>; set(key: string, value: unknown): Promise<void>; remove(key: string): Promise<void> };
};

type Outgoing = ModuleMessage extends infer M ? (M extends ModuleMessage ? Omit<M, 'source'> : never) : never;

type Session = { module: string; token: string; exp: number; apiBase: string };

export function connect(opts: { shellOrigin?: string; timeoutMs?: number } = {}): Promise<Kaestnerei> {
  const embedded = window.parent !== window;
  const post = (m: Outgoing) => { if (embedded) window.parent.postMessage({ source: FROM_MODULE, ...m }, opts.shellOrigin ?? '*'); };
  let session: Session | null = null;
  let parentOrigin: string | null = null;

  const local = {
    async get<T>(key: string) { try { const v = localStorage.getItem(`kae:${key}`); return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
    async set(key: string, value: unknown) { try { localStorage.setItem(`kae:${key}`, JSON.stringify(value)); } catch { /* voll */ } },
    async remove(key: string) { try { localStorage.removeItem(`kae:${key}`); } catch { /* egal */ } },
  };

  const remote = {
    async call(method: string, key: string, body?: string) {
      if (!session) throw new Error('Keine Verbindung zur Kästnerei');
      const r = await fetch(`${session.apiBase}/kv/${encodeURIComponent(key)}`, { method, body, headers: { Authorization: `Bearer ${session.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) } });
      if (!r.ok) throw new Error(`Speicher antwortet mit ${r.status}`);
      return r.json();
    },
    async get<T>(key: string) { return ((await remote.call('GET', key)) as { value: T | null }).value; },
    async set(key: string, value: unknown) { await remote.call('PUT', key, JSON.stringify(value)); },
    async remove(key: string) { await remote.call('DELETE', key); },
  };

  // Höhe melden, damit die Hülle das iframe ohne eigenen Scrollbalken zeigt.
  if (embedded) {
    let last = 0;
    const ro = new ResizeObserver(() => {
      const h = Math.ceil(document.documentElement.scrollHeight);
      if (h !== last) { last = h; post({ type: 'resize', height: h }); }
    });
    ro.observe(document.documentElement);
  }

  return new Promise((resolve) => {
    const api = (store: typeof local): Kaestnerei => ({
      embedded,
      notify: (text) => post({ type: 'notify', text }),
      navigate: (to) => post({ type: 'navigate', to }),
      storage: store,
    });
    if (!embedded) { resolve(api(local)); return; }
    const timer = setTimeout(() => resolve(api(local)), opts.timeoutMs ?? 4000);
    window.addEventListener('message', (e) => {
      if (e.source !== window.parent || !isShellMessage(e.data)) return;
      if (opts.shellOrigin && e.origin !== opts.shellOrigin) return;
      if (parentOrigin && e.origin !== parentOrigin) return;
      if (e.data.type === 'init') {
        parentOrigin = e.origin;
        session = { module: e.data.module, token: e.data.token, exp: e.data.exp, apiBase: e.data.apiBase };
        clearTimeout(timer);
        resolve(api(remote));
        // Token kurz vor Ablauf erneuern lassen
        const renew = () => { post({ type: 'token-request' }); };
        setInterval(() => { if (session && session.exp * 1000 - Date.now() < 120_000) renew(); }, 30_000);
      } else if (e.data.type === 'token' && session) {
        session.token = e.data.token; session.exp = e.data.exp;
      }
    });
    post({ type: 'ready' });
  });
}

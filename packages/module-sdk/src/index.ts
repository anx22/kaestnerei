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
  let renewing: ReturnType<typeof setInterval> | undefined;

  const local = {
    async get<T>(key: string) { try { const v = localStorage.getItem(`kae:${key}`); return v ? (JSON.parse(v) as T) : null; } catch { return null; } },
    async set(key: string, value: unknown) { try { localStorage.setItem(`kae:${key}`, JSON.stringify(value)); } catch { /* voll */ } },
    async remove(key: string) { try { localStorage.removeItem(`kae:${key}`); } catch { /* egal */ } },
  };

  // Wartet auf ein frisches Token, etwa nach dem Ruhezustand des Geräts.
  let tokenWaiters: Array<() => void> = [];
  const freshToken = () => new Promise<void>((res) => {
    tokenWaiters.push(res);
    post({ type: 'token-request' });
    setTimeout(res, 3000);
  });

  const remote = {
    async call(method: string, key: string, body?: string, retry = true): Promise<unknown> {
      if (!session) throw new Error('Keine Verbindung zur Kästnerei');
      const r = await fetch(`${session.apiBase}/kv/${encodeURIComponent(key)}`, { method, body, headers: { Authorization: `Bearer ${session.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) } });
      if (r.status === 401 && retry) { await freshToken(); return remote.call(method, key, body, false); }
      if (!r.ok) throw new Error(`Speicher antwortet mit ${r.status}`);
      return r.json();
    },
    async get<T>(key: string) { return ((await remote.call('GET', key)) as { value: T | null }).value; },
    async set(key: string, value: unknown) { await remote.call('PUT', key, JSON.stringify(value)); },
    async remove(key: string) { await remote.call('DELETE', key); },
  };

  // In der Hülle zählt der Server-Speicher, sobald die Verbindung steht, auch wenn sie
  // erst nach Ablauf der Wartezeit kommt. Bis dahin hilft localStorage aus.
  const adaptive = {
    get: <T,>(key: string) => (session ? remote.get<T>(key) : local.get<T>(key)),
    set: (key: string, value: unknown) => (session ? remote.set(key, value) : local.set(key, value)),
    remove: (key: string) => (session ? remote.remove(key) : local.remove(key)),
  };

  // Höhe melden, damit die Hülle das iframe ohne eigenen Scrollbalken zeigt.
  if (embedded) {
    let last = 0;
    const ro = new ResizeObserver(() => {
      // Höhe des Inhalts, nicht des Fensters: scrollHeight wäre nie kleiner als das iframe.
      const h = Math.ceil(document.body.getBoundingClientRect().height);
      if (h !== last) { last = h; post({ type: 'resize', height: h }); }
    });
    ro.observe(document.body);
  }

  return new Promise((resolve) => {
    const api = (store: typeof local): Kaestnerei => ({
      embedded,
      notify: (text) => post({ type: 'notify', text }),
      navigate: (to) => post({ type: 'navigate', to }),
      storage: store,
    });
    if (!embedded) { resolve(api(local)); return; }
    const timer = setTimeout(() => resolve(api(adaptive)), opts.timeoutMs ?? 6000);
    window.addEventListener('message', (e) => {
      if (e.source !== window.parent || !isShellMessage(e.data)) return;
      if (opts.shellOrigin && e.origin !== opts.shellOrigin) return;
      if (parentOrigin && e.origin !== parentOrigin) return;
      if (e.data.type === 'init') {
        parentOrigin = e.origin;
        session = { module: e.data.module, token: e.data.token, exp: e.data.exp, apiBase: e.data.apiBase };
        clearTimeout(timer);
        resolve(api(adaptive));
        // Token kurz vor Ablauf erneuern lassen
        const renew = () => { post({ type: 'token-request' }); };
        if (!renewing) renewing = setInterval(() => { if (session && session.exp * 1000 - Date.now() < 120_000) renew(); }, 30_000);
      } else if (e.data.type === 'token' && session) {
        session.token = e.data.token; session.exp = e.data.exp;
        const waiting = tokenWaiters; tokenWaiters = [];
        for (const w of waiting) w();
      }
    });
    post({ type: 'ready' });
  });
}

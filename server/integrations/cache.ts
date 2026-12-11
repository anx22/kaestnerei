/**
 * Ergebnisse externer Quellen halten, nach Ablauf im Hintergrund erneuern und bis
 * dahin den alten Stand liefern. Eine langsame Quelle bremst so nur den allerersten
 * Abruf, und auch den nur bis `waitMs`. Fehlschläge gelten 30 Sekunden.
 */
export function cached<T extends { ok: boolean }>(ttlMs: number, load: () => Promise<T>) {
  let last: { at: number; value: T } | undefined;
  let pending: Promise<T> | undefined;
  const refresh = () => (pending ??= load()
    .then((value) => { last = { at: Date.now(), value }; return value; })
    .finally(() => { pending = undefined; }));
  return (waitMs = 2500): Promise<T> => {
    if (last && Date.now() - last.at < (last.value.ok ? ttlMs : 30_000)) return Promise.resolve(last.value);
    const p = refresh();
    if (last) return Promise.resolve(last.value);
    return withTimeout(p, waitMs);
  };
}

export async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error('Zeitüberschreitung')), ms); })]);
  } finally { clearTimeout(t); }
}

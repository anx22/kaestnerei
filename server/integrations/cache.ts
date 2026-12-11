/** Ergebnisse externer Quellen für einige Minuten halten. Fehler werden kürzer gehalten. */
export function cached<T>(ttlMs: number, load: () => Promise<T>) {
  let value: { at: number; data: Promise<T>; ok: boolean } | undefined;
  return () => {
    const now = Date.now();
    if (value && now - value.at < (value.ok ? ttlMs : 30_000)) return value.data;
    const entry = { at: now, ok: true, data: load() };
    entry.data.catch(() => { entry.ok = false; });
    value = entry;
    return entry.data;
  };
}

export async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error('Zeitüberschreitung')), ms); })]);
  } finally { clearTimeout(t); }
}

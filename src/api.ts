export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** Dünner Wrapper um fetch: JSON rein, JSON raus, deutsche Fehlermeldung bei Problemen. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...rest,
      headers: json !== undefined ? { 'Content-Type': 'application/json', ...rest.headers } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError('Keine Verbindung zum Server. Bitte gleich noch einmal versuchen.', 0);
  }
  if (res.status === 401 && !path.startsWith('/auth/')) {
    window.dispatchEvent(new CustomEvent('kae:unauthorized'));
  }
  const body = res.headers.get('content-type')?.includes('json') ? await res.json() : undefined;
  if (!res.ok) throw new ApiError((body as { error?: string } | undefined)?.error ?? `Fehler ${res.status}`, res.status);
  return body as T;
}

export const mediaUrl = (key: string, v: 'thumb' | 'view' | 'orig' = 'thumb') => `/api/media/${encodeURIComponent(key)}?v=${v}`;
export const faviconUrl = (host: string) => `/api/favicon/${encodeURIComponent(host)}`;

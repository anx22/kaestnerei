import { useState } from 'react';
import { hostOf } from '../../shared/types.ts';
import { faviconUrl } from '../api.ts';

/** Favicon vom eigenen Server, sonst der Anfangsbuchstabe. */
export function Favicon({ name, url }: { name: string; url: string }) {
  const [failed, setFailed] = useState(false);
  let host = hostOf(url);
  try { host = new URL(url).hostname; } catch { /* bleibt */ }
  return (
    <span className="mono" aria-hidden="true">
      {failed ? (name.trim().charAt(0).toUpperCase() || '?') : (
        <img src={faviconUrl(host)} alt="" width={22} height={22} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

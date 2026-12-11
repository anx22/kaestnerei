import { useEffect, useRef, useState } from 'react';
import { useLocation, useSearch } from 'wouter';
import { findModule, type ModuleManifest } from '../../modules.config.ts';
import { FROM_SHELL, isModuleMessage, isModulePath } from '../../packages/module-sdk/src/protocol.ts';
import { api } from '../api.ts';
import { Icon } from '../components/Icon.tsx';
import { fmtRel } from '../format.ts';
import { useStore } from '../store.tsx';
import { NotFound } from './NotFound.tsx';

export function Werkzeug({ id }: { id: string }) {
  const m = findModule(id);
  if (!m) return <NotFound text="Dieses Werkzeug gibt es nicht." />;
  return <ModuleFrame key={m.id} m={m} />;
}

function ModuleFrame({ m }: { m: ModuleManifest }) {
  const { moduleOrigin, recent, touch, toast } = useStore();
  const [loc, navigate] = useLocation();
  const search = useSearch();
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [last] = useState(() => recent.find((r) => r.kind === 'tool' && r.refId === m.id)?.at);

  const src = /^https?:\/\//.test(m.src) ? m.src : moduleOrigin ? `${moduleOrigin}${m.src}` : '';
  const origin = src ? new URL(src).origin : '';
  // Speicher-Token gibt es nur für Module auf dem eigenen Modul-Ursprung.
  const ownOrigin = Boolean(moduleOrigin) && origin === moduleOrigin;
  const readyRef = useRef(false);

  // Unterpfad des Moduls: alles nach /werkzeug/<id>, samt Abfrage. Das Modul meldet
  // Wechsel, die Hülle ersetzt die Adresse ohne neuen Verlaufseintrag.
  const basis = `/werkzeug/${m.id}`;
  const modPath = (loc.slice(basis.length) || '/') + (search ? `?${search}` : '');
  const pathRef = useRef(modPath);
  const known = useRef(modPath);
  pathRef.current = modPath;

  useEffect(() => { touch('tool', m.id); }, [m.id, touch]);

  useEffect(() => {
    if (!origin) return;
    const send = (msg: object) => frame.current?.contentWindow?.postMessage({ source: FROM_SHELL, ...msg }, origin);
    const issue = () => api<{ token: string; exp: number }>(`/modules/${m.id}/token`, { method: 'POST' });
    const onMsg = async (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow || !isModuleMessage(e.data)) return;
      const d = e.data;
      if (d.type === 'ready') {
        readyRef.current = true;
        setReady(true);
        setFailed(false);
        if (!ownOrigin) return;
        known.current = pathRef.current;
        try { const t = await issue(); send({ type: 'init', module: m.id, ...t, apiBase: `${origin}/api/${m.id}`, path: pathRef.current }); } catch (err) { toast((err as Error).message); }
      } else if (d.type === 'token-request') {
        if (!ownOrigin) return;
        try { send({ type: 'token', ...(await issue()) }); } catch { /* Modul fällt auf lokalen Speicher zurück */ }
      } else if (d.type === 'resize') {
        if (Number.isFinite(d.height)) setHeight(Math.max(240, Math.min(d.height, 20000)));
      } else if (d.type === 'notify') {
        toast(String(d.text).slice(0, 200));
      } else if (d.type === 'path') {
        if (!isModulePath(d.path)) return;
        known.current = d.path;
        if (d.path !== pathRef.current) navigate(`${basis}${d.path === '/' ? '' : d.path}`, { replace: true });
      } else if (d.type === 'navigate') {
        if (typeof d.to === 'string' && d.to.startsWith('/')) navigate(d.to);
      }
    };
    window.addEventListener('message', onMsg);
    // Meldet sich das Modul nicht binnen zehn Sekunden, wird das gesagt statt endlos geladen.
    const t = setTimeout(() => { if (!readyRef.current) setFailed(true); }, 10000);
    return () => { window.removeEventListener('message', onMsg); clearTimeout(t); };
  }, [origin, ownOrigin, m.id, basis, navigate, toast]);

  // Wechsel in der Hülle, etwa ein Suchtreffer im Modul: dem Modul den neuen Pfad schicken.
  useEffect(() => {
    if (!readyRef.current || !ownOrigin || modPath === known.current) return;
    known.current = modPath;
    frame.current?.contentWindow?.postMessage({ source: FROM_SHELL, type: 'path', path: modPath }, origin);
  }, [modPath, origin, ownOrigin]);

  return (
    <div className="view" style={{ gap: 12 }}>
      {/* Im Werkzeug zählt das Werkzeug: kleine Kopfzeile statt Riesentitel. */}
      <div className="modhead">
        <Icon name={m.icon} size={22} />
        <h1>{m.name}</h1>
        <span className="sec">{last ? `zuletzt geöffnet ${fmtRel(last)}` : 'zum ersten Mal geöffnet'}</span>
      </div>
      <div className={ready ? 'slot ready' : 'slot'}>
        <div className={failed ? "loading failed" : "loading"} role="status">{failed ? <>Das Modul antwortet nicht. <button type="button" className="linkbtn" onClick={() => location.reload()}>Neu laden</button></> : 'Modul wird geladen …'}</div>
        {src ? (
          <iframe
            ref={frame} title={m.name} src={src}
            sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox"
            allow="clipboard-write" referrerPolicy="no-referrer"
            style={height ? { height } : undefined}
          />
        ) : null}
      </div>
    </div>
  );
}

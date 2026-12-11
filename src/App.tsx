import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Route, Switch } from 'wouter';
import { api } from './api.ts';
import { Layout } from './components/Layout.tsx';
import { Toasts } from './components/Toasts.tsx';
import { StoreProvider } from './store.tsx';
import { NotFound } from './views/NotFound.tsx';
import { Sammlung } from './views/Sammlung.tsx';
import { Start } from './views/Start.tsx';
import { Werkzeug } from './views/Werkzeug.tsx';
import { Zugaenge } from './views/Zugaenge.tsx';

const Login = lazy(() => import('./views/Login.tsx').then((m) => ({ default: m.Login })));

type Status = { authenticated: boolean; hasCredential: boolean; setupEnabled: boolean };

export function App() {
  const [status, setStatus] = useState<Status | null>(null);
  // Läuft die Sitzung mitten in der Arbeit ab, bleibt alles stehen, und die Anmeldung
  // legt sich darüber. Offene Eingaben gehen so nicht verloren.
  const [lost, setLost] = useState(false);
  const check = useCallback(() => api<Status>('/auth/status').then(setStatus).catch(() => setStatus({ authenticated: false, hasCredential: true, setupEnabled: false })), []);

  useEffect(() => {
    void check();
    const off = () => setLost(true);
    window.addEventListener('kae:unauthorized', off);
    return () => window.removeEventListener('kae:unauthorized', off);
  }, [check]);

  if (!status) return null;
  if (!status.authenticated) {
    return <Suspense fallback={null}><Login status={status} onDone={() => void check()} /></Suspense>;
  }
  return (
    <StoreProvider>
      <Layout>
        <Switch>
          <Route path="/"><Start /></Route>
          <Route path="/zugaenge"><Zugaenge /></Route>
          <Route path="/sammlung/:id">{(p) => <Sammlung id={p.id} />}</Route>
          {/* Ein Eintrag für Werkzeug und Unterpfade, damit das iframe beim Wechsel im Modul stehen bleibt. */}
          <Route path="/werkzeug/:id/*?">{(p) => <Werkzeug id={p.id} />}</Route>
          <Route><NotFound /></Route>
        </Switch>
      </Layout>
      <Toasts />
      {lost ? (
        <Relogin>
          <Suspense fallback={null}>
            <Login status={{ ...status, authenticated: false }} expired onDone={() => setLost(false)} />
          </Suspense>
        </Relogin>
      ) : null}
    </StoreProvider>
  );
}

/** Eigenes modales <dialog>, damit es auch über einem gerade offenen Formular liegt. */
function Relogin({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="relogin" aria-label="Sitzung abgelaufen" onCancel={(e) => e.preventDefault()}>{children}</dialog>;
}
